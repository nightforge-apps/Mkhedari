import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'

const require = createRequire(import.meta.url)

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

  async search(history, { nodes = 8000, count = 1, restrict } = {}) {
    const lines = new Map()
    const position = 'position fen ' + history.fen + (history.moves.length ? ' moves ' + history.moves.join(' ') : '')
    const command = [
      'setoption name MultiPV value ' + count,
      position,
      'go nodes ' + nodes + (restrict ? ' searchmoves ' + restrict : '')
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
