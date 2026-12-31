import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronRight, RotateCcw } from 'lucide-react'
import { siteNames } from './accounts.mjs'
import { t, tn } from './i18n.mjs'
import { bundleById, bundleProgress, bundles, currentBundle, lessonsById, nextStep, pickStepPuzzle, sections, seenPuzzles, stepProgress, testPass, testSize } from './improve.mjs'
import { NavIcon } from './nav-icons.jsx'
import { modeName, PageTitle } from './Overview.jsx'
import { PuzzleSession } from './Puzzles.jsx'
import puzzles from './puzzles.json'
import { lessonPuzzles } from './starter.mjs'
import { GuidedLesson, yourMoves } from './Study.jsx'

const rangeOf = bundle => bundle.from + '–' + bundle.to
const sourceText = ({ site, mode, rating, level }) => siteNames[site] + ' · ' + modeName(mode) + ' ' + rating + (site === 'lichess' ? ' (≈ ' + level + ')' : '')

function Progress({ share, children }) {
  return <div className="step-progress"><div className="progress-track"><div style={{ width: share * 100 + '%' }} /></div><small>{children}</small></div>
}

function stepMeta(step, state, improve) {
  if (step.kind === 'learn') return tn(state.total, '{done} of {n} lesson', '{done} of {n} lessons', { done: state.count })
  if (step.kind === 'puzzles') return t('{done} of {total} solved', { done: state.count, total: state.total })
  if (step.kind === 'test') {
    const best = improve.steps[step.id]?.best
    return best == null ? t('{n} puzzles, {pass} right to pass', { n: testSize, pass: testPass }) : t('Best result: {n} of {total}', { n: best, total: testSize })
  }
  const lesson = lessonsById[step.id]
  return tn(yourMoves(lesson), '{n} move', '{n} moves') + ' · ' + t(lesson.white ? 'as White' : 'as Black')
}

// The main page's card: the bundle for your level, or the last one you worked on while no rating is known.
export function PlanCard({ level, completed, improve, onOpen, onBrowse }) {
  const { bundle, recommended } = currentBundle(level, completed, improve)
  if (!bundle) return <section className="panel plan-card empty-plan">
    <NavIcon id="improve" />
    <div className="plan-copy"><h2>{t('Training bundles from 100 to 2200')}</h2>
      <p>{t('Connect Chess.com or Lichess and the right one will be recommended here, or choose one yourself.')}</p></div>
    <button className="button secondary large" onClick={onBrowse}>{t('Choose a bundle')}</button>
  </section>
  const progress = bundleProgress(bundle, completed, improve)
  const next = nextStep(bundle, completed, improve)
  return <section className="panel plan-card">
    <strong className="plan-range">{rangeOf(bundle)}</strong>
    <div className="plan-copy">
      <span className="eyebrow">{t(recommended ? 'Recommended for your level' : 'Your current bundle')}</span>
      <h2>{t(bundle.name)}</h2>
      <p>{level?.sources.length ? level.sources.map(sourceText).join(', ') : t(bundle.text)}</p>
      <Progress share={progress.share}>{tn(progress.total, '{done} of {n} step', '{done} of {n} steps', { done: progress.done })}{next && ' · ' + t('Next: {step}', { step: t(next.name) })}</Progress>
    </div>
    <div className="plan-actions">
      <button className="button secondary large" onClick={() => onOpen(bundle.id, next?.id)}>{t(progress.share > 0 ? 'Continue' : 'Start')} <ArrowRight size={17} /></button>
      <button className="text-button" onClick={onBrowse}>{t('All bundles')}</button>
    </div>
  </section>
}

function LevelPanel({ level, names, onConnect }) {
  const missing = Object.keys(siteNames).filter(site => !names[site])
  const connected = missing.length < 2
  return <section className="panel level-panel">
    {level && <div className="level-figure"><strong>{level.rating}</strong><span>{t('Your level')}</span></div>}
    <div className="plan-copy">
      {level?.sources.length ? <>
        <ul>{level.sources.map(source => <li key={source.site}>{sourceText(source)}</li>)}</ul>
        <p>{t(level.sources.some(source => source.site === 'lichess')
          ? 'Based on the time control you play most on each site. Lichess ratings run higher, so they are converted to the Chess.com scale first.'
          : 'Based on the time control you play most.')}</p>
      </> : <p>{t(level ? 'Based on the level chosen in Settings. Your ratings will replace it once you have them.'
        : connected ? 'Your accounts have no settled rating yet. Pick the range that fits you.'
        : 'Connect Chess.com or Lichess to get a recommendation from your ratings, or pick the range that fits you.')}</p>}
    </div>
    {missing.length > 0 && <div className="level-connect">{missing.map(site =>
      <button key={site} className="button secondary" onClick={() => onConnect(site)}>{t('Connect {site}', { site: siteNames[site] })}</button>)}</div>}
  </section>
}

function BundleList({ level, names, completed, improve, onOpen, onConnect }) {
  const current = currentBundle(level, completed, improve)
  return <>
    <PageTitle title={t('Improve')} subtitle={t('Seven training bundles, each with puzzles, openings, middlegames, endgames and a final test.')} />
    <LevelPanel level={level} names={names} onConnect={onConnect} />
    <ol className="bundle-list">{bundles.map(bundle => {
      const progress = bundleProgress(bundle, completed, improve)
      const active = bundle === current.bundle
      return <li key={bundle.id}><button className={'panel bundle-row' + (active ? ' active' : '') + (progress.complete ? ' complete' : '')} onClick={() => onOpen(bundle.id)}>
        <strong className="plan-range">{rangeOf(bundle)}</strong>
        <span className="bundle-copy"><strong>{t(bundle.name)}</strong><span>{t(bundle.text)}</span></span>
        <span className="bundle-state">
          {progress.complete ? <span className="chip clean"><Check size={13} /> {t('Completed')}</span>
            : active && <span className="chip">{t(current.recommended ? 'Recommended' : 'In progress')}</span>}
          <Progress share={progress.share}>{tn(progress.total, '{done} of {n} step', '{done} of {n} steps', { done: progress.done })}</Progress>
        </span>
        <ChevronRight size={18} />
      </button></li>
    })}</ol>
  </>
}

function BundlePage({ bundle, completed, improve, onStep, onBack }) {
  const progress = bundleProgress(bundle, completed, improve)
  const next = nextStep(bundle, completed, improve)
  const following = bundles[bundles.indexOf(bundle) + 1]
  return <>
    <button className="button ghost back" onClick={() => onBack(null)}><ArrowLeft size={16} /> {t('All bundles')}</button>
    <PageTitle title={rangeOf(bundle) + ' · ' + t(bundle.name)} subtitle={t(bundle.text)} />
    <section className="panel bundle-next">
      <div className="plan-copy"><h2>{next ? t('Next: {step}', { step: t(next.name) }) : t('Bundle completed')}</h2>
        <Progress share={progress.share}>{tn(progress.total, '{done} of {n} step', '{done} of {n} steps', { done: progress.done })}</Progress></div>
      {next ? <button className="button primary large" onClick={() => onStep(next)}>{t(progress.share > 0 ? 'Continue' : 'Start')} <ArrowRight size={17} /></button>
        : following && <button className="button primary large" onClick={() => onBack(following.id)}>{t('Go to {range}', { range: rangeOf(following) })} <ArrowRight size={17} /></button>}
    </section>
    <div className="bundle-sections">
      {Object.entries(sections).map(([id, section]) => {
        const steps = bundle.steps.filter(step => step.section === id)
        return steps.length > 0 && <section className="panel bundle-section" key={id}>
          <h2 className="card-label"><NavIcon id={section.icon} /> {t(section.label)}</h2>
          {steps.map(step => {
            const state = stepProgress(step, completed, improve)
            return <button key={step.id} className={'step-row' + (state.done ? ' done' : '')} onClick={() => onStep(step)}>
              <span className="step-mark" style={{ '--share': state.count / state.total }}>{state.done && <Check size={14} aria-label={t('Completed')} />}</span>
              <span className="step-copy"><strong>{t(step.name)}</strong><small>{stepMeta(step, state, improve)}</small></span>
              <ChevronRight size={16} />
            </button>
          })}
        </section>
      })}
      <section className="panel bundle-section bundle-habits">
        <h2 className="card-label"><NavIcon id="games" /> {t('In your own games')}</h2>
        <ul>{bundle.habits.map(habit => <li key={habit}>{t(habit)}</li>)}</ul>
      </section>
    </div>
  </>
}

function TestResult({ score, bundle, onRetry, onBack }) {
  const passed = score >= testPass
  const following = bundles[bundles.indexOf(bundle) + 1]
  return <section className="panel test-result">
    <strong className="card-figure">{t('{n} of {total}', { n: score, total: testSize })}</strong>
    <h2>{t(passed ? 'Test passed' : 'Not yet')}</h2>
    <p>{passed ? t('You solve puzzles at the top of this range.') : t('You need {pass} right. Go over the sets you found hardest, then try again with new puzzles.', { pass: testPass })}</p>
    <div className="actions">
      {!passed && <button className="button primary" onClick={onRetry}><RotateCcw size={16} /> {t('Try again')}</button>}
      <button className={'button ' + (passed ? 'primary' : 'secondary')} onClick={() => onBack(bundle.id)}>{t('Back to the bundle')}</button>
      {passed && following && <button className="button secondary" onClick={() => onBack(following.id)}>{t('Go to {range}', { range: rangeOf(following) })}</button>}
    </div>
  </section>
}

// One puzzle set or test. A finished set can be played again without touching its saved progress.
function StepPuzzles({ step, bundle, improve, record, coach, backLabel, onRecord, onSolved, onTest, onBack, onRetry }) {
  const saved = improve.steps[step.id]?.solved || []
  const [replay] = useState(() => step.kind === 'puzzles' && saved.length >= step.count)
  const [results, setResults] = useState([])
  const [ended, setEnded] = useState(false)
  const test = step.kind === 'test'
  const here = results.filter(result => result.won).map(result => result.id)
  const solved = test || replay ? here : saved
  const finished = test ? results.length >= testSize : solved.length >= step.count

  if (ended) return <><button className="button ghost back" onClick={() => onBack(bundle.id)}><ArrowLeft size={16} /> {backLabel}</button>
    <PageTitle title={t(step.name)} /><TestResult score={here.length} bundle={bundle} onRetry={onRetry} onBack={onBack} /></>
  return <PuzzleSession record={record} coach={coach} onRecord={onRecord} onBack={() => onBack(bundle.id)} backLabel={backLabel} set={{
    title: t(step.name), test, finished, finishLabel: t(test ? 'See the result' : 'Finish the set'),
    subtitle: test ? t('Puzzle {n} of {total}', { n: Math.min(testSize, results.length + (finished ? 0 : 1)), total: testSize }) + ' · ' + t('{n} right', { n: here.length })
      : t('{done} of {total} solved', { done: Math.min(solved.length, step.count), total: step.count }),
    pick: exclude => pickStepPuzzle(puzzles, step, { solved, exclude, seen: seenPuzzles(record), position: test ? results.length : solved.length }),
    onResult(puzzle, won) {
      const next = [...results, { id: puzzle[0], won }]
      setResults(next)
      if (test && next.length === testSize) onTest(step, next.filter(result => result.won).length)
      else if (!test && !replay && won) onSolved(step, puzzle[0])
    },
    onFinish: () => test ? setEnded(true) : onBack(bundle.id)
  }} />
}

export function Improve({ level, names, completed, improve, record, coach, initial, workspaceRef, onConnect, onStart, onComplete, onRecord, onSolved, onTest }) {
  const [route, setRoute] = useState(() => {
    const [id, stepId] = initial?.split('/') || []
    const bundle = bundleById(id)
    const step = bundle?.steps.find(step => step.id === stepId)
    return step ? routeTo(bundle, step) : { bundle: bundle?.id ?? null }
  })
  const bundle = bundleById(route.bundle)
  const step = bundle?.steps.find(step => step.id === route.step)

  function routeTo(bundle, step) {
    return { bundle: bundle.id, step: step.id, run: Date.now(), lesson: step.lessons && (step.lessons.find(id => !completed[id]) || step.lessons[0]) }
  }
  useEffect(() => { workspaceRef?.current?.scrollTo({ top: 0 }) }, [workspaceRef, route])
  useEffect(() => { if (route.step) onStart(route.bundle) }, [route.bundle, route.step])

  const openBundle = id => setRoute({ bundle: id })
  if (!bundle) return <BundleList level={level} names={names} completed={completed} improve={improve} onOpen={openBundle} onConnect={onConnect} />
  const openStep = next => setRoute(routeTo(bundle, next))
  if (!step) return <BundlePage key={bundle.id} bundle={bundle} completed={completed} improve={improve} onStep={openStep} onBack={openBundle} />

  const backLabel = rangeOf(bundle) + ' · ' + t(bundle.name)
  const onBack = () => openBundle(bundle.id)
  if (step.kind === 'lesson') {
    const next = nextStep(bundle, { ...completed, [step.id]: 1 }, improve)
    return <GuidedLesson key={step.id + route.run} lesson={lessonsById[step.id]} backLabel={backLabel} onBack={onBack} onComplete={clean => onComplete(step.id, clean)}
      onNext={next ? () => openStep(next) : undefined} nextLabel={next && t('Next: {step}', { step: t(next.name) })} />
  }
  if (step.kind === 'learn') {
    const lesson = lessonsById[route.lesson]
    const following = step.lessons[step.lessons.indexOf(lesson.id) + 1]
    if (route.practice) return <PuzzleSession key={lesson.id} filter={lessonPuzzles(lesson)} record={record} coach={coach} onRecord={onRecord} backLabel={backLabel} onBack={onBack}
      onFinishLesson={() => { onComplete(lesson.id); setRoute(following ? { ...route, lesson: following, practice: false } : { bundle: bundle.id }) }} />
    return <GuidedLesson key={lesson.id} lesson={lesson} backLabel={backLabel} onBack={onBack} onPractice={() => setRoute({ ...route, practice: true })} />
  }
  return <StepPuzzles key={step.id + route.run} step={step} bundle={bundle} improve={improve} record={record} coach={coach} backLabel={backLabel}
    onRecord={onRecord} onSolved={onSolved} onTest={onTest} onBack={openBundle} onRetry={() => openStep(step)} />
}
