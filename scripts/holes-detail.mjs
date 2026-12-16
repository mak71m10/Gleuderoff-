// Дыры мира (аудит 15.12.2026): столица и девиз Пустоши Наллы, теги страны у людей Империи и Каяя,
// недостающие связи в relations (по хроникам, раздел «Не решено скриптом» сверки). Шаг конвейера после econ-detail. Идемпотентен.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
export const VERSION = 105
const FROM = 503000

// [id, a, b, kind, договоры, заметка]
const LINKS = [
  ['dq-dj', 'Дзань Цинь', 'Джака', 'trade', ['trade'], 'Дзань Цинь: с 980–981 гг. циньские суда ходят в Харсарум; порох и оружие идут в Джаку (1006 — груз в Харсаруме).'],
  ['dq-lg', 'Дзань Цинь', 'Лагоса', 'trade', ['trade', 'debt'], 'Дзань Цинь: хлеб по морю из Лагосы, с 1008 г. — в счёт расписок.'],
  ['dq-yt', 'Дзань Цинь', 'Ятаган', 'trade', ['trade'], 'Дзань Цинь: циньское зерно для Ятагана (с 993 г.), сигнальный порох через Одзукаву (991).'],
  ['dq-ks', 'Дзань Цинь', 'Кросчжас', 'trade', ['trade'], 'Дзань Цинь: с 984 г. циньские слитки ходят на рынках Хары; серебро и шёлк идут в Кросчжас.'],
  ['dq-oz', 'Дзань Цинь', 'Одзукава', 'trade', ['trade'], 'Дзань Цинь: циньский порох в уставах Одзукавы с 930 г., партия сигнального пороха за лак (993).'],
  ['gv-zo', 'Горы Века', 'Содружество Златайских Общин', 'trade', ['trade'], 'Горы Века: в 1001 г. Тихомир Рудознатец просит у Корфельда железо за соль; Ротманы берут десятую долю.'],
  ['gv-oz', 'Горы Века', 'Одзукава', 'trade', ['trade'], 'Горы Века: юты Одзукавы привозят в Корфельд лаковые лампы для приютов (991).'],
  ['oz-yt', 'Одзукава', 'Ятаган', 'alliance', ['passage', 'trade'], 'Одзукава: Клятва пролива 991 г. — Ятаган принимает мастеров-ютов и подтверждает проводку судов по береговым таблицам Одзукавы.'],
  ['ks-dj', 'Кросчжас', 'Джака', 'trade', ['trade'], 'Кросчжас: соль верблюжьими обозами через Хару и Джаир в Джаку.'],
  ['an-ea', 'Анастар', 'Эль-Амур', 'neutral', [], 'Анастар: с 1007 г. нейтралитет; Эль-Амур упомянут в карточке, но связи не было.'],
  ['an-dj', 'Анастар', 'Джака', 'neutral', [], 'Анастар: Джака упомянута в карточке; через горные тропы идут торговцы.'],
  ['or-nz', 'Орда', 'Незерия', 'neutral', ['tribute'], 'Незерия: с 973 г. кастелян Умекона возит вождям Орды зерно и не воюет; Незерия не платит дани мечом.'],
  ['sp-dd', 'Союз Северных Златайских Полисов', 'Дэодэсия', 'trade', ['trade', 'debt'], 'Союз: Дэодэсия — старая столица и ворота к морю, Союз платит ей пошлину за гавань и покупает в долг; с 971 г. Дэодэсия вышла из Союза.'],
  ['dd-gt', 'Дэодэсия', 'Златайская Гетманщина', 'trade', ['trade'], 'Дэодэсия: Горная караванная идёт от Яворова к Гетманщине; в 995 г. первый ствол пищали отлит по записи Дэодэсии.'],
]

export function applyHolesDetail(world) {
  const byName = new Map(world.states.filter((s) => !s.to).map((s) => [s.base.name, s]))
  const log = { связи: 0, теги: 0, налла: 0, мимо: [] }

  // Пустошь Наллы: столица без престола, девиз
  const nalla = byName.get('Пустошь Наллы')
  if (nalla) {
    const place = {
      id: 'lore-pn-capital', mapId: 'world', x: 3873, y: 4047, from: 300000, to: null, history: [],
      base: { name: 'Пепила', type: 'capital', stateId: nalla.id, population: '7000', ruler: 'Престола нет', image: '', description: 'Пепила — мёртвая столица Королевства пустынь: пустые арки, песок по пояс на улицах и три каменных колодца, вокруг которых живут люди Ибн-Сафар. Столица без престола: правителя в Пустоши нет, но шейхи съезжаются сюда на переговоры о воде, потому что нейтральных колодцев здесь три.' },
    }
    world.places = [...world.places.filter((p) => p.id !== place.id), place]
    nalla.base.capitalId = place.id
    if (!nalla.base.motto) nalla.base.motto = '«Колодец принадлежит тому, кто у него стоит»'
    log.налла = 1
  }

  // связи
  const have = new Set(world.relations.map((r) => [r.a, r.b].sort().join('|')))
  for (const [key, an, bn, kind, treaties, note] of LINKS) {
    const a = byName.get(an), b = byName.get(bn)
    if (!a || !b) { log.мимо.push(`${an} — ${bn}`); continue }
    const pair = [a.id, b.id].sort().join('|')
    const id = `lore-ec-r-${key}`
    const existing = world.relations.find((r) => [r.a, r.b].sort().join('|') === pair)
    if (existing) {
      // пустая «нейтральная» связь из автогенерации заменяется описанной
      if (existing.source === 'auto' && !existing.note) { Object.assign(existing, { kind, treaties, note, source: 'lore' }); log.связи++ }
      continue
    }
    world.relations.push({ id, a: a.id, b: b.id, kind, base: 0, treaties, note, source: 'lore', from: FROM })
    have.add(pair)
    log.связи++
  }

  // теги страны у людей без страны
  const tagFor = (e) => {
    const t = e.base.tags ?? []
    if (t.includes('Монстарги') || t.includes('Великие дома') || ['lore-heribert-steiner', 'lore-margot-vellen'].includes(e.id)) return 'Империя'
    if (e.id === 'lore-kaya-head') return 'Семья Каяя'
    return null
  }
  for (const e of world.entries) {
    if (e.kind !== 'character' || (e.to != null && e.to <= 504000)) continue
    const tag = tagFor(e)
    if (tag && !(e.base.tags ?? []).includes(tag)) { e.base.tags = [...(e.base.tags ?? []), tag]; log.теги++ }
  }

  world.version = Math.max(world.version ?? 1, VERSION)
  return log
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const log = applyHolesDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Дыры мира:', JSON.stringify(log))
}
