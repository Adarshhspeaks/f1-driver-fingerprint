function findBracket(times, time, getTime) {
  const n = times.length
  if (!n) return null
  if (time <= getTime(times[0])) return [0, 0, 0]
  const last = n - 1
  if (time >= getTime(times[last])) return [last, last, 0]
  let lo = 0
  let hi = last
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (getTime(times[mid]) <= time) lo = mid
    else hi = mid
  }
  const t0 = getTime(times[lo])
  const t1 = getTime(times[hi])
  const alpha = t1 > t0 ? (time - t0) / (t1 - t0) : 0
  return [lo, hi, Math.max(0, Math.min(1, alpha))]
}

export function samplePath(path, time, trailSeconds = 2.4) {
  if (!path || !path.length) return null
  const bracket = findBracket(path, time, p => p[0])
  if (!bracket) return null
  const [lo, hi, alpha] = bracket
  const p0 = path[lo]
  const p1 = path[hi]
  const x = p0[1] + (p1[1] - p0[1]) * alpha
  const y = p0[2] + (p1[2] - p0[2]) * alpha

  const minT = Math.max(0, time - trailSeconds)
  const trail = []
  for (let i = lo; i >= 0; i--) {
    if (path[i][0] < minT) break
    trail.push([path[i][1], path[i][2]])
  }
  trail.reverse()
  trail.push([x, y])

  return { x, y, trail }
}

export function sampleTelemetry(lap, time) {
  if (!lap || !lap.t || !lap.t.length) {
    return { speed: 0, throttle: 0, brake: 0, gear: 0 }
  }
  const bracket = findBracket(lap.t, time, t => t)
  if (!bracket) return { speed: 0, throttle: 0, brake: 0, gear: 0 }
  const [lo, hi, alpha] = bracket
  const lerp = arr => arr[lo] + (arr[hi] - arr[lo]) * alpha
  const speed = Math.round(lerp(lap.speed))
  const throttle = Math.max(0, Math.min(100, Math.round(lerp(lap.throttle))))
  const brake = Math.max(0, Math.min(100, Math.round(lerp(lap.brake))))
  const gear = alpha < 0.5 ? lap.gear[lo] : lap.gear[hi]
  return { speed, throttle, brake, gear }
}

export function formatLapTime(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '--:--.---'
  const mins = Math.floor(seconds / 60)
  const rem = seconds - mins * 60
  const remStr = rem.toFixed(3).padStart(6, '0')
  return mins > 0 ? `${mins}:${remStr}` : `${rem.toFixed(3)}s`
}

export function formatClock(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '0:00.0'
  const mins = Math.floor(seconds / 60)
  const rem = (seconds - mins * 60).toFixed(1).padStart(4, '0')
  return `${mins}:${rem}`
}
