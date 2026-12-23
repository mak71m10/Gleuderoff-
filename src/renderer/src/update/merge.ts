// Слияние миров мастера: base — от чего оба ушли, mine — мир на устройстве, theirs — мир из обновления.
// Списки с id сливаются по записям, объекты по полям; тронутое только одной стороной берётся у неё, спорное — у prefer.
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const isObj = (v: Any): boolean => typeof v === 'object' && v !== null && !Array.isArray(v)
export function same(a: Any, b: Any): boolean {
  if (a === b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (!isObj(a) || !isObj(b)) return false
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined)
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]))
}
const keyed = (v: Any): boolean => Array.isArray(v) && v.every((x) => isObj(x) && x.id != null)
/** ключи записей по порядку; в мире есть повторы id, второй такой же получает свой номер */
const keysOf = (v: Any[]): string[] => { const n = new Map<Any, number>(); return v.map((x) => { const k = n.get(x.id) ?? 0; n.set(x.id, k + 1); return k ? `${x.id}#${k}` : String(x.id) }) }
const table = (v: Any[]): Map<string, Any> => { const k = keysOf(v); return new Map(v.map((x, i) => [k[i], x])) }
export interface Changes { added: number; changed: number; removed: number; kept: number }
export function mergeWorld<T>(base: T, mine: T, theirs: T, prefer: 'mine' | 'theirs'): { world: T; changes: Changes } {
  const n: Changes = { added: 0, changed: 0, removed: 0, kept: 0 }
  function go(b: Any, m: Any, t: Any, depth: number): Any {
    if (t === m || same(m, t) || same(b, t)) return m
    // списки мира (люди, страны, места) разбираем и без своих правок: мастеру показываем, сколько пришло нового
    if (depth > 0 && same(b, m) && !(depth === 1 && keyed(m) && keyed(t))) return t
    if (keyed(m) && keyed(t) && (b == null || keyed(b)) && m.length + t.length > 0) {
      const B = table(b ?? []), T = table(t), M = table(m), out: Any[] = []
      for (const [k, x] of M) {
        const old = B.get(k), next = T.get(k)
        if (next === undefined) {
          // в обновлении записи нет: своя новая остаётся; удалённая там уходит, если её здесь не правили
          if (old !== undefined && (prefer === 'theirs' || same(old, x))) { if (depth === 1) n.removed++; continue }
          out.push(x); continue
        }
        const r = go(old, x, next, depth + 1)
        if (depth === 1 && r !== x) n.changed++
        out.push(r)
      }
      for (const [k, x] of T) if (!M.has(k)) {
        const old = B.get(k)
        // здесь запись удалили намеренно
        if (old !== undefined && (prefer === 'mine' || same(old, x))) continue
        if (depth === 1) n.added++
        out.push(x)
      }
      return out
    }
    if (isObj(m) && isObj(t) && (b == null || isObj(b))) {
      const out: Any = {}
      for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = go(b?.[k], m[k], t[k], depth + 1); if (v !== undefined) out[k] = v }
      return out
    }
    if (prefer === 'mine') { n.kept++; return m }
    return t
  }
  const world = go(base, mine, theirs, 0) as T
  return { world, changes: n }
}
