type P2 = [number, number]
interface Stall { x: number; z: number; a: number }
export interface Stop extends Stall { back: number; wait: number; returning: boolean }

// Для каждой площади buildCity добавляет две точки подхода. Не принимаем одиночную дверь
// за площадь. В центре может быть и памятник, поэтому проверяем свободный сектор по сетке.
export function meetingPlaces(pois: P2[], vendors: Stall[], free: (x: number, z: number) => boolean): Stop[] {
  const stops: Stop[] = []
  function reserve(cx: number, cz: number, a: number, radius: number): boolean {
    const dx = Math.sin(a), dz = Math.cos(a)
    const x = cx - radius * dx, z = cz - radius * dz
    for (let d = 0; d <= 2; d += .25) {
      if (!free(x - d * dx, z - d * dz)) return false
      if (stops.some(p => Math.hypot(p.x - x + d * dx, p.z - z + d * dz) < 1.15)) return false
    }
    stops.push({ x, z, a, back: 0, wait: 3 + stops.length % 6, returning: false })
    return true
  }
  for (const v of vendors) reserve(v.x, v.z, v.a + Math.PI, 3.42)
  for (let i = 1; i < pois.length; i++) {
    const [x, z] = pois[i - 1], [xx, zz] = pois[i]
    if (Math.abs(x - xx - 9) > .001 || Math.abs(z - zz - 7) > .001) continue
    for (const side of [0, Math.PI]) {
      for (let k = 0; k < 6; k++) if (reserve(x - 5, z - 2, side + .48 * k, 2.45)) break
    }
  }
  return stops
}

// Разговор в стороне от прохода. Резервируем сразу весь круг, включая сектор
// покупателя, который отойдёт от прилавка. Все собеседники смотрят друг на друга.
export function gatherings(hubs: P2[], stops: Stop[], free: (x: number,z: number) => boolean, max: number) {
  const groups: Stall[][] = []
  for (let i = 0; i < 36 && groups.length < max; i++) {
    for (const [cx,cz] of hubs) {
      const t = i * 2.4, radius = 6.5 + (i % 7) * 1.65
      const x = cx + Math.sin(t)*radius, z = cz + Math.cos(t)*radius
      if (!free(x,z) || groups.some(g => g.some(p => Math.hypot(p.x-x,p.z-z) < 3))) continue
      if (stops.some(s => Math.hypot(s.x-x,s.z-z) < 4)) continue
      const n = groups.length % 2 ? 2 : 3
      const circle = Array.from({ length: n }, (_, j) => {
        const a = t+j*2*Math.PI/n
        return { x: x-.99*Math.sin(a), z: z-.99*Math.cos(a), a }
      })
      if (circle.every(p => free(p.x,p.z))) groups.push(circle)
      if (groups.length >= max) break
    }
  }
  return groups
}

// Отошёл от прилавка, оглянулся и вернулся. При развороте ноги стоят.
export function visit(p: { a: number; x: number; z: number; speed: number }, stop: Stop, dt: number): boolean {
  const target = stop.a + (stop.returning || stop.wait > 0 && !stop.back ? 0 : Math.PI)
  const turn = Math.atan2(Math.sin(target - p.a), Math.cos(target - p.a))
  p.a += Math.max(-dt * 3, Math.min(dt * 3, turn))
  if (stop.wait > 0) { stop.wait -= dt; return false }
  if (Math.abs(turn) > .05) return false
  stop.back = Math.max(0, Math.min(2, stop.back + (stop.returning ? -1 : 1) * dt * p.speed))
  p.x = stop.x - Math.sin(stop.a) * stop.back
  p.z = stop.z - Math.cos(stop.a) * stop.back
  if (stop.back === 0 || stop.back === 2) {
    stop.returning = !stop.returning
    stop.wait = stop.back ? 1.8 : 6 + p.speed
  }
  return true
}
