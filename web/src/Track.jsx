import { useMemo, useState } from 'react'
import { CODES, DRIVERS } from './drivers.js'
import { computeSectorWinners, samplePath } from './telemetry.js'

export default function Track({ laps, time }) {
  const [camera, setCamera] = useState('full') // 'full' | 'follow'

  const geom = useMemo(() => {
    const all = CODES.flatMap(d => laps[d].path)
    if (!all.length) return null
    const xs = all.map(p => p[1])
    const ys = all.map(p => p[2])
    const x0 = Math.min(...xs)
    const y0 = Math.min(...ys)
    const w = Math.max(...xs) - x0 || 1
    const h = Math.max(...ys) - y0 || 1
    const pad = 74
    const k = 860 / Math.max(w, h)
    const vw = w * k + pad * 2
    const vh = h * k + pad * 2
    const toSvg = (x, y) => [(x - x0) * k + pad, h * k - (y - y0) * k + pad]
    const trackPts = laps.VER.path.map(p => toSvg(p[1], p[2]))
    const line = trackPts.map(pt => pt.join(',')).join(' ')

    let sfLine = null
    if (trackPts.length >= 2) {
      const [sx, sy] = trackPts[0]
      const next = trackPts[Math.min(3, trackPts.length - 1)]
      const dx = next[0] - sx
      const dy = next[1] - sy
      const len = Math.hypot(dx, dy) || 1
      const nx = (-dy / len) * 21
      const ny = (dx / len) * 21
      sfLine = { x1: sx - nx, y1: sy - ny, x2: sx + nx, y2: sy + ny }
    }

    const sectors = computeSectorWinners(laps, 3).map(sec => {
      const i0 = Math.floor(sec.f0 * (trackPts.length - 1))
      const i1 = Math.min(trackPts.length - 1, Math.ceil(sec.f1 * (trackPts.length - 1)))
      const pts = trackPts.slice(i0, i1 + 1).map(pt => pt.join(',')).join(' ')
      return { ...sec, pts }
    })

    return { vw, vh, toSvg, line, sfLine, sectors }
  }, [laps])

  if (!geom) return <p className="empty-track">No track data</p>

  const samples = {}
  for (const d of CODES) {
    const s = samplePath(laps[d].path, time)
    if (s) {
      const [cx, cy] = geom.toSvg(s.x, s.y)
      const trailPts = s.trail.map(([tx, ty]) => geom.toSvg(tx, ty))
      samples[d] = { cx, cy, trailPts }
    }
  }

  const overlap =
    samples.VER &&
    samples.PER &&
    Math.hypot(samples.VER.cx - samples.PER.cx, samples.VER.cy - samples.PER.cy) < 58

  let viewBox = `0 0 ${geom.vw} ${geom.vh}`
  if (camera === 'follow' && samples.VER) {
    const focusX = samples.PER ? (samples.VER.cx + samples.PER.cx) / 2 : samples.VER.cx
    const focusY = samples.PER ? (samples.VER.cy + samples.PER.cy) / 2 : samples.VER.cy
    const zw = geom.vw / 2.6
    const zh = geom.vh / 2.6
    const vx = Math.max(0, Math.min(geom.vw - zw, focusX - zw / 2))
    const vy = Math.max(0, Math.min(geom.vh - zh, focusY - zh / 2))
    viewBox = `${vx.toFixed(1)} ${vy.toFixed(1)} ${zw.toFixed(1)} ${zh.toFixed(1)}`
  }

  return (
    <div className="track-stage">
      <div className="track-hud-top">
        <div className="sector-legend" aria-label="Fastest driver by sector">
          {geom.sectors.map(sec => (
            <span key={sec.sector} className="sector-chip">
              <i style={{ background: DRIVERS[sec.winner].color }} />
              S{sec.sector} {sec.winner}
            </span>
          ))}
        </div>

        <div className="cam-toggle" role="group" aria-label="Camera mode">
          <button
            type="button"
            className={`cam-btn ${camera === 'full' ? 'is-active' : ''}`}
            onClick={() => setCamera('full')}
          >
            Full
          </button>
          <button
            type="button"
            className={`cam-btn ${camera === 'follow' ? 'is-active' : ''}`}
            onClick={() => setCamera('follow')}
          >
            Follow
          </button>
        </div>
      </div>

      <svg
        className="track-svg"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Circuit replay map"
      >
        <defs>
          <filter id="track-glow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="car-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <polyline points={geom.line} className="track-glow" filter="url(#track-glow)" />

        {/* Sector winner colour rail */}
        {geom.sectors.map(sec => (
          <polyline
            key={sec.sector}
            points={sec.pts}
            stroke={DRIVERS[sec.winner].color}
            strokeWidth="42"
            strokeOpacity="0.28"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Kerbs & Asphalt */}
        <polyline points={geom.line} className="track-kerb-base" />
        <polyline points={geom.line} className="track-kerb-dash" />
        <polyline points={geom.line} className="track-asphalt" />
        <polyline points={geom.line} className="track-centre" />

        {/* Start / Finish line */}
        {geom.sfLine && (
          <g className="start-finish">
            <line x1={geom.sfLine.x1} y1={geom.sfLine.y1} x2={geom.sfLine.x2} y2={geom.sfLine.y2} className="sf-base" />
            <line x1={geom.sfLine.x1} y1={geom.sfLine.y1} x2={geom.sfLine.x2} y2={geom.sfLine.y2} className="sf-check" />
          </g>
        )}

        {/* Fading trails */}
        {CODES.map(d => {
          const s = samples[d]
          if (!s || s.trailPts.length < 2) return null
          const pts = s.trailPts
          const segments = 6
          return Array.from({ length: segments }, (_, seg) => {
            const startIdx = Math.floor((seg / segments) * (pts.length - 1))
            const endIdx = Math.floor(((seg + 1) / segments) * (pts.length - 1))
            if (endIdx <= startIdx) return null
            const slice = pts.slice(startIdx, endIdx + 1)
            return (
              <polyline
                key={`${d}-t-${seg}`}
                points={slice.map(p => p.join(',')).join(' ')}
                stroke={DRIVERS[d].color}
                strokeWidth={3 + ((seg + 1) / segments) * 5}
                strokeOpacity={((seg + 1) / segments) * 0.72}
                strokeLinecap="round"
                fill="none"
              />
            )
          })
        })}

        {/* Cars */}
        {CODES.map((d, idx) => {
          const s = samples[d]
          if (!s) return null
          const badgeDx = overlap ? (idx === 0 ? -34 : 34) : 0
          const badgeDy = overlap ? (idx === 0 ? -24 : 26) : -24
          const bx = s.cx + badgeDx
          const by = s.cy + badgeDy
          const color = DRIVERS[d].color
          return (
            <g key={d} className="car-marker">
              {overlap && (
                <line x1={s.cx} y1={s.cy} x2={bx} y2={by} stroke={color} strokeWidth="1.6" strokeOpacity="0.85" />
              )}
              <circle cx={s.cx} cy={s.cy} r="12" fill={color} fillOpacity="0.28" filter="url(#car-glow)" />
              <circle cx={s.cx} cy={s.cy} r="6.8" fill={color} stroke="#fff" strokeWidth="2.2" />
              <g transform={`translate(${bx}, ${by})`}>
                <rect x="-22" y="-12" width="44" height="22" rx="4" fill="#0b0d12" fillOpacity="0.94" stroke={color} strokeWidth="1.6" />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill="#f4f6fa"
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="'Barlow Condensed', sans-serif"
                  letterSpacing="0.8"
                >
                  {d}
                </text>
              </g>
            </g>
          )
        })}
      </svg>

      {camera === 'follow' && (
        <div className="minimap" aria-hidden="true">
          <svg viewBox={`0 0 ${geom.vw} ${geom.vh}`} preserveAspectRatio="xMidYMid meet">
            <polyline points={geom.line} fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth="26" strokeLinejoin="round" />
            {CODES.map(d => {
              const s = samples[d]
              if (!s) return null
              return <circle key={d} cx={s.cx} cy={s.cy} r="28" fill={DRIVERS[d].color} stroke="#fff" strokeWidth="6" />
            })}
          </svg>
        </div>
      )}
    </div>
  )
}
