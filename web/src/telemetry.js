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
    return { speed: 0, throttle: 0, brake: false, gear: 0 }
  }
  const bracket = findBracket(lap.t, time, t => t)
  if (!bracket) return { speed: 0, throttle: 0, brake: false, gear: 0 }
  const [lo, hi, alpha] = bracket
  const lerp = arr => arr[lo] + (arr[hi] - arr[lo]) * alpha
  const speed = Math.round(lerp(lap.speed))
  const throttle = Math.max(0, Math.min(100, Math.round(lerp(lap.throttle))))
  const brakeRaw = alpha < 0.5 ? lap.brake[lo] : lap.brake[hi]
  const brake = brakeRaw > 0
  const gear = alpha < 0.5 ? lap.gear[lo] : lap.gear[hi]
  return { speed, throttle, brake, gear }
}

export function buildDistanceProfile(path) {
  if (!path || path.length < 2) {
    return {
      total: 0,
      distanceAtTime: () => 0,
      timeAtDistance: () => 0,
    }
  }
  const n = path.length
  const s = new Float64Array(n)
  for (let i = 1; i < n; i++) {
    s[i] = s[i - 1] + Math.hypot(path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])
  }
  const total = s[n - 1]

  const distanceAtTime = time => {
    const bracket = findBracket(path, time, p => p[0])
    if (!bracket) return 0
    const [lo, hi, alpha] = bracket
    return s[lo] + (s[hi] - s[lo]) * alpha
  }

  const timeAtDistance = dist => {
    if (dist <= 0) return path[0][0]
    if (dist >= total) return path[n - 1][0]
    let lo = 0
    let hi = n - 1
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (s[mid] <= dist) lo = mid
      else hi = mid
    }
    const span = s[hi] - s[lo]
    const alpha = span > 0 ? (dist - s[lo]) / span : 0
    return path[lo][0] + (path[hi][0] - path[lo][0]) * alpha
  }

  return { total, distanceAtTime, timeAtDistance }
}

export function computeLiveGap(profiles, laps, time) {
  if (!profiles?.VER || !profiles?.PER || !laps) {
    return { leader: null, gap: 0 }
  }
  const tVer = Math.min(time, laps.VER.duration)
  const tPer = Math.min(time, laps.PER.duration)
  const sVer = profiles.VER.distanceAtTime(tVer)
  const sPer = profiles.PER.distanceAtTime(tPer)

  if (sVer >= sPer) {
    const tLeadAtPer = profiles.VER.timeAtDistance(sPer)
    return { leader: 'VER', gap: Math.max(0, tPer - tLeadAtPer), sVer, sPer }
  }
  const tLeadAtVer = profiles.PER.timeAtDistance(sVer)
  return { leader: 'PER', gap: Math.max(0, tVer - tLeadAtVer), sVer, sPer }
}

export function computeSectorWinners(laps, sectors = 3) {
  if (!laps?.VER?.path?.length || !laps?.PER?.path?.length) return []
  const verProf = buildDistanceProfile(laps.VER.path)
  const perProf = buildDistanceProfile(laps.PER.path)
  const out = []
  for (let i = 0; i < sectors; i++) {
    const f0 = i / sectors
    const f1 = (i + 1) / sectors
    const dtVer = verProf.timeAtDistance(f1 * verProf.total) - verProf.timeAtDistance(f0 * verProf.total)
    const dtPer = perProf.timeAtDistance(f1 * perProf.total) - perProf.timeAtDistance(f0 * perProf.total)
    const winner = dtVer <= dtPer ? 'VER' : 'PER'
    out.push({ sector: i + 1, f0, f1, winner, delta: Math.abs(dtVer - dtPer) })
  }
  return out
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
