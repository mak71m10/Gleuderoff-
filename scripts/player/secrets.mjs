// Предложения открытого лора, которые пересказывают тайну той же страны: на сайт и к игрокам они не идут.
// Сверяем с записями `secret` по редким общим словам; явные обороты («на самом деле», «втайне») режем всегда.
export const HIDDEN = /(^|[^а-яё])(тайно|втайне|на самом деле|никто не знает, что|мало кто знает, что)(?![а-яё])/i
const stems = (t) => new Set((String(t).toLowerCase().match(/[а-яё]{4,}/g) ?? []).map((x) => x.slice(0, 6)))
const sentences = (t) => String(t ?? '').split(/(?<=[.!?;»])\s+|\n/).filter((x) => x.length > 30)

export function secretFilter(w) {
  const rare = new Map(), by = new Map(), cache = new Map()
  let total = 0, cut = 0
  const hidden = [...w.entries, ...w.states].filter((e) => e.base.secret).map((e) => ({ e, list: sentences(e.base.secret).map(stems) }))
  for (const h of hidden) for (const s of h.list) { total++; for (const k of s) rare.set(k, (rare.get(k) ?? 0) + 1) }
  const weight = (k) => Math.log(total / (rare.get(k) ?? total))
  for (const { e, list } of hidden) for (const name of new Set([...(e.base.tags ?? []), e.base.name])) by.set(name, [...(by.get(name) ?? []), ...list.map((s) => ({ s, full: Math.min(60, [...s].reduce((a, k) => a + weight(k), 0)) }))])
  const secretsOf = (names) => { const key = names.join('|'); if (!cache.has(key)) {
    // слово → в каких тайнах встречается: у книг сверяются тайны всех стран сразу, перебор каждой шёл полминуты
    const list = names.flatMap((n) => by.get(n) ?? []), index = new Map()
    list.forEach(({ s }, i) => { for (const k of s) { const at = index.get(k); if (at) at.push(i); else index.set(k, [i]) } })
    cache.set(key, { list, index })
  } return cache.get(key) }
  const tells = (x, names) => {
    if (x.length < 25) return false
    const { list, index } = secretsOf(names)
    if (!list.length) return false
    const q = stems(x)
    const hit = new Map()
    for (const k of q) for (const i of index.get(k) ?? []) { const h = hit.get(i) ?? [0, 0]; h[0] += weight(k); h[1]++; hit.set(i, h) }
    for (const [i, [v, n]] of hit) if (n >= 4 && v / list[i].full > 0.36) return true
    return false
  }
  /** открытый текст без выдающих предложений; names — страны и имена, чьи тайны сверяем */
  const clean = (t, names) => typeof t !== 'string' ? t : t.split('\n').map((l) => l.split(/(?<=[.!?…»;])\s+(?=[А-ЯЁа-яё«*—-])/).filter((x) => { const bad = HIDDEN.test(x) || tells(x, names); if (bad) cut++; return !bad }).join(' ')).join('\n').trim().replace(/;$/, '.')
  return { clean, tells, count: () => cut }
}
