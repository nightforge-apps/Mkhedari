import React from 'react'
import { CalendarDays, ChevronRight, Rocket, Star, Timer, Zap } from 'lucide-react'
import { timeAgo } from './Account.jsx'
import { gameInfo } from './game-report.mjs'
import { t, tn } from './i18n.mjs'
import { gameMode, outcomeName, siteName } from './Overview.jsx'

const modeIcons = { rapid: Timer, blitz: Zap, bullet: Rocket, daily: CalendarDays }

export function formatName(game, info = gameInfo(game)) {
  const { timeControl } = info
  return [gameMode(game), timeControl?.label || (timeControl?.days && tn(timeControl.days, '{n} day', '{n} days'))].filter(Boolean).join(' · ')
}

export function GameTable({ games, reports, favorites, onGame }) {
  return <div className="game-table">
    <div className="game-table-head" aria-hidden="true"><span>{t('Result')}</span><span>{t('Opponent')}</span><span>{t('Format')}</span><span>{t('Played')}</span><span>{t('Accuracy')}</span></div>
    {games.map(game => {
      const info = gameInfo(game)
      const report = reports[game.id] || game.report
      const accuracy = report?.accuracy?.[game.color]
      const Icon = modeIcons[game.timeClass] || Timer
      return <button key={game.id} type="button" className="game-row" onClick={() => onGame(game)}>
        <span className={'result-word ' + game.outcome.toLowerCase()}>{outcomeName(game.outcome)}</span>
        <span className="game-opponent"><span>{game.timeClass === 'sample' ? <strong>{t(game.opponent)}</strong> : <><strong>{game.opponent}</strong>{info.opponent.rating && <small>({info.opponent.rating})</small>}</>}
          {favorites?.has(game.id) && <Star className="favorite-mark" size={14} fill="currentColor" aria-label={t('Favorite')} />}</span>
          <small>{game.opening?.name || t('Unclassified opening')}</small></span>
        <span className="game-format"><Icon size={18} aria-hidden="true" /><span>{formatName(game, info)}{siteName(game) && <small>{siteName(game)}</small>}</span></span>
        <span className="game-played">{game.endTime ? timeAgo(game.endTime * 1000) : '—'}</span>
        <span className="game-accuracy">{accuracy != null ? <strong className={accuracy >= 80 ? 'high' : accuracy >= 60 ? 'mid' : 'low'}>{accuracy}%</strong> : t('Review')} <ChevronRight size={16} /></span>
      </button>
    })}
  </div>
}
