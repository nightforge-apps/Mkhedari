const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('study', {
  loadStudy: () => ipcRenderer.sendSync('study:load'),
  saveStudy: text => ipcRenderer.invoke('study:save', text),
  saveStudyNow: text => ipcRenderer.sendSync('study:save-now', text),
  favorites: {
    load: () => ipcRenderer.sendSync('favorites:load'),
    save: text => ipcRenderer.invoke('favorites:save', text),
    saveNow: text => ipcRenderer.sendSync('favorites:save-now', text),
    exportPgn: (pgn, name) => ipcRenderer.invoke('favorites:export', pgn, name)
  },
  appearance: theme => ipcRenderer.send('study:appearance', theme),
  importGames: username => ipcRenderer.invoke('study:import', username),
  analyze: (pgn, color, depth) => ipcRenderer.invoke('study:analyze', pgn, color, depth),
  profile: username => ipcRenderer.invoke('study:profile', username),
  localPosition: (fen, move) => ipcRenderer.invoke('study:local-position', fen, move),
  engineLines: fen => ipcRenderer.invoke('study:engine-lines', fen),
  olderGames: (site, name, before) => ipcRenderer.invoke('study:older-games', site, name, before),
  opponentMove: (moves, rating) => ipcRenderer.invoke('study:opponent-move', moves, rating),
  finishMatch: pgn => ipcRenderer.invoke('study:finish-match', pgn),
  lichess: name => ipcRenderer.invoke('study:lichess', name),
  checkMove: (fen, uci, pgn) => ipcRenderer.invoke('study:check-move', fen, uci, pgn),
  updates: {
    getState: () => ipcRenderer.invoke('updates:getState'),
    check: () => ipcRenderer.invoke('updates:check'),
    download: () => ipcRenderer.invoke('updates:download'),
    install: () => ipcRenderer.invoke('updates:install'),
    onChange: listener => {
      const callback = (_event, state) => listener(state)
      ipcRenderer.on('updates:state', callback)
      return () => ipcRenderer.removeListener('updates:state', callback)
    }
  },
  onProgress: listener => {
    const callback = (_event, progress) => listener(progress)
    ipcRenderer.on('study:progress', callback)
    return () => ipcRenderer.removeListener('study:progress', callback)
  }
})
