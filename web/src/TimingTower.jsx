import { useMemo } from 'react'
import { CODES, DRIVERS } from './drivers.js'
import { buildDistanceProfile, computeLiveGap, formatClock, formatLapTime } from './telemetry.js'

export default function TimingTower({ info, pick, laps, time, play }) {
  const profiles = useMemo(
    () => ({
      VER: buildDistanceProfile(laps.VER.path),
      PER: buildDistanceProfile(laps.PER.path),
    }),
    [laps]
  )

  const live = computeLiveGap(profiles, laps, time)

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
          {play ? 'REPLAY' : 'PAUSED'}
        </span>
      </div>

      <div className="tower-clock">
        <span>REPLAY CLOCK</span>
        <b>{formatClock(time)}</b>
      </div>

      <div className="live-gap-box">
        <div className="live-gap-head">
          <span>LIVE TRACK GAP</span>
          <small>FROM PATH</small>
        </div>
        {live.leader ? (
          <div className="live-gap-value">
            <span className="gap-leader" style={{ color: DRIVERS[live.leader].color }}>
              {live.leader} AHEAD
            </span>
            <b>+{live.gap.toFixed(3)}s</b>
          </div>
        ) : (
          <div className="live-gap-value">
            <span>—</span>
            <b>0.000s</b>
          </div>
        )}
      </div>

      <div className="tower-list">
        {rows.map((row, idx) => {
          const finalDelta = row.lapTime - fastest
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
                  {finished
                    ? idx === 0
                      ? 'FIN · BEST'
                      : `FIN · +${finalDelta.toFixed(3)}s`
                    : idx === 0
                      ? 'LAP BEST'
                      : `LAP +${finalDelta.toFixed(3)}s`}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
