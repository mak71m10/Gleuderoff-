// Единый файл обновления: формат, шифр, слияние мира мастера, тайны не видны игрокам. node scripts/test-update.mjs
import { buildSync } from 'esbuild'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
mkdirSync('node_modules/.cache', { recursive: true })
buildSync({ stdin: { contents: 'export * from "./src/main/updateBuild"; export * from "./src/renderer/src/update/file"; export * from "./src/renderer/src/update/merge"; export { useAliases } from "./src/renderer/src/update/overlay"', resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: 'node_modules/.cache/test-update.mjs', logLevel: 'error' })
const U = await import(pathToFileURL('node_modules/.cache/test-update.mjs').href)
const has = (o, s) => JSON.stringify(o).includes(s)

{ // слияние: чужое новое приходит, своё остаётся, спорное решает prefer
  const base = { v: 1, entries: [{ id: 'a', t: 'x', n: 1 }, { id: 'b', t: 'y' }, { id: 'c', t: 'z' }, { id: 'd', t: 'd' }], list: [1, 2] }
  const mine = { v: 1, build: 5, entries: [{ id: 'a', t: 'мой', n: 1 }, { id: 'b', t: 'y' }, { id: 'c', t: 'моё' }, { id: 'своя', t: '1' }], list: [1, 2, 3] }
  const theirs = { v: 2, entries: [{ id: 'a', t: 'их', n: 2 }, { id: 'b', t: 'новое' }, { id: 'd', t: 'd' }, { id: 'e', t: 'e' }], list: [1, 2] }
  const { world: m, changes } = U.mergeWorld(base, mine, theirs, 'mine')
  assert.deepEqual(m.entries, [{ id: 'a', t: 'мой', n: 2 }, { id: 'b', t: 'новое' }, { id: 'c', t: 'моё' }, { id: 'своя', t: '1' }, { id: 'e', t: 'e' }])
  assert.deepEqual([m.v, m.list, changes.added, changes.changed, changes.kept], [2, [1, 2, 3], 1, 2, 1])
  const { world: t } = U.mergeWorld(base, mine, theirs, 'theirs')
  assert.deepEqual(t.entries, [{ id: 'a', t: 'их', n: 2 }, { id: 'b', t: 'новое' }, { id: 'своя', t: '1' }, { id: 'e', t: 'e' }])
  const { changes: c0 } = U.mergeWorld(base, structuredClone(base), theirs, 'theirs'); assert.deepEqual(c0, { added: 1, changed: 2, removed: 1, kept: 0 })
  assert.deepEqual(base.entries.length, 4)
}
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const hero = w.entries.find((e) => e.kind === 'character' && w.states.some((s) => s.base.rulerId === e.id)), state = w.states.find((s) => s.base.rulerId === hero.id)
const quiet = { ...structuredClone(hero), id: 'test-tihiy', base: { ...structuredClone(hero.base), name: 'Тихий Свидетель', image: 'portraits/test-hidden.webp', links: {}, props: {}, tags: [], secret: 'ТАЙНА-ПРОВЕРКА' } }
hero.base.image = 'portraits/test-open.webp'; hero.base.secret = 'ТАЙНА-ПРАВИТЕЛЯ'
w.entries.push(quiet)
const ids = w.states.map((s) => s.id), codes = Object.fromEntries([...ids, 'мастер'].map((id) => [id, randomBytes(12).toString('base64url')]))
const mk = (over = {}) => U.buildUpdate({ world: w, codes, title: 'Проба', note: 'н', made: 'project', faces: [], articles: { x: 'текст' }, known: async (p) => existsSync('resources/default-world/' + p), read: async (p) => (/test-/.test(p) ? new Uint8Array([1, 2, 3, /open/.test(p) ? 4 : 5]) : null), ...over })
await assert.rejects(mk({ codes: { ...codes, мастер: '' } }), /кода мастера/)
await assert.rejects(mk({ codes: { ...codes, [state.id]: codes.мастер } }), /отдельного кода/)
const t0 = Date.now(), { bytes, info } = await mk()
console.log('файл', (bytes.length / 1048576).toFixed(1), 'МБ за', ((Date.now() - t0) / 1000).toFixed(0), 'с; стран', info.countries, '; нет картинок:', info.missing.length)
assert.equal(info.images, 2)
const u = await U.openUpdate(new Blob([bytes])), open = await U.fromJson(await u.part('open'))
assert.ok(!has(open, 'ТАЙНА-') && !has(open, 'Тихий Свидетель') && !has(u.meta, 'hidden') && has(open, 'test-open') && u.has('f/portraits/test-open.webp'))
// своя страна открывается своим кодом и находится по указателю, чужим кодом — нет
const dir = JSON.parse(new TextDecoder().decode(await u.part('dir'))), key = await U.codeKey(codes[state.id])
assert.equal(dir.ids[U.b64(new Uint8Array(await U.derive(key, U.unb64(dir.salt))))], state.id)
const own = await U.fromJson(await U.unseal(state.id, await u.part('c/' + state.id), key)); assert.equal(own.state.id, state.id)
const alien = w.states.find((s) => s.id !== state.id && u.has('c/' + s.id))
await assert.rejects(U.unseal(alien.id, await u.part('c/' + alien.id), key)); await assert.rejects(U.unseal('мастер', await u.part('world'), key))
// мастер получает мир целиком и скрытую картинку
const mk2 = await U.codeKey(codes.мастер), full = await U.fromJson(await U.unseal('мастер', await u.part('world'), mk2)), extra = await U.fromJson(await U.unseal('мастер', await u.part('master'), mk2))
assert.deepEqual(full.entries.at(-1).base.secret, 'ТАЙНА-ПРОВЕРКА'); assert.deepEqual(Object.keys(extra.files), ['portraits/test-hidden.webp']); assert.ok(U.same(full, JSON.parse(JSON.stringify(w))))
// повреждения и чужие пути
const cut = bytes.slice(0, -9); await assert.rejects(U.openUpdate(new Blob([cut])), /не полностью/)
const broken = bytes.slice(); broken[broken.length - 1] ^= 1; const b = await U.openUpdate(new Blob([broken])); await assert.rejects(b.part(b.meta.parts.at(-1).name), /не полностью/)
for (const p of ['../x.webp', 'portraits/../../x.webp', 'C:/x.webp', 'portraits/x.exe', 'portraits\\x.webp', '/portraits/x.webp']) assert.ok(U.badPath(p), p)
assert.ok(!U.badPath('portraits/dep/я-1.webp'))
// реальный мир сливается сам с собой без изменений, новое лицо добавляется одно
const old = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8')), mine = structuredClone(old); mine.entries[5].base.summary = 'правка мастера'
const t1 = Date.now(), r = U.mergeWorld(old, mine, full, 'mine'); assert.equal(r.changes.added, 1); assert.equal(r.changes.removed, 0); assert.equal(r.world.entries[5].base.summary, 'правка мастера'); console.log('слияние', Date.now() - t1, 'мс')
assert.deepEqual(U.useAliases({ maps: [{ kind: 'world', tiles: { maxZoom: 2 }, terrainMap: 'x' }], a: ['p', { b: 'q' }] }, { paths: { q: 'Q' }, maxZoom: 1 }), { maps: [{ kind: 'world', tiles: { maxZoom: 1 } }], a: ['p', { b: 'Q' }] })
{ // перерисованная плитка карты лежит открыто
  const tile = 'maps/tiles/0/0_0.webp', o = await U.openUpdate(new Blob([(await mk({ extra: [tile, '../x.webp'], read: async () => new Uint8Array([1]) })).bytes])); assert.ok(o.has('f/' + tile)); assert.ok(!o.meta.parts.some((p) => p.name.includes('..')))
}
console.log('OK: единый файл обновления')
