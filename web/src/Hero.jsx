import { useEffect, useMemo, useRef, useState } from 'react'
import { DRIVERS, get } from './drivers.js'
import { formatClock, samplePath, sampleTelemetry } from './telemetry.js'

const STATS = [
  { target: 73.5, decimals: 1, suffix: '%', label: 'Accuracy on unseen races' },
  { target: 73.3, decimals: 1, suffix: '%', label: 'Balanced accuracy' },
  { target: 260, decimals: 0, suffix: '', label: 'Qualifying laps' },
  { target: 56.2, decimals: 1, suffix: '%', label: 'Majority baseline' },
]

const SHOWCASE_ORDER = [
  'Sakhir',
  'Suzuka',
  'Silverstone',
  'Monza',
  'Monaco',
  'Interlagos',
  'Jeddah',
  'Melbourne',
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
  const pad = 64
  const k = 740 / Math.max(w, h)
  const vw = w * k + pad * 2
  const vh = h * k + pad * 2
  const toSvg = (x, y) => [(x - x0) * k + pad, h * k - (y - y0) * k + pad]
  const points = path.map(p => toSvg(p[1], p[2]).map(n => n.toFixed(1)).join(',')).join(' ')
  return { vw, vh, points, toSvg }
}

function buildMiniTrace(lap, key, maxVal = null, width = 280, height = 84) {
  if (!lap?.t?.length || !lap[key]?.length) return ''
  const end = lap.duration || lap.t.at(-1) || 1
  const max = maxVal ?? Math.max(1, ...lap[key])
  return lap.t
    .map((t, i) => {
      const x = (t / end) * width
      const y = height - 8 - (lap[key][i] / max) * (height - 16)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

export default function Hero({ laps, circuit, races = [], onEnterReplay, onOpenYouVsAi }) {
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  )
  const rootRef = useRef(null)
  const cacheRef = useRef({})
  const [showcase, setShowcase] = useState(() => (laps && circuit ? { circuit, laps } : null))
  const [cycleIdx, setCycleIdx] = useState(0)
  const [progress, setProgress] = useState(reduced ? 1 : 0)
  const [simTime, setSimTime] = useState(16)
  const [mysteryGuess, setMysteryGuess] = useState(null)
  const [storyStep, setStoryStep] = useState(0)

  // Seed cache with initially loaded circuit from App.jsx
  useEffect(() => {
    if (laps && circuit) {
      cacheRef.current[circuit] = laps
      if (!showcase) setShowcase({ circuit, laps })
    }
  }, [laps, circuit, showcase])

  const showcaseRaces = useMemo(() => {
    if (!races.length) return circuit ? [circuit] : []
    const picked = SHOWCASE_ORDER.filter(r => races.includes(r))
    return picked.length >= 2 ? picked : races.slice(0, 6)
  }, [races, circuit])

  // Cycle through real circuits every 6.5s
  useEffect(() => {
    if (reduced || showcaseRaces.length < 2) return
    const id = setInterval(() => {
      setCycleIdx(i => (i + 1) % showcaseRaces.length)
    }, 6500)
    return () => clearInterval(id)
  }, [reduced, showcaseRaces])

  useEffect(() => {
    if (!showcaseRaces.length) return
    const target = showcaseRaces[cycleIdx % showcaseRaces.length]
    if (cacheRef.current[target]) {
      setShowcase({ circuit: target, laps: cacheRef.current[target] })
      return
    }
    let active = true
    Promise.all([
      get(`/api/lap/${encodeURIComponent(target)}/VER/0`),
      get(`/api/lap/${encodeURIComponent(target)}/PER/0`),
    ])
      .then(([VER, PER]) => {
        const nextLaps = { VER, PER }
        cacheRef.current[target] = nextLaps
        if (active) setShowcase({ circuit: target, laps: nextLaps })
      })
      .catch(() => {})
    return () => { active = false }
  }, [cycleIdx, showcaseRaces])

  const activeLaps = showcase?.laps || laps
  const activeCircuit = showcase?.circuit || circuit

  // Stat tick-up animation
  useEffect(() => {
    if (reduced) {
      setProgress(1)
      return
    }
    let rafId = 0
    const start = performance.now()
    const tick = now => {
      const t = Math.min(1, (now - start) / 950)
      setProgress(1 - Math.pow(1 - t, 3))
      if (t < 1) rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reduced])

  // Smooth chase + live ticker clock driven by real lap path
  const duration = activeLaps?.VER?.duration || 0
  useEffect(() => {
    if (reduced || !duration) return
    let rafId = 0
    let last = performance.now()
    const tick = now => {
      const dt = (now - last) / 1000
      last = now
      setSimTime(t => (t + dt * 2.4) % duration)
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reduced, duration])

  // Scroll reveals
  useEffect(() => {
    const els = document.querySelectorAll('.home-reveal')
    if (!els.length) return
    if (reduced || !('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.12 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [reduced])

  // Subtle ambient pulse for story step visual
  useEffect(() => {
    if (reduced) return
    const id = setInterval(() => setStoryStep(s => (s + 1) % 3), 2600)
    return () => clearInterval(id)
  }, [reduced])

  const handleMouseMove = e => {
    if (reduced || !rootRef.current) return
    const rect = rootRef.current.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    rootRef.current.style.setProperty('--px', px.toFixed(3))
    rootRef.current.style.setProperty('--py', py.toFixed(3))
  }

  const track = useMemo(() => projectTrack(activeLaps), [activeLaps])
  const cars = useMemo(() => {
    if (!track || !activeLaps?.VER?.path?.length) return []
    const verS = samplePath(activeLaps.VER.path, simTime, 5.2)
    const perDur = activeLaps.PER?.duration || duration
    const perT = perDur ? (simTime - 1.9 + perDur) % perDur : simTime
    const perS = activeLaps.PER?.path?.length ? samplePath(activeLaps.PER.path, perT, 5.2) : null

    const out = []
    if (verS) {
      const [cx, cy] = track.toSvg(verS.x, verS.y)
      out.push({
        code: 'VER',
        cx,
        cy,
        trailPts: verS.trail.map(([x, y]) => track.toSvg(x, y)),
        color: DRIVERS.VER.color,
      })
    }
    if (perS) {
      const [cx, cy] = track.toSvg(perS.x, perS.y)
      out.push({
        code: 'PER',
        cx,
        cy,
        trailPts: perS.trail.map(([x, y]) => track.toSvg(x, y)),
        color: DRIVERS.PER.color,
      })
    }
    return out
  }, [track, activeLaps, simTime, duration])

  const tickerVer = useMemo(() => sampleTelemetry(activeLaps?.VER, simTime), [activeLaps, simTime])
  const tickerPer = useMemo(() => sampleTelemetry(activeLaps?.PER, simTime), [activeLaps, simTime])

  // Real mystery lap from loaded data (PER lap if available, else VER)
  const mysteryDriver = activeLaps?.PER ? 'PER' : 'VER'
  const mysteryLap = activeLaps?.[mysteryDriver]
  const mysteryTrace = useMemo(() => buildMiniTrace(mysteryLap, 'speed', null, 680, 140), [mysteryLap])
  const storySpeedTrace = useMemo(() => buildMiniTrace(activeLaps?.VER, 'speed', null, 280, 84), [activeLaps])
  const storyThrottleTrace = useMemo(() => buildMiniTrace(activeLaps?.VER, 'throttle', 100, 280, 84), [activeLaps])

  const aiGuess = useMemo(() => {
    const g = activeLaps?.VER?.guess
    if (!g) return { driver: 'VER', pct: 0 }
    const best = g.VER > g.PER ? 'VER' : 'PER'
    return { driver: best, pct: Math.round(g[best] * 100) }
  }, [activeLaps])

  const mysteryAi = useMemo(() => {
    const g = mysteryLap?.guess
    if (!g) return { driver: mysteryDriver, pct: 0 }
    const best = g.VER > g.PER ? 'VER' : 'PER'
    return { driver: best, pct: Math.round(g[best] * 100) }
  }, [mysteryLap, mysteryDriver])

  return (
    <div className="home-cinematic" ref={rootRef} onMouseMove={handleMouseMove}>
      {/* Background: grid, glow, speed lines */}
      <div className="cine-bg" aria-hidden="true">
        <div className="cine-grid" />
        <div className="cine-glow" />
        <div className="speed-lines">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} style={{ '--i': i }} />
          ))}
        </div>
      </div>

      {/* 1. First Screen (100vh) */}
      <section className="cine-hero" aria-label="Home hero">
        <div className="cine-hero-inner">
          <div className="cine-copy">
            <p className="eyebrow">2024 Qualifying · Real Telemetry × Machine Learning</p>
            <h1>
              Every lap leaves a <span>signature</span>
            </h1>
            <p className="cine-lead">
              Two teammates. Identical machinery. Real 2024 qualifying telemetry fed into a Random Forest trained to identify the driver from an unseen circuit.
            </p>
            <div className="cine-cta-row">
              <button type="button" className="btn-primary" onClick={onEnterReplay}>
                Enter Replay
                <span aria-hidden="true">→</span>
              </button>
              <a className="btn-link" href="#story">
                How it unfolds ↓
              </a>
            </div>
          </div>

          <div className="cine-3d-stage" aria-hidden="true">
            <div className="circuit-tilt">
              {track ? (
                <svg
                  key={activeCircuit || 'circuit'}
                  className="cine-circuit-svg"
                  viewBox={`0 0 ${track.vw} ${track.vh}`}
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <filter id="cine-glow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="10" result="b" />
                      <feMerge>
                        <feMergeNode in="b" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  {/* 3D extruded shadow */}
                  <polyline points={track.points} transform="translate(0 30)" className="cine-track-shadow" />
                  <polyline points={track.points} transform="translate(0 14)" className="cine-track-depth" />
                  {/* Lit track surface */}
                  <polyline points={track.points} pathLength="1" className="cine-track-glow" filter="url(#cine-glow)" />
                  <polyline points={track.points} pathLength="1" className="cine-track-asphalt" />
                  <polyline points={track.points} pathLength="1" className="cine-track-line" />
                  {/* Long fading trails + glowing cars */}
                  {cars.map(car => {
                    const segs = 7
                    const pts = car.trailPts
                    return (
                      <g key={car.code}>
                        {Array.from({ length: segs }, (_, s) => {
                          const i0 = Math.floor((s / segs) * (pts.length - 1))
                          const i1 = Math.floor(((s + 1) / segs) * (pts.length - 1))
                          if (i1 <= i0) return null
                          return (
                            <polyline
                              key={s}
                              points={pts.slice(i0, i1 + 1).map(p => p.join(',')).join(' ')}
                              stroke={car.color}
                              strokeWidth={3 + ((s + 1) / segs) * 8}
                              strokeOpacity={((s + 1) / segs) * 0.85}
                              strokeLinecap="round"
                              fill="none"
                            />
                          )
                        })}
                        <circle cx={car.cx} cy={car.cy} r="18" fill={car.color} fillOpacity="0.34" filter="url(#cine-glow)" />
                        <circle cx={car.cx} cy={car.cy} r="8" fill={car.color} stroke="#fff" strokeWidth="2.4" />
                      </g>
                    )
                  })}
                </svg>
              ) : (
                <div className="home-stage-placeholder"><div className="sk-ring" /></div>
              )}
            </div>
            <div className="circuit-caption">
              <span className="cap-dot" />
              <strong>{activeCircuit || 'Loading circuit…'}</strong>
              <span>{showcaseRaces.length > 1 ? `· ${(cycleIdx % showcaseRaces.length) + 1}/${showcaseRaces.length}` : ''}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Live Telemetry Ticker Strip */}
      <div className="ticker-strip" aria-label="Live telemetry ticker">
        <div className="ticker-inner">
          <div className="ticker-chip circuit">
            <i />
            <span>{activeCircuit || 'SESSION'}</span>
            <b>{formatClock(simTime)}</b>
          </div>

          <div className="ticker-chip ver">
            <span className="t-code" style={{ color: DRIVERS.VER.color }}>VER</span>
            <span>SPD <b>{tickerVer.speed}</b> KM/H</span>
            <span>G<b>{tickerVer.gear > 0 ? tickerVer.gear : 'N'}</b></span>
            <span>THR <b>{tickerVer.throttle}%</b></span>
            <span className={tickerVer.brake ? 't-brk-on' : 't-brk-off'}>
              BRK {tickerVer.brake ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="ticker-chip per">
            <span className="t-code" style={{ color: DRIVERS.PER.color }}>PER</span>
            <span>SPD <b>{tickerPer.speed}</b> KM/H</span>
            <span>G<b>{tickerPer.gear > 0 ? tickerPer.gear : 'N'}</b></span>
            <span>THR <b>{tickerPer.throttle}%</b></span>
            <span className={tickerPer.brake ? 't-brk-on' : 't-brk-off'}>
              BRK {tickerPer.brake ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Three-Step Scroll Story */}
      <section id="story" className="story-section home-reveal" aria-labelledby="story-title">
        <div className="cine-container">
          <div className="story-head">
            <p className="eyebrow">From Track to Prediction</p>
            <h2 id="story-title">Three steps to a fingerprint</h2>
          </div>

          <div className="story-grid">
            <article className={`story-card ${storyStep === 0 ? 'is-pulse' : ''}`}>
              <span className="story-num">01</span>
              <h3>Drive a lap</h3>
              <p>Real OpenF1 2024 qualifying track coordinates trace how each car carries speed through corners.</p>
              <div className="story-visual">
                {track ? (
                  <svg viewBox={`0 0 ${track.vw} ${track.vh}`} className="story-svg" aria-hidden="true">
                    <polyline points={track.points} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="18" strokeLinejoin="round" />
                    <polyline points={track.points} pathLength="1" className="story-trace-draw" fill="none" stroke="var(--red)" strokeWidth="10" strokeLinejoin="round" />
                    {cars[0] && <circle cx={cars[0].cx} cy={cars[0].cy} r="22" fill={DRIVERS.VER.color} stroke="#fff" strokeWidth="5" />}
                  </svg>
                ) : <div className="sk-mini" />}
              </div>
            </article>

            <article className={`story-card ${storyStep === 1 ? 'is-pulse' : ''}`}>
              <span className="story-num">02</span>
              <h3>Read the telemetry</h3>
              <p>Speed, throttle, brake, RPM, and gear shifts are summarized into 10 circuit-centered features per lap.</p>
              <div className="story-visual">
                {storySpeedTrace ? (
                  <svg viewBox="0 0 280 84" className="story-svg" aria-hidden="true">
                    <polyline points={storyThrottleTrace} fill="none" stroke="var(--green)" strokeOpacity="0.6" strokeWidth="1.6" />
                    <polyline points={storySpeedTrace} fill="none" stroke={DRIVERS.VER.color} strokeWidth="2.2" />
                  </svg>
                ) : <div className="sk-mini" />}
              </div>
            </article>

            <article className={`story-card ${storyStep === 2 ? 'is-pulse' : ''}`}>
              <span className="story-num">03</span>
              <h3>AI names the driver</h3>
              <p>A 300-tree Random Forest trained on the other 23 circuits predicts who drove the unseen lap.</p>
              <div className="story-visual story-ai-visual">
                <div className="story-ai-top">
                  <b style={{ color: DRIVERS[aiGuess.driver].color }}>{DRIVERS[aiGuess.driver].name}</b>
                  <span>{aiGuess.pct ? `${aiGuess.pct}%` : '—'}</span>
                </div>
                <div className="story-ai-bar">
                  <i style={{ width: `${aiGuess.pct || 74}%`, background: DRIVERS[aiGuess.driver].color }} />
                </div>
                {aiGuess.pct > 0 && aiGuess.pct < 60 && (
                  <span className="story-low-conf">Low confidence</span>
                )}
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Mystery-Lap Teaser */}
      <section className="teaser-section home-reveal" aria-labelledby="teaser-title">
        <div className="cine-container">
          <div className="teaser-card">
            <div className="teaser-head">
              <div>
                <p className="eyebrow">Blind Challenge</p>
                <h2 id="teaser-title">Who drove this?</h2>
                <p className="teaser-sub">
                  One real qualifying speed trace from {activeCircuit || '2024'} — driver name and colour hidden.
                </p>
              </div>
              <button type="button" className="btn-ghost-sm" onClick={onOpenYouVsAi}>
                Play 10 rounds in You vs AI →
              </button>
            </div>

            <div className="teaser-trace-wrap">
              {mysteryTrace ? (
                <svg viewBox="0 0 680 140" className="teaser-svg" preserveAspectRatio="none" role="img" aria-label="Mystery qualifying lap speed trace">
                  <polyline points={mysteryTrace} fill="none" stroke="#e4e8f2" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
                </svg>
              ) : (
                <div className="sk-mini" />
              )}
            </div>

            {!mysteryGuess ? (
              <div className="teaser-btns">
                <button type="button" className="guess-btn" onClick={() => setMysteryGuess('VER')}>
                  Verstappen (VER)
                </button>
                <button type="button" className="guess-btn" onClick={() => setMysteryGuess('PER')}>
                  Pérez (PER)
                </button>
              </div>
            ) : (
              <div className="teaser-reveal">
                <div className="teaser-verdict">
                  <span className={mysteryGuess === mysteryDriver ? 'is-ok' : 'is-miss'}>
                    {mysteryGuess === mysteryDriver ? '✓ Spot on!' : '✗ Not quite.'}
                  </span>
                  <span>
                    Truth: <b style={{ color: DRIVERS[mysteryDriver].color }}>{DRIVERS[mysteryDriver].name} ({mysteryDriver})</b>
                    {mysteryLap ? ` · ${mysteryLap.duration.toFixed(3)}s` : ''}
                  </span>
                  <span>
                    AI guessed <b>{DRIVERS[mysteryAi.driver].name}</b> ({mysteryAi.pct}%)
                  </span>
                </div>
                <button type="button" className="btn-primary sm" onClick={onOpenYouVsAi}>
                  Full 10-Round Game →
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Key Results & Final Enter Replay CTA */}
      <section className="finale-section home-reveal" aria-label="Model results summary">
        <div className="cine-container finale-inner">
          <div className="finale-stats">
            {STATS.map(stat => (
              <div key={stat.label} className="finale-stat">
                <b>{(stat.target * progress).toFixed(stat.decimals)}{stat.suffix}</b>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
          <div className="finale-cta">
            <h2>Ready to inspect the laps?</h2>
            <button type="button" className="btn-primary" onClick={onEnterReplay}>
              Enter Replay
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
