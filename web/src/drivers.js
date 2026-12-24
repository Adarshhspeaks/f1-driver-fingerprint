export const DRIVERS = {
  VER: { name: 'Verstappen', color: '#3d8bff' },
  PER: { name: 'Pérez', color: '#ffb000' },
}
export const CODES = Object.keys(DRIVERS)
export async function get(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Server error ${r.status}`)
  return r.json()
}
