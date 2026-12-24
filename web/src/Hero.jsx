import { useEffect, useMemo, useState } from 'react'
import { DRIVERS } from './drivers.js'
import { samplePath } from './telemetry.js'

const STATS = [
  { target: 73.5, decimals: 1, suffix: '%', label: 'Unseen-race accuracy' },
  { target: 73.3, decimals: 1, suffix: '%', label: 'Balanced accuracy' },
  { target: 260, decimals: 0, suffix: '', label: 'Qualifying laps' },
  { target: 56.2, decimals: 1, suffix: '%', label: 'Baseline' },
]

function projectTrack(laps) {
  const path = laps?.VER?.path
  if (!path || path.length < 2) return null
  const xs = path.map(p => p[1])
  const ys = path.map(p => p[2])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0 || 1
  const h = Math.max(...ys) - y0 || 1
  const pad = 54
  const k = 760 / Math.max(w, h)
  const vw = w * k + pad * 2
  const vh = h * k + pad * 2
  const toSvg = (x, y) => [(x - x0) * k + pad, h * k - (y - y0) * k + pad]
  const points = path.map(p => toSvg(p[1], p[2]).map(n => n.toFixed(1)).join(',')).join(' ')
  return { vw, vh, points, toSvg }
}

export default function Hero({ laps, circuit, onEnterReplay }) {
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  )
  const [progress, setProgress] = useState(reduced ? 1 : 0)
  const [simTime, setSimTime] = useState(14)

  // Stat tick-up animation on mount
  useEffect(() => {
    if (reduced) {
      setProgress(1)
      return
    }
    let rafId = 0
    const duration = 950
    const start = performance.now()
    const tick = now => {
      const t = Math.min(1, (now - start) / duration)
      setProgress(1 - Math.pow(1 - t, 3))
      if (t < 1) rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reduced])

  // Continuous cinematic chase loop using real path data
  const duration = laps?.VER?.duration || 0
  useEffect(() => {
    if (reduced || !duration) return
    let rafId = 0
    let last = performance.now()
    const tick = now => {
      const dt = (now - last) / 1000
      last = now
      setSimTime(t => (t + dt * 2.2) % duration)
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reduced, duration])

  const track = useMemo(() => projectTrack(laps), [laps])

  const cars = useMemo(() => {
    if (!track || !laps?.VER?.path?.length) return []
    const verSample = samplePath(laps.VER.path, simTime, 3.6)
    const perTime = laps.PER?.duration ? Math.max(0, (simTime - 1.6 + laps.PER.duration) % laps.PER.duration) : simTime
    const perSample = laps.PER?.path?.length ? samplePath(laps.PER.path, perTime, 3.6) : null

    const out = []
    if (verSample) {
      const [cx, cy] = track.toSvg(verSample.x, verSample.y)
      const trail = verSample.trail.map(([tx, ty]) => track.toSvg(tx, ty).join(',')).join(' ')
      out.push({ code: 'VER', cx, cy, trail, color: DRIVERS.VER.color })
    }
    if (perSample) {
      const [cx, cy] = track.toSvg(perSample.x, perSample.y)
      const trail = perSample.trail.map(([tx, ty]) => track.toSvg(tx, ty).join(',')).join(' ')
      out.push({ code: 'PER', cx, cy, trail, color: DRIVERS.PER.color })
    }
    return out
  }, [track, laps, simTime])

  return (
    <section className="home-hero view-enter" aria-label="Home">
      <div className="home-grid">
        <div className="home-copy">
          <p className="eyebrow">2024 Qualifying · Telemetry × Machine Learning</p>
          <h1>
            Every lap leaves a <span>signature</span>
          </h1>
          <p className="home-lead">
            Explore real 2024 qualifying telemetry and see if a Random Forest can tell Verstappen from Pérez on an unseen circuit.
          </p>

          <button type="button" className="btn-primary" onClick={onEnterReplay}>
            Enter Replay
            <span aria-hidden="true">→</span>
          </button>

          <div className="home-stats">
            {STATS.map(stat => (
              <div key={stat.label} className="home-stat">
                <b>{(stat.target * progress).toFixed(stat.decimals)}{stat.suffix}</b>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="home-stage" aria-hidden="true">
          {track ? (
            <svg
              key={circuit || 'hero-circuit'}
              className="home-circuit"
              viewBox={`0 0 ${track.vw} ${track.vh}`}
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <filter id="hero-glow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="8" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <polyline points={track.points} pathLength="1" className="hero-path-glow" filter="url(#hero-glow)" />
              <polyline points={track.points} pathLength="1" className="hero-path-base" />
              <polyline points={track.points} pathLength="1" className="hero-path-accent" />
              {cars.map(car => (
                <g key={car.code}>
                  <polyline
                    points={car.trail}
                    fill="none"
                    stroke={car.color}
                    strokeWidth="7"
                    strokeOpacity="0.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx={car.cx} cy={car.cy} r="13" fill={car.color} fillOpacity="0.28" filter="url(#hero-glow)" />
                  <circle cx={car.cx} cy={car.cy} r="7" fill={car.color} stroke="#fff" strokeWidth="2.2" />
                </g>
              ))}
            </svg>
          ) : (
            <div className="home-stage-placeholder">
              <div className="sk-ring" />
            </div>
          )}
          {circuit && <span className="home-circuit-tag">{circuit} · 2024 Qualifying Path</span>}
        </div>
      </div>
    </section>
  )
}
