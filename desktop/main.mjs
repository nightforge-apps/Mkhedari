import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, net, screen, session, shell } from 'electron'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { release } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import electronUpdater from 'electron-updater'
import { fetchProfile, importGames } from './import.mjs'
import { analyzeGame, analyzePosition, closePracticeEngine, engineLines, evaluateMove } from './analyze.mjs'
import { FairPlay } from './fairplay.mjs'
import { createUpdates } from './updates.mjs'
import { donationUrl } from './donation.mjs'
import { sample } from '../src/study-data.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
if (process.env.CHESS_STUDY_TEST_PROFILE) app.setPath('userData', process.env.CHESS_STUDY_TEST_PROFILE)

const isWindows = process.platform === 'win32'
// Mica needs Windows 11 (build 22000+); Windows 10 falls back to a solid title bar.
const supportsMica = isWindows && Number(release().split('.')[2] || 0) >= 22000
const titleBarHeight = 60

let window
let importing = false
let analyzing = false

// The installed app refuses debugger and DevTools hooks, so its engine cannot be driven from outside the UI.
const debugSwitches = ['remote-debugging-port', 'remote-debugging-pipe', 'inspect', 'inspect-brk', 'js-flags']
if (app.isPackaged && debugSwitches.some(name => app.commandLine.hasSwitch(name))) app.exit(1)

let fairPlay
const fenPattern = /^[pnbrqkPNBRQK1-8/]{15,71} [wb] (?:-|[KQkq]{1,4}) (?:-|[a-h][36]) \d{1,3} \d{1,4}$/

if (isWindows) app.setAppUserModelId('com.chessstudy.app')
nativeTheme.themeSource = 'system'

if (!process.env.CHESS_STUDY_TEST_PROFILE && !app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => {
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.focus()
})

// Requests to Chess.com go out one at a time, with a short gap, and only to the public read-only API.
let chessQueue = Promise.resolve()
const userAgent = 'ChessStudy/0.1 (personal study app; reads the public Published-Data API)'

function fetchChessJson(url) {
  if (!/^https:\/\/api\.chess\.com\/pub\//.test(url)) return Promise.reject(new Error('Blocked request.'))
  const run = () => requestChessJson(url).finally(() => new Promise(resolve => setTimeout(resolve, 250)))
  const result = chessQueue.then(run, run)
  chessQueue = result.catch(() => {})
  return result
}

async function requestChessJson(url) {
  let response
  try {
    response = await net.fetch(url, {
      headers: { 'User-Agent': userAgent, Accept: 'application/json' },
      signal: AbortSignal.timeout(18000),
      redirect: 'error'
    })
  } catch {
    throw new Error('Could not reach Chess.com. Check your connection and try again.')
  }
  if (response.status === 404) throw new Error('Chess.com could not find that username or archive.')
  if (response.status === 429) throw new Error('Chess.com is limiting requests. Try again in a few minutes.')
  if (!response.ok) throw new Error('Chess.com returned an error (' + response.status + ').')
  return response.json()
}

async function fetchAvatar(url) {
  const response = await net.fetch(url, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(12000), redirect: 'error' })
  const type = response.headers.get('content-type') || ''
  if (!response.ok || !/^image\/(png|jpeg|gif|webp)$/.test(type.split(';')[0])) throw new Error('No avatar')
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length > 600000) throw new Error('Avatar too large')
  return 'data:' + type.split(';')[0] + ';base64,' + bytes.toString('base64')
}

// Study progress (tracked account, games, reviews) lives in a JSON file in the profile folder.
const studyFile = () => join(app.getPath('userData'), 'study.json')
const releasesUrl = 'https://github.com/giorgigorokhovi17/Mkhedari/releases'

function loadStudyText() {
  for (const file of [studyFile(), studyFile() + '.bak']) {
    try {
      const text = readFileSync(file, 'utf8')
      JSON.parse(text)
      return text
    } catch {}
  }
  return null
}

// Favourite games have a file of their own, so nothing that happens to the tracked games touches them.
const favoritesFile = () => join(app.getPath('userData'), 'favorites.json')

function loadText(path) {
  for (const file of [path, path + '.bak']) {
    try {
      const text = readFileSync(file, 'utf8')
      JSON.parse(text)
      return text
    } catch {}
  }
  return null
}

function writeJson(file, text) {
  if (typeof text !== 'string' || text.length > 50_000_000) throw new Error('Invalid study data.')
  JSON.parse(text)
  writeFileSync(file + '.tmp', text)
  if (existsSync(file)) renameSync(file, file + '.bak')
  renameSync(file + '.tmp', file)
}

function saveStudyText(text) {
  if (typeof text !== 'string' || text.length > 50_000_000) throw new Error('Invalid study data.')
  JSON.parse(text)
  const file = studyFile()
  writeFileSync(file + '.tmp', text)
  if (existsSync(file)) renameSync(file, file + '.bak')
  renameSync(file + '.tmp', file)
}

const stateFile = () => join(app.getPath('userData'), 'window-state.json')

function readWindowState() {
  try {
    const state = JSON.parse(readFileSync(stateFile(), 'utf8'))
    const visible = screen.getAllDisplays().some(({ workArea: area }) =>
      state.x < area.x + area.width - 80 && state.x + state.width > area.x + 80 &&
      state.y >= area.y - 10 && state.y < area.y + area.height - 60)
    return visible ? state : { width: state.width, height: state.height, maximized: state.maximized }
  } catch {
    return { width: 1430, height: 960 }
  }
}

function saveWindowState() {
  if (!window || window.isDestroyed()) return
  try {
    writeFileSync(stateFile(), JSON.stringify({ ...window.getNormalBounds(), maximized: window.isMaximized() }))
  } catch {}
}

function loadWindow() {
  const state = readWindowState()
  window = new BrowserWindow({
    x: state.x, y: state.y, width: state.width, height: state.height,
    minWidth: 375, minHeight: 640,
    title: 'Mkhedari',
    icon: join(root, 'build/icon.png'),
    show: false,
    backgroundColor: supportsMica ? '#00000000' : '#0b0a0f',
    backgroundMaterial: supportsMica ? 'mica' : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      // The renderer draws the title bar in the theme colour; the window buttons sit on top of it.
      color: '#00000000',
      symbolColor: '#e6e4ec',
      height: titleBarHeight
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(root, 'desktop/preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      webviewTag: false, spellcheck: false, devTools: !app.isPackaged
    }
  })
  if (state.maximized) window.maximize()
  window.once('ready-to-show', () => window.show())
  window.on('close', saveWindowState)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  window.loadFile(join(root, 'dist/index.html'), {
    query: { platform: process.platform, mica: supportsMica ? '1' : '0', titlebar: String(titleBarHeight) }
  })
}

function setTaskbarProgress(value, mode = 'normal') {
  if (window && !window.isDestroyed()) window.setProgressBar(value, { mode })
}

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', event => event.preventDefault())
  contents.on('will-navigate', event => event.preventDefault())
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
})

app.whenReady().then(() => {
  if (app.isPackaged) Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  ipcMain.on('study:appearance', (event, theme) => {
    if (!isWindows || event.sender !== window?.webContents || !['dark', 'light'].includes(theme)) return
    const light = theme === 'light'
    window.setTitleBarOverlay({
      color: '#00000000',
      symbolColor: light ? '#2a2830' : '#e6e4ec', height: titleBarHeight
    })
  })
  fairPlay = new FairPlay(join(app.getPath('userData'), 'verified-games.json'), fetchChessJson, [sample.pgn])
  let unavailable
  let manual = null
  if (isWindows && app.isPackaged && process.env.PORTABLE_EXECUTABLE_FILE) {
    // The portable copy can't replace itself: it checks GitHub and opens the download page instead.
    manual = {
      async latest() {
        const response = await net.fetch(releasesUrl + '/latest/download/latest.yml', { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(12000) })
        if (!response.ok) throw new Error('Update check failed.')
        const version = (await response.text()).match(/^version:\s*([\d.]+)/m)?.[1]
        if (!version) throw new Error('Update check failed.')
        return version
      },
      open: () => shell.openExternal(releasesUrl + '/latest')
    }
  } else if (!isWindows || !app.isPackaged) {
    unavailable = 'In-app updates are available in the installed Windows app.'
  } else if (!existsSync(join(process.resourcesPath, 'app-update.yml'))) {
    unavailable = 'This build has no update server.'
  }
  const updates = createUpdates({
    version: app.getVersion(), updater: unavailable || manual ? null : electronUpdater.autoUpdater, manual, unavailable,
    isBusy: () => importing || analyzing,
    onChange: state => {
      if (window && !window.isDestroyed()) window.webContents.send('updates:state', state)
    }
  })
  for (const [action, handler] of Object.entries(updates)) {
    ipcMain.handle('updates:' + action, event => {
      if (event.sender !== window?.webContents || event.senderFrame !== event.sender.mainFrame) {
        throw new Error('Unexpected sender.')
      }
      return handler()
    })
  }
  ipcMain.handle('study:donate', event => {
    if (event.sender !== window?.webContents || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Unexpected sender.')
    }
    return shell.openExternal(donationUrl)
  })
  ipcMain.handle('study:import', async (event, username) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    if (importing) throw new Error('An import is in progress.')
    importing = true
    setTaskbarProgress(2, 'indeterminate')
    try {
      const result = await importGames(username, fetchChessJson)
      fairPlay.register(result.games.map(game => game.pgn))
      return result
    } finally {
      importing = false
      setTaskbarProgress(-1)
    }
  })
  ipcMain.handle('study:analyze', async (event, pgn, color, depth) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    if (analyzing) throw new Error('An analysis is in progress.')
    analyzing = true
    setTaskbarProgress(2, 'indeterminate')
    try {
      if (!(await fairPlay.verify(pgn))) {
        throw new Error('Only finished games imported from Chess.com can be analyzed.')
      }
      return await analyzeGame(pgn, color, progress => {
        const scan = progress.stage === 'Scanning positions'
        const share = progress.total ? progress.done / progress.total : 0
        setTaskbarProgress(scan ? share * 0.8 : 0.8 + share * 0.2)
        if (!event.sender.isDestroyed()) event.sender.send('study:progress', progress)
      }, ['fast', 'normal', 'deep'].includes(depth) ? depth : 'normal')
    } catch (error) {
      setTaskbarProgress(1, 'error')
      throw error
    } finally {
      analyzing = false
      setTimeout(() => { if (!analyzing) setTaskbarProgress(-1) }, 600)
    }
  })
  ipcMain.on('study:load', event => {
    event.returnValue = event.sender === window?.webContents ? loadStudyText() : null
  })
  ipcMain.handle('study:save', (event, text) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    saveStudyText(text)
    return true
  })
  ipcMain.on('study:save-now', (event, text) => {
    try {
      if (event.sender === window?.webContents) saveStudyText(text)
      event.returnValue = true
    } catch { event.returnValue = false }
  })
  ipcMain.on('favorites:load', event => {
    event.returnValue = event.sender === window?.webContents ? loadText(favoritesFile()) : null
  })
  ipcMain.handle('favorites:save', (event, text) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    writeJson(favoritesFile(), text)
    return true
  })
  ipcMain.on('favorites:save-now', (event, text) => {
    try {
      if (event.sender === window?.webContents) writeJson(favoritesFile(), text)
      event.returnValue = true
    } catch { event.returnValue = false }
  })
  // Saves PGN text the user chose to export, to a file they pick in the system dialog.
  ipcMain.handle('favorites:export', async (event, pgn, name) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    if (typeof pgn !== 'string' || !pgn.trim() || pgn.length > 50_000_000) throw new Error('Nothing to export.')
    const fileName = (typeof name === 'string' ? name : 'Mkhedari favorites').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim() || 'Mkhedari favorites'
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      defaultPath: join(app.getPath('documents'), fileName + '.pgn'),
      filters: [{ name: 'PGN', extensions: ['pgn'] }]
    })
    if (canceled || !filePath) return null
    writeFileSync(filePath, pgn, 'utf8')
    return filePath
  })
  ipcMain.handle('study:profile', async (event, username) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    return fetchProfile(username, fetchChessJson, fetchAvatar)
  })
  ipcMain.handle('study:lichess', async (event, name) => {
    if (event.sender !== window?.webContents || typeof name !== 'string' || !/^[a-z0-9_-]{2,30}$/i.test(name)) throw new Error('Invalid username.')
    const get = async (path, accept) => {
      const response = await net.fetch('https://lichess.org/api/' + path, {
        headers: { Accept: accept }, redirect: 'error', signal: AbortSignal.timeout(20000)
      })
      if (!response.ok) throw new Error('Lichess HTTP ' + response.status)
      return response
    }
    const profile = await (await get('user/' + name, 'application/json')).json()
    const response = await get('games/user/' + name + '?max=12&ongoing=false&perfType=bullet,blitz,rapid,classical,correspondence&pgnInJson=true&clocks=false&evals=false', 'application/x-ndjson')
    const games = (await response.text()).split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line))
      .filter(game => game.variant === 'standard' && game.pgn && game.moves && !['started','created','aborted'].includes(game.status))
      .map(game => ({ id: game.id, pgn: game.pgn, title: [game.players.white, game.players.black].map(player => player.user?.name || '?').join(' – ') }))
    return { name: profile.username, ratings: Object.fromEntries(['bullet','blitz','rapid','classical']
      .filter(mode => profile.perfs?.[mode]?.games).map(mode => [mode, profile.perfs[mode].rating])), games, syncedAt: Date.now() }
  })
  ipcMain.handle('study:local-position', (event, fen, uci) => {
    if (event.sender !== window?.webContents || typeof fen !== 'string' || !fenPattern.test(fen)
      || (uci !== undefined && (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)))) throw new Error('Invalid move.')
    return analyzePosition(fen, uci)
  })
  ipcMain.handle('study:engine-lines', (event, fen) => {
    if (event.sender !== window?.webContents || typeof fen !== 'string' || !fenPattern.test(fen)) throw new Error('Invalid position.')
    return engineLines(fen)
  })
  ipcMain.handle('study:check-move', async (event, fen, uci, pgn) => {
    if (event.sender !== window?.webContents) throw new Error('Unexpected sender.')
    if (typeof fen !== 'string' || !fenPattern.test(fen) || typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error('Invalid move.')
    if (!(await fairPlay.verifyPosition(pgn, fen))) throw new Error('Practice positions must come from a finished, imported game.')
    return evaluateMove(fen, uci)
  })
  loadWindow()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) loadWindow()
  })
})
app.on('will-quit', closePracticeEngine)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
