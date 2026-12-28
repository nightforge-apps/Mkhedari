import React, { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, CalendarDays, Check, RefreshCw, ShieldCheck, Trash2, UserRound, UsersRound, X } from 'lucide-react'
import { Segmented } from './Overview.jsx'
import { t, tn } from './i18n.mjs'

const ratingNames = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', classical: 'Classical', daily: 'Daily', correspondence: 'Correspondence' }

export function timeAgo(time) {
  if (!time) return t('never')
  const minutes = Math.round((Date.now() - time) / 60000)
  if (minutes < 1) return t('just now')
  if (minutes < 60) return t('{n} min ago', { n: minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return tn(hours, '{n} hour ago', '{n} hours ago')
  const days = Math.round(hours / 24)
  return tn(days, '{n} day ago', '{n} days ago')
}

export function Avatar({ account, username, size = 34 }) {
  const name = account?.username || username || ''
  return account?.avatar
    ? <img className="avatar" src={account.avatar} alt="" style={{ width: size, height: size }} />
    : <span className="avatar placeholder" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name ? name[0].toUpperCase() : <UserRound size={size * 0.5} />}
    </span>
}

export const sites = [['chesscom', 'Chess.com'], ['lichess', 'Lichess']]

export function AccountCard({ site, username, account, detail, onOpen }) {
  const label = site + (username ? ': ' + (account?.username || username) : ' · ' + t('Connect account'))
  return <button type="button" className="account-card" onClick={onOpen} title={label} aria-label={label}>
    <Avatar account={account} username={username} />
    <span className="account-text">
      <strong>{username ? account?.username || username : site}</strong>
      <small>{username ? <><span className="local-dot" /> {site}{detail && ' · ' + detail}</> : t('Connect account')}</small>
    </span>
  </button>
}

function Hero({ site, username, account }) {
  return <div className="account-hero">
    <Avatar account={account} username={username} size={64} />
    <div>
      <strong>{account?.title && <span className="title-badge">{account.title}</span>}{account?.username || username}</strong>
      {account?.name && <span>{account.name}</span>}
      <small>{site}{account?.country ? ' · ' + account.country : ''}{account?.joined ? ' · ' + t('joined {year}', { year: new Date(account.joined * 1000).getFullYear() }) : ''}</small>
    </div>
  </div>
}

function Ratings({ ratings }) {
  const list = Object.entries(ratings || {}).filter(([kind]) => ratingNames[kind])
  return list.length > 0 && <div className="ratings">{list.map(([kind, rating]) =>
    <div key={kind}><strong>{rating}</strong><span>{t(ratingNames[kind])}</span></div>)}</div>
}

function ConfirmRemoval({ name, text, onCancel, onConfirm }) {
  return <div className="remove-account" role="alertdialog" aria-labelledby="remove-title" aria-describedby="remove-text">
    <h3 id="remove-title">{t('Remove {name}?', { name })}</h3>
    <p id="remove-text">{t(text)}</p>
    <div className="actions">
      <button type="button" className="button secondary" autoFocus onClick={onCancel}>{t('Cancel')}</button>
      <button type="button" className="button danger" onClick={onConfirm}><Trash2 size={16} /> {t('Remove account')}</button>
    </div>
  </div>
}

function ChessComAccount({ username, account, games, analyzed, syncedAt, others, busy, onSync, onSwitch, onChange, onRemove }) {
  const [removing, setRemoving] = useState(null)
  if (removing) return <ConfirmRemoval name={removing === username ? account?.username || username : removing} onCancel={() => setRemoving(null)}
    text={removing === username
      ? 'Its imported games, reports and practice results will be deleted from this computer. Favorites, puzzles and lessons stay. The account on Chess.com is not affected.'
      : 'Its imported games, reports, puzzles and lessons will be deleted from this computer. Favorites stay. The account on Chess.com is not affected.'}
    onConfirm={() => { onRemove(removing); setRemoving(null) }} />
  return <>
    {username ? <>
      <Hero site="Chess.com" username={username} account={account} />
      <Ratings ratings={account?.ratings} />
      <div className="account-facts">
        <div><UsersRound size={16} /> {tn(games, '{n} game tracked', '{n} games tracked')} · {t('{n} analyzed', { n: analyzed })}</div>
        <div><CalendarDays size={16} /> {t('Last synced {time}', { time: timeAgo(syncedAt) })}</div>
      </div>
      <div className="actions">
        <button type="button" className="button primary" onClick={onSync} disabled={busy}>
          {busy ? <span className="spinner" /> : <RefreshCw size={16} />} {t('Sync new games')}</button>
        <button type="button" className="button secondary" onClick={onChange} disabled={busy}><ArrowDownToLine size={16} /> {t('Track another account')}</button>
        <button type="button" className="button secondary remove-button" onClick={() => setRemoving(username)} disabled={busy}><Trash2 size={16} /> {t('Remove account')}</button>
      </div>
    </> : <>
      <p>{t('Connect your Chess.com username so the app can import and track your games.')}</p>
      <button type="button" className="button primary" onClick={onChange} disabled={busy}><Check size={16} /> {t('Connect account')}</button>
    </>}
    {others.length > 0 && <div className="other-accounts"><small>{t('Previously tracked')}</small>
      {others.map(name => <div key={name} className="other-account">
        <Avatar username={name} size={28} /><strong>{name}</strong>
        <button type="button" className="button ghost" onClick={() => onSwitch(name)} disabled={busy}>{t('Switch')}</button>
        <button type="button" className="icon-button" onClick={() => setRemoving(name)} disabled={busy} title={t('Remove account')} aria-label={t('Remove {name}', { name })}><Trash2 size={17} /></button>
      </div>)}
    </div>}
    <div className="fair-play">
      <strong><ShieldCheck size={16} /> {t('Fair play')}</strong>
      <p>{t('Mkhedari reads your public profile, stats, and finished games from Chess.com. Using engine help in a game you are playing breaks Chess.com’s Fair Play Policy.')}</p>
      <small>{t('Mkhedari is not affiliated with Chess.com.')}</small>
    </div>
  </>
}

function LichessAccount({ lichess, busy, onSync, onRemove }) {
  const [removing, setRemoving] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const sync = async username => {
    setError('')
    try { await onSync(username) } catch (failure) { setError(failure.message) }
  }
  if (removing && lichess) return <ConfirmRemoval name={lichess.name} onCancel={() => setRemoving(false)}
    text="Its ratings, stats and recent games will be deleted from this computer. The account on Lichess is not affected."
    onConfirm={() => { onRemove(); setRemoving(false) }} />
  return <>
    {lichess ? <>
      <Hero site="Lichess" username={lichess.name} account={lichess.profile} />
      <Ratings ratings={lichess.ratings} />
      <div className="account-facts"><div><CalendarDays size={16} /> {t('Last synced {time}', { time: timeAgo(lichess.syncedAt) })}</div></div>
      <div className="actions">
        <button type="button" className="button primary" onClick={() => sync(lichess.name)} disabled={busy}>
          {busy ? <span className="spinner" /> : <RefreshCw size={16} />} {t('Sync new games')}</button>
        <button type="button" className="button secondary remove-button" onClick={() => setRemoving(true)} disabled={busy}><Trash2 size={16} /> {t('Remove account')}</button>
      </div>
    </> : <form className="lichess-connect" onSubmit={event => { event.preventDefault(); void sync(name.trim()) }}>
      <p>{t('Connect your Lichess username to see your ratings, results and recent games.')}</p>
      <label htmlFor="lichess-name">{t('Lichess username')}</label>
      <input id="lichess-name" value={name} onChange={event => setName(event.target.value)} required pattern="[a-zA-Z0-9_\-]{2,30}" maxLength={30}
        spellCheck="false" autoComplete="off" disabled={busy} />
      <button type="submit" className="button primary" disabled={busy || !name.trim()}>{busy ? <span className="spinner" /> : <Check size={16} />} {t('Connect account')}</button>
    </form>}
    {error && <p className="error" role="alert">{t(error)}</p>}
  </>
}

export function AccountDialog({ site, onSite, chessCom, lichess, onClose }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  return <dialog ref={dialog} className="account-dialog" aria-labelledby="accounts-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="section-head"><h2 id="accounts-title">{t('Linked accounts')}</h2>
      <button className="icon-button" type="button" onClick={onClose} aria-label={t('Close')}><X size={21} /></button></div>
    <Segmented value={site} onChange={onSite} options={sites} label={t('Linked accounts')} />
    {site === 'lichess' ? <LichessAccount {...lichess} /> : <ChessComAccount {...chessCom} />}
  </dialog>
}
