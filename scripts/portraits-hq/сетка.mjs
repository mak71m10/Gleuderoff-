// Убирает сетку Z-Image (узор с шагом ровно 4 точки на исходном рисунке). clean(buf, шаг) → sharp raw; сила(buf) — мера сетки 0…1.
import sharp from 'sharp'
export async function clean(input, step = 4) {
  const { data, info: { width: W, height: H, channels: C } } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  // окно шириной ровно в шаг (дробная ширина — весом краёв) обнуляет узор и его кратные
  const r = step / 2, n = Math.ceil(r - .5), k = Array.from({ length: 2 * n + 1 }, (_, i) => Math.max(0, Math.min(1, r + .5 - Math.abs(i - n)))), s = k.reduce((a, b) => a + b), out = new Float32Array(data.length), tmp = new Float32Array(data.length)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < C; c++) { let v = 0; for (let i = -n; i <= n; i++) v += k[i + n] * data[(y * W + Math.min(W - 1, Math.max(0, x + i))) * C + c]; tmp[(y * W + x) * C + c] = v / s }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < C; c++) { let v = 0; for (let i = -n; i <= n; i++) v += k[i + n] * tmp[(Math.min(H - 1, Math.max(0, y + i)) * W + x) * C + c]; out[(y * W + x) * C + c] = v / s }
  return sharp(Buffer.from(Uint8ClampedArray.from(out)), { raw: { width: W, height: H, channels: C } }).sharpen({ sigma: 2.2, m1: .6, m2: 2.6 }).png().toBuffer()
}
export async function power(input) {
  const { data, info: { width: W, height: H } } = await sharp(input).greyscale().raw().toBuffer({ resolveWithObject: true }), ac = new Float64Array(13)
  for (let y = 20; y < H - 20; y += 2) { const d = []; for (let x = 1; x < W - 1; x++) d.push(data[y * W + x - 1] - 2 * data[y * W + x] + data[y * W + x + 1]); for (let k = 0; k < 13; k++) for (let i = 0; i < d.length - k; i++) ac[k] += d[i] * d[i + k] }
  return Math.max(...[...ac].slice(3)) / ac[0]
}
