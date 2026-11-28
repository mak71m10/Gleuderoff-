// Общие мелочи «паков» старых стран Лоры (scripts/lore/old/<ключ>.mjs), которые собирает scripts/old-lora-detail.mjs.
export const H = (layout, colors, emblem, emblemColor) => ({ layout, colors, emblem, emblemColor })
export const M = 'Мужской'
export const F = 'Женский'

/** Детерминированный случай: у каждой страны свой зерно, чтобы повторный прогон давал тот же мир */
export const rndFrom = (seed) => {
  let s = seed >>> 0
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  return { rnd, pick: (a) => a[Math.floor(rnd() * a.length)], chance: (p) => rnd() < p }
}
