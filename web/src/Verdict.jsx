import { useEffect, useState } from 'react'
import { CODES, DRIVERS } from './drivers.js'

const FEATURE_LABELS = [
  ['full_throttle', 'Full Throttle Share', v => `${(v * 100).toFixed(1)}%`],
  ['part_throttle', 'Part Throttle Share', v => `${(v * 100).toFixed(1)}%`],
  ['coasting', 'Coasting Share', v => `${(v * 100).toFixed(1)}%`],
  ['braking', 'Braking Share', v => `${(v * 100).toFixed(1)}%`],
  ['brake_presses', 'Brake Presses', v => v.toFixed(1)],
  ['min_speed', 'Min Speed Δ', v => `${v >= 0 ? '+' : ''}${v.toFixed(1)} km/h`],
  ['mean_speed', 'Mean Speed Δ', v => `${v >= 0 ? '+' : ''}${v.toFixed(1)} km/h`],
  ['max_speed', 'Max Speed Δ', v => `${v >= 0 ? '+' : ''}${v.toFixed(1)} km/h`],
  ['mean_rpm', 'Mean RPM Δ', v => `${v >= 0 ? '+' : ''}${v.toFixed(0)}`],
  ['gear_changes', 'Gear Changes Δ', v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`],
]

export default function Verdict({ laps }) {
  const [scanning, setScanning] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false
    }
    return true
  })
  const [activeDriver, setActiveDriver] = useState('VER')

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setScanning(false)
      return
    }
    setScanning(true)
    const id = setTimeout(() => setScanning(false), 750)
    return () => clearTimeout(id)
  }, [laps])

  const selectedLap = laps[activeDriver]
  const feat = selectedLap?.features

  return (
    <section className="verdict-panel" aria-label="AI Verdict">
      <div className="panel-head">
        <span className="panel-title">AI Driver Fingerprint Verdict</span>
        <span className="panel-sub">UNSEEN CIRCUIT PREDICTION</span>
      </div>

      {scanning ? (
        <div className="verdict-scan" role="status" aria-live="polite">
          <div className="scan-beam" />
          <p>Scanning telemetry signature across 300 decision trees…</p>
        </div>
      ) : (
        <div className="verdict-body">
          <div className="verdicts">
            {CODES.map(d => {
              const g = laps[d].guess
              const best = g.VER > g.PER ? 'VER' : 'PER'
              const pct = Math.round(g[best] * 100)
              const lowConf = pct < 60
              const correct = best === d
              return (
                <div
                  key={d}
                  className={`verdict-card ${activeDriver === d ? 'is-focused' : ''}`}
                  onClick={() => setActiveDriver(d)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setActiveDriver(d)
                    }
                  }}
                >
                  <div className="verdict-card-top">
                    <h3>{DRIVERS[d].name}’s lap</h3>
                    <span className={`verdict-outcome ${correct ? 'is-ok' : 'is-miss'}`}>
                      {correct ? '✓ Correct' : '✗ Wrong'}
                    </span>
                  </div>

                  <div className="verdict-guess-row">
                    <b style={{ color: DRIVERS[best].color }}>AI says {DRIVERS[best].name}</b>
                    {lowConf && <span className="low-conf-badge">Low confidence</span>}
                  </div>

                  <div className="conf-meter">
                    <div className="bar">
                      <i style={{ width: `${pct}%`, background: DRIVERS[best].color }} />
                    </div>
                    <span className="conf-pct">{pct}%</span>
                  </div>
                </div>
              )
            })}
          </div>

          {feat && (
            <div className="why-guess">
              <div className="why-head">
                <div>
                  <h4>Why this guess · Feature Comparison ({activeDriver}’s lap)</h4>
                  <p className="why-disclaimer">
                    Descriptive comparison of this lap against each driver’s average across training races only (current circuit excluded) — not the Random Forest’s exact decision path.
                  </p>
                </div>
                <div className="why-legend">
                  <span><i style={{ background: '#ffffff' }} /> This lap</span>
                  <span><i style={{ background: DRIVERS.VER.color }} /> VER train avg</span>
                  <span><i style={{ background: DRIVERS.PER.color }} /> PER train avg</span>
                </div>
              </div>

              <div className="why-grid">
                {FEATURE_LABELS.map(([key, label, fmt]) => {
                  const lapVal = feat.lap[key] ?? 0
                  const verVal = feat.train_avg.VER[key] ?? 0
                  const perVal = feat.train_avg.PER[key] ?? 0
                  const minV = Math.min(lapVal, verVal, perVal)
                  const maxV = Math.max(lapVal, verVal, perVal)
                  const span = maxV - minV || 1
                  const pos = v => `${10 + ((v - minV) / span) * 80}%`

                  return (
                    <div key={key} className="why-row">
                      <div className="why-row-top">
                        <span className="why-label">{label}</span>
                        <span className="why-vals">
                          <b>{fmt(lapVal)}</b>
                          <small style={{ color: DRIVERS.VER.color }}>VER {fmt(verVal)}</small>
                          <small style={{ color: DRIVERS.PER.color }}>PER {fmt(perVal)}</small>
                        </span>
                      </div>
                      <div className="why-track">
                        <span
                          className="why-marker avg"
                          style={{ left: pos(verVal), background: DRIVERS.VER.color }}
                          title={`VER training avg: ${fmt(verVal)}`}
                        />
                        <span
                          className="why-marker avg"
                          style={{ left: pos(perVal), background: DRIVERS.PER.color }}
                          title={`PER training avg: ${fmt(perVal)}`}
                        />
                        <span
                          className="why-marker lap"
                          style={{ left: pos(lapVal) }}
                          title={`This lap: ${fmt(lapVal)}`}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
