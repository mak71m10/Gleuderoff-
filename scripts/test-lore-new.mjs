import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import noksvord, { NOKSVORD_BASES } from './lore/noksvord.mjs'
import orda, { ORDA_CLANS } from './lore/orda.mjs'
import jaka, { JAKA_HOUSES, JAKA_MINBARS } from './lore/jaka.mjs'
import yatagan, { YATAGAN_HOUSES } from './lore/yatagan.mjs'
import { applyJakaDetail, JAKA_SETTLEMENTS, JAKA_BASES } from './jaka-detail.mjs'
import { applyYataganDetail, YATAGAN_SETTLEMENTS, YATAGAN_BASES } from './yatagan-detail.mjs'
import { applyOzukawaDetail } from './ozukawa-detail.mjs'
import { applyVekaDetail } from './veka-detail.mjs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const sourceLore = (name) => read('source-lore/' + name + '.md')
const snapshot = JSON.parse(read('resources/default-world/world.json'))
const yearDays = snapshot.calendar.months.reduce((sum, month) => sum + month.days, 0)
const Y = (year) => (year > 0 ? year - 1 : year) * yearDays
const yearOf = (date) => Math.floor(date / yearDays) + (date < 0 ? 0 : 1)
const countries = [
  ['Ноксворд', 'nx', noksvord, null, 'nx-manifest', 'Канцелярия встречной марки'],
  ['Орда', 'or', orda, null, 'or-pole', 'Мера сухого года'],
  ['Джака', 'jk', jaka, applyJakaDetail, 'jk-divan', 'Диван Девяти минбаров'],
  ['Ятаган', 'yt', yatagan, applyYataganDetail, 'yt-bakufu', 'Ставка Трёх Ширм (Бакуфу Целенталя)'],
  ['Одзукава', 'oz', null, applyOzukawaDetail, 'oz-tide-office', 'Служба двух башен'],
  ['Горы Века', 'gv', null, applyVekaDetail, 'gv-road-vow', 'Обет дороги'],
]
const world = structuredClone(snapshot)
const prefixes = countries.map(([, prefix]) => 'lore-' + prefix + '-')
world.entries = world.entries.filter(({ id }) => !prefixes.some((prefix) => id.startsWith(prefix)))
const E = (key, kind, name, { from = null, to = null, links = {}, ...fields } = {}) => {
  world.entries.push({
    id: 'lore-' + key, kind, from, to,
    base: {
      ...fields, name,
      links: Object.fromEntries(Object.entries(links).map(([relation, target]) => [
        relation, target && !target.startsWith('lore-') ? 'lore-' + target : target,
      ])),
    },
  })
}
for (const [, , seed, detail] of countries) {
  seed?.({ E, Y, world })
  detail?.(world, Y)
}

const entries = new Map(world.entries.map((entry) => [entry.id, entry]))
const published = new Map(snapshot.entries.map((entry) => [entry.id, entry]))
const provinces = new Map(snapshot.provinces.map((province) => [province.id, province]))
const entry = (key) => entries.get('lore-' + key)
const places = new Map(world.places.map((place) => [place.id, place]))
const spouses = ['spouse', 'spouse2', 'spouse3']
const tracked = ({ kind }) => ['character', 'dynasty', 'organization', 'event'].includes(kind)
const comparableFields = ({ kind, from, to, base }) => ({
  kind, from: from ?? null, to: to ?? null, name: base.name,
  relations: base.links ?? {}, seat: base.props?.seat, residence: base.props?.residence,
  headquarters: base.props?.headquarters,
  // Сводка события может содержать год или название даже при совпадающем ID.
  event: kind === 'event' ? base.summary : undefined,
})

function checkPerson(person, settlementNames) {
  const { id, from, to, base: { links, props } } = person
  assert.ok(Number.isInteger(from) && from <= snapshot.calendar.present, id + ' — год рождения')
  assert.ok(to == null || (Number.isInteger(to) && to > from && to <= snapshot.calendar.present),
    id + ' — год смерти')
  if (props?.residence) assert.ok(settlementNames.has(props.residence), id + ' — место жительства')
  if (links.dynasty) assert.equal(entries.get(links.dynasty)?.kind, 'dynasty', id + ' — дом')
  for (const [relation, gender] of [['father', 'Мужской'], ['mother', 'Женский']]) {
    if (!links[relation]) continue
    const parent = entries.get(links[relation])
    assert.equal(parent?.kind, 'character', id + ' — ' + relation)
    assert.equal(parent.base.props.gender, gender, id + ' — пол родителя')
    assert.ok(parent.from < from, id + ' — родитель должен быть старше')
    const lastBirthYear = parent.to == null ? Infinity : yearOf(parent.to) + (relation === 'father' ? 1 : 0)
    assert.ok(yearOf(from) <= lastBirthYear, id + ' — дата рождения после смерти родителя')
  }
  for (const relation of spouses) {
    if (!links[relation]) continue
    const partner = entries.get(links[relation])
    assert.equal(partner?.kind, 'character', id + ' — супруг')
    assert.notEqual(partner.id, id, id + ' — брак с собой')
    assert.ok(spouses.some((key) => partner.base.links[key] === id), id + ' — обратная ссылка супруга')
  }
}

const drift = []
for (const [name, prefix, , , organKey, organName] of countries) {
  const state = world.states.find((item) => item.base.name === name)
  assert.ok(state, name)
  const settlementNames = new Set(snapshot.provinces.filter((province) =>
    province.settlement && province.owners.at(-1)?.[1] === state.id).map((province) => province.name))
  const capital = places.get(state.base.capitalId)
  assert.ok(settlementNames.has(capital?.base.name), name + ' — столица')
  const oldCapitalId = snapshot.states.find(({ id }) => id === state.id).base.capitalId
  assert.equal(snapshot.places.find(({ id }) => id === oldCapitalId)?.base.name, capital.base.name)
  const expectedPrefix = 'lore-' + prefix + '-'
  const records = world.entries.filter((record) => record.id.startsWith(expectedPrefix) && tracked(record))
  assert.equal(new Set(records.map(({ id }) => id)).size, records.length, name + ' — повторные ID')
  for (const record of records) {
    const { id, kind, base } = record
    if (kind === 'character') checkPerson(record, settlementNames)
    if (kind === 'dynasty') assert.ok(settlementNames.has(base.props.seat), id + ' — гнездо дома')
    if (kind === 'organization') {
      const seats = base.props?.headquarters ?? base.props?.seat ?? ''
      // После запятой у штаба может стоять название здания.
      for (const seat of seats.split(', ')[0].split(' и ').filter(Boolean)) {
        assert.ok(settlementNames.has(seat), id + ' — штаб в ' + seat)
      }
    }
    const old = published.get(id)
    if (!old || !isDeepStrictEqual(comparableFields(record), comparableFields(old))) drift.push(id)
  }
  for (const record of snapshot.entries.filter((item) => item.id.startsWith(expectedPrefix) && tracked(item))) {
    if (!entries.has(record.id)) drift.push(record.id)
  }
  for (const { id, date, patch } of state.history) {
    if (!id.startsWith(expectedPrefix) || !patch.rulerId) continue
    const ruler = entries.get(patch.rulerId)
    assert.equal(ruler?.kind, 'character', id + ' — действующий правитель')
    assert.ok(ruler.from <= date && (ruler.to == null || yearOf(date) <= yearOf(ruler.to)), id + ' — годы жизни правителя')
  }
  assert.equal(entry(organKey)?.kind, 'organization')
  assert.equal(entry(organKey).base.name, organName)
  console.log(name + ' — ' + records.length + ' карточек')
}

// Имена в скриптах с числовыми ссылками проверяем по провинциям карты.
const namedProvinces = [
  ...Object.entries(NOKSVORD_BASES).map(([name, id]) => [id, name]),
  ...JAKA_MINBARS.map(({ provId, city }) => [provId, city]),
  ...JAKA_HOUSES.map(([, , , , , , name, id]) => [id, name]),
  ...YATAGAN_HOUSES.map(([, , , , , , name, id]) => [id, name]),
  ...[JAKA_BASES, YATAGAN_BASES].flatMap(({ capital, army, navy }) =>
    [capital, ...army, ...navy].map(({ id, name }) => [id, name])),
]
for (const [id, name] of namedProvinces) assert.equal(provinces.get(id)?.name, name, 'Провинция ' + id)
for (const { id, seat } of ORDA_CLANS) assert.equal(places.get('lore-or-seat-' + id)?.base.name, seat)
for (const descriptions of [JAKA_SETTLEMENTS, YATAGAN_SETTLEMENTS]) {
  for (const [id, description] of Object.entries(descriptions)) {
    assert.ok(description.startsWith(provinces.get(Number(id)).name + ' '), 'Описание провинции ' + id)
  }
}

// Именованные строки source-lore с привязкой к провинции.
for (const [name, prefix] of countries) {
  const source = sourceLore(name)
  const stateId = world.states.find((state) => state.base.name === name).id
  for (const line of source.split(/\r?\n/)) {
    const row = /^(?:\|\s*([^|]+?)\s*\|\s*(\d{4})\s*\||\|\s*(\d{4})\s+([^|]+?)\s*\||- \*\*(.+?)\*\*\s*\(\x60(\d{4})\x60)/.exec(line)
    if (!row) continue
    const [, nameFirst, firstId, secondId, idFirst, boldName, thirdId] = row
    const id = Number(firstId ?? secondId ?? thirdId)
    assert.equal(provinces.get(id)?.name, nameFirst ?? idFirst ?? boldName, prefix + ' — source-lore, провинция ' + id)
    assert.equal(provinces.get(id).owners.at(-1)?.[1], stateId, prefix + ' — владелец провинции ' + id)
  }
}

// Родители из таблиц домов и кланов в source-lore.
for (const [prefix, families] of [
  ['nx', [
    ['gert', 'arn', 'ida'], ['elin', 'gert', 'mara'], ['jon', 'gert', 'mara'],
    ['sila', 'stef', 'elin'], ['konrad', 'hart', 'els'], ['vik', 'konrad', 'beata'],
    ['reda', 'konrad', 'beata'], ['oswin', null, 'ida'], ['dora', 'oswin', 'hera'],
    ['nel', 'rich', 'vena'], ['stef', 'karl', 'reya'],
  ]],
  ['or', [
    ['ugra', 'gor', 'izha'], ['sark', 'beg', 'ugra'], ['sela', 'beg', 'ugra'],
    ['grash', 'khul', 'avga'], ['kora', 'mork', 'chira'], ['tur', 'darg', 'urla'],
    ['bask', 'ul', 'rukha'],
  ]],
]) {
  for (const [child, father, mother] of families) {
    const { links } = entry(prefix + '-' + child).base
    const parentId = (parent) => parent === null ? undefined : 'lore-' + prefix + '-' + parent
    assert.deepEqual([links.father, links.mother], [parentId(father), parentId(mother)], child + ' — родители по source-lore')
  }
}
assert.equal(yearOf(entry('nx-arn').to), 991)
assert.equal(yearOf(entry('or-gor').to), 988)
assert.equal(yearOf(entry('or-ugra').to), 1002)
const yusuf = entry('jk-yusuf-heir')
assert.match(sourceLore('Джака'), /беки не признавали его племянника/)
assert.equal(yusuf.base.name, 'Юсуф')
assert.match(yusuf.base.title, /Племянник и преемник Касима/)
assert.ok(!yusuf.base.links.father && !yusuf.base.links.mother)
assert.match(entry('jk-ev-995-3').base.summary, /Каслифана и Дахабида/)
const schism = entry('jk-ev-1004-5')
assert.match(schism.base.summary, /Пять минбаров объявляют Немую хутбу/)
const schismYears = entry('jk-divan').base.khutba.years.filter(({ y }) => y === 1004 || y === 1005)
assert.deepEqual(schismYears.map(({ silent, spoken }) => [silent.length, spoken.length]), [[5, 4], [5, 4]])
assert.equal(yearOf(entry('jk-qasim').to), 1003)
assert.equal(yearOf(entry('yt-masato').to), yearOf(entry('yt-ev-1004-8').from))
const kazumaStart = entry('yt-ev-1005').from
assert.equal(kazumaStart, world.states.find(({ base }) => base.name === 'Ятаган').history
  .find(({ patch }) => patch.rulerId === 'lore-yt-kazuma').date)
assert.equal(yearOf(kazumaStart) - yearOf(entry('yt-kazuma').from), 19)
assert.equal(entry('yt-legion-border').base.name, 'I легион «Пограничный»')
assert.equal(entry('yt-legion-river').base.name, 'II легион «Речной»')
assert.ok(sourceLore('Ятаган').includes(entry('yt-legion-border').base.name))
assert.ok(sourceLore('Ятаган').includes(entry('yt-legion-river').base.name))
assert.ok(sourceLore('Одзукава').includes(entry('oz-tide-office').base.name))
assert.ok(sourceLore('Горы Века').includes(entry('gv-road-vow').base.name))
assert.equal(places.get('lore-oz-sokokihara').base.type, 'ruins')
assert.equal(entry('oz-suzu').base.props.residence, undefined)
assert.match(entry('oz-suzu').base.body, /буя близ руин Сококихары/)

if (drift.length) {
  const message = 'Снимок world.json отличается от скриптов: ' + drift.join(', ')
  if (process.argv.includes('--strict-world')) assert.fail(message)
  console.log(message)
}
console.log('Лор шести стран проверен в памяти.')
