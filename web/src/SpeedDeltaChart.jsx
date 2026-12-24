import { useMemo, useState } from 'react'
import { DRIVERS } from './drivers.js'
import { buildDistanceProfile, sampleTelemetry } from './telemetry.js'

const PAD_L = 46
const PAD_R = 14
const PAD_T = 14
const PAD_B = 26
const W = 1000
const H = 200
const PLOT_W = W - PAD_L - PAD_R
const PLOT_H = H - PAD_T - PAD_B
const SAMPLES = 220

export default function SpeedDeltaChart({ laps, time, onSeek }) {
  const [hoverFrac, setHoverFrac] = useState(null)

  const data = useMemo(() => {
    const verProf = buildDistanceProfile(laps.VER.path)
    const perProf = buildDistanceProfile(laps.PER.path)
    const totalKm = Math.max(0.1, verProf.total / 10000)
    const pts = []
    let maxAbs = 10

    for (let i = 0; i <= SAMPLES; i++) {
      const frac = i / SAMPLES
      const tVer = verProf.timeAtDistance(frac * verProf.total)
      const tPer = perProf.timeAtDistance(frac * perProf.total)
      const sVer = sampleTelemetry(laps.VER, tVer).speed
      const sPer = sampleTelemetry(laps.PER, tPer).speed
      const delta = sVer - sPer
      if (Math.abs(delta) > maxAbs) maxAbs = Math.abs(delta)
      pts.push({ frac, km: frac * totalKm, delta, tVer, sVer, sPer })
    }

    const lim = Math.ceil(maxAbs / 5) * 5
    return { pts, lim, totalKm, verProf }
  }, [laps])

  const liveFrac = useMemo(() => {
    if (!data.verProf.total) return 0
    const d = data.verProf.distanceAtTime(Math.min(time, laps.VER.duration))
    return Math.max(0, Math.min(1, d / data.verProf.total))
  }, [data, time, laps.VER.duration])

  const activeFrac = hoverFrac ?? liveFrac
  const activeIdx = Math.min(SAMPLES, Math.max(0, Math.round(activeFrac * SAMPLES)))
  const activePt = data.pts[activeIdx] || { delta: 0, km: 0 }

  const toX = frac => PAD_L + frac * PLOT_W
  const toY = v => PAD_T + PLOT_H / 2 - (v / data.lim) * (PLOT_H / 2)
  const zeroY = toY(0)

  const fracFromEvent = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return 0
    const svgX = ((e.clientX - rect.left) / rect.width) * W
    return Math.max(0, Math.min(1, (svgX - PAD_L) / PLOT_W))
  }

  const linePts = data.pts.map(p => `${toX(p.frac).toFixed(1)},${toY(p.delta).toFixed(1)}`).join(' ')
  const posAreaPts = [
    `${toX(0).toFixed(1)},${zeroY.toFixed(1)}`,
    ...data.pts.map(p => `${toX(p.frac).toFixed(1)},${toY(Math.max(0, p.delta)).toFixed(1)}`),
    `${toX(1).toFixed(1)},${zeroY.toFixed(1)}`,
  ].join(' ')
  const negAreaPts = [
    `${toX(0).toFixed(1)},${zeroY.toFixed(1)}`,
    ...data.pts.map(p => `${toX(p.frac).toFixed(1)},${toY(Math.min(0, p.delta)).toFixed(1)}`),
    `${toX(1).toFixed(1)},${zeroY.toFixed(1)}`,
  ].join(' ')

  const xTicks = [0, 0.25, 0.5, 0.75, 1]
  const yTicks = [data.lim, 0, -data.lim]

  return (
    <div className="card chart-card delta-chart-card">
      <div className="chart-head">
        <div className="chart-title-wrap">
          <h3>Speed Difference (VER − PER)</h3>
          <span className="chart-unit">km/h vs distance (km)</span>
        </div>

        <div className="chart-legend">
          <span className="legend-item">
            <i style={{ background: DRIVERS.VER.color }} />
            <span>VER faster</span>
          </span>
          <span className="legend-item">
            <i style={{ background: DRIVERS.PER.color }} />
            <span>PER faster</span>
          </span>
          <span className="delta-readout" style={{ color: activePt.delta >= 0 ? DRIVERS.VER.color : DRIVERS.PER.color }}>
            {activePt.delta >= 0 ? `+${activePt.delta}` : activePt.delta} km/h @ {activePt.km.toFixed(2)} km
          </span>
        </div>
      </div>

      <svg
        className="chart delta-chart"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onMouseMove={e => setHoverFrac(fracFromEvent(e))}
        onMouseLeave={() => setHoverFrac(null)}
        onClick={e => {
          const f = fracFromEvent(e)
          onSeek?.(data.verProf.timeAtDistance(f * data.verProf.total))
        }}
        role="img"
        aria-label="Speed difference between Verstappen and Pérez over lap distance. Click to seek replay."
      >
        {yTicks.map(v => {
          const y = toY(v)
          return (
            <g key={v}>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={y}
                y2={y}
                className={v === 0 ? 'chart-zero-line' : 'chart-grid-line'}
              />
              <text x={PAD_L - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {v > 0 ? `+${v}` : v}
              </text>
            </g>
          )
        })}

        {xTicks.map(f => (
          <text key={f} x={toX(f)} y={H - 6} textAnchor="middle" className="chart-axis-text">
            {(f * data.totalKm).toFixed(1)} km
          </text>
        ))}

        <polygon points={posAreaPts} fill={DRIVERS.VER.color} fillOpacity="0.22" />
        <polygon points={negAreaPts} fill={DRIVERS.PER.color} fillOpacity="0.22" />
        <polyline points={linePts} stroke="#e9ecf4" className="chart-trace" />

        <line
          x1={toX(liveFrac)}
          x2={toX(liveFrac)}
          y1={PAD_T}
          y2={PAD_T + PLOT_H}
          className="chart-cursor"
        />

        {hoverFrac !== null && (
          <line
            x1={toX(hoverFrac)}
            x2={toX(hoverFrac)}
            y1={PAD_T}
            y2={PAD_T + PLOT_H}
            className="chart-hover-cursor"
          />
        )}
      </svg>
    </div>
  )
}
