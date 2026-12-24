import { useEffect, useState } from 'react'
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
import { CODES, get } from './drivers.js'

export default function App() {
  const [races, setRaces] = useState([])
  const [race, setRace] = useState('')
  const [info, setInfo] = useState(null)
  const [pick, setPick] = useState({ VER: 0, PER: 0 })
  const [laps, setLaps] = useState(null)
  const [time, setTime] = useState(0)
  const [play, setPlay] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const fail = e => setError(e.message)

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
    setLaps(null); setTime(0); setPlay(false); setShow(false); setError('')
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
    if (!laps) return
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
  }, [laps])

  useEffect(() => {
    const els = document.querySelectorAll('.reveal')
    if (!els.length) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || !('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.1 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [laps])

  return (
    <>
      <Navbar />
      <Hero trackPath={laps?.VER?.path} circuit={race} />
      <main id="lab">
        <RoundPicker
          races={races}
          race={race}
          onSelectRace={r => { if (r !== race) { setInfo(null); setRace(r) } }}
          info={info}
          pick={pick}
          onSelectLap={(d, i) => setPick(p => ({ ...p, [d]: i }))}
        />

        {error ? (
          <div className="card error-card" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="btn compact"
              onClick={() => { setError(''); setRetryKey(k => k + 1) }}
            >
              Retry
            </button>
          </div>
        ) : !laps ? (
          <p className="card">Loading telemetry…</p>
        ) : (
          <>
            <section className="broadcast-shell reveal" aria-label="Broadcast telemetry dashboard">
              <div className="broadcast-grid">
                <TimingTower info={info} pick={pick} laps={laps} time={time} play={play} />

                <section className="panel track-panel" aria-label="Circuit map">
                  <div className="panel-head">
                    <span className="panel-title">{info?.race || 'Circuit'} · Track Replay</span>
                    <span className="panel-sub">{speed}x</span>
                  </div>
                  <Track laps={laps} time={time} />
                </section>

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
                showVerdict={show}
                onToggleVerdict={() => setShow(s => !s)}
              />
            </section>

            {show && <Verdict laps={laps} />}

            <div className="grid reveal">
              {['speed', 'throttle', 'brake', 'gear'].map(n => (
                <Chart key={n} name={n} laps={laps} time={time} onSeek={t => setTime(t)} />
              ))}
            </div>

            <div className="reveal">
              <SpeedDeltaChart laps={laps} time={time} onSeek={t => setTime(t)} />
            </div>
          </>
        )}

        <YouVsAi races={races} />
        <ModelReport />
        <HowItWorks />
      </main>
    </>
  )
}
