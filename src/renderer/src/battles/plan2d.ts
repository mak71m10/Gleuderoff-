import type { Battle } from './catalog'
import type { Place } from './place'
import { ringOf } from './place'
import { noise, opening, tints, type Frame } from './script'

/** Та же битва сверху: чертёж настоящих кварталов и отряды в тех же точках, что и в объёме */
type P2 = [number, number]
const GROUND = ['#9aa062', '#a3a869', '#7f9159', '#b0a06e', '#9a938a', '#d3dee2', '#dfc089']
export function plan2d(canvas: HTMLCanvasElement, b: Battle, place: Place, mobile: boolean) {
  const c = canvas.getContext('2d')!, S = place.plan.scene!, { k } = place, sea = b.kind === 'sea', siege = b.kind === 'siege', ink = '#3a2f22'
  const spread = sea ? (b.ships ? 3 : 2.2) : 1, mid = place.at(siege ? 2 : 0, 0), turn = Math.PI / 2 - mid.a, span = sea ? (b.ships ? 128 : 96) : place.half(0) > 15 ? (mobile ? 76 : 92) : 84
  // лист чертежа рисуется один раз: 190 метров вокруг середины боя
  const half = 118, px = mobile ? 6 : 8, sheet = document.createElement('canvas')
  sheet.width = sheet.height = half * 2 * px
  const g = sheet.getContext('2d')!
  g.scale(px, px); g.translate(half - mid.x, half - mid.z)
  const near = (r: P2[]): boolean => r.some(([x, z]) => Math.abs(x - mid.x) < half + 30 && Math.abs(z - mid.z) < half + 30)
  const trace = (r: P2[], close = true): void => { g.beginPath(); r.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); if (close) g.closePath() }
  const land = b.snow ? '#dbe4e6' : GROUND[b.terrain] ?? GROUND[0], water = b.snow ? '#7fa0ad' : '#5f8f9c'
  g.fillStyle = S.earth ? water : land; g.fillRect(mid.x - half, mid.z - half, half * 2, half * 2)
  if (S.earth) { trace(ringOf(S.earth, k)); g.fillStyle = land; g.fill(); g.strokeStyle = '#4b7480'; g.lineWidth = 0.7; g.stroke() }
  for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#ffffff10' : '#2a24140d'; g.beginPath(); g.ellipse(mid.x + (noise(i + 3) - 0.5) * half * 2, mid.z + (noise(i + 777) - 0.5) * half * 2, 0.6 + noise(i + 40) * 5, 0.4 + noise(i + 50) * 2.4, i, 0, 7); g.fill() }
  if (place.real && S.scale !== 'village') for (const q of S.dist) { trace(ringOf(q, k)); g.fillStyle = b.snow ? '#cdd3d3' : '#b5a280'; g.fill() }
  for (const q of S.fields) { const r = ringOf(q, k); trace(r); g.fillStyle = '#c8b46a66'; g.fill() }
  for (const q of S.greens) { trace(ringOf(q, k)); g.fillStyle = '#7f9a5a'; g.fill() }
  for (const q of S.water) { const r = ringOf(q, k); trace(r); g.fillStyle = water; g.fill(); g.strokeStyle = '#4b7480'; g.lineWidth = 0.4; g.stroke() }
  g.lineJoin = g.lineCap = 'round'
  for (const q of S.rivers) { trace(ringOf(q.r, k), false); g.strokeStyle = '#4b7480'; g.lineWidth = q.w / k + 1; g.stroke(); g.strokeStyle = water; g.lineWidth = q.w / k; g.stroke() }
  const paved = place.real && S.scale !== 'village' ? '#c9b590' : '#c4a676'
  for (const [w, color] of [[0.8, '#8d7550'], [0, paved]] as [number, string][]) {
    for (const q of S.roads) { trace(ringOf(q.r, k), false); g.strokeStyle = color; g.lineWidth = Math.max(3, q.w / k) + w; g.stroke() }
    for (const q of S.squares) { trace(ringOf(q, k)); g.fillStyle = g.strokeStyle = color; g.lineWidth = w; g.fill(); if (w) g.stroke() }
  }
  for (const q of [...(S.bridges ?? []), ...S.planks]) { trace(ringOf(q.r, k), false); g.lineCap = 'butt'; g.strokeStyle = ink; g.lineWidth = q.w / k + 0.8; g.stroke(); g.strokeStyle = '#b8a07c'; g.lineWidth = q.w / k; g.stroke() }
  const roofs = b.snow ? ['#c9d3d8', '#b9c5cc', '#d5dcde'] : ['#a4573f', '#8f4a38', '#b0694a', '#7d5a45', '#97503c']
  place.plan.buildings.forEach((q, i) => {
    const r = ringOf(q, k, 2)
    if (r.length < 3 || !near(r)) return
    g.save(); g.translate(0.9, 0.9); trace(r); g.fillStyle = '#2016104d'; g.fill(); g.restore()
    trace(r); g.fillStyle = roofs[i % roofs.length]; g.fill()
    // скат в тени и конёк
    const e = r.map((p, j) => { const n = r[(j + 1) % r.length]; return Math.hypot(n[0] - p[0], n[1] - p[1]) }), m = e.indexOf(Math.max(...e)), p = r[m], n = r[(m + 1) % r.length], cx = r.reduce((s, v) => s + v[0], 0) / r.length, cz = r.reduce((s, v) => s + v[1], 0) / r.length, dx = (n[0] - p[0]) / 2, dz = (n[1] - p[1]) / 2
    g.save(); g.clip(); g.beginPath(); g.moveTo(cx - dx * 3, cz - dz * 3); g.lineTo(cx + dx * 3, cz + dz * 3); g.lineTo(cx + dx * 3 - dz * 6, cz + dz * 3 + dx * 6); g.lineTo(cx - dx * 3 - dz * 6, cz - dz * 3 + dx * 6); g.fillStyle = '#1c100c38'; g.fill(); g.strokeStyle = '#ffe9cc55'; g.lineWidth = 0.25; g.beginPath(); g.moveTo(cx - dx, cz - dz); g.lineTo(cx + dx, cz + dz); g.stroke(); g.restore()
    trace(r); g.strokeStyle = ink; g.lineWidth = 0.22; g.stroke()
  })
  for (const q of S.walls) { const r = ringOf(q.r, k); if (!near(r)) continue; for (const [w, color] of [[3.4, ink], [2.7, '#a8987d'], [1.1, '#cdbd9d']] as [number, string][]) { trace(r); g.strokeStyle = color; g.lineWidth = w; g.stroke() } }
  // проезды ворот на линии боя
  if (siege) { const p = place.at(6, 0); g.save(); g.translate(p.x, p.z); g.rotate(-p.a); g.fillStyle = paved; g.fillRect(-2.2, -2.4, 4.4, 4.8); g.fillStyle = '#8c7c64'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 4.1, 0, 2.5, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = 0.3; g.stroke() } g.restore() }
  if (!sea) {
    const clear = (x: number, z: number): boolean => place.path.every(([u, v]) => Math.hypot(u - x, v - z) > (place.real ? 12 : place.clear)), many = Math.min(520, 60 + S.forest * 1500), wild = !place.real
    for (let i = 0; i < many; i++) {
      const x = mid.x + (noise(i + 210) - 0.5) * half * 2, z = mid.z + (noise(i + 930) - 0.5) * half * 2, r = 1.5 + noise(i + 60) * 2.2
      if (!wild && place.plan.buildings.length > 40 || !clear(x, z) || S.earth && !inside([x, z], ringOf(S.earth, k)) || S.rivers.some((q) => ringOf(q.r, k).some(([u, v]) => Math.hypot(u - x, v - z) < 16)) || place.plan.buildings.some((q) => Math.hypot(q[2] / k - x, q[3] / k - z) < 11)) continue
      for (const [ox, oz, rr, color] of [[0.7, 0.7, r, '#1c241a4d'], [0, 0, r, b.snow ? '#7f9490' : '#4d6b3e'], [-r * 0.2, -r * 0.22, r * 0.66, b.snow ? '#e8eff0' : '#6d8b4e']] as [number, number, number, string][]) { g.beginPath(); g.arc(x + ox, z + oz, rr, 0, 7); g.fillStyle = color; g.fill() }
    }
    if (b.kind === 'ambush') for (let i = 0; i < 120; i++) { const p = place.at(noise(i) * 110 - 55, (i % 2 ? 1 : -1) * (23 + noise(i + 15) * 14)), r = 1 + noise(i + 12) * 2.6; g.beginPath(); g.arc(p.x, p.z, r, 0, 7); g.fillStyle = '#7f7466'; g.fill(); g.strokeStyle = ink; g.lineWidth = 0.2; g.stroke(); g.beginPath(); g.arc(p.x - r * 0.25, p.z - r * 0.25, r * 0.55, 0, 7); g.fillStyle = '#a99d8b'; g.fill() }
  }
  let W = 1, H = 1
  const dot = (x: number, z: number, r: number, fill: string): void => { c.beginPath(); c.arc(x, z, r, 0, 7); c.fillStyle = fill; c.fill() }
  const tint = tints(b)
  const past = new Map<number, { x: number; z: number; a: number }>()
  function draw(f: Frame): void {
    const s = Math.min(W / span, H / (sea ? 70 : 44)), now = f.time * 32
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = S.earth ? water : land; c.fillRect(0, 0, W, H)
    c.setTransform(s, 0, 0, s, W / 2, H / 2); c.rotate(turn); c.translate(-mid.x, -mid.z)
    c.drawImage(sheet, mid.x - half, mid.z - half, half * 2, half * 2)
    const at = (x: number, z: number): { x: number; z: number; a: number } => place.at(x * spread, z * spread)
    if (b.kind === 'execution') { const p = at(0, 0); c.save(); c.translate(p.x, p.z); c.rotate(-p.a); c.fillStyle = '#8a6844'; c.fillRect(-2.5, -2.2, 5, 4.4); c.strokeStyle = ink; c.lineWidth = 0.16; for (let i = 0; i < 6; i++) c.strokeRect(-2.5, -2.2 + i * 0.73, 5, 0.73); c.restore() }
    if (siege && place.wall && b.ladders && f.time > 0.42) for (const d of [-17, -12, 12, 17]) { const w = place.wall(d); c.save(); c.translate(w.x, w.z); c.rotate(-w.a); c.strokeStyle = '#d9ad72'; c.lineWidth = 0.18; c.strokeRect(-0.4, 0.4, 0.8, 3); for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(-0.4, 0.4 + i * 0.5); c.lineTo(0.4, 0.4 + i * 0.5); c.stroke() } c.restore() }
    if (siege && opening(b, f) < 1) { const p = at(6, 0), o = opening(b, f); c.save(); c.translate(p.x, p.z); c.rotate(-p.a); c.fillStyle = '#4d3420'; c.globalAlpha = 1 - o; c.fillRect(-2.1, -0.3, 4.2, 0.6); c.restore() }
    const units = [...f.units].sort((p, q) => q.down - p.down)
    for (const u of units) {
      let p = at(u.x, u.z)
      if (siege && place.wall && !b.peaceful && u.side && u.file === 0 && Math.abs(u.z) > 3.5) p = place.wall(u.z * 1.25)
      const o = past.get(u.index), dx = o ? p.x - o.x : 0, dz = o ? p.z - o.z : 0, moved = Math.hypot(dx, dz), aim = p.a + (u.dir > 0 ? 0 : Math.PI)
      let a = o?.a ?? aim
      if (!u.down) { const q = (moved > 0.008 && moved < 3 ? Math.atan2(dx, dz) : aim) - a; a += Math.atan2(Math.sin(q), Math.cos(q)) * 0.2 }
      past.set(u.index, { x: p.x, z: p.z, a })
      c.save(); c.translate(p.x, p.z); c.rotate(-a)
      const color = tint[u.side]
      if (sea) {
        const q = b.ships ? 1.15 : 1.35
        c.scale(q, q)
        c.strokeStyle = '#ffffff66'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-2.6, -9); c.quadraticCurveTo(-2.2, 0, 0, 8.2); c.quadraticCurveTo(2.2, 0, 2.6, -9); c.stroke()
        c.beginPath(); c.moveTo(-1.2, -7.4); c.quadraticCurveTo(-2.7, 1, 0, 7.6); c.quadraticCurveTo(2.7, 1, 1.2, -7.4); c.closePath(); c.fillStyle = '#6a4427'; c.fill(); c.strokeStyle = ink; c.lineWidth = 0.3; c.stroke()
        c.beginPath(); c.moveTo(-0.9, -6.6); c.quadraticCurveTo(-2, 1, 0, 6.3); c.quadraticCurveTo(2, 1, 0.9, -6.6); c.closePath(); c.fillStyle = '#b08350'; c.fill()
        for (const [z, w] of [[1.9, 3], [-2.6, 2.5]]) { c.beginPath(); c.moveTo(-w, z - 0.3); c.quadraticCurveTo(0, z + 1.9, w, z - 0.3); c.quadraticCurveTo(0, z + 0.7, -w, z - 0.3); c.fillStyle = z > 0 ? color : '#efe6d0'; c.fill(); c.lineWidth = 0.18; c.stroke() }
      } else if (u.down > 0.5) {
        c.rotate(noise(u.index) * 6); c.fillStyle = '#00000030'; c.fillRect(-0.3, -0.75, 0.8, 1.8)
        c.fillStyle = color; c.globalAlpha = 0.75; c.fillRect(-0.26, -0.35, 0.52, 0.8); c.fillStyle = '#4a3a2e'; c.fillRect(-0.22, -0.95, 0.17, 0.62); c.fillRect(0.06, -0.9, 0.17, 0.56); dot(0.03, 0.62, 0.19, '#d6b795')
      } else {
        const q = mobile ? 1.5 : 1.22, st = Math.sin(now * 9 + u.index) * (moved > 0.008 ? 0.26 : 0.03)
        c.scale(q, q)
        dot(0.12, -0.1, 0.42, '#00000038')
        if (u.mounted) { c.fillStyle = '#5a3823'; c.beginPath(); c.ellipse(0, 0, 0.36, 1.15, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 1.3, 0.17, 0.42, 0, 0, 7); c.fill() }
        c.fillStyle = '#3a2c22'; c.fillRect(-0.24, st - 0.12, 0.18, 0.3); c.fillRect(0.07, -st - 0.12, 0.18, 0.3)
        c.beginPath(); c.ellipse(0, 0, 0.43, 0.24, 0, 0, 7); c.fillStyle = u.civilian ? ['#8a7456', '#6c7a63', '#96604c', '#5b6c7e'][u.index % 4] : color; c.fill(); c.strokeStyle = '#1e1712'; c.lineWidth = 0.05; c.stroke()
        if (!u.civilian) { c.fillStyle = '#5b4126'; const reach = u.swing ? 0.35 + Math.max(0, u.swing) * 0.5 : 0; c.fillRect(0.36, -0.3 + reach, 0.07, 1.35); c.fillStyle = '#dfe6ea'; c.fillRect(0.34, 1.0 + reach, 0.11, 0.24); c.fillStyle = b.sides[u.side].heraldry?.colors[1] ?? '#d8c08a'; c.fillRect(-0.52, 0.2, 0.56, 0.12); c.strokeRect(-0.52, 0.2, 0.56, 0.12) }
        dot(0, 0.03, 0.19, u.civilian ? '#6b4a33' : '#aeb7bc'); dot(-0.04, 0.07, 0.09, u.civilian ? '#8a6347' : '#dfe5e8')
        if (u.standard) { c.fillStyle = '#4d3823'; c.fillRect(-0.06, -0.1, 0.12, 0.2); c.rotate(a - turn); c.fillStyle = '#4d3823'; c.fillRect(-0.05, -2.9, 0.1, 2.9); c.fillStyle = color; c.fillRect(0.05, -2.9, 1.9, 1.2); c.strokeStyle = ink; c.lineWidth = 0.08; c.strokeRect(0.05, -2.9, 1.9, 1.2) }
      }
      c.restore()
    }
    for (const q of f.shots) { const p = at(q.x + q.dir * q.range * q.flight, q.z), o = at(q.x, q.z); c.save(); c.translate(p.x, p.z); c.rotate(-(p.a + (q.dir > 0 ? 0 : Math.PI))); c.fillStyle = sea ? '#22262a' : '#fff0c4'; c.fillRect(-0.05 * spread, -0.4 * spread, 0.1 * spread, 0.85 * spread); c.restore(); if (sea) dot(o.x, o.z, 1.2 + q.flight * 3, `rgba(240,238,228,${0.5 * (1 - q.flight)})`) }
    if (f.fire > 0) {
      const spots: P2[] = b.kind === 'execution' ? [[at(0, 0).x, at(0, 0).z]] : place.burning.map((i) => { const r = ringOf(place.plan.buildings[i], k, 2); return [r.reduce((n, p) => n + p[0], 0) / r.length, r.reduce((n, p) => n + p[1], 0) / r.length] })
      spots.forEach(([x, z], n) => {
        for (let i = 0; i < 9; i++) { const q = (i / 9 + now * 0.35) % 1; dot(x + Math.sin(i * 4 + n) * 2, z + Math.cos(i * 5 + n) * 2 - q, 1.7 * f.fire * (1 - q), q > 0.5 ? '#d8481fb0' : '#ffb545c0') }
        for (let i = 0; i < 9; i++) { const q = (i / 9 + now * 0.08) % 1; dot(x + q * 17, z - q * 9, (1.5 + q * 4.5) * f.fire, `rgba(48,43,40,${0.34 * (1 - q)})`) }
      })
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (b.night) { c.fillStyle = '#0c1a3085'; c.fillRect(0, 0, W, H) } else if (b.fog) { c.fillStyle = '#dfe3e03d'; c.fillRect(0, 0, W, H) }
    if (b.snow) { c.fillStyle = '#ffffffd0'; for (let i = 0; i < 260; i++) c.fillRect(((noise(i) + now * 0.03 + noise(i + 40) * now * 0.02) % 1) * W, ((noise(i + 180) + now * 0.07) % 1) * H, 2 + (i % 3), 2 + (i % 3)) }
  }
  return { draw, resize(w: number, h: number) { const d = Math.min(window.devicePixelRatio || 1, 2); W = canvas.width = w * d; H = canvas.height = h * d }, dispose() { sheet.width = 0 } }
}
function inside([x, y]: P2, r: P2[]): boolean {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c
  return c
}
