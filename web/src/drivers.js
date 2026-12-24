export const DRIVERS = {
  VER: { name: 'Verstappen', color: '#3d8bff' },
  PER: { name: 'Pérez', color: '#ffb000' },
}
export const CODES = Object.keys(DRIVERS)
export async function get(url) {
  const r = await fetch(url)
  if (!r.ok) {
    let msg = `Server error ${r.status}`
    try {
      const body = await r.json()
      if (body?.detail) msg = body.detail
    } catch {}
    throw new Error(msg)
  }
  return r.json()
}
