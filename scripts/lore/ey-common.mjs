// Общие помощники пяти стран сессии «Эльза и Яна» (Алые Королевства, Империя Йота, Азами Звёздный Клюв, Западная и Восточная Яна).
// Описания рядовых поселений собираются из пулов фраз страны с постоянным зерном (id провинции): результат при каждой сборке один и тот же.
export { F, H, M } from './volna-common.mjs'

/** простой повторяемый случайный выбор по id провинции */
export function seeded(seed) {
  let s = (Number(seed) * 2654435761 + 12345) >>> 0
  const next = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  return { pick: (list) => list[Math.floor(next() * list.length)], next }
}

const KIND = { village: 'деревня', fishing: 'рыбацкое село', town: 'город', port: 'порт', temple: 'святилище', castle: 'замок', city: 'город', tower: 'башня', ruins: 'руины' }

/**
 * Собирает описание: «Имя — деревня <положение>. <деталь>. <быт>.» Пулы страны:
 * where[terrain] — положение (список), detail — детали (общие и по типу), life — быт, tail — «земля; кто живёт».
 */
export function describer(pools) {
  return (province) => {
    const { pick } = seeded(province.id)
    const type = province.settlement?.type ?? 'village'
    const name = province.name
    const where = pools.where[province.terrain] ?? pools.where[1]
    const detail = [...(pools.detail ?? []), ...(pools.byType?.[type] ?? [])]
    const bits = [
      `${name} — ${KIND[type] ?? 'поселение'} ${pick(where)}.`,
      pick(detail).replaceAll('{n}', name),
      pick(pools.life).replaceAll('{n}', name),
    ]
    if (pools.tail) bits.push(pick(pools.tail))
    return bits.join(' ')
  }
}
