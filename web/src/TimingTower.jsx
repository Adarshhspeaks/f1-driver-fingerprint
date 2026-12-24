import { CODES, DRIVERS } from './drivers.js'
import { formatClock, formatLapTime } from './telemetry.js'

export default function TimingTower({ info, pick, laps, time, play }) {
  const rows = CODES.map(d => {
    const meta = info?.[d]?.[pick[d]]
    const lapTime = meta?.time ?? laps[d].duration
    return {
      code: d,
      name: DRIVERS[d].name,
      color: DRIVERS[d].color,
      lapNumber: meta?.number ?? '—',
      lapTime,
      duration: laps[d].duration,
    }
  }).sort((a, b) => a.lapTime - b.lapTime)

  const fastest = rows[0]?.lapTime ?? 0

  return (
    <aside className="panel timing-tower" aria-label="Timing tower">
      <div className="panel-head">
        <span className="panel-title">Timing Tower</span>
        <span className={`live-pill ${play ? 'is-live' : ''}`}>
          <i />
          {play ? 'LIVE' : 'HOLD'}
        </span>
      </div>

      <div className="tower-clock">
        <span>SESSION CLOCK</span>
        <b>{formatClock(time)}</b>
      </div>

      <div className="tower-list">
        {rows.map((row, idx) => {
          const delta = row.lapTime - fastest
          const pct = Math.min(100, (time / row.duration) * 100)
          const finished = time >= row.duration
          return (
            <div key={row.code} className="tower-row">
              <div className="tower-pos">{idx + 1}</div>
              <span className="driver-stripe" style={{ background: row.color }} />
              <div className="tower-driver">
                <div className="tower-driver-top">
                  <strong>{row.code}</strong>
                  <span className="tower-lap">LAP {row.lapNumber}</span>
                </div>
                <div className="tower-name">{row.name}</div>
                <div className="tower-progress">
                  <i style={{ width: `${pct}%`, background: row.color }} />
                </div>
              </div>
              <div className="tower-times">
                <b>{formatLapTime(row.lapTime)}</b>
                <span className={idx === 0 ? 'delta-lead' : 'delta-gap'}>
                  {finished ? 'FIN' : idx === 0 ? 'FASTEST' : `+${delta.toFixed(3)}s`}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
