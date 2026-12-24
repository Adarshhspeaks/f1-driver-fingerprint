import { CODES, DRIVERS } from './drivers.js'
export default function Verdict({ laps }) {
  return (
    <div className="verdicts">
      {CODES.map(d => {
        const g = laps[d].guess
        const best = g.VER > g.PER ? 'VER' : 'PER'
        const pct = Math.round(g[best] * 100)
        return (
          <div key={d} className="card">
            <h3>{DRIVERS[d].name}’s lap</h3>
            <b>AI says {DRIVERS[best].name}</b>
            <div className="bar"><i style={{ width: `${pct}%`, background: DRIVERS[best].color }} /></div>
            {pct}% confidence · {best === d ? '✓ correct' : '✗ wrong'}
          </div>
        )
      })}
    </div>
  )
}
