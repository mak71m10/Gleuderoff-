import type { Bucket } from '../city3d'

/** Вход в дом: ступени от порога до самой земли, навес на подкосах, крыльцо на столбах. И стог, похожий на стог. */
type V3 = [number, number, number]
type Field = (x: number, z: number) => number
export interface Entry { ch: { solid: Bucket; roof: Bucket }; x: number; z: number; n: [number, number]; rot: number; base: number; len: number; heightAt: Field; free: (x: number, z: number) => boolean; stone: string; dark: string; timber: string; roof: string }

/** Ступени: прямо от двери, а если впереди улица или сосед — вдоль стены. Возвращает сторону, занятую лестницей (0 — прямо) */
export function steps(q: Entry): number {
  const { ch, x, z, n, rot, base, len, heightAt, free, stone, dark } = q, co = Math.cos(rot), si = Math.sin(rot)
  const at = (s: number, d: number): [number, number] => [x + co * s + n[0] * d, z + si * s + n[1] * d]
  const low = (s: number, d: number, w: number): number => Math.min(heightAt(...at(s - w, d)), heightAt(...at(s + w, d)), heightAt(...at(s, d + 0.3)))
  if (base - low(0, 0.7, 0.5) < 0.12) return 0
  const block = (s: number, d: number, top: number, w: number, deep: number, k: number): void => {
    const [px, pz] = at(s, d), foot = Math.min(low(s, d, w / 2), top) - 0.35
    ch.solid.box(px, foot, pz, w, top - 0.07 - foot, deep, k % 2 ? stone : dark, rot)
    ch.solid.box(px, top - 0.07, pz, w + 0.06, 0.07, deep + 0.05, stone, rot)
  }
  const RISE = 0.19, TREAD = 0.3
  let run = 0
  while (run < 16 && base - (run + 1) * RISE > low(0, 0.75 + run * TREAD, 0.6) + 0.04) run++
  const open = Array.from({ length: Math.ceil((run * TREAD + 0.9) / 0.5) }, (_, i) => at(0, 0.5 + i * 0.5)).every((p) => free(...p))
  block(0, 0.36, base, 1.5, 0.74, 0)
  if (run < 3 || open) { for (let i = 0; i < run; i++) block(0, 0.75 + (i + 0.5) * TREAD, base - (i + 1) * RISE, 1.5, TREAD, i); return 0 }
  // вдоль стены в ту сторону, где земля выше
  const side = heightAt(...at(2.4, 0.6)) >= heightAt(...at(-2.4, 0.6)) ? 1 : -1
  for (let i = 0; i < 16; i++) {
    const s = side * (0.75 + (i + 0.5) * TREAD), top = base - (i + 1) * RISE
    if (Math.abs(s) > len / 2 - 0.1 || top < low(s, 0.4, 0.15) + 0.04) break
    block(s, 0.36, top, TREAD, 0.74, i)
  }
  return side
}
/** Навес: пологий скат на двух подкосах точно над дверью */
export function canopy({ ch, x, z, n, rot, base, timber, roof }: Entry, wide = 1.7): void {
  const co = Math.cos(rot), si = Math.sin(rot), P = (s: number, d: number, y: number): V3 => [x + co * s + n[0] * d, base + y, z + si * s + n[1] * d]
  const w = wide / 2, A = P(-w, 0, 2.95), B = P(w, 0, 2.95), C = P(w, 1.05, 2.55), D = P(-w, 1.05, 2.55), low = (v: V3): V3 => [v[0], v[1] - 0.09, v[2]]
  const both = (a: V3, b: V3, c: V3, d: V3, col: string): void => { ch.solid.quad(a, b, c, d, col); ch.solid.quad(d, c, b, a, col) }
  both(A, B, C, D, roof); both(low(A), low(B), low(C), low(D), timber); both(D, C, low(C), low(D), timber); both(A, D, low(D), low(A), timber); both(B, C, low(C), low(B), timber)
  for (const s of [-w + 0.12, w - 0.12]) both(P(s - 0.05, 0.03, 2.02), P(s + 0.05, 0.03, 2.02), P(s + 0.05, 0.9, 2.54), P(s - 0.05, 0.9, 2.54), timber)
}
/** Крыльцо: столбы от земли и крыша, проход к двери открыт */
export function porch(q: Entry): void {
  const { ch, x, z, n, rot, base, heightAt, timber } = q, co = Math.cos(rot), si = Math.sin(rot)
  for (const s of [-1.15, 1.15]) { const px = x + co * s + n[0] * 1.35, pz = z + si * s + n[1] * 1.35, y = heightAt(px, pz) - 0.2; ch.solid.box(px, y, pz, 0.16, base + 2.6 - y, 0.16, timber, rot) }
  ch.solid.box(x + n[0] * 1.35, base + 2.5, z + n[1] * 1.35, 2.6, 0.16, 0.18, timber, rot)
  const P = (s: number, d: number, y: number): V3 => [x + co * s + n[0] * d, base + y, z + si * s + n[1] * d]
  const A = P(-1.45, 0, 3.15), B = P(1.45, 0, 3.15), C = P(1.45, 1.65, 2.62), D = P(-1.45, 1.65, 2.62)
  ch.solid.quad(A, B, C, D, q.roof); ch.solid.quad(D, C, B, A, timber)
}
/** Стог: пузатый бок, округлая макушка, жердь и осыпавшееся сено вокруг */
export function haystack(b: Bucket, x: number, z: number, heightAt: Field, s = 1, turn = 0): void {
  const rings: [number, number][] = [[1.32, 0], [1.02, 0.12], [1.2, 0.55], [1.24, 0.95], [1.1, 1.4], [0.8, 1.82], [0.42, 2.12], [0.1, 2.26]], N = 12, y = heightAt(x, z)
  const at = (i: number, k: number): V3 => { const a = (i / N) * 6.283 + turn, r = rings[k][0] * s * (1 + 0.07 * Math.sin(i * 2.7 + k * 1.3)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; return [px, k ? y + rings[k][1] * s * (1 + 0.04 * Math.sin(i * 1.9)) : heightAt(px, pz) - 0.05, pz] }
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < N; i++) b.quad(at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1), ['#b0924e', '#c7a85c', '#d2b56a', '#bd9d54'][(i * 3 + k * 5) % 4])
  b.cyl(x, y + 2.1 * s, z, 0.05, 0.7 * s, 5, '#6e5334', 0.03)
}
