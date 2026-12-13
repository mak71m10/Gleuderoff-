// Общее у пяти орочьих кланов первой пары сессий (Хай-рок, Рогтер-зок, Крел-уру, Дрофтарруг, Рифлердер).
export { F, H, M } from './volna-common.mjs'

const TERRAIN = { 1: 'Равнина', 2: 'Лес', 3: 'Холмы', 4: 'Горы', 5: 'Высокие горы', 6: 'Каменистая пустошь' }

/**
 * Описания для тех провинций клана, которым автор не написал отдельного текста.
 * flavor: { folk, kinds: { тип: [варианты] }, trades: [8 предложений], details: [7 предложений] } — 8 и 7 взаимно просты,
 * поэтому у 56 деревень не повторяется пара «ремесло + деталь». Порядок провинций — по возрастанию id, результат всегда один.
 */
export function fillSettlements(world, spec) {
  const owned = world.provinces.filter((p) => p.owners?.at(-1)?.[1] === spec.stateId).sort((a, b) => a.id - b.id)
  const { flavor } = spec
  const area = (p) => world.adminRegions.find((a) => a.id === p.areaId)?.name ?? ''
  let n = 0
  for (const p of owned) {
    if (spec.settlements[p.id]) continue
    const type = p.settlement?.type ?? 'village'
    const kinds = flavor.kinds[type] ?? flavor.kinds.village
    const kind = kinds[n % kinds.length]
    const trade = flavor.trades[n % flavor.trades.length]
    const detail = flavor.details[(n * 3 + 1) % flavor.details.length]
    spec.settlements[p.id] = `${p.name} — ${kind} округа «${area(p)}». ${trade} ${detail} ${TERRAIN[p.terrain] ?? 'Земля'}; ${flavor.folk}.`
    n++
  }
  return owned
}
