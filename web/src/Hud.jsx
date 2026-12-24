import { CODES, DRIVERS } from './drivers.js'
import { sampleTelemetry } from './telemetry.js'

const MAX_SPEED = 350

function SpeedDial({ speed, color, gear }) {
  const frac = Math.max(0, Math.min(1, speed / MAX_SPEED))
  const r = 46
  const circ = 2 * Math.PI * r
  const arcLen = circ * 0.72
  const dashOffset = arcLen * (1 - frac)

  return (
    <div className="speed-dial">
      <svg viewBox="0 0 120 108" className="dial-svg" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="9"
          strokeDasharray={`${arcLen} ${circ}`}
          strokeLinecap="round"
          transform="rotate(140 60 60)"
        />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeDasharray={`${arcLen} ${circ}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(140 60 60)"
        />
      </svg>
      <div className="dial-center">
        <b>{speed}</b>
        <span>KM/H</span>
      </div>
      <div className="dial-gear">
        G{gear > 0 ? gear : 'N'}
      </div>
    </div>
  )
}

export default function Hud({ laps, time }) {
  return (
    <aside className="surface-panel hud-panel" aria-label="Live telemetry HUD">
      <div className="panel-head">
        <span className="panel-title">Telemetry HUD</span>
        <span className="panel-sub">SYNCED</span>
      </div>

      <div className="hud-stack">
        {CODES.map(code => {
          const tel = sampleTelemetry(laps[code], time)
          const driver = DRIVERS[code]
          return (
            <div key={code} className="hud-card">
              <div className="hud-card-head">
                <div className="hud-driver">
                  <span className="driver-stripe" style={{ background: driver.color }} />
                  <strong>{code}</strong>
                  <small>{driver.name}</small>
                </div>
              </div>

              <SpeedDial speed={tel.speed} color={driver.color} gear={tel.gear} />

              <div className="pedal-group">
                <div className="pedal-row">
                  <div className="pedal-meta">
                    <span>THR</span>
                    <b>{tel.throttle}%</b>
                  </div>
                  <div className="pedal-track">
                    <i className="pedal-fill throttle" style={{ width: `${tel.throttle}%` }} />
                  </div>
                </div>

                <div className="pedal-row">
                  <div className="pedal-meta">
                    <span>BRK</span>
                    <span className={`brake-badge ${tel.brake ? 'is-on' : 'is-off'}`}>
                      {tel.brake ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div className="pedal-track">
                    <i className="pedal-fill brake" style={{ width: tel.brake ? '100%' : '0%' }} />
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
