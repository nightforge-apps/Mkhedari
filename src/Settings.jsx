import React, { useState } from 'react'
import { Check, RotateCcw, Volume2 } from 'lucide-react'
import { Board } from './Board.jsx'
import { PageTitle, Segmented } from './Overview.jsx'
import { playSound } from './preferences.jsx'
import { puzzleTracks } from './puzzle-data.mjs'
import { accentColor, accents, analysisDepths, boardThemes, defaults, levels, modes, palettes, pieceSets, timeControls } from './settings.mjs'
import { languages, t } from './i18n.mjs'

const previewFen = 'r3k3/2p5/8/1B6/8/8/8/4K3 b q - 1 2'
const previewAfter = 'r3k3/8/2p5/1B6/8/8/8/4K3 w q - 0 3'
const assets = import.meta.env.BASE_URL
const goalOptions = Object.fromEntries([['auto', 'Automatic'], ...Array.from({ length: 46 }, (_, i) => [String(i + 5), String(i + 5)])])

function Card({ title, text, onReset, children, className = '' }) {
  return <section className={'panel settings-card ' + className}>
    <div className="settings-card-head"><div><h2>{t(title)}</h2>{text && <p>{t(text)}</p>}</div>
      {onReset && <button className="button ghost" onClick={onReset}><RotateCcw size={14} /> {t('Reset')}</button>}</div>
    {children}
  </section>
}

function Row({ label, hint, children }) {
  return <div className="setting-row">
    <div className="setting-label"><span>{t(label)}</span>{hint && <small>{t(hint)}</small>}</div>
    <div className="setting-control">{children}</div>
  </div>
}

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={t(label)} className={'switch' + (checked ? ' on' : '')}
    onClick={() => onChange(!checked)}><span /></button>
}

function Select({ value, options, onChange, label }) {
  return <select className="setting-select" aria-label={t(label)} value={value} onChange={event => onChange(event.target.value)}>
    {Object.entries(options).map(([key, text]) => <option value={key} key={key}>{t(text)}</option>)}
  </select>
}

function Slider({ value, min, max, unit, onChange, label }) {
  return <span className="setting-range">
    <input type="range" aria-label={t(label)} aria-valuetext={value + unit} min={min} max={max} value={value} onChange={event => onChange(event.target.valueAsNumber)} />
    <output aria-hidden="true">{value}{unit}</output>
  </span>
}

const options = map => Object.entries(map).map(([id, text]) => [id, t(text)])
const analysisHints = {
  fast: 'A few seconds a game. Good for a quick look at many games.',
  normal: 'About 10 seconds a game on a fast computer. Catches most mistakes and brilliant moves.',
  deep: 'About half a minute a game on a fast computer. Searches much further and agrees most often with Chess.com.'
}

// The mock-up in each theme card uses that theme's own colours in the current mode.
function themeColors(palette, mode, pureBlack) {
  const { h, c } = palette
  const accent = accentColor({ accent: 'theme', palette: Object.keys(palettes).find(key => palettes[key] === palette) }, mode)
  const tone = (l, chroma = c) => `oklch(${l} ${chroma} ${h})`
  const color = `oklch(${accent.l} ${accent.c} ${accent.h})`
  return mode === 'light'
    ? { '--p-bg': tone(0.94, c * 0.8), '--p-panel': tone(0.995, c * 0.2), '--p-line': tone(0.3, c), '--p-soft': tone(0.62, c), '--p-track': tone(0.88, c), '--p-accent': color }
    : { '--p-bg': pureBlack ? '#000' : tone(0.15, c * 0.7), '--p-panel': tone(pureBlack ? 0.16 : 0.215), '--p-line': tone(0.94, c * 0.3), '--p-soft': tone(0.6, c),
      '--p-track': tone(0.3), '--p-accent': color }
}

function ThemeCard({ id, palette, active, mode, pureBlack, onSelect }) {
  return <button type="button" role="radio" aria-checked={active} className={'choice-card theme-card' + (active ? ' active' : '')} onClick={() => onSelect(id)}>
    <span className="theme-mock" style={themeColors(palette, mode, pureBlack)} aria-hidden="true">
      <span className="mock-side"><i /><i className="accent" /><i /></span>
      <span className="mock-main"><i className="title" /><i className="sub" /><span className="mock-player"><b /><span><em /></span></span></span>
    </span>
    <span className="choice-name">{t(palette.label)}{active && <Check size={16} />}</span>
  </button>
}

function swatchStyle(color) {
  const end = color.c ? `oklch(${Math.max(0.3, color.l - 0.1)} ${color.c} ${color.h + 28})` : `oklch(${color.l - 0.14} 0 0)`
  return { background: `linear-gradient(135deg, oklch(${color.l} ${color.c} ${color.h}), ${end})` }
}

function Swatches({ settings, mode, onChange }) {
  const swatch = id => {
    const color = accentColor({ ...settings, accent: id }, mode)
    return <button key={id} type="button" role="radio" aria-checked={settings.accent === id} title={t(accents[id].label)} aria-label={t(accents[id].label)}
      className={'swatch' + (settings.accent === id ? ' active' : '')} style={swatchStyle(color)} onClick={() => onChange(id)} />
  }
  const groups = [['theme'], ['coral', 'orange', 'lime', 'green', 'cyan', 'blue', 'violet', 'red'], ['white', 'gray']]
  return <div className="swatches" role="radiogroup" aria-label={t('Accent colour')}>
    {groups.map((group, index) => <React.Fragment key={index}>{index > 0 && <span className="swatch-divider" />}{group.map(swatch)}</React.Fragment>)}
  </div>
}

function BoardCard({ id, active, onSelect }) {
  return <button type="button" role="radio" aria-checked={active} className={'choice-card board-card' + (active ? ' active' : '')} onClick={() => onSelect(id)}>
    <span className="mini-board" data-board-theme={id} aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => <span key={index} className={"square " + ((index + Math.floor(index / 4)) % 2 ? "dark" : "light")} />)}
    </span>
    <span className="choice-name">{t(boardThemes[id])}{active && <Check size={16} />}</span>
  </button>
}

function PieceCard({ id, active, boardTheme, onSelect }) {
  return <button type="button" role="radio" aria-checked={active} className={'choice-card piece-card' + (active ? ' active' : '')} onClick={() => onSelect(id)}>
    <span className="piece-sample" data-board-theme={boardTheme} aria-hidden="true">
      {['wK', 'wN', 'bQ', 'bP'].map((piece, index) => <span key={piece} className={'square ' + (index % 2 ? 'dark' : 'light')}>
        <img src={`${assets}pieces/${id}/${piece}.svg`} alt="" draggable="false" /></span>)}
    </span>
    <span className="choice-name">{pieceSets[id]}{active && <Check size={16} />}</span>
  </button>
}

export function Settings({ settings, mode, onChange }) {
  const [tab, setTab] = useState('general')
  const [moved, setMoved] = useState(false)
  const set = (section, values) => onChange(section, { ...settings[section], ...values })
  const ui = settings.interface
  const training = settings.training

  return <>
    <PageTitle title={t('Settings')}>
      <Segmented value={tab} onChange={setTab} label={t('Settings sections')}
        options={[['general', t('General')], ['visual', t('Visual')], ['board', t('Board')]]} />
    </PageTitle>

    {tab === 'general' && <div className="settings-stack">
      <Card title="Language" text="Used for the interface, lessons and Stockfish’s explanations.">
        <Row label="Language"><Segmented value={ui.language} onChange={language => set('interface', { language })} label={t('Language')}
          options={Object.entries(languages)} /></Row>
      </Card>
      <Card title="Training" text="How puzzles and practice behave." onReset={() => onChange('training', defaults.training)}>
        <Row label="Daily puzzle goal" hint="Automatic sets 5 for new players and 10 for everyone else.">
          <Select label="Daily puzzle goal" value={training.dailyGoal == null ? 'auto' : String(training.dailyGoal)} options={goalOptions}
            onChange={value => set('training', { dailyGoal: value === 'auto' ? null : Number(value) })} /></Row>
        <Row label="Use puzzle timers" hint="Blitz and bullet puzzles count down."><Switch label="Use puzzle timers" checked={training.timer} onChange={timer => set('training', { timer })} /></Row>
        {training.timer && <>
          <Row label="Blitz timer"><Slider label="Blitz timer" value={training.blitzSeconds} min={puzzleTracks.blitz.clock.range[0]} max={puzzleTracks.blitz.clock.range[1]}
            unit={' ' + t('s')} onChange={blitzSeconds => set('training', { blitzSeconds })} /></Row>
          <Row label="Bullet timer"><Slider label="Bullet timer" value={training.bulletSeconds} min={puzzleTracks.bullet.clock.range[0]} max={puzzleTracks.bullet.clock.range[1]}
            unit={' ' + t('s')} onChange={bulletSeconds => set('training', { bulletSeconds })} /></Row>
        </>}
        <Row label="Advance after a solved puzzle"><Switch label="Advance after a solved puzzle" checked={training.autoAdvance} onChange={autoAdvance => set('training', { autoAdvance })} /></Row>
        <Row label="Allow hints"><Switch label="Allow hints" checked={training.hints} onChange={hints => set('training', { hints })} /></Row>
        <Row label="Analysis depth" hint={analysisHints[training.analysisDepth]}>
          <Segmented value={training.analysisDepth} onChange={analysisDepth => set('training', { analysisDepth })} label={t('Analysis depth')} options={options(analysisDepths)} /></Row>
        <Row label="Your level" hint="Automatic follows your Chess.com rating, or Lichess when Chess.com has none.">
          <Select label="Your level" value={training.level} options={levels} onChange={level => set('training', { level })} /></Row>
        <Row label="Main time control" hint="Automatic uses the time control you play most.">
          <Select label="Main time control" value={training.timeControl} options={timeControls} onChange={timeControl => set('training', { timeControl })} /></Row>
      </Card>
      <Card title="Sound" text="Short tones for moves, captures and puzzle results.">
        <Row label="Play sounds"><Switch label="Play sounds" checked={ui.sounds} onChange={sounds => set('interface', { sounds })} /></Row>
        <Row label="Volume"><Slider label="Volume" value={ui.volume} min={0} max={100} unit="%" onChange={volume => set('interface', { volume })} /></Row>
        <div className="card-actions"><button className="button secondary" disabled={!ui.sounds || !ui.volume} onClick={() => playSound('correct', ui)}>
          <Volume2 size={16} /> {t('Test sound')}</button></div>
      </Card>
    </div>}

    {tab === 'visual' && <div className="settings-stack">
      <Card title="Theme" text="Each theme has a dark and a light version. The previews show the current mode."
        onReset={() => set('interface', { mode: defaults.interface.mode, palette: defaults.interface.palette, pureBlack: false, accent: 'theme' })}>
        <Row label="Mode"><Segmented value={ui.mode} onChange={value => set('interface', { mode: value })} label={t('Mode')} options={options(modes)} /></Row>
        <div className="choice-grid themes" role="radiogroup" aria-label={t('Theme')}>{Object.entries(palettes).map(([id, palette]) =>
          <ThemeCard key={id} id={id} palette={palette} mode={mode} pureBlack={ui.pureBlack} active={ui.palette === id} onSelect={palette => set('interface', { palette })} />)}</div>
        <Row label="Pure black background" hint="True black in dark mode. Suits OLED screens.">
          <Switch label="Pure black background" checked={ui.pureBlack} onChange={pureBlack => set('interface', { pureBlack })} /></Row>
      </Card>
      <Card title="Accent colour" text="Used for buttons, progress bars, and highlighted items.">
        <div className="setting-subhead">{t('Colours')}</div>
        <Swatches settings={ui} mode={mode} onChange={accent => set('interface', { accent })} />
      </Card>
      <Card title="Layout" onReset={() => set('interface', { scale: 100, compact: false, reduceMotion: false })}>
        <Row label="UI scale"><Slider label="UI scale" value={ui.scale} min={90} max={125} unit="%" onChange={scale => set('interface', { scale })} /></Row>
        <Row label="Compact sidebar" hint="Show only icons in the sidebar."><Switch label="Compact sidebar" checked={ui.compact} onChange={compact => set('interface', { compact })} /></Row>
        <Row label="Reduce motion" hint="Fewer animations. Windows’ own setting is always respected.">
          <Switch label="Reduce motion" checked={ui.reduceMotion} onChange={reduceMotion => set('interface', { reduceMotion })} /></Row>
      </Card>
    </div>}

    {tab === 'board' && <div className="settings-board">
      <div className="settings-stack">
        <Card title="Board style" onReset={() => set('board', { theme: defaults.board.theme })}>
          <div className="choice-grid boards" role="radiogroup" aria-label={t('Board colors')}>{Object.keys(boardThemes).map(id =>
            <BoardCard key={id} id={id} active={settings.board.theme === id} onSelect={theme => set('board', { theme })} />)}</div>
        </Card>
        <Card title="Pieces" onReset={() => onChange('pieces', defaults.pieces)}>
          <div className="choice-grid piece-sets" role="radiogroup" aria-label={t('Piece set')}>{Object.keys(pieceSets).map(id =>
            <PieceCard key={id} id={id} boardTheme={settings.board.theme} active={settings.pieces.set === id} onSelect={set => onChange('pieces', { set })} />)}</div>
        </Card>
        <Card title="Board options" onReset={() => onChange('board', { ...defaults.board, theme: settings.board.theme })}>
          <Row label="Coordinates"><Segmented value={settings.board.coordinates} label={t('Coordinates')} onChange={coordinates => set('board', { coordinates })}
            options={options({ inside: 'Inside', outside: 'Outside', off: 'Off' })} /></Row>
          <Row label="Highlight last move"><Switch label="Highlight last move" checked={settings.board.lastMove} onChange={lastMove => set('board', { lastMove })} /></Row>
          <Row label="Show legal-move dots"><Switch label="Show legal-move dots" checked={settings.board.legalDots} onChange={legalDots => set('board', { legalDots })} /></Row>
          <Row label="Show board arrows and hint markers"><Switch label="Show board arrows and hint markers" checked={settings.board.arrows} onChange={arrows => set('board', { arrows })} /></Row>
          <Row label="Piece animation"><Segmented value={settings.board.animation} label={t('Piece animation')} onChange={animation => set('board', { animation })}
            options={options({ off: 'Off', fast: 'Fast', normal: 'Normal', slow: 'Slow' })} /></Row>
          <Row label="Puzzle orientation"><Segmented value={settings.board.orientation} label={t('Puzzle orientation')} onChange={orientation => set('board', { orientation })}
            options={options({ turn: 'Side to move', white: 'Always White' })} /></Row>
        </Card>
      </div>
      <section className="panel settings-card settings-preview">
        <div className="settings-card-head"><div><h2>{t('Board preview')}</h2></div></div>
        <Board key={'preview' + moved} fen={moved ? previewAfter : previewFen} last={moved ? ['c7', 'c6'] : ['f1', 'b5']}
          highlights={moved ? [] : ['c7']} arrows={moved ? [] : [{ from: 'c7', to: 'c6', color: 'var(--board-hint)' }]}
          orientation={settings.board.orientation === 'white' ? 'w' : 'b'} label="Settings preview chessboard"
          onMove={moved ? undefined : move => { if (move.lan === 'c7c6') setMoved(true) }} />
        <div className="card-actions"><button className="button secondary" onClick={() => setMoved(!moved)}>{t(moved ? 'Reset preview' : 'Preview move')}</button></div>
      </section>
    </div>}
  </>
}
