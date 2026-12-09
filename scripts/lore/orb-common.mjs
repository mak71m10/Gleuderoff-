// Общее для пяти орочьих кланов Эльзы (Незерия, Кернуразог, Арк'ран, Марф-Одр, Атьмук): орки и их народы, помощники описаний.
export { F, H, M } from './volna-common.mjs'

export const ORC = 'Орк'
export const HALF = 'Полуорк'
export const OGRE = 'Огр'

/** Устойчивый «случайный» выбор по номеру провинции: результат одинаков при каждой сборке мира */
export const pick = (list, pid, salt = 0) => list[Math.abs(Math.imul(Number(pid) + salt * 7919, 2654435761) >>> 7) % list.length]

/**
 * Описания всех поселений клана: ключевые (`own`) написаны руками, остальные собираются из набора
 * «ремесло + примета». Тип поселения и берег задают дополнительную строку.
 */
export function fillSettlements(provinces, own, pools) {
  const out = { ...own }
  for (const p of provinces) {
    if (out[p.id]) continue
    const t = p.settlement.type
    const head = t === 'fishing' ? pick(pools.shore ?? pools.craft, p.id, 1) : t === 'town' ? pick(pools.town ?? pools.craft, p.id, 2) : pick(pools.craft, p.id, 3)
    const odd = pick(pools.odd, p.id, 4)
    const coast = p.coastal && pools.sea ? ` ${pick(pools.sea, p.id, 5)}` : ''
    out[p.id] = `${p.name} — ${head}. ${odd}${coast}`
  }
  return out
}
