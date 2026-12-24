import { CODES, DRIVERS } from './drivers.js'
import { samplePath } from './telemetry.js'

export default function Track({ laps, time }) {
  const all = CODES.flatMap(d => laps[d].path)
  if (!all.length) return <p className="empty-track">No track data</p>

  const xs = all.map(p => p[1])
  const ys = all.map(p => p[2])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0 || 1
  const h = Math.max(...ys) - y0 || 1
  const pad = 72
  const k = 860 / Math.max(w, h)
  const vw = w * k + pad * 2
  const vh = h * k + pad * 2
  const toSvg = (x, y) => [(x - x0) * k + pad, h * k - (y - y0) * k + pad]

  const trackPts = laps.VER.path.map(p => toSvg(p[1], p[2]))
  const line = trackPts.map(pt => pt.join(',')).join(' ')

  // Compute start/finish line perpendicular to track tangent at start
  let sfLine = null
  if (trackPts.length >= 2) {
    const [sx, sy] = trackPts[0]
    const next = trackPts[Math.min(3, trackPts.length - 1)]
    const dx = next[0] - sx
    const dy = next[1] - sy
    const len = Math.hypot(dx, dy) || 1
    const nx = (-dy / len) * 20
    const ny = (dx / len) * 20
    sfLine = { x1: sx - nx, y1: sy - ny, x2: sx + nx, y2: sy + ny }
  }

  // Sample both cars and detect overlap so both labels stay visible
  const samples = {}
  for (const d of CODES) {
    const s = samplePath(laps[d].path, time)
    if (s) {
      const [cx, cy] = toSvg(s.x, s.y)
      const trailPts = s.trail.map(([tx, ty]) => toSvg(tx, ty))
      samples[d] = { cx, cy, trailPts }
    }
  }

  const overlap =
    samples.VER &&
    samples.PER &&
    Math.hypot(samples.VER.cx - samples.PER.cx, samples.VER.cy - samples.PER.cy) < 58

  return (
    <div className="track-stage">
      <svg
        className="track-svg"
        viewBox={`0 0 ${vw} ${vh}`}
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

        {/* Soft ambient track glow */}
        <polyline points={line} className="track-glow" filter="url(#track-glow)" />

        {/* Kerb outer edges */}
        <polyline points={line} className="track-kerb-base" />
        <polyline points={line} className="track-kerb-dash" />

        {/* Thick smooth asphalt */}
        <polyline points={line} className="track-asphalt" />

        {/* Subtle centreline */}
        <polyline points={line} className="track-centre" />

        {/* Start / Finish line */}
        {sfLine && (
          <g className="start-finish">
            <line
              x1={sfLine.x1}
              y1={sfLine.y1}
              x2={sfLine.x2}
              y2={sfLine.y2}
              className="sf-base"
            />
            <line
              x1={sfLine.x1}
              y1={sfLine.y1}
              x2={sfLine.x2}
              y2={sfLine.y2}
              className="sf-check"
            />
          </g>
        )}

        {/* Fading trails */}
        {CODES.map(d => {
          const s = samples[d]
          if (!s || s.trailPts.length < 2) return null
          const pts = s.trailPts
          const segments = 6
          const out = []
          for (let seg = 0; seg < segments; seg++) {
            const startIdx = Math.floor((seg / segments) * (pts.length - 1))
            const endIdx = Math.floor(((seg + 1) / segments) * (pts.length - 1))
            if (endIdx <= startIdx) continue
            const slice = pts.slice(startIdx, endIdx + 1)
            const opacity = ((seg + 1) / segments) * 0.72
            const width = 3 + ((seg + 1) / segments) * 5
            out.push(
              <polyline
                key={`${d}-t-${seg}`}
                points={slice.map(p => p.join(',')).join(' ')}
                stroke={DRIVERS[d].color}
                strokeWidth={width}
                strokeOpacity={opacity}
                strokeLinecap="round"
                fill="none"
              />
            )
          }
          return out
        })}

        {/* Car markers & labels (offset when overlapping so both remain visible) */}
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
                <line
                  x1={s.cx}
                  y1={s.cy}
                  x2={bx}
                  y2={by}
                  stroke={color}
                  strokeWidth="1.5"
                  strokeOpacity="0.8"
                />
              )}
              <circle
                cx={s.cx}
                cy={s.cy}
                r="11"
                fill={color}
                fillOpacity="0.28"
                filter="url(#car-glow)"
              />
              <circle
                cx={s.cx}
                cy={s.cy}
                r="6.5"
                fill={color}
                stroke="#ffffff"
                strokeWidth="2.2"
              />
              <g transform={`translate(${bx}, ${by})`}>
                <rect
                  x="-21"
                  y="-11"
                  width="42"
                  height="20"
                  rx="3"
                  fill="#0b0d12"
                  fillOpacity="0.92"
                  stroke={color}
                  strokeWidth="1.6"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fill="#f4f6fa"
                  fontSize="12"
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
    </div>
  )
}
