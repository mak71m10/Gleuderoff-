export const MON_SIZE = {
  palace: [66, 42], whitecitadel: [150, 150], cathedral: [52, 28], arena: [70, 56], hall: [40, 24], bank: [26, 18], academy: [38, 30], fort: [50, 40], castle: [58, 48],
  warehouse: [30, 13], shipyard: [34, 16], factory: [32, 15], lighthouse: [11, 11], belltower: [9, 9], darktower: [18, 18], market: [24, 13], longhouse: [26, 13]
}
/** имя здания → вид; список задаёт сборщик плана перед построением */
export const KINDS = new Map()
export const kindOf = (name) => KINDS.get(name) ?? null

const wave = (seed) => { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0), h / 4294967296) }
const polygon = (n, soft) => (t) => { const s = Math.PI / n, a = ((t % (2 * s)) + 2 * s) % (2 * s) - s; return Math.min(1 / soft, Math.cos(s) / Math.cos(a) * 1.25) }
const dent = (t, at, wide, deep) => { const d = Math.abs(((t - at + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return 1 - deep * Math.exp(-((d / wide) ** 2)) }

/** Во сколько раз контур города под углом t дальше или ближе обычного овала. */
export function shapeOf(G) {
  const r = wave('form' + (G.formSeed ?? G.seed ?? '')), turn = r() * Math.PI * 2
  const make = {
    round: () => () => 1,
    square: () => (t) => 1.02 / (Math.abs(Math.cos(t)) ** 7 + Math.abs(Math.sin(t)) ** 7) ** (1 / 7) * .92,
    triangle: () => { const f = polygon(3, .74); return (t) => f(t - Math.PI / 3) * 1.08 },
    hexagon: () => { const f = polygon(6, .8); return (t) => f(t) * .86 },
    star: () => (t) => 1 + .2 * Math.cos(5 * (t - turn)),
    bean: () => (t) => dent(t, Math.PI * (1.35 + r.k), .62, .36) * 1.09,
    drop: () => (t) => .86 + .34 * Math.max(0, Math.cos((t - turn) / 2)) ** 5,
    cross: () => (t) => .84 + .26 * Math.cos(2 * t) ** 6,
    blob: () => { const w = [2, 3, 4, 5, 7].map((n) => [n, (r() - .5) * .62 / Math.sqrt(n), r() * 6.283]); return (t) => w.reduce((s, [n, a, p]) => s + a * Math.sin(n * t + p), 1) }
  }
  r.k = (r() - .5) * .3
  const f = (make[G.form] ?? make.round)()
  return (t) => Math.max(.6, Math.min(1.5, f(t)))
}
