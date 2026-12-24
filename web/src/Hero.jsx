import { useEffect, useMemo, useState } from 'react'

const STATS = [
  { target: 73.5, decimals: 1, suffix: '%', label: 'unseen-race accuracy' },
  { target: 73.3, decimals: 1, suffix: '%', label: 'balanced accuracy' },
  { target: 260, decimals: 0, suffix: '', label: 'qualifying laps' },
  { target: 56.2, decimals: 1, suffix: '%', label: 'majority baseline' },
]

function buildTrackPoints(path) {
  if (!path || path.length < 2) return ''
  const xs = path.map(p => p[1])
  const ys = path.map(p => p[2])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0 || 1
  const h = Math.max(...ys) - y0 || 1
  const pad = 60
  const k = 880 / Math.max(w, h)
  return {
    vw: w * k + pad * 2,
    vh: h * k + pad * 2,
    points: path
      .map(p => `${((p[1] - x0) * k + pad).toFixed(1)},${(h * k - (p[2] - y0) * k + pad).toFixed(1)}`)
      .join(' '),
  }
}

export default function Hero({ trackPath, circuit }) {
  const [progress, setProgress] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 1
    }
    return 0
  })

  useEffect(() => {
    if (progress >= 1) return
    let rafId = 0
    const duration = 1100
    const start = performance.now()
    const tick = now => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setProgress(eased)
      if (t < 1) rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const track = useMemo(() => buildTrackPoints(trackPath), [trackPath])

  return (
    <header id="top" className="hero">
      {track && (
        <div className="hero-bg" aria-hidden="true">
          <svg
            key={circuit || 'circuit'}
            className="hero-track-svg"
            viewBox={`0 0 ${track.vw} ${track.vh}`}
            preserveAspectRatio="xMidYMid slice"
          >
            <polyline
              points={track.points}
              pathLength="1"
              className="hero-track-glow"
            />
            <polyline
              points={track.points}
              pathLength="1"
              className="hero-track-line"
            />
          </svg>
        </div>
      )}

      <div className="hero-content">
        <p className="kicker">2024 Qualifying Telemetry × Machine Learning</p>
        <h1>
          Every lap has a <span>signature</span>
        </h1>
        <p className="hero-lead">
          Can a model tell Verstappen from Pérez using only how one qualifying lap was driven?
        </p>
        <div className="hero-actions">
          <a className="btn" href="#lab">Open the lab</a>
          <a className="btn ghost" href="#how-it-works">How it works</a>
        </div>

        <div className="stats">
          {STATS.map(stat => {
            const val = (stat.target * progress).toFixed(stat.decimals)
            return (
              <div key={stat.label} className="stat-item">
                <b>{val}{stat.suffix}</b>
                <span>{stat.label}</span>
              </div>
            )
          })}
        </div>
      </div>
    </header>
  )
}
