import React, { useEffect, useRef } from 'react'
import { ArrowDownToLine, CalendarDays, Check, RefreshCw, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react'
import { t, tn } from './i18n.mjs'

const ratingNames = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' }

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

export function AccountCard({ username, account, gameCount, onOpen }) {
  return <button className="account-card" onClick={onOpen} title={username ? t('Tracked account: {name}', { name: username }) : t('Connect a Chess.com account')}>
    <Avatar account={account} username={username} />
    <span className="account-text">
      {username ? <>
        <strong>{account?.username || username}</strong>
        <small><span className="local-dot" /> {tn(gameCount, 'Tracking {n} game', 'Tracking {n} games')}</small>
      </> : <>
        <strong>{t('No account')}</strong>
        <small>{t('Connect Chess.com')}</small>
      </>}
    </span>
  </button>
}

export function AccountDialog({ username, account, games, analyzed, syncedAt, others, busy, onSync, onSwitch, onChange, onClose }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  const ratings = Object.entries(account?.ratings || {})
  return <dialog ref={dialog} className="account-dialog" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="section-head"><h2>{t('Tracked account')}</h2>
      <button className="icon-button" type="button" onClick={onClose} aria-label={t('Close')}><X size={21} /></button></div>
    {username ? <>
      <div className="account-hero">
        <Avatar account={account} username={username} size={64} />
        <div>
          <strong>{account?.title && <span className="title-badge">{account.title}</span>}{account?.username || username}</strong>
          {account?.name && <span>{account.name}</span>}
          <small>Chess.com{account?.country ? ' · ' + account.country : ''}{account?.joined ? ' · ' + t('joined {year}', { year: new Date(account.joined * 1000).getFullYear() }) : ''}</small>
        </div>
      </div>
      {ratings.length > 0 && <div className="ratings">{ratings.map(([kind, rating]) =>
        <div key={kind}><strong>{rating}</strong><span>{t(ratingNames[kind])}</span></div>)}</div>}
      <div className="account-facts">
        <div><UsersRound size={16} /> {tn(games, '{n} game tracked', '{n} games tracked')} · {t('{n} analyzed', { n: analyzed })}</div>
        <div><CalendarDays size={16} /> {t('Last synced {time}', { time: timeAgo(syncedAt) })}</div>
      </div>
      <div className="actions">
        <button className="button primary" onClick={onSync} disabled={busy}>
          {busy ? <span className="spinner" /> : <RefreshCw size={16} />} {t('Sync new games')}</button>
        <button className="button secondary" onClick={onChange} disabled={busy}><ArrowDownToLine size={16} /> {t('Track another account')}</button>
      </div>
      {others.length > 0 && <div className="other-accounts"><small>{t('Previously tracked')}</small>
        {others.map(name => <button key={name} className="game-row" onClick={() => onSwitch(name)} disabled={busy}>
          <Avatar username={name} size={28} /><span className="game-detail"><strong>{name}</strong></span>
          <span className="button ghost">{t('Switch')}</span></button>)}
      </div>}
    </> : null}
    <div className="fair-play">
      <strong><ShieldCheck size={16} /> {t('Fair play')}</strong>
      <p>{t('Mkhedari reads your public profile, stats, and finished games from Chess.com. Using engine help in a game you are playing breaks Chess.com’s Fair Play Policy.')}</p>
      <small>{t('Mkhedari is not affiliated with Chess.com.')}</small>
    </div>
    {username ? null : <>
      <p>{t('Connect your Chess.com username so the app can import and track your games.')}</p>
      <button className="button primary" onClick={onChange}><Check size={16} /> {t('Connect account')}</button>
    </>}
  </dialog>
}
