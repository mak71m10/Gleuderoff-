// Герои без страны: анкета раскладывается по полям, запись уходит только под личный код, тайн и заметок в открытых частях нет.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import { build } from 'esbuild'
globalThis.crypto ??= webcrypto
const load = async (entry) => { const r = await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', loader: { '.md': 'text' } }); return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64')) }
const [H, B, F, U] = await Promise.all(['src/renderer/src/heroes.ts', 'src/main/updateBuild.ts', 'src/renderer/src/update/file.ts', 'src/renderer/src/player/unlock.ts'].map(load))
const w = JSON.parse(readFileSync('resources/default-world/world.json', 'utf8'))
const form = `Анкета персонажа
3. Имя и прозвище: Рагна Тихая
4. Раса и народ: нордка
5. Пол и возраст: женщина, 34 года
6. Страна и город: рыбачит в Снахауге, живёт у самой воды
8. Внешность: ВНЕШНОСТЬМАСТЕРУ, шрам на щеке
9. Характер: две сильные стороны и две слабые: упрямая, молчаливая
10. Что умеет лучше других: водит лодку в шторм
11. Что ему даётся плохо: не умеет читать
13. Биография: три-пять событий с годами:
995 год: ушла из дома
1003: купила лодку
14. Чего хочет: свой причал
15. Друзья, враги и долги:
Хельги: старый кормчий, учил её
16. Тайна: ТАЙНАГЕРОЯ, она видела остров, которого нет на картах`
const r = H.fromForm(w, form)
assert.equal(r.имя, 'Рагна Тихая'); assert.equal(w.provinces.find((p) => p.id === r.место.провинция).name, 'Снахауг')
assert.deepEqual(r.летопись, [['995', 'ушла из дома'], ['1003', 'купила лодку']]); assert.equal(r.черты.length, 2); assert.deepEqual(r.люди[0].slice(0, 2), ['Хельги', 'старый кормчий, учил её'])
assert.equal(r.путь.цель, 'свой причал'); assert.match(r.тайна, /^ТАЙНАГЕРОЯ/); assert.match(r.мастеру.Внешность, /ВНЕШНОСТЬ/)
r.код = H.newCode(); assert.equal(r.код.length, 24)
const page = JSON.stringify(H.heroPage(w, r)); assert(!page.includes('ВНЕШНОСТЬМАСТЕРУ') && !page.includes(r.код) && page.includes('ТАЙНАГЕРОЯ'))
w.heroes = [r]
const codes = Object.fromEntries(w.states.map((s) => [s.id, H.newCode()])); codes[F.MASTER] = H.newCode()
const { bytes } = await B.buildUpdate({ world: w, codes, title: 'проверка', note: '', made: 'app', faces: [], articles: {}, known: async () => true, read: async () => null })
const u = await F.openUpdate(new Blob([bytes])), names = u.meta.parts.map((p) => p.name)
assert(names.includes('c/geroy-' + r.id), 'нет блока героя')
const gz = async (b) => { try { return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() } catch { return Buffer.from(b).toString() } }
for (const n of names) { const raw = await u.part(n), t = await gz(raw); for (const x of ['ТАЙНАГЕРОЯ', 'ВНЕШНОСТЬМАСТЕРУ', r.код, 'Рагна Тихая']) assert(!t.includes(x), `в части ${n} видно «${x === r.код ? 'код' : x}»`) }
assert.equal(await U.locate(JSON.parse(await gz(await u.part('dir'))), await U.importCode(r.код)), 'geroy-' + r.id)
console.log('герои: анкета, код, закрытый блок и отсутствие утечек — верно; частей', names.length)
