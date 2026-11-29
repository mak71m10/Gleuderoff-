// Пакетная проверка и профилирование всех ~2790 планов городов (Этап 6)
// Не изменяет исходные .plan.json и world.json — только анализирует и выводит отчёт.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = 'resources/default-world/maps/cities'
const files = readdirSync(DIR).filter((f) => f.endsWith('.plan.json')).sort()

const ERA_BY_STYLE = {
  norse: 'nordic', viking: 'nordic', exile: 'nordic',
  dwarf: 'dwarven', deep: 'dwarven',
  gnome: 'gnomish',
  elf: 'elven', silva: 'elven', ondr: 'elven',
  alpine: 'alpine', kranz: 'alpine',
  cray: 'maritime', pavil: 'maritime', pirt: 'maritime', vuf: 'maritime',
  south: 'renaissance', kaya: 'renaissance', lrsv: 'renaissance', lyria: 'renaissance', she: 'renaissance', tos: 'renaissance',
  styria: 'gothic', bezd: 'gothic', bolet: 'gothic', ntow: 'gothic', okr: 'gothic', buv: 'gothic', lup: 'gothic', osh: 'gothic',
  kagia: 'eastern', kogal: 'eastern', tavar: 'eastern', etow: 'eastern', dctm: 'eastern', nall: 'eastern'
}

const t0 = performance.now()
let ok = 0
let withWarnings = 0
let failed = 0
let totalBuildings = 0
let withTerrain = 0
const eras = new Map()
const broken = []

for (const f of files) {
  const slug = f.replace(/\.plan\.json$/, '')
  try {
    const plan = JSON.parse(readFileSync(join(DIR, f), 'utf8'))
    const k = plan.scene?.s || 1
    const style = plan.scene?.style || 'empire'
    const era = ERA_BY_STYLE[style] || 'medieval'
    eras.set(era, (eras.get(era) || 0) + 1)
    if (plan.scene?.terrain?.h?.length) withTerrain++

    const blds = Array.isArray(plan.buildings) ? plan.buildings : []
    totalBuildings += blds.length
    let badPoly = 0
    for (const b of blds) {
      if (!Array.isArray(b) || b.length < 8) { badPoly++; continue }
      for (let i = 2; i < b.length; i++) if (!Number.isFinite(b[i] / k)) { badPoly++; break }
    }
    if (blds.length === 0) {
      failed++
      broken.push(`${slug}: 0 зданий`)
    } else if (badPoly > 0) {
      withWarnings++
      if (broken.length < 15) broken.push(`${slug}: ${badPoly} вырожденных контуров`)
    } else {
      ok++
    }
  } catch (e) {
    failed++
    broken.push(`${slug}: ${e.message}`)
  }
}

const dt = ((performance.now() - t0) / 1000).toFixed(2)
console.log(`Проверено планов: ${files.length} за ${dt} с`)
console.log(`Без замечаний: ${ok}, с предупреждениями: ${withWarnings}, ошибок: ${failed}`)
console.log(`Всего зданий в базе: ${totalBuildings}, с рельефом мира (terrain): ${withTerrain}`)
console.log('Распределение по архитектурным эпохам:')
for (const [era, cnt] of [...eras.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${era}: ${cnt}`)
}
if (broken.length) {
  console.log('Примеры замечаний:')
  for (const b of broken) console.log(`  - ${b}`)
}
process.exit(failed > 0 ? 1 : 0)
