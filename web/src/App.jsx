import { useEffect, useState } from 'react'
import Hero from './Hero.jsx'
import Track from './Track.jsx'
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
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const fail = e => setError(e.message)

  useEffect(() => { get('/api/races').then(r => { setRaces(r); setRace(r[0]) }).catch(fail) }, [])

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
    if (!play) return
    const id = setInterval(() => setTime(t => (t >= end ? 0 : t + 0.1)), 100)
    return () => clearInterval(id)
  }, [play, end])

  return (
    <>
      <Hero />
      <main id="lab">
        <div className="controls">
          <select value={race} onChange={e => { setInfo(null); setRace(e.target.value) }}>
            {races.map(r => <option key={r}>{r}</option>)}
          </select>
          {info && CODES.map(d => (
            <label key={d} style={{ color: DRIVERS[d].color }}>{d}
              <select value={pick[d]} onChange={e => setPick({ ...pick, [d]: Number(e.target.value) })}>
                {info[d].map((l, i) => <option key={i} value={i}>Lap {l.number} · {l.time.toFixed(3)}s</option>)}
              </select>
            </label>
          ))}
        </div>
        {error ? <p className="card">{error}</p> : !laps ? <p className="card">Loading telemetry…</p> : (
          <>
            <div className="card">
              <div className="controls">
                <button className="btn" onClick={() => setPlay(!play)}>{play ? 'Pause' : 'Play replay'}</button>
                <button className="btn ghost" onClick={() => setShow(true)}>Ask AI</button>
                <span className="clock">{time.toFixed(1)}s</span>
              </div>
              <Track laps={laps} time={time} />
            </div>
            {show && <Verdict laps={laps} />}
            <div className="grid">
              {['speed', 'throttle', 'brake', 'gear'].map(n => <Chart key={n} name={n} laps={laps} time={time} />)}
            </div>
          </>
        )}
      </main>
    </>
  )
}
