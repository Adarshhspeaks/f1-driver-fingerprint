import { useState } from 'react'
import { CODES, DRIVERS } from './drivers.js'
import { sampleTelemetry } from './telemetry.js'

const META = {
  speed: { title: 'Speed', unit: 'km/h', fixedMax: null, format: t => `${t.speed} km/h` },
  throttle: { title: 'Throttle', unit: '%', fixedMax: 100, format: t => `${t.throttle}%` },
  brake: { title: 'Brake', unit: 'ON/OFF', fixedMax: 100, format: t => (t.brake ? 'ON' : 'OFF') },
  gear: { title: 'Gear', unit: 'gear', fixedMax: 8, format: t => (t.gear > 0 ? `G${t.gear}` : 'N') },
}

const PAD_L = 46
const PAD_R = 14
const PAD_T = 12
const PAD_B = 26
const W = 1000
const H = 190
const PLOT_W = W - PAD_L - PAD_R
const PLOT_H = H - PAD_T - PAD_B

export default function Chart({ laps, name, time, onSeek }) {
  const [hoverTime, setHoverTime] = useState(null)
  const meta = META[name] || { title: name, unit: '', fixedMax: null, format: () => '' }
  const end = Math.max(1, ...CODES.map(d => laps[d].duration))
  const rawMax = Math.max(1, ...CODES.flatMap(d => laps[d][name]))
  const max = meta.fixedMax ?? Math.ceil(rawMax / 20) * 20

  const inspectTime = hoverTime ?? time
  const toX = t => PAD_L + (Math.max(0, Math.min(end, t)) / end) * PLOT_W
  const toY = v => PAD_T + PLOT_H - (Math.max(0, Math.min(max, v)) / max) * PLOT_H

  const timeFromEvent = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return 0
    const svgX = ((e.clientX - rect.left) / rect.width) * W
    const frac = Math.max(0, Math.min(1, (svgX - PAD_L) / PLOT_W))
    return frac * end
  }

  const yTicks =
    name === 'brake'
      ? [
          { val: 0, label: 'OFF' },
          { val: 100, label: 'ON' },
        ]
      : [
          { val: 0, label: '0' },
          { val: Math.round(max / 2), label: String(Math.round(max / 2)) },
          { val: max, label: String(max) },
        ]

  const xTicks = [0, end * 0.25, end * 0.5, end * 0.75, end]

  return (
    <div className="card chart-card">
      <div className="chart-head">
        <div className="chart-title-wrap">
          <h3>{meta.title}</h3>
          <span className="chart-unit">{meta.unit}</span>
        </div>

        <div className="chart-legend">
          {hoverTime !== null && <span className="chart-inspect-t">@ {hoverTime.toFixed(1)}s</span>}
          {CODES.map(d => {
            const val = sampleTelemetry(laps[d], inspectTime)
            return (
              <span key={d} className="legend-item">
                <i style={{ background: DRIVERS[d].color }} />
                <span>{d}</span>
                <b>{meta.format(val)}</b>
              </span>
            )
          })}
        </div>
      </div>

      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onMouseMove={e => setHoverTime(timeFromEvent(e))}
        onMouseLeave={() => setHoverTime(null)}
        onClick={e => onSeek?.(timeFromEvent(e))}
        role="img"
        aria-label={`${meta.title} telemetry chart. Click to seek replay.`}
      >
        {/* Horizontal grid & Y axis labels */}
        {yTicks.map(tick => {
          const y = toY(tick.val)
          return (
            <g key={tick.label}>
              <line x1={PAD_L} x2={W - PAD_R} y1={y} y2={y} className="chart-grid-line" />
              <text x={PAD_L - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {tick.label}
              </text>
            </g>
          )
        })}

        {/* X axis ticks */}
        {xTicks.map((t, idx) => {
          const x = toX(t)
          return (
            <text key={idx} x={x} y={H - 6} textAnchor="middle" className="chart-axis-text">
              {t.toFixed(0)}s
            </text>
          )
        })}

        {/* Driver traces */}
        {CODES.map(d => (
          <polyline
            key={d}
            stroke={DRIVERS[d].color}
            className="chart-trace"
            points={laps[d].t
              .map((t, i) => `${toX(t).toFixed(1)},${toY(laps[d][name][i]).toFixed(1)}`)
              .join(' ')}
          />
        ))}

        {/* Live replay cursor */}
        <line
          x1={toX(time)}
          x2={toX(time)}
          y1={PAD_T}
          y2={PAD_T + PLOT_H}
          className="chart-cursor"
        />

        {/* Hover inspect cursor */}
        {hoverTime !== null && (
          <line
            x1={toX(hoverTime)}
            x2={toX(hoverTime)}
            y1={PAD_T}
            y2={PAD_T + PLOT_H}
            className="chart-hover-cursor"
          />
        )}
      </svg>
    </div>
  )
}
