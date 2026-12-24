import { CODES, DRIVERS } from './drivers.js'
export default function Chart({ laps, name, time }) {
  const max = Math.max(1, ...CODES.flatMap(d => laps[d][name]))
  const end = Math.max(...CODES.map(d => laps[d].duration))
  return (
    <div className="card">
      <h3>{name}</h3>
      <svg className="chart" viewBox="0 0 1000 160" preserveAspectRatio="none">
        {CODES.map(d => (
          <polyline key={d} stroke={DRIVERS[d].color}
            points={laps[d].t.map((t, i) => `${t / end * 1000},${155 - laps[d][name][i] / max * 150}`).join(' ')} />
        ))}
        <line x1={time / end * 1000} x2={time / end * 1000} y1="0" y2="160" stroke="#fff" />
      </svg>
    </div>
  )
}
