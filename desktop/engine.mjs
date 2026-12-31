import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { availableParallelism, constants, setPriority, totalmem } from 'node:os'
import { createInterface } from 'node:readline'

const require = createRequire(import.meta.url)
const positionOf = history => 'position fen ' + history.fen + (history.moves.length ? ' moves ' + history.moves.join(' ') : '')

export class Engine {
  constructor() {
    // In a packaged build the engine is unpacked next to app.asar so the child process can load its wasm.
    const file = require('stockfish').findEngine('lite-single')
      .replace(/app\.asar([\\/])/, 'app.asar.unpacked$1')
    this.process = spawn(process.execPath, [file], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore']
    })
    this.failure = null
    const lines = createInterface({ input: this.process.stdout })
    lines.on('line', line => this.pending?.onLine(line.trim()))
    this.process.on('error', error => this.fail(error))
    this.process.stdin.on('error', error => this.fail(error))
    this.process.on('exit', () => this.fail(new Error('Stockfish closed before finishing.')))
  }

  fail(error) {
    this.failure = error
    this.pending?.finish(error)
  }

  request(command, consume, limit = 15000) {
    if (this.failure) throw this.failure
    if (this.pending) throw new Error('Stockfish is already searching.')
    return new Promise((resolve, reject) => {
      const finish = (error, value) => {
        clearTimeout(timeout)
        this.pending = null
        if (error) reject(error)
        else resolve(value)
      }
      const timeout = setTimeout(() => finish(new Error('Stockfish took too long to respond.')), limit)
      this.pending = {
        finish,
        onLine(line) {
          const value = consume(line)
          if (value !== undefined) finish(null, value)
        }
      }
      this.process.stdin.write(command + '\n')
    })
  }

  async ready() {
    await this.request('uci', line => line === 'uciok' ? true : undefined)
    await this.request('setoption name Hash value 24\nisready', line => line === 'readyok' ? true : undefined)
  }

  // Forgets earlier searches, so the next result does not depend on them.
  async newGame() {
    await this.request('ucinewgame\nisready', line => line === 'readyok' ? true : undefined)
  }

  // `elo` makes Stockfish play like a player of that rating; it then picks its move itself (see `playMove`).
  async setStrength(elo = null) {
    await this.request([elo && 'setoption name UCI_Elo value ' + elo, 'setoption name UCI_LimitStrength value ' + !!elo, 'isready'].filter(Boolean).join('\n'),
      line => line === 'readyok' ? true : undefined)
  }

  async playMove(history, nodes) {
    return this.request(['setoption name MultiPV value 1', positionOf(history), 'go nodes ' + nodes].join('\n'),
      line => line.startsWith('bestmove ') ? line.split(' ')[1] : undefined, Math.max(15000, nodes / 25))
  }

  async search(history, { nodes = 8000, depth, count = 1, restrict } = {}) {
    const lines = new Map()
    const command = [
      'setoption name MultiPV value ' + count,
      positionOf(history),
      'go nodes ' + nodes + (depth ? ' depth ' + depth : '') + (restrict ? ' searchmoves ' + restrict : '')
    ].join('\n')
    await this.request(command, message => {
      if (message.startsWith('bestmove ')) return true
      const score = message.match(/\bscore (cp|mate) (-?\d+)/)
      const variation = message.match(/\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]? ?)+)$/)
      if (!score || !variation || /\b(?:upperbound|lowerbound)\b/.test(message)) return undefined
      const rank = Number(message.match(/\bmultipv (\d+)/)?.[1] || 1)
      lines.set(rank, { type: score[1], value: Number(score[2]), depth: Number(message.match(/\bdepth (\d+)/)?.[1] || 0), pv: variation[1].trim().split(' ') })
      return undefined
    }, Math.max(15000, nodes / 25))
    return [...lines.entries()].sort(([first], [second]) => first - second).map(([, line]) => line)
  }

  close() {
    this.process.kill()
  }
}

// Each engine uses one thread and about 120 MB. Leave a quarter of the threads and most of the memory to other
// programs. More than 12 engines did not make a game finish sooner.
const poolSize = () => Math.max(1, Math.min(12, Math.floor(availableParallelism() * 0.75), Math.floor(totalmem() / 1.5e9)))

// Several engines that share a list of searches. They run below normal priority, so the computer stays responsive.
export class EnginePool {
  constructor(size = poolSize()) {
    this.engines = Array.from({ length: size }, () => new Engine())
    for (const { process: { pid } } of this.engines) {
      try { setPriority(pid, constants.priority.PRIORITY_BELOW_NORMAL) } catch { /* It runs at normal priority. */ }
    }
  }

  // An engine that cannot start, for example without enough memory, is left out.
  async ready() {
    const started = await Promise.allSettled(this.engines.map(engine => engine.ready()))
    this.engines.filter((_, index) => started[index].status === 'rejected').forEach(engine => engine.close())
    this.engines = this.engines.filter((_, index) => started[index].status === 'fulfilled')
    if (!this.engines.length) throw started[0].reason
  }

  // Runs `task(engine, item)` for every item. Each task starts with an engine that remembers nothing,
  // so a game gets the same report whatever the number of engines.
  async map(items, task, onDone = () => {}) {
    const results = []
    if (!items.length) return results
    let next = 0
    let done = 0
    onDone(0)
    await Promise.all(this.engines.map(async engine => {
      while (next < items.length) {
        const index = next
        next += 1
        await engine.newGame()
        results[index] = await task(engine, items[index])
        done += 1
        onDone(done)
      }
    }))
    return results
  }

  close() {
    this.engines.forEach(engine => engine.close())
  }
}
