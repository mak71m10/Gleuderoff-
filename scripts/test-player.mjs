// node scripts/test-player.mjs — синтетические данные, реальный файл кодов не нужен.
import assert from 'node:assert/strict'
import { createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import { exportWorld, prepare } from './player/export.mjs'
import { playerWorld } from './player/full.mjs'
import { makeUpdate } from './player/diff.mjs'
import { install } from '../src/renderer/src/player/updates.ts'

function decrypt(id, block, password) {
  const b = Buffer.from(block, 'base64')
  assert.equal(b.toString('ascii', 0, 4), 'GCB1')
  const key = pbkdf2Sync(password, b.subarray(4, 20), 600000, 32, 'sha256')
  const aes = createDecipheriv('aes-256-gcm', key, b.subarray(20, 32))
  aes.setAAD(Buffer.from('GCB1:' + id))
  aes.setAuthTag(b.subarray(-16))
  return JSON.parse(gunzipSync(Buffer.concat([aes.update(b.subarray(32, -16)), aes.final()])))
}

const dir = await mkdtemp(join(tmpdir(), 'gleuderoff-player-'))
const path = name => join(dir, name)
const json = (name, obj) => writeFile(path(name), JSON.stringify(obj))
const blob = async name => new Blob([await readFile(path('out/' + name))])
const codes = Object.fromEntries(['a', 'b', 'c'].map(k => [k, randomBytes(24).toString('hex')]))
const hidden = 'СТРОГО СЕКРЕТНО'
const world = {
  calendar: { present: 2, months: [{ name: 'Май', days: 30 }] }, name: 'Тест', maps: [],
  states: [
    { id: 'a', base: { name: 'А', capitalId: 'home', rulerId: 'king', secret: hidden,
      government: 'Королевство: ' + hidden, econ: { treasury: 15678 }, military: { companies: [hidden] },
      heraldry: { layout: 'plain', colors: ['#112233'], secret: hidden } },
      history: [{ date: 1, patch: { secret: hidden, religion: 'Свет' } }] },
    { id: 'b', base: { name: 'Б', secret: 'Чужая тайна' } }
  ],
  provinces: [{ id: 1, areaId: 'area', state: 'a', owners: [[null, 'a']], pop: 12345 }],
  adminRegions: [{ id: 'area', econ: { granary: 12345 } }],
  vpiLog: [
    { id: '1', state: 'А', date: 1, public: 'Цена сделки 15678', reply: 'Ответ А', order: 'ПРИКАЗ', title: 'ПРИКАЗ', verdict: 'ВЕРДИКТ', changes: ['ПРАВКИ'] },
    { id: '2', state: 'Б', date: 2, reply: 'Ответ Б', verdict: 'ВЕРДИКТ' },
    { id: '3', state: 'Б', date: 2, public: 'Мир заключён' },
    { id: '4', state: 'А', date: 2, verdict: 'ВЕРДИКТ', public: ' ' }
  ],
  market: { trades: [{ stateId: 'a', price: 15678 }] },
  places: [{ id: 'home', base: { name: 'Град', stateId: 'a', description: hidden } }],
  entries: [
    { id: 'king', kind: 'character', base: { tags: ['А'], name: 'Иван', image: 'portraits/king.webp', secret: hidden } },
    { id: 'law', kind: 'organization', base: { tags: ['А'], council: hidden } },
    { id: 'e1', kind: 'event', from: 1.00000000001, base: { name: 'Коронация', secret: hidden } }
  ],
  relations: [{ a: 'a', b: 'b', kind: 'war', note: hidden }, { a: 'b', b: 'a', kind: 'trade' }],
  armies: [{ stateId: 'a', name: hidden }, { stateId: 'b', name: 'Чужая армия' }],
  events: [{ id: 'e2', date: 5, title: 'Праздник', description: hidden }]
}
try {
  await mkdir(path('portraits'))
  await sharp({ create: { width: 180, height: 240, channels: 3, background: '#cba' } }).webp().toFile(path('portraits/king.webp'))
  await json('old.json', world)
  await json('keys.json', codes)
  await assert.rejects(prepare(path('old.json'), { a: codes.a }), /кода страны b/)
  await exportWorld(path('old.json'), path('out'), path('keys.json'))
  const start = await install(undefined, await blob('начало.gup'))
  const pub = await readFile(path('out/public.json'), 'utf8')
  assert.deepEqual(start.public, JSON.parse(pub))
  assert.doesNotMatch(pub, /secret|15678|12345|econ|military|СТРОГО|Чужая|council/)
  assert.equal(start.public.states[0].government, 'Королевство')
  assert.equal(start.public.relations.length, 1)
  assert.equal(start.public.events.length, 2)
  assert.equal(start.public.events[0].date, 1)
  assert.equal((await sharp(Buffer.from(start.public.portraits.king.split(',')[1], 'base64')).metadata()).height, 150)
  assert.deepEqual((await readdir(path('out/private'))).sort(), ['a.bin', 'b.bin'])
  assert.equal((await readFile(path('out/private/a.bin'))).toString('base64'), start.blocks.a)
  assert.throws(() => decrypt('a', start.blocks.a, codes.b))
  assert.throws(() => decrypt('b', start.blocks.a, codes.a))
  const own = decrypt('a', start.blocks.a, codes.a)
  assert.equal(own.entries[1].base.council, hidden)
  assert.deepEqual(own.replies, [{ id: '1', state: 'А', date: 1, reply: 'Ответ А' }])
  assert.doesNotMatch(JSON.stringify(own), /ПРИКАЗ|ВЕРДИКТ|ПРАВКИ|verdict|Ответ Б/)
  // Полная сборка. Проверяем записанный общий мир и оба расшифрованных блока.
  await json('full.json', { ...world, armies: [], provinces: [], market: undefined,
    states: world.states.map(({ id, base }) => ({ id, base: { name: base.name }, history: [], factions: [] })) })
  await playerWorld(path('full.json'), path('full'), path('keys.json'), path('нет-базы')) // в пробном мире героев нет
  const shared = await readFile(path('full/world.json'), 'utf8')
  assert.deepEqual(JSON.parse(shared).vpiLog, [
    { id: '1', date: 1, state: 'А', public: 'Цена сделки 15678' },
    { id: '3', date: 2, state: 'Б', public: 'Мир заключён' }
  ])
  assert.doesNotMatch(shared, /verdict|ВЕРДИКТ|ПРИКАЗ|ПРАВКИ|Ответ/)
  for (const [id, state, num] of [['a', 'А', 1], ['b', 'Б', 2]]) {
    const block = decrypt(id, await readFile(path('full/private/' + id + '.bin')), codes[id])
    assert.deepEqual(block.replies, [{ id: String(num), state, date: num, reply: 'Ответ ' + state }])
    assert.doesNotMatch(JSON.stringify(block), /verdict|ВЕРДИКТ|ПРИКАЗ|ПРАВКИ/)
  }
  assert.equal(own.trades[0].price, 15678)
  assert.equal(own.adminRegions[0].econ.granary, 12345)
  assert.equal(own.state.base.secret, hidden)
  assert.doesNotMatch(JSON.stringify(own), /Чужая/)

  async function turn(old, name, label) {
    await json(name, world)
    await makeUpdate(path(old), path(name), path('out'), path('keys.json'), label)
    return blob('сводка-' + label + '.gup')
  }
  world.states[0].base.econ.treasury++
  const privateOnly = await turn('old.json', 'middle.json', '1-01')
  const middle = await install(start, privateOnly)
  assert.deepEqual(middle.public, start.public)
  assert.equal(middle.blocks.b, start.blocks.b)
  assert.equal(decrypt('a', middle.blocks.a, codes.a).state.base.econ.treasury, 15679)
  world.states[0].base.name = 'Край'
  world.states[1] = { id: 'c', base: { name: 'В' } }
  world.provinces[0].owners.push([2, 'c'])
  world.events.unshift({ id: 'e3', date: 0, title: 'Начало' })
  world.relations = []
  const patch = await turn('middle.json', 'new.json', '1-02')
  await assert.rejects(makeUpdate(path('old.json'), path('middle.json'), path('out'), path('keys.json'), '1-03'), /Старый снимок/)
  await assert.rejects(install(start, patch), /предыдущая/)
  const final = await install(middle, patch)
  assert.deepEqual(final.public, (await prepare(path('new.json'), codes)).public)
  assert.deepEqual(Object.keys(final.blocks).sort(), ['a', 'c'])
  assert.equal(await install(final, patch), final)
  await assert.rejects(install(final, await blob('начало.gup')), /отменена/)
  await assert.rejects(install(middle, patch.slice(0, -4)))
  const raw = gunzipSync(new Uint8Array(await patch.arrayBuffer())).toString()
  for (const code of Object.values(codes)) assert(!raw.includes(code))
  const data = JSON.parse(raw)
  for (const path of ['/states/0/name', '/__proto__/polluted', '/states/-1']) {
    data.patch.push({ op: 'add', path, value: true })
    await assert.rejects(install(middle, new Blob([gzipSync(JSON.stringify(data))])))
  }
  assert.equal({}.polluted, undefined)
  assert.equal(middle.public.states[0].name, 'А')
  console.log('Сводка совпала с новым экспортом. Шифрование, порядок, удаление и повреждения проверены.')
} finally {
  await rm(dir, { recursive: true, force: true })
}
