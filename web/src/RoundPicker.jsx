import { CODES, DRIVERS } from './drivers.js'

export default function RoundPicker({ races, race, onSelectRace, info, pick, onSelectLap }) {
  return (
    <div className="session-bar">
      <div className="round-strip" role="listbox" aria-label="Select Grand Prix circuit">
        {races.map((r, idx) => {
          const active = r === race
          const roundNum = String(idx + 1).padStart(2, '0')
          return (
            <button
              key={r}
              type="button"
              role="option"
              aria-selected={active}
              className={`round-card ${active ? 'is-selected' : ''}`}
              onClick={() => onSelectRace(r)}
            >
              <span className="round-num">R{roundNum}</span>
              <strong className="round-name">{r}</strong>
            </button>
          )
        })}
      </div>

      {info && (
        <div className="lap-selectors">
          {CODES.map(d => (
            <label key={d} className="select-field" style={{ color: DRIVERS[d].color }}>
              <span>{d}</span>
              <select
                value={pick[d]}
                onChange={e => { onSelectLap(d, Number(e.target.value)); e.target.blur() }}
              >
                {info[d].map((l, i) => (
                  <option key={i} value={i}>
                    L{l.number} · {l.time.toFixed(3)}s
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
