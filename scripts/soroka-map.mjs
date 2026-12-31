// Карты «Сороки» пером: берег, рябь, горы штрихом по карте мира. node scripts/soroka-map.mjs <куда>
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const SRC = 'resources/default-world/maps/base.webp', dst = process.argv[2]
const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', SRC], { encoding: 'utf8' }).trim().split(',').map(Number), k = probe[0] / 8192
const draw = (name, x, y, w, h, W, soft = 1) => {
  const H = Math.round(W * h / w), px = execFileSync('ffmpeg', ['-v', 'error', '-i', SRC, '-vf', `crop=${Math.round(w * k)}:${Math.round(h * k)}:${Math.round(x * k)}:${Math.round(y * k)},scale=${W}:${H}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 })
  const N = W * H, sea = new Uint8Array(N), lum = new Float32Array(N), rock = new Float32Array(N)
  for (let i = 0; i < N; i++) { const r = px[3 * i], g = px[3 * i + 1], b = px[3 * i + 2]; sea[i] = b > r + 14 && b > g * .98 && r < 70 ? 1 : 0; lum[i] = (r * .3 + g * .59 + b * .11) / 255; rock[i] = Math.max(r, g, b) - Math.min(r, g, b) < 24 && !sea[i] ? 1 : 0 }
  // расстояние до берега: два прохода
  const D = new Float32Array(N).fill(1e6); for (let i = 0; i < N; i++) if (!sea[i]) D[i] = 0
  const rel = (i, j, c) => { if (D[j] + c < D[i]) D[i] = D[j] + c }
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; rel(i, i - 1, 1); rel(i, i - W, 1); rel(i, i - W - 1, 1.41); rel(i, i - W + 1, 1.41) }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; rel(i, i + 1, 1); rel(i, i + W, 1); rel(i, i + W + 1, 1.41); rel(i, i + W - 1, 1.41) }
  const bl = (a, r) => { const t = new Float32Array(N), o = new Float32Array(N); for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0) t[y * W + x] = s / (2 * r + 1) } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += t[(y + r) * W + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * W + x]; if (y >= 0) o[y * W + x] = s / (2 * r + 1) } } return o }
  const rk = bl(rock, 3), base = bl(lum, 9), fine = bl(lum, 1), out = Buffer.alloc(N * 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let ink = 0
    if (sea[i]) { const d = D[i]; if (d < 2.2) ink = .95; else for (const [at, v] of [[7, .6], [13, .42], [20, .28], [28, .16]]) if (Math.abs(d - at) < .8) ink = v * (.7 + .3 * Math.sin(x * .13 + y * .07)); if (!ink && d > 34 && y % 9 === 0 && Math.sin(x * .021 + y * 1.7) > .35) ink = .13 }
    else { const m = Math.min(1, Math.max(0, (rk[i] - .35) * 2.2)), dk = (base[i] - fine[i]) * 7
      if (m > 0) { const sh = Math.max(0, dk + .16); const h1 = (x + y * 1.0) % 5 < 1.6, h2 = (x - y + 4000) % 6 < 1.4; ink = m * (sh > .1 && h1 ? .5 + sh * .5 : 0) + m * (sh > .42 && h2 ? .4 : 0) + m * (sh > .75 ? .35 : 0) }
      else if (dk > .22 && (x * 7 + y * 13) % 11 < 3) ink = .3 }
    ink = Math.min(.95, ink) * (sea[i] ? 1 : soft); const a = [239, 226, 198], c = [38, 27, 20]; for (let q = 0; q < 3; q++) out[3 * i + q] = a[q] + (c[q] - a[q]) * ink }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-quality', '82', `${dst}/${name}.webp`], { input: out }); console.log(name, W, H)
}
draw('карта-глубь', 3560, 640, 2100, 1240, 1500, .5)
draw('карта-мир', 0, 0, 8192, 4672, 1700)
