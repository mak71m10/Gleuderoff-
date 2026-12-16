/** Разбор компактной строки узла древа (общей для общих и национальных узлов). */

export const KINDS = { t: 'tech', m: 'magic', i: 'institution', r: 'resource' }

export function parseNode(line, [id, k, tier, name, what, gives, needs, extra]) {
  return {
    id, line, kind: KINDS[k], tier, name, what,
    gives: gives.split(';').map((s) => s.trim()).filter(Boolean),
    needs: (needs || '').split('|').filter(Boolean).map((p) => {
      const i = p.indexOf(':')
      return { id: p.slice(0, i), why: p.slice(i + 1) }
    }),
    ...(extra ?? {})
  }
}
