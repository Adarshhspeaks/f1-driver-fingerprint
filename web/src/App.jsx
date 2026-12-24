import { useEffect, useState } from 'react'
import Hero from './Hero.jsx'
import TimingTower from './TimingTower.jsx'
import Track from './Track.jsx'
import Hud from './Hud.jsx'
import ReplayControls from './ReplayControls.jsx'
import Chart from './Chart.jsx'
import Verdict from './Verdict.jsx'
import { CODES, DRIVERS, get } from './drivers.js'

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
  const fail = e => setError(e.message)

  useEffect(() => {
    get('/api/races').then(r => { setRaces(r); setRace(r[0]) }).catch(fail)
  }, [])

  useEffect(() => {
    if (!race) return
    let on = true
    setInfo(null); setLaps(null); setError('')
    get(`/api/race/${encodeURIComponent(race)}`)
      .then(i => { if (on) { setPick({ VER: 0, PER: 0 }); setInfo({ race, ...i }) } })
      .catch(e => on && fail(e))
    return () => { on = false }
  }, [race])

  useEffect(() => {
    if (!info) return
    let on = true
    setLaps(null); setTime(0); setPlay(false); setShow(false); setError('')
    if (CODES.some(d => !info[d].length)) { setError('No quick laps for one driver in this race'); return }
    Promise.all(CODES.map(d => get(`/api/lap/${encodeURIComponent(info.race)}/${d}/${pick[d]}`)))
      .then(([VER, PER]) => on && setLaps({ VER, PER }))
      .catch(e => on && fail(e))
    return () => { on = false }
  }, [info, pick])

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

  return (
    <>
      <Hero />
      <main id="lab">
        <div className="session-bar">
          <div className="controls">
            <label className="select-field">
              <span>CIRCUIT</span>
              <select
                value={race}
                onChange={e => { setInfo(null); setRace(e.target.value); e.target.blur() }}
              >
                {races.map(r => <option key={r}>{r}</option>)}
              </select>
            </label>
            {info && CODES.map(d => (
              <label key={d} className="select-field" style={{ color: DRIVERS[d].color }}>
                <span>{d}</span>
                <select
                  value={pick[d]}
                  onChange={e => { setPick({ ...pick, [d]: Number(e.target.value) }); e.target.blur() }}
                >
                  {info[d].map((l, i) => (
                    <option key={i} value={i}>Lap {l.number} · {l.time.toFixed(3)}s</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        {error ? (
          <p className="card">{error}</p>
        ) : !laps ? (
          <p className="card">Loading telemetry…</p>
        ) : (
          <>
            <section className="broadcast-shell" aria-label="Broadcast telemetry dashboard">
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

            <div className="grid">
              {['speed', 'throttle', 'brake', 'gear'].map(n => (
                <Chart key={n} name={n} laps={laps} time={time} />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  )
}
