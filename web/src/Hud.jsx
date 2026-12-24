import { CODES, DRIVERS } from './drivers.js'
import { sampleTelemetry } from './telemetry.js'

export default function Hud({ laps, time }) {
  return (
    <aside className="panel hud-panel" aria-label="Live telemetry HUD">
      <div className="panel-head">
        <span className="panel-title">Live Telemetry</span>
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
                  <div>
                    <strong>{code}</strong>
                    <small>{driver.name}</small>
                  </div>
                </div>
                <div className="gear-box" title="Current gear">
                  <span>GEAR</span>
                  <b>{tel.gear > 0 ? tel.gear : 'N'}</b>
                </div>
              </div>

              <div className="speed-readout">
                <b>{tel.speed}</b>
                <span>KM/H</span>
              </div>

              <div className="pedal-group">
                <div className="pedal-row">
                  <div className="pedal-meta">
                    <span>THR</span>
                    <b>{tel.throttle}%</b>
                  </div>
                  <div className="pedal-track">
                    <i
                      className="pedal-fill throttle"
                      style={{ width: `${tel.throttle}%` }}
                    />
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
                    <i
                      className={`pedal-fill brake ${tel.brake ? 'is-on' : ''}`}
                      style={{ width: tel.brake ? '100%' : '0%' }}
                    />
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
