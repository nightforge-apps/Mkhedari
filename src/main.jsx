import React, { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, Menu, Moon, Search, Settings as Gear, Sun, Swords, X } from 'lucide-react'
import { orderedDrills, sample, schedule } from './study-data.mjs'
import { Games, ImportDialog, versus } from './Overview.jsx'
import { Home } from './Home.jsx'
import { Review } from './Review.jsx'
import { NavIcon } from './nav-icons.jsx'
import { Practice, PracticeMenu, PracticeWaiting, Openings, Endgames } from './Study.jsx'
import { AccountCard, AccountDialog } from './Account.jsx'
import { PuzzleHome, PuzzleSession } from './Puzzles.jsx'
import { UpdatesButton } from './Updates.jsx'
import { PlayerStats } from './Stats.jsx'
import { Settings } from './Settings.jsx'
import { Preferences } from './preferences.jsx'
import { accentColor, palettes, readSettings } from './settings.mjs'
import { languages, setLanguage, t, tn, translateText } from './i18n.mjs'
import { buildCoachProfile, prioritizePractice } from './coach.mjs'
import { mergeGames, removeAccount, restoreStudy, trackAccount } from './accounts.mjs'
import { favoritesPgn, readFavorites, toggleFavorite, withReports, writeFavorites } from './favorites.mjs'
import { recordTrackPuzzle, trackPuzzleRecord } from './puzzle-data.mjs'
import { AnalysisBoard } from './AnalysisBoard.jsx'
import { LocalPlay } from './LocalPlay.jsx'
import { newMatch, updateMatch } from './local-match.mjs'
import './style.css'
import './shell.css'
import './table.css'
import './lumen.css'

const storageKey = 'chess-study-v1'
const navigation = [
  { id: 'home', label: 'Home' },
  { id: 'games', label: 'Your games' },
  { id: 'practice', label: 'Practice' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'openings', label: 'Openings' },
  { id: 'endgames', label: 'Endgames' },
  { id: 'stats', label: 'Stats' },
  { id: 'play', label: 'Local game' },
  { id: 'analysis', label: 'Analysis board' }
]
function readStudy() {
  // The save file is the source of truth; older versions kept everything in localStorage.
  for (const read of [() => window.study.loadStudy(), () => localStorage.getItem(storageKey)]) {
    try {
      const text = read()
      if (text) return restoreStudy(JSON.parse(text))
    } catch {}
  }
  return restoreStudy()
}

const shell = new URLSearchParams(location.search)
const platform = shell.get('platform') || 'web'
document.documentElement.classList.add('platform-' + platform)
if (shell.get('mica') === '1') document.documentElement.classList.add('mica')
document.documentElement.style.setProperty('--titlebar-height', (Number(shell.get('titlebar')) || 60) + 'px')

const languageCodes = { ka: 'ქარ', en: 'EN', ru: 'РУ' }

// Logo, game search, language and light/dark switch. The window buttons are drawn over its right edge.
function TitleBar({ menuOpen, toggleMenu, onPlay, onSettings, query, onQuery, searchRef, language, onLanguage, mode, onMode }) {
  const modeLabel = t(mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode')
  return <header className="titlebar">
    <span className="titlebar-brand"><img className="titlebar-icon" src="./icon.png" alt="" />{t('Mkhedari')}</span>
    <button className="mobile-tool icon-button" aria-label={t('Main navigation')} aria-controls="navigation-panel" aria-expanded={menuOpen} onClick={toggleMenu}>{menuOpen ? <X /> : <Menu />}</button>
    <label className="title-search">
      <Search size={15} aria-hidden="true" />
      <input ref={searchRef} type="search" value={query} onChange={event => onQuery(event.target.value)} spellCheck="false"
        placeholder={t('Search your games')} aria-label={t('Search your games')}
        onKeyDown={event => { if (event.key === 'Escape') { onQuery(''); event.currentTarget.blur() } }} />
      <kbd>Ctrl K</kbd>
    </label>
    <button className="mobile-tool icon-button" aria-label={t('Local game')} onClick={onPlay}><Swords /></button>
    <button className="mobile-tool icon-button" aria-label={t('Settings')} onClick={onSettings}><Gear /></button>
    <div className="title-actions">
      <div className="language-switch" role="group" aria-label={t('Language')}>{Object.entries(languages).map(([id, name]) =>
        <button key={id} type="button" lang={id} className={language === id ? 'active' : ''} aria-pressed={language === id}
          title={name} onClick={() => onLanguage(id)}>{languageCodes[id]}</button>)}</div>
      <button type="button" className="title-icon" onClick={onMode} title={modeLabel} aria-label={modeLabel}>
        {mode === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
    </div>
  </header>
}

function cleanError(error) {
  return error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

function App() {
  const [study, setStudy] = useState(readStudy)
  const [tab, setTab] = useState('home')
  const [menuOpen, setMenuOpen] = useState(false)
  const [match, dispatchMatch] = useReducer(updateMatch, undefined, () => newMatch())
  const [boardFlipped, setBoardFlipped] = useState(false)
  const [analysisSession, setAnalysisSession] = useState({ moves: [], ply: 0 })
  const [gameId, setGameId] = useState(null)
  const [drillId, setDrillId] = useState(null)
  const [practiceScope, setPracticeScope] = useState(null)
  const [puzzleFilter, setPuzzleFilter] = useState(null)
  const [trainingRoute, setTrainingRoute] = useState(null)
  const [showImport, setShowImport] = useState(false)
  const [query, setQuery] = useState('')
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const searchRef = useRef(null)
  // The site shown in the accounts dialog, or null while it is closed.
  const [accountSite, setAccountSite] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [lichessBusy, setLichessBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [job, setJob] = useState(null)
  const [progress, setProgress] = useState(null)
  const [storageError, setStorageError] = useState(false)
  const [favorites, setFavorites] = useState(() => readFavorites(window.study.favorites?.load()))
  const savedFavorites = useRef(null)
  const stopping = useRef(false)
  const running = useRef(false)
  const syncInProgress = useRef(false)
  const startupSync = useRef(null)
  const lichessSync = useRef(null)

  const latest = useRef(null)
  const workspace = useRef(null)
  const { settings } = study
  setLanguage(settings.interface.language)
  const coach = useMemo(() => buildCoachProfile(study), [study.account, study.games, study.reports, study.puzzles, study.completed, study.settings, study.onboarding])
  useEffect(() => setStudy(previous => previous.coachProfile === coach ? previous : { ...previous, coachProfile: coach }), [coach])
  useLayoutEffect(() => {
    const root = document.documentElement
    const system = matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      setSystemDark(system.matches)
      const mode = settings.interface.mode === 'system' ? (system.matches ? 'dark' : 'light') : settings.interface.mode
      const palette = palettes[settings.interface.palette]
      const accent = accentColor(settings.interface, mode)
      for (const [name, value] of Object.entries({ '--h': palette.h, '--c': palette.c, '--ah': accent.h, '--ac': accent.c, '--al': accent.l })) {
        root.style.setProperty(name, value)
      }
      root.dataset.theme = mode
      window.study?.appearance?.(mode)
    }
    root.dataset.boardTheme = settings.board.theme
    root.dataset.pureBlack = settings.interface.pureBlack
    root.dataset.sidebar = settings.interface.compact ? 'compact' : 'full'
    root.dataset.motion = settings.interface.reduceMotion ? 'reduced' : 'normal'
    root.dataset.pieceAnimation = settings.board.animation
    root.style.setProperty('--ui-scale', settings.interface.scale / 100)
    applyTheme()
    if (settings.interface.mode === 'system') system.addEventListener('change', applyTheme)
    return () => system.removeEventListener('change', applyTheme)
  }, [settings.board, settings.interface])
  useEffect(() => { workspace.current?.scrollTo({ top: 0 }) }, [tab, gameId, practiceScope, puzzleFilter, drillId])
  useEffect(() => {
    const text = JSON.stringify(study)
    latest.current = text
    try { localStorage.setItem(storageKey, text) } catch {}
    const timer = setTimeout(() => {
      window.study.saveStudy(text).then(() => setStorageError(false), () => setStorageError(true))
      if (latest.current === text) latest.current = null
    }, 300)
    return () => clearTimeout(timer)
  }, [study])
  useEffect(() => {
    const flush = () => { if (latest.current) window.study.saveStudyNow(latest.current) }
    window.addEventListener('beforeunload', flush)
    return () => window.removeEventListener('beforeunload', flush)
  }, [])
  useEffect(() => window.study.onProgress(setProgress), [])
  // Favourites save straight away to their own file; a review finished later is copied into them.
  useEffect(() => setFavorites(previous => withReports(previous, study.reports)), [study.reports])
  useEffect(() => {
    const text = writeFavorites(favorites)
    if (savedFavorites.current === null) { savedFavorites.current = text; return }
    if (savedFavorites.current === text) return
    savedFavorites.current = text
    window.study.favorites?.save(text).then(() => setStorageError(false), () => setStorageError(true))
  }, [favorites])
  function toggleFavoriteGame(game) {
    setFavorites(previous => toggleFavorite(previous, game, study.reports[game.id], study.username))
  }
  async function exportFavorites(list) {
    try {
      const file = await window.study.favorites.exportPgn(favoritesPgn(list), list.length === 1 ? 'Mkhedari ' + versus(list[0]) : t('Mkhedari favorites'))
      if (file) setMessage(tn(list.length, 'Saved {n} game to {file}.', 'Saved {n} games to {file}.', { file }))
    } catch (error) {
      setMessage(translateText(cleanError(error)))
    }
  }

  const sectionLabel = t(tab === 'settings' ? 'Settings' : navigation.find(item => item.id === tab).label)
  useEffect(() => {
    document.title = t('Mkhedari') + ' – ' + sectionLabel
  }, [sectionLabel])

  useEffect(() => {
    function onKey(event) {
      if (!event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return
      const index = Number(event.key) - 1
      if (index >= 0 && index < navigation.length) {
        event.preventDefault()
        navigate(navigation[index].id)
      } else if (event.key === ',') {
        event.preventDefault()
        navigate('settings')
      } else if (['k', 'f'].includes(event.key.toLowerCase())) {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (event.key.toLowerCase() === 'i' && !job && !syncing) {
        event.preventDefault()
        setShowImport(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const currentGame = study.games.find(game => game.id === gameId) || favorites.find(game => game.id === gameId)
  const activeGames = study.games.some(game => game.timeClass !== 'sample')
    ? study.games.filter(game => game.timeClass !== 'sample') : study.games
  const drills = orderedDrills(activeGames, study.reports, study.attempts)
  const allDrills = orderedDrills(study.games, study.reports, study.attempts)
  const practiceMode = practiceScope?.startsWith('mode:') ? practiceScope.slice(5) : null
  const queue = practiceScope === 'all' || practiceMode ? prioritizePractice(drills, study.attempts, coach, practiceMode)
    : allDrills.filter(drill => drill.game.id === practiceScope)
  const activeDrill = queue.find(drill => drill.id === drillId) || queue[0]
  const practiceGame = practiceScope && practiceScope !== 'all' ? study.games.find(game => game.id === practiceScope) : null
  const due = drills.filter(drill => (study.attempts[drill.id]?.dueAt || 0) <= Date.now()).length

  function navigate(id) {
    setMenuOpen(false)
    if (id !== 'games') setQuery('')
    setTab(id)
    setGameId(null)
    setDrillId(null)
    setPracticeScope(null)
    setPuzzleFilter(null)
    setTrainingRoute(null)
  }

  function openPuzzles(filter) {
    navigate('puzzles')
    setPuzzleFilter(filter)
  }

  function openLesson(section, id) {
    navigate(section)
    setTrainingRoute(id)
  }

  function openCoachPractice(mode) {
    navigate('practice')
    if (mode && drills.some(drill => drill.game.timeClass === mode)) setPracticeScope('mode:' + mode)
  }

  function recordPuzzleResult(puzzle, won, options) {
    const timing = { ...options, now: Date.now() }
    const next = recordTrackPuzzle(study.puzzles, puzzle, won, timing)
    setStudy(previous => previous.username === study.username
      ? { ...previous, puzzles: recordTrackPuzzle(previous.puzzles, puzzle, won, timing) } : previous)
    return trackPuzzleRecord(next, options.track, options.seed)
  }

  function openGame(game) {
    setMenuOpen(false)
    setTab('games')
    setGameId(game.id)
  }

  function openDrill(id) {
    navigate('practice')
    setPracticeScope(id.slice(0, id.lastIndexOf('#')))
    setDrillId(id)
  }

  function practiceGameById(id) {
    setPracticeScope(id)
    setDrillId(null)
  }

  // Refresh the tracked account on launch, including profiles saved before Stats existed.
  useEffect(() => {
    const oldest = Math.min(study.syncedAt || 0, study.account?.publicStats?.fetchedAt || 0)
    if (!study.username || Date.now() - oldest < 3 * 3600000) return
    startupSync.current = setTimeout(() => { importByName(study.username, true).catch(() => {}) }, 1500)
    return () => clearTimeout(startupSync.current)
  }, [])

  useEffect(() => {
    const { lichess } = study
    if (!lichess || (lichess.profile && Date.now() - lichess.syncedAt < 3 * 3600000)) return
    const timer = setTimeout(() => { syncLichess(lichess.name).catch(() => {}) }, 1500)
    return () => clearTimeout(timer)
  }, [])

  // One Lichess sync at a time; a second request waits for the running one.
  function syncLichess(name) {
    if (lichessSync.current) return lichessSync.current
    setLichessBusy(true)
    lichessSync.current = window.study.lichess(name).then(lichess => setStudy(previous => ({ ...previous, lichess })), error => {
      throw new Error(error.message.includes('404') ? 'Account not found.' : error.message.includes('429') ? 'Try again in a few minutes.' : 'Could not refresh Lichess.')
    }).finally(() => {
      lichessSync.current = null
      setLichessBusy(false)
    })
    return lichessSync.current
  }

  function removeChessCom(name) {
    clearTimeout(startupSync.current)
    if (name === study.username) navigate(tab)
    setStudy(previous => removeAccount(previous, name))
    setMessage(t('{name} was removed.', { name }))
  }

  function removeLichess() {
    setMessage(t('{name} was removed.', { name: study.lichess.name }))
    setStudy(previous => ({ ...previous, lichess: null }))
  }

  async function syncAccount(name, fromAccountDialog = false) {
    try {
      await importByName(name)
      if (fromAccountDialog) setAccountSite(null)
    }
    catch (error) { setMessage(translateText(cleanError(error))) }
  }

  async function importByName(name, quiet = false) {
    if (!quiet) clearTimeout(startupSync.current)
    if (syncInProgress.current) {
      if (quiet) return
      throw new Error(t('An account sync is already in progress. Try again when it finishes.'))
    }
    syncInProgress.current = true
    setSyncing(true)
    if (!quiet) setMessage('')
    const username = name.trim().toLowerCase()
    try {
      const remembered = study.username === username || Object.hasOwn(study.profiles, '@' + username)
      const account = await window.study.profile(username).catch(error => {
        if (!remembered) throw error
        return null
      })
      setStudy(previous => trackAccount(previous, username, account))

      let syncMessage
      try {
        const { games } = await window.study.importGames(username)
        setStudy(previous => mergeGames(previous, games))
        syncMessage = games.length ? tn(games.length, 'Synced {n} game for {name}.', 'Synced {n} games for {name}.', { name: username })
          : t('No recent standard games found for {name}.', { name: username })
        if (!account?.publicStats) syncMessage += ' ' + t('Chess.com stats could not be refreshed.')
      } catch (error) {
        syncMessage = t('Account saved. Games could not be synced.') + ' ' + translateText(cleanError(error))
      }

      if (!quiet) {
        setShowImport(false)
        if (tab !== 'stats') navigate('games')
        setMessage(syncMessage)
      }
    } finally {
      syncInProgress.current = false
      setSyncing(false)
    }
  }

  async function runAnalysis(games, batch = false) {
    if (!games.length || running.current) return
    running.current = true
    stopping.current = false
    setMessage('')
    let completed = 0
    const errors = []
    try {
      for (const [index, game] of games.entries()) {
        if (stopping.current) break
        setJob({ id: game.id, index, total: games.length, batch })
        setProgress(null)
        try {
          const report = await window.study.analyze(game.pgn, game.color, study.settings.training.analysisDepth)
          completed += 1
          setStudy(previous => previous.games.some(item => item.id === game.id) ? {
            ...previous, reports: { ...previous.reports, [game.id]: report }
          } : previous)
        } catch (error) {
          errors.push(cleanError(error))
        }
      }
      if (errors.length) {
        setMessage(batch ? t('{done} analyzed, {failed} failed.', { done: completed, failed: errors.length }) + ' ' + translateText(errors[0]) : translateText(errors[0]))
      } else if (batch) {
        setMessage(tn(completed, '{n} game analyzed.', '{n} games analyzed.') + (stopping.current ? ' ' + t('Batch stopped.') : ''))
      }
    } finally {
      setProgress(null)
      setJob(null)
      running.current = false
    }
  }

  function trySample() {
    setStudy(previous => previous.games.some(game => game.id === sample.id) ? previous
      : { ...previous, games: [...previous.games, sample] })
    openGame(sample)
    if (!study.reports[sample.id]) void runAnalysis([sample])
  }

  function record(drill, solved) {
    setDrillId(drill.id)
    setStudy(previous => ({ ...previous, attempts: {
      ...previous.attempts, [drill.id]: schedule(previous.attempts[drill.id], solved)
    } }))
  }

  function nextDrill() {
    const next = queue.find(drill => drill.id !== activeDrill.id && (study.attempts[drill.id]?.dueAt || 0) <= Date.now())
      || queue.find(drill => drill.id !== activeDrill.id)
    if (next) setDrillId(next.id)
  }

  function completeLesson(id) {
    setStudy(previous => ({ ...previous, completed: { ...previous.completed, [id]: Date.now() } }))
  }

  function saveBeforeRestart() {
    const saved = window.study.saveStudyNow(JSON.stringify(study))
    setStorageError(!saved)
    return saved
  }

  function changeInterface(values) {
    setStudy(previous => ({ ...previous, settings: readSettings({ ...previous.settings, interface: { ...previous.settings.interface, ...values } }) }))
  }
  const shownMode = settings.interface.mode === 'system' ? (systemDark ? 'dark' : 'light') : settings.interface.mode

  return <Preferences.Provider value={settings}><div className="app-shell">
    <TitleBar menuOpen={menuOpen} toggleMenu={() => setMenuOpen(open => !open)} onPlay={() => navigate('play')}
      onSettings={() => navigate('settings')} query={query} searchRef={searchRef} language={settings.interface.language} mode={shownMode}
      onLanguage={language => changeInterface({ language })} onMode={() => changeInterface({ mode: shownMode === 'light' ? 'dark' : 'light' })}
      onQuery={text => { setMenuOpen(false); setQuery(text); if (text && (tab !== 'games' || gameId)) { setTab('games'); setGameId(null) } }} />
    <div className={'layout' + (menuOpen ? ' menu-open' : '')}>
    <aside className="sidebar" id="navigation-panel">
      <div className="sidebar-browse">
        <nav aria-label={t('Main navigation')}>{navigation.map(({ id, label }, index) =>
          <button key={id} className={tab === id ? 'nav active' : 'nav'} onClick={() => navigate(id)}
            title={t(label) + ' (Ctrl+' + (index + 1) + ')'}
            aria-label={t(label)} aria-current={tab === id ? 'page' : undefined}><NavIcon id={id} /><span>{t(label)}</span>
            {id === 'practice' && due > 0 && <span className="nav-count">{due}</span>}
          </button>
        )}</nav>
      </div>
      <AccountCard site="Chess.com" username={study.username} account={study.account} onOpen={() => setAccountSite('chesscom')}
        detail={tn(study.games.filter(game => game.timeClass !== 'sample').length, '{n} game', '{n} games')} />
      <AccountCard site="Lichess" username={study.lichess?.name} account={study.lichess?.profile} onOpen={() => setAccountSite('lichess')} />
      <div className="side-tools">
        <button className="side-tool" onClick={() => setShowImport(true)} disabled={!!job || syncing} title={t('Import games') + ' (Ctrl+I)'} aria-label={t('Import games')}><ArrowDownToLine size={18} /></button>
        <button className={'side-tool' + (tab === 'settings' ? ' active' : '')} onClick={() => navigate('settings')} title={t('Settings') + ' (Ctrl+,)'}
          aria-label={t('Settings')} aria-current={tab === 'settings' ? 'page' : undefined}><Gear size={18} /></button>
        {window.study?.updates && <UpdatesButton updates={window.study.updates} busy={syncing || !!job} saveBeforeRestart={saveBeforeRestart} />}
      </div>
    </aside>
    <main className="workspace" ref={workspace}>
      <div className="content">
        {(message || storageError) && <div className="notice" role="status">
          {storageError ? t('Progress could not be saved. Check free disk space and try again.') : message}
          {!storageError && <button className="icon-button" aria-label={t('Dismiss message')} onClick={() => setMessage('')}><X size={16} /></button>}
        </div>}
        {tab === 'analysis' && <AnalysisBoard session={analysisSession} setSession={setAnalysisSession}
          library={study.customGames || []} account={study.lichess} lichessBusy={lichessBusy} onSyncLichess={syncLichess}
          saveGame={game => setStudy(previous => ({ ...previous, customGames: [game, ...(previous.customGames || []).filter(item => item.pgn !== game.pgn)] }))} />}
        {tab === 'play' && <LocalPlay match={match} dispatch={dispatchMatch} flipped={boardFlipped} setFlipped={setBoardFlipped} />}
        {tab === 'home' && <Home games={activeGames} reports={study.reports} drills={drills} due={due} attempts={study.attempts} coach={coach}
          username={study.username} account={study.account} puzzles={study.puzzles} job={job} syncing={syncing}
          onImport={importByName} onAnalysis={() => navigate('analysis')} onSample={trySample} onGames={() => navigate('games')} onGame={openGame}
          onAnalyze={game => { openGame(game); void runAnalysis([game]) }} onManage={() => setAccountSite('chesscom')} onSync={() => syncAccount(study.username)}
          onPlay={minutes => { dispatchMatch({ type: 'new', minutes, now: Date.now() }); navigate('play') }}
          onPractice={() => navigate('practice')} onDrill={openDrill} onPuzzles={openPuzzles} />}
        {tab === 'games' && (currentGame
          ? <Review key={currentGame.id} game={currentGame} account={study.account} report={study.reports[currentGame.id] || currentGame.report}
            favorite={favorites.some(entry => entry.id === currentGame.id)} onFavorite={() => toggleFavoriteGame(currentGame)}
            onExport={() => exportFavorites([favorites.find(entry => entry.id === currentGame.id) || currentGame])}
            progress={job?.id === currentGame.id ? progress : null} busy={!!job}
            onBack={() => setGameId(null)} onAnalyze={() => runAnalysis([currentGame])}
            onPractice={ply => openDrill(currentGame.id + '#' + ply)} />
          : <Games games={study.games} reports={study.reports} username={study.username} favorites={favorites} onExport={exportFavorites} query={query} onClearQuery={() => setQuery('')}
            onGame={openGame} onImport={() => setShowImport(true)} onSample={trySample}
            job={job} progress={progress} onBatch={runAnalysis} onStop={() => {
              stopping.current = true
              setMessage(t('Stopping after the current game.'))
            }} />)}
        {tab === 'practice' && (!practiceScope
          ? <PracticeMenu games={study.games.slice(0, 25)} reports={study.reports} drills={allDrills} attempts={study.attempts} coach={coach}
            due={due} job={job} progress={progress} onAll={() => practiceGameById('all')} onMode={openCoachPractice} onOpen={practiceGameById}
            onAnalyze={game => { practiceGameById(game.id); void runAnalysis([game]) }} onImport={() => setShowImport(true)} onSample={trySample} />
          : activeDrill
            ? <Practice key={activeDrill.id} drill={activeDrill} attempts={study.attempts} game={practiceGame} mode={practiceMode}
              queue={queue} onSelect={setDrillId} onRecord={solved => record(activeDrill, solved)}
              onNext={nextDrill} onGame={() => openGame(activeDrill.game)} onBack={() => practiceGameById(null)} />
            : <PracticeWaiting game={practiceGame} report={practiceGame && study.reports[practiceGame.id]}
              progress={job?.id === practiceScope ? progress : null} analyzing={job?.id === practiceScope} busy={!!job}
              onAnalyze={() => practiceGame && runAnalysis([practiceGame])} onBack={() => practiceGameById(null)}
              onGame={() => practiceGame && openGame(practiceGame)} />)}
        {tab === 'puzzles' && (puzzleFilter
          ? <PuzzleSession key={study.username + JSON.stringify(puzzleFilter)} filter={puzzleFilter} record={study.puzzles} coach={coach}
            onRecord={recordPuzzleResult} onBack={() => puzzleFilter.kind === 'lesson' ? openLesson('openings', 'learn') : setPuzzleFilter(null)}
            onFinishLesson={() => { completeLesson(puzzleFilter.value); openLesson('openings', 'learn') }} />
          : <PuzzleHome record={study.puzzles} coach={coach} onStart={setPuzzleFilter} />)}
        {tab === 'openings' && <Openings key={study.username + trainingRoute} coach={coach} initialLesson={trainingRoute} complete={study.completed} onComplete={completeLesson} games={study.games} workspaceRef={workspace}
          onGame={openGame} onImport={() => setShowImport(true)}
          onPuzzles={() => openPuzzles({ kind: 'phase', value: 'opening' })} onLearningPuzzles={openPuzzles} />}
        {tab === 'endgames' && <Endgames key={study.username + trainingRoute} coach={coach} initialLesson={trainingRoute} complete={study.completed} onComplete={completeLesson}
          onPuzzles={value => openPuzzles({ kind: value === 'endgame' ? 'phase' : 'theme', value })} />}
        {tab === 'stats' && <PlayerStats study={study} coach={coach} drills={allDrills} busy={syncing || !!job}
          lichessBusy={lichessBusy} onConnect={() => setShowImport(true)} onSync={() => syncAccount(study.username)}
          onSyncLichess={() => syncLichess(study.lichess.name).catch(error => setMessage(t(error.message)))} onManage={setAccountSite} />}
        {tab === 'settings' && <Settings settings={settings} mode={shownMode} onChange={(section, values) => setStudy(previous => ({
          ...previous, settings: readSettings({ ...previous.settings, [section]: values })
        }))} />}
      </div>
      {job?.batch && tab !== 'games' && <div className="batch-float" role="status">
        <span className="spinner" /> {t('Analyzing game {index} of {total}', { index: job.index + 1, total: job.total })}
        <button className="button ghost" onClick={() => navigate('games')}>{t('View progress')}</button>
      </div>}
    </main>
    </div>
    {accountSite && <AccountDialog site={accountSite} onSite={setAccountSite} onClose={() => setAccountSite(null)}
      chessCom={{
        username: study.username, account: study.account, syncedAt: study.syncedAt, busy: syncing || !!job,
        games: study.games.filter(game => game.timeClass !== 'sample').length,
        analyzed: study.games.filter(game => game.timeClass !== 'sample' && study.reports[game.id]).length,
        others: Object.keys(study.profiles).map(key => key.slice(1)),
        onSync: () => syncAccount(study.username, true), onSwitch: name => syncAccount(name, true),
        onChange: () => { setAccountSite(null); setShowImport(true) }, onRemove: removeChessCom
      }}
      lichess={{ lichess: study.lichess, busy: lichessBusy, onSync: syncLichess, onRemove: removeLichess }} />}
    {showImport && <ImportDialog username={study.username} onImport={importByName} onAnalysis={() => { setShowImport(false); navigate('analysis') }} onClose={() => setShowImport(false)} />}
  </div></Preferences.Provider>
}

createRoot(document.getElementById('root')).render(<App />)
