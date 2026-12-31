// Своя мелодия «Сороки»: лютня, флейта, бурдон, бубен. Ре дорийский, 3/4, бесшовный круг. node scripts/soroka-music.mjs <файл.wav>
import fs from 'node:fs'
const R = 44100, B = 60 / 104, BARS = 56, LEN = Math.round(BARS * 3 * B * R), PAD = R * 6
const L = new Float32Array(LEN + PAD), Q = new Float32Array(LEN + PAD), W = new Float32Array(LEN + PAD)
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, hz = (n) => 440 * 2 ** ((n - 69) / 12)
const mix = (i, v, p, w) => { if (i < L.length) { L[i] += v * (1 - p) ; Q[i] += v * (1 + p); W[i] += v * w } }
// струна Карплуса и Стронга с мягким щипком
const lute = (n, t, v, p = -.25, d = 2.6) => {
  const T = R / hz(n), N = Math.floor(T), fr = T - N, b = new Float32Array(N + 2); let lp = 0
  for (let i = 0; i < b.length; i++) { lp += .42 * (rnd() * 2 - 1 - lp); b[i] = lp }
  const pick = Math.floor(N * .19), c = b.slice(); for (let i = 0; i < b.length; i++) b[i] = c[i] - .8 * c[(i + pick) % b.length]
  let k = 0, prev = 0; const s = Math.round(t * R), e = Math.min(d * R, L.length - s), damp = n > 66 ? .9945 : .9972
  for (let i = 0; i < e; i++) { const a = b[k], z = b[(k + 1) % b.length], y = a * (1 - fr) + z * fr; b[k] = damp * (.62 * y + .38 * prev); prev = y; k = (k + 1) % b.length
    mix(s + i, y * v * Math.min(1, i / 30) * Math.min(1, (e - i) / 3000), p, .3) }
}
const flute = (n, t, d, v) => {
  const s = Math.round(t * R), e = Math.round((d + .09) * R); let ph = 0, br = 0
  for (let i = 0; i < e && s + i < L.length; i++) { const x = i / R, vib = Math.min(1, Math.max(0, (x - .22) / .3)); ph += hz(n) * (1 + .0045 * vib * Math.sin(2 * Math.PI * 5.1 * x) - .012 * Math.exp(-x * 45)) / R
    const env = Math.min(1, x / .045) * Math.min(1, Math.max(0, d + .09 - x) / .09) * (.86 + .14 * Math.exp(-x * 5)); br += .25 * (rnd() * 2 - 1 - br)
    const a = 2 * Math.PI * ph; mix(s + i, (Math.sin(a) + .16 * Math.sin(2 * a) + .11 * Math.sin(3 * a) + .03 * Math.sin(5 * a) + br * .12) * env * v, .28, .75) }
}
const drone = (n, t, d, v) => { const s = Math.round(t * R), e = Math.round((d + 1.2) * R); let p1 = 0, p2 = 0, lp = 0
  for (let i = 0; i < e && s + i < L.length; i++) { const x = i / R; p1 = (p1 + hz(n) / R) % 1; p2 = (p2 + hz(n) * 1.0032 / R) % 1; lp += .055 * (p1 + p2 - 1 - lp)
    mix(s + i, lp * v * Math.min(1, x / 1.1) * Math.min(1, (d + 1.2 - x) / 1.2) * (.9 + .1 * Math.sin(2 * Math.PI * 2 * x * 104 / 120)), 0, .5) } }
const drum = (t, v, hi) => { const s = Math.round(t * R); let ph = 0, lp = 0
  for (let i = 0; i < R * .5 && s + i < L.length; i++) { const x = i / R; ph += (hi ? 175 : 82) * (1 + .7 * Math.exp(-x * 38)) / R; lp += (hi ? .5 : .12) * (rnd() * 2 - 1 - lp)
    mix(s + i, (Math.sin(2 * Math.PI * ph) * Math.exp(-x * (hi ? 19 : 11)) + lp * .5 * Math.exp(-x * 42)) * v, .08, .35) } }
const jing = (t, v) => { const s = Math.round(t * R); for (const f of [6120, 7480, 9010]) { const a = rnd() * 6; for (let i = 0; i < R * .22; i++) if (s + i < L.length) mix(s + i, Math.sin(a + 2 * Math.PI * f * i / R) * Math.exp(-i / R * 24) * v * .33, .35, .4) } }
const C = { D: [38, 50, 57, 62], C: [36, 48, 55, 60], G: [43, 50, 55, 59], A: [45, 52, 57, 60], F: [41, 48, 57, 60], E: [40, 52, 55, 59] }
const DOR = [0, 2, 4, 5, 7, 9, 11], under = (n) => { const i = DOR.indexOf(n % 12); return i < 2 ? n - n % 12 - 12 + DOR[i + 5] : n - n % 12 + DOR[i - 2] }
// мелодия: [нота, доли]; 8 тактов по 3 доли в куске
const A1 = [[74, 1.5], [76, .5], [77, 1], [76, 1], [74, 1], [72, 1], [74, 1.5], [72, .5], [71, 1], [69, 3], [69, 1], [71, 1], [72, 1], [74, 1], [76, 1], [77, 1], [76, 1.5], [74, .5], [72, 1], [74, 3]]
const A2 = [[74, 1.5], [76, .5], [77, 1], [79, 1], [77, 1], [76, 1], [79, 1.5], [77, .5], [74, 1], [72, 2], [69, 1], [72, 1.5], [74, .5], [76, 1], [74, 1], [72, 1], [71, 1], [71, 1], [72, 1], [71, 1], [74, 3]]
const B1 = [[81, 2], [79, 1], [77, 1], [79, 1], [81, 1], [79, 1.5], [77, .5], [76, 1], [72, 3], [77, 1.5], [79, .5], [77, 1], [74, 1], [76, 1], [74, 1], [71, 1], [72, 1], [74, 1], [76, 3]]
const B2 = [[81, 2], [79, 1], [77, 1], [79, 1], [81, 1], [83, 1.5], [81, .5], [79, 1], [76, 3], [77, 1], [76, 1], [74, 1], [76, 1], [74, 1], [72, 1], [74, .5], [72, .5], [71, 1], [69, 1], [74, 3]]
const hA = 'D C G A F C E D'.split(' '), hB = 'D F C C F D G A'.split(' '), hB2 = 'D F G A F C G D'.split(' ')
const parts = [[A1, hA, 0], [A1, hA, 1], [A2, hA, 2], [B1, hB, 3], [B2, hB2, 3], [A2, hA, 4], [null, hA, 5]]
parts.forEach(([m, h, lv], s) => {
  const t0 = s * 24 * B
  h.forEach((k, b) => { const t = t0 + b * 3 * B, c = C[k], hum = () => rnd() * .012
    lute(c[0] + 12, t + hum(), .5, -.1, 3); const pat = lv === 0 ? [[1, 1], [2, 2]] : [[1, .5], [2, 1], [3, 1.5], [2, 2], [3, 2.5]]
    for (const [i, d] of pat) lute(c[i] + (i === 1 ? 0 : 0), t + d * B + hum(), .3 + rnd() * .06, -.3)
    if (lv >= 1) drone(38, t, 3 * B, lv >= 3 ? .34 : .22), drone(45, t, 3 * B, lv >= 3 ? .2 : .13)
    if (lv >= 2 && lv < 5) { drum(t, .5, 0); drum(t + 2 * B, .22, 1); if (lv >= 3) drum(t + 1.5 * B, .2, 1), drum(t + 2.5 * B, .16, 1), jing(t + B, .06), jing(t + 2 * B, .09) }
    if (lv === 5) { if (b % 2 === 0) lute(c[3] + 12, t + B, .22, .2) } })
  if (m) { let t = t0; for (const [n, d] of m) { if (lv < 1 || lv === 4) lute(n, t + rnd() * .008, .62, .12, 2.2); else if (lv === 1) lute(n, t, .3, .15, 1.6); if (lv >= 1) flute(n, t, d * B * .95, lv === 3 ? .2 : .16)
    if (lv === 3 && d >= 1) lute(n - 12, t, .3, .2, 1.4); if (lv === 4 && d >= 1) flute(under(n), t, d * B * .95, .06); t += d * B } }
})
// хвост круга ложится на начало, потом отзвук каменного зала
for (let i = 0; i < PAD; i++) { L[i] += L[LEN + i]; Q[i] += Q[LEN + i]; W[i] += W[LEN + i] }
const wet = (off) => { const o = new Float32Array(LEN), cb = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ b: new Float32Array(d + off), k: 0, z: 0 })), ap = [225, 556].map((d) => ({ b: new Float32Array(d + off), k: 0 }))
  for (let r = 0; r < 2; r++) for (let i = 0; i < LEN; i++) { let y = 0; for (const c of cb) { const v = c.b[c.k]; c.z = v * .72 + c.z * .28; c.b[c.k] = W[i] * .2 + c.z * .83; c.k = (c.k + 1) % c.b.length; y += v } for (const a of ap) { const v = a.b[a.k], x = y; y = v - x * .5; a.b[a.k] = x + v * .5; a.k = (a.k + 1) % a.b.length } if (r) o[i] = y }
  return o }
const wl = wet(0), wr = wet(23); let pk = 0; for (let i = 0; i < LEN; i++) { L[i] += wl[i] * .55; Q[i] += wr[i] * .55; pk = Math.max(pk, Math.abs(L[i]), Math.abs(Q[i])) }
// по секунде запаса с обеих сторон: круг не зависит от задержки mp3
const N = LEN + 2 * R, out = Buffer.alloc(44 + N * 4); out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40)
for (let i = 0; i < N; i++) { const j = (i - R + LEN) % LEN; out.writeInt16LE(Math.round(Math.tanh(L[j] / pk * 1.25) / Math.tanh(1.25) * 29000), 44 + i * 4); out.writeInt16LE(Math.round(Math.tanh(Q[j] / pk * 1.25) / Math.tanh(1.25) * 29000), 46 + i * 4) }
fs.writeFileSync(process.argv[2], out)
const rms = []; for (let s = 0; s < 7; s++) { let q = 0; const a = Math.floor(s * LEN / 7), b = Math.floor((s + 1) * LEN / 7); for (let i = a; i < b; i++) q += (L[i] / pk) ** 2; rms.push(+Math.sqrt(q / (b - a)).toFixed(3)) }
for (const [n, m] of Object.entries({ A1, A2, B1, B2 })) { const d = m.reduce((s, x) => s + x[1], 0); if (d !== 24) console.log('доли', n, d) }
console.log('круг', (LEN / R).toFixed(4), 'с, громкость по кускам', rms.join(' '))
