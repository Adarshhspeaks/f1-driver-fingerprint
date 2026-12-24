import { CODES, DRIVERS } from './drivers.js'
export default function Track({ laps, time }) {
  const all = CODES.flatMap(d => laps[d].path)
  if (!all.length) return <p>No track data</p>
  const xs = all.map(p => p[1]), ys = all.map(p => p[2])
  const x0 = Math.min(...xs), y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  const k = 900 / Math.max(w, h)
  const pos = p => [(p[1] - x0) * k + 50, h * k - (p[2] - y0) * k + 50]
  const line = laps.VER.path.map(pos).join(' ')
  return (
    <svg className="track" viewBox={`0 0 ${w * k + 100} ${h * k + 100}`}>
      <polyline points={line} className="asphalt" />
      <polyline points={line} className="centre" />
      {CODES.map(d => {
        const p = laps[d].path.find(q => q[0] >= time) || laps[d].path.at(-1)
        if (!p) return null
        const [cx, cy] = pos(p)
        return <circle key={d} cx={cx} cy={cy} r="15" fill={DRIVERS[d].color} stroke="#fff" strokeWidth="3" />
      })}
    </svg>
  )
}
