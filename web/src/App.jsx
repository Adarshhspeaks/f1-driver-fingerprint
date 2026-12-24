import { useCallback, useEffect, useState } from 'react'
import Navbar from './Navbar.jsx'
import Hero from './Hero.jsx'
import RoundPicker from './RoundPicker.jsx'
import TimingTower from './TimingTower.jsx'
import Track from './Track.jsx'
import Hud from './Hud.jsx'
import ReplayControls from './ReplayControls.jsx'
import Chart from './Chart.jsx'
import SpeedDeltaChart from './SpeedDeltaChart.jsx'
import Verdict from './Verdict.jsx'
import YouVsAi from './YouVsAi.jsx'
import ModelReport from './ModelReport.jsx'
import HowItWorks from './HowItWorks.jsx'
import Skeleton from './Skeleton.jsx'
import { CODES, get } from './drivers.js'

const VALID_VIEWS = new Set(['home', 'replay', 'telemetry', 'you-vs-ai', 'model'])

function readHashView() {
  const raw = (window.location.hash || '').replace(/^#/, '').toLowerCase()
  return VALID_VIEWS.has(raw) ? raw : 'home'
}

export default function App() {
  const [view, setView] = useState(readHashView)
  const [races, setRaces] = useState([])
  const [race, setRace] = useState('')
  const [info, setInfo] = useState(null)
  const [pick, setPick] = useState({ VER: 0, PER: 0 })
  const [laps, setLaps] = useState(null)
  const [time, setTime] = useState(0)
  const [play, setPlay] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const fail = e => setError(e.message)

  const navigate = useCallback(nextView => {
    const target = VALID_VIEWS.has(nextView) ? nextView : 'home'
    if (window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`
    }
    setView(target)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  useEffect(() => {
    const onHash = () => {
      setView(readHashView())
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    get('/api/races').then(r => { setRaces(r); setRace(prev => prev || r[0]) }).catch(fail)
  }, [retryKey])

  useEffect(() => {
    if (!race) return
    let on = true
    setInfo(null); setLaps(null); setError('')
    get(`/api/race/${encodeURIComponent(race)}`)
      .then(i => { if (on) { setPick({ VER: 0, PER: 0 }); setInfo({ race, ...i }) } })
      .catch(e => on && fail(e))
    return () => { on = false }
  }, [race, retryKey])

  useEffect(() => {
    if (!info) return
    let on = true
    setLaps(null); setTime(0); setPlay(false); setError('')
    if (CODES.some(d => !info[d].length)) { setError('No quick laps for one driver in this race'); return }
    Promise.all(CODES.map(d => get(`/api/lap/${encodeURIComponent(info.race)}/${d}/${pick[d]}`)))
      .then(([VER, PER]) => on && setLaps({ VER, PER }))
      .catch(e => on && fail(e))
    return () => { on = false }
  }, [info, pick, retryKey])

  const end = laps ? Math.max(laps.VER.duration, laps.PER.duration) : 0

  useEffect(() => {
    if (!play || !end) return
    let rafId = 0
    let last = performance.now()
    const tick = now => {
      const dt = ((now - last) / 1000) * speed
      last = now
      setTime(t => {
        const next = t + dt
        return next >= end ? 0 : next
      })
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [play, speed, end])

  useEffect(() => {
    if (!laps || (view !== 'replay' && view !== 'telemetry')) return
    const onKeyDown = e => {
      if (e.code !== 'Space') return
      const tag = e.target?.tagName
      if (tag === 'INPUT' && e.target.type !== 'range') return
      if (tag === 'TEXTAREA' || tag === 'SELECT') return
      e.preventDefault()
      setPlay(p => !p)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [laps, view])

  const renderError = () => (
    <div className="error-panel" role="alert">
      <p>{error}</p>
      <button type="button" className="btn-primary sm" onClick={() => { setError(''); setRetryKey(k => k + 1) }}>
        Retry
      </button>
    </div>
  )

  return (
    <div className="app-shell">
      <Navbar view={view} onNavigate={navigate} />

      {view === 'home' && (
        <Hero
          laps={laps}
          circuit={race}
          races={races}
          onEnterReplay={() => navigate('replay')}
          onOpenYouVsAi={() => navigate('you-vs-ai')}
        />
      )}

      {view === 'replay' && (
        <main className="view-replay view-enter" aria-label="Replay dashboard">
          <RoundPicker
            races={races}
            race={race}
            onSelectRace={r => { if (r !== race) { setInfo(null); setRace(r) } }}
            info={info}
            pick={pick}
            onSelectLap={(d, i) => setPick(p => ({ ...p, [d]: i }))}
          />
          {error ? renderError() : !laps ? (
            <Skeleton variant="replay" />
          ) : (
            <section className="replay-shell" aria-label="Broadcast telemetry replay">
              <div className="replay-grid">
                <TimingTower info={info} pick={pick} laps={laps} time={time} play={play} />
                <div className="surface-panel track-panel">
                  <Track laps={laps} time={time} />
                </div>
                <Hud laps={laps} time={time} />
              </div>
              <ReplayControls
                play={play}
                onTogglePlay={() => setPlay(p => !p)}
                time={time}
                end={end}
                onScrub={val => setTime(val)}
                speed={speed}
                onSpeedChange={setSpeed}
                onOpenVerdict={() => navigate('telemetry')}
              />
            </section>
          )}
        </main>
      )}

      {view === 'telemetry' && (
        <main className="view-page view-enter" aria-label="Telemetry and AI Verdict">
          <div className="page-head">
            <p className="eyebrow">Telemetry Analysis &amp; Prediction</p>
            <h2>{race || 'Circuit'} · Deep Dive</h2>
          </div>

          <RoundPicker
            races={races}
            race={race}
            onSelectRace={r => { if (r !== race) { setInfo(null); setRace(r) } }}
            info={info}
            pick={pick}
            onSelectLap={(d, i) => setPick(p => ({ ...p, [d]: i }))}
          />

          {error ? renderError() : !laps ? (
            <Skeleton variant="cards" />
          ) : (
            <>
              <Verdict laps={laps} />
              <div className="charts-grid">
                {['speed', 'throttle', 'brake', 'gear'].map(n => (
                  <Chart key={n} name={n} laps={laps} time={time} onSeek={t => setTime(t)} />
                ))}
              </div>
              <SpeedDeltaChart laps={laps} time={time} onSeek={t => setTime(t)} />
            </>
          )}
        </main>
      )}

      {view === 'you-vs-ai' && (
        <main className="view-page view-enter" aria-label="You vs AI game">
          {error ? renderError() : !races.length ? (
            <Skeleton variant="cards" />
          ) : (
            <YouVsAi races={races} />
          )}
        </main>
      )}

      {view === 'model' && (
        <main className="view-page view-enter" aria-label="Model report and methodology">
          <ModelReport />
          <HowItWorks />
        </main>
      )}
    </div>
  )
}
