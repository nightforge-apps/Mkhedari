import React, { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Crosshair, Download, History, Play, Search, ShieldCheck, X } from 'lucide-react'
import { GameTable } from './GameTable.jsx'
import { t, tn, translateText } from './i18n.mjs'

export const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)
export const colorName = color => t(color === 'w' ? 'White' : 'Black')
export const modeName = mode => t(capitalize(mode))
export const outcomeName = outcome => t(outcome)
export const versus = game => game.timeClass === 'sample' ? t(game.opponent) : t('vs. {name}', { name: game.opponent })

export function PageTitle({ title, subtitle, children }) {
  return <header className="page-title"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children}</header>
}

export function Segmented({ value, options, onChange, label }) {
  return <div className="segmented" role="radiogroup" aria-label={label}>{options.map(([id, text]) =>
    <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'active' : ''} onClick={() => onChange(id)}>{text}</button>)}</div>
}

export function Empty({ icon: Icon, title, text, action, onAction, children }) {
  return <div className="panel empty"><span className="stat-icon"><Icon size={23} /></span><h2>{title}</h2><p>{text}</p>
    <div className="actions"><button className="button primary" onClick={onAction}>{action}</button>{children}</div></div>
}

export function ImportDialog({ username, onImport, onAnalysis, onClose }) {
  const [name, setName] = useState(username)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await onImport(name) }
    catch (failure) {
      setError(translateText(failure.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')))
      setBusy(false)
    }
  }

  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={submit}>
      <div className="section-head"><div className="stat-icon"><ArrowDownToLine size={20} /></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label={t('Close')} disabled={busy}><X size={21} /></button>
      </div>
      <button type="button" className="button secondary" disabled={busy} onClick={onAnalysis}>{t('PGN and Lichess')}</button>
      <h2>{t('Import from Chess.com')}</h2>
      <p>{t('Enter your public username to save the account, load its stats, and import up to 25 recent finished games.')}</p>
      <label htmlFor="username">{t('Chess.com username')}</label>
      <input id="username" autoFocus value={name} onChange={event => setName(event.target.value)} required
        spellCheck="false" autoComplete="off" maxLength={30} placeholder={t('Your username')} />
      {error && <p className="error" role="alert">{error}</p>}
      <p className="fair-note"><ShieldCheck size={14} /> {t('Mkhedari reads your public profile, stats, and finished games without signing in.')}</p>
      <button className="button primary" type="submit" disabled={busy || !name.trim()}>
        {busy ? <><span className="spinner" /> {t('Importing…')}</> : <>{t('Import games')}</>}
      </button>
    </form>
  </dialog>
}

export function Games({ games, reports, username, favorites = [], query = '', onClearQuery, onGame, onImport, onSample, onExport, job, progress, onBatch, onStop }) {
  const [filter, setFilter] = useState('all')
  const pending = games.filter(game => !reports[game.id] && game.timeClass !== 'sample')
  const search = query.trim().toLocaleLowerCase()
  const matches = game => !search || [versus(game), game.opponent, game.opening?.name, game.opening?.eco, modeName(game.timeClass), outcomeName(game.outcome)]
    .some(text => text?.toLocaleLowerCase().includes(search))
  const starred = new Set(favorites.map(game => game.id))
  const source = filter === 'favorites' ? favorites : games
  const filtered = source.filter(game => (filter === 'all' || filter === 'favorites' || (filter === 'reviewed' ? reports[game.id] : !reports[game.id])) && matches(game))
  return <>
    <PageTitle title={t('Your games')} subtitle={username ? t('Finished games imported for {name}', { name: username }) : t('Analyze finished games and find positions to practice.')}>
      <div className="actions">
        <button className="button secondary" disabled={!!job} onClick={onImport}><ArrowDownToLine size={16} /> {t('Import games')}</button>
        {pending.length > 0 && <button className="button primary" disabled={!!job} onClick={() => onBatch(pending, true)}>
          <Crosshair size={17} /> {tn(pending.length, 'Analyze {n} game', 'Analyze {n} games')}
        </button>}
      </div>
    </PageTitle>
    {!!job?.batch && <div className="panel batch-panel" role="status"><div><strong>{t('Analyzing game {index} of {total}', { index: job.index + 1, total: job.total })}</strong>
      <small>{t(progress?.stage || 'Starting Stockfish')}{progress && ' · ' + progress.done + '/' + progress.total}</small></div>
      <button className="button secondary" onClick={onStop}>{t('Stop after this game')}</button></div>}
    {games.length || favorites.length ? <section className="panel section-panel">
      <div className="games-toolbar">
        <Segmented value={filter} onChange={setFilter} label={t('Filter games')}
          options={[['all', t('All games')], ['pending', t('To analyze')], ['reviewed', t('Analyzed')], ['favorites', t('Favorites') + (favorites.length ? ' ' + favorites.length : '')]]} />
        {filter === 'favorites' && favorites.length > 0 && <button className="button ghost" onClick={() => onExport(favorites)}><Download size={16} /> {t('Save all as PGN')}</button>}
        {search && <button className="search-chip" onClick={onClearQuery}><Search size={13} /> {query} <X size={13} aria-label={t('Clear search')} /></button>}
      </div>
      {filtered.length ? <GameTable games={filtered} reports={reports} favorites={starred} onGame={onGame} />
        : <p className="no-results">{t(filter === 'favorites' && !favorites.length ? 'No favorites yet. Open a game and choose Add to favorites to keep it here for good.' : 'No matching games. Change the filter or search again.')}</p>}
    </section> : <Empty icon={History} title={t('No games here yet')} text={t('Fetch your recent games with your Chess.com username.')}
      action={t('Import games')} onAction={onImport}><button className="button ghost" onClick={onSample}><Play size={15} /> {t('Try a sample')}</button></Empty>}
  </>
}
