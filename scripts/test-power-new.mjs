// node scripts/test-power-new.mjs [путь к world.json]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const root = fileURLToPath(new URL('../', import.meta.url))
const worldPath = process.argv[2] ?? new URL('../resources/default-world/world.json', import.meta.url)
const world = JSON.parse(readFileSync(worldPath, 'utf8'))
const present = world.calendar.present
const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
const dateOf = (year) => (year - 1) * yearDays
const entries = new Map(world.entries.map((entry) => [entry.id, entry]))

// Подменяем только хранилище приложения. JSX и расчёты берём из штатных экранов.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { PowerScreens, hasPowerScreen } from './src/renderer/src/components/PowerScreens'
      export { readTideWindows } from './src/renderer/src/components/TideWindows'
      export { evaluateRoadVow } from './src/renderer/src/components/RoadVow'
      export { setSnapshot } from './src/renderer/src/store'
      export { resolve } from './src/renderer/src/temporal'
    `,
    resolveDir: root,
  },
  bundle: true,
  jsx: 'automatic',
  external: ['react', 'react-dom'],
  loader: { '.css': 'empty' },
  platform: 'node',
  format: 'cjs',
  write: false,
  plugins: [{
    name: 'power-screen-snapshot',
    setup(builder) {
      builder.onResolve({ filter: /(?:^|\/)store$/ }, () => ({ path: 'store', namespace: 'power-test' }))
      builder.onLoad({ filter: /^store$/, namespace: 'power-test' }, () => ({
        contents: `
          let snapshot
          export function setSnapshot(state) { snapshot = state }
          export function useStore(select) { return select(snapshot) }
        `,
      }))
    },
  }],
})
const bundle = { exports: {} }
Function('module', 'exports', 'require', outputFiles[0].text)(bundle, bundle.exports, createRequire(import.meta.url))
const { PowerScreens, hasPowerScreen, setSnapshot, resolve, readTideWindows, evaluateRoadVow } = bundle.exports

function powerRecord(id, key) {
  const entry = entries.get(id)
  assert.ok(entry?.base[key], `В снимке мира отсутствует ${id}.${key}`)
  return entry.base[key]
}

function screen(key, data, date = present) {
  setSnapshot({ world, date })
  const fields = { [key]: data }
  assert.ok(hasPowerScreen(fields), `Экран ${key} не подключён`)
  // assetUrl читает базовый путь из Electron. Изображения тесту не нужны.
  const previousWindow = globalThis.window
  globalThis.window = { api: { assetBase: '' } }
  try {
    return renderToStaticMarkup(createElement(PowerScreens, {
      f: fields, organ: { name: key }, onOpen() {},
    }))
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
}

function shows(html, phrase) {
  assert.ok(html.includes(phrase), `Экран должен показать «${phrase}»`)
}

function rulers(stateId, timeline) {
  const state = world.states.find(({ id }) => id === stateId)
  assert.ok(state, `В мире отсутствует страна ${stateId}`)
  for (const [year, rulerId] of timeline) {
    assert.ok(entries.has(rulerId), `В Кодексе отсутствует ${rulerId}`)
    assert.equal(resolve(state, dateOf(year)).rulerId, rulerId, `Правитель в ${year} году`)
  }
}

await test('Ноксворд: срок, совпадение корешков, повторный срыв и новая полная сверка', () => {
  const key = 'mandate'
  const data = powerRecord('lore-nx-manifest', key)
  assert.deepEqual([data.termDays, data.deadline, data.failuresToSuspend, data.routes.length], [100, 30, 2, 3])
  const proposal = 'Полная сверка даёт кандидату право вступить в должность'
  const retained = 'Хранитель ведёт общий сбор. Кандидату для вступления предстоит закрыть все три службы.'
  const suspended = 'Общий сбор и выдача из общей казны прекращаются'
  const change = (patches) => ({
    ...data, routes: data.routes.map((route) => ({ ...route, ...patches[route.id] })),
  })

  for (const day of [29, 30, 31]) {
    const html = screen(key, change({ east: { arrived: day, failures: 0 } }))
    shows(html, day === 31 ? retained : proposal)
    shows(html, `День ${day} · провалы подряд ${day === 31 ? 1 : 0}`)
  }
  for (const prior of [0, 1, 2]) {
    const html = screen(key, change({ east: { arrived: 31, failures: prior } }))
    shows(html, prior === 0 ? retained : suspended)
    shows(html, `День 31 · провалы подряд ${prior + 1}`)
  }
  shows(screen(key, change({ east: { matches: false } })), suspended)
  shows(screen(key, change({ east: { failures: 0, arrived: 31 }, stores: { arrived: 31 } })), retained)
  const reconciled = screen(key, change({ east: { failures: 2, arrived: 30 } }))
  shows(reconciled, suspended)
  shows(reconciled, 'Для вступления осталось отметить принятие долгов')
  shows(screen(key, change({ east: { failures: 2, arrived: 30 } })), 'День 30 · провалы подряд 0')
  shows(screen(key, change({ east: { failures: 0, arrived: 31 } })), retained)
  rulers('71ef8bad-1', [[980, 'lore-nx-arn'], [991, 'lore-nx-gert'], [1005, 'lore-nx-elin']])
  const interim = resolve(world.states.find(({ id }) => id === '71ef8bad-1'), dateOf(1004))
  assert.equal(interim.rulerId, '')
  assert.equal(interim.ruler, 'Канцелярия междуслужья')
  shows(screen(key, data, dateOf(1004)), 'Канцелярия ведёт реестр.')
  shows(screen(key, data, dateOf(1005)), 'Запись о вступлении · 1005 г.')
})

await test('Орда: минимум трёх запасов, равенство с держателем и без него, повторный счёт', () => {
  const key = 'dryMeasure'
  const data = powerRecord('lore-or-pole', key)
  assert.equal(data.incumbent, 'tooth')
  const change = (patches) => ({
    ...data, clans: data.clans.map((clan) => ({ ...clan, supplies: patches[clan.id] ?? clan.supplies })),
  })
  const retains = 'Красный Клык сохраняет Печать табора'
  const transfers = 'Сухой Камень получает Печать табора'
  const recount = 'Повторный счёт через 30 дней'
  shows(screen(key, data), retains)
  for (const supply of [8, 9, 10]) {
    for (const limitingStock of [0, 1, 2]) {
      const stocks = [12, 12, 12].map((stock, i) => i === limitingStock ? supply : stock)
      shows(screen(key, change({ stone: stocks })), supply === 10 ? transfers : retains)
    }
  }
  const contenders = { stone: [10, 10, 10], salt: [12, 10, 10], track: [10, 12, 10] }
  const tied = screen(key, change(contenders))
  shows(tied, recount)
  shows(tied, 'Общий запас открыт для срочных выдач')
  shows(tied, 'местные караулы по своим книгам')
  shows(tied, 'Печать на хранении')
  shows(tied, 'Следующий счёт · 31 Драгос 1010')
  shows(screen(key, change({ ...contenders, stone: [11, 11, 11] })), transfers)
  shows(screen(key, change({ ...contenders, tooth: [11, 12, 10] })), retains)
  rulers('8b65576c-5', [[973, 'lore-or-gor'], [988, 'lore-or-ugra'], [1002, 'lore-or-sark']])
})

await test('Джака: 5/6/7 кафедр, повторная немая хутба и архивная смена шейха', () => {
  const key = 'khutba'
  const data = powerRecord('lore-jk-divan', key)
  assert.deepEqual([data.need, data.minbars.length], [6, 9])
  const current = data.years.find(({ y }) => y === 1010)
  assert.equal(data.minbars.length - current.silent.length, 6)
  const labels = {
    5: 'Смута бейликов · присяга сорвана',
    6: 'На пороге 6/9 · немые минбары',
    7: 'Хутба звучит · диван един',
  }
  for (const count of [7, 6, 5, 5, 6, 5, 7]) {
    const silent = data.minbars.slice(count).map(({ key }) => key)
    const html = screen(key, { ...data, years: [{ ...current, silent }] })
    shows(html, labels[count])
    shows(html, count >= 6 ? '· действуют.' : '· приостановлены.')
    shows(html, `Открыть: ${current.ruler}"`)
  }
  for (const [year, count, rulerId] of [
    [1003, 6, 'lore-jk-qasim'], [1004, 4, 'lore-jk-yusuf-heir'],
    [1005, 4, 'lore-jk-yusuf-heir'], [1006, 8, 'lore-jk-farhad'],
  ]) {
    const record = data.years.find(({ y }) => y === year)
    assert.equal(record.rulerId, rulerId)
    assert.equal(data.minbars.length - record.silent.length, count)
    shows(screen(key, data, dateOf(year)), labels[count] ?? labels[count < 6 ? 5 : 7])
    rulers('e008ed73-2', [[year, rulerId]])
  }
  shows(screen(key, data, dateOf(1006)), 'С первой подтверждённой пятницы 1006 г.')
})

await test('Ятаган: границы 65 и 75 коку, возвращение приказа и повторная блокада', () => {
  const key = 'stipend'
  const data = powerRecord('lore-yt-bakufu', key)
  assert.deepEqual([data.needKoku, data.maxKoku], [65, 100])
  const current = data.years.find(({ y }) => y === 1010)
  assert.deepEqual([current.koku, current.rulerId, current.actualId], [62, 'lore-yt-kazuma', 'lore-yt-takeda'])
  const shogun = entries.get(current.rulerId).base.name
  for (const [koku, status, holder] of [
    [64, 'Голодный занавес', current.actualHolder],
    [65, 'Тугой пояс', shogun],
    [66, 'Тугой пояс', shogun],
    [74, 'Тугой пояс', shogun],
    [75, 'Ширма открыта', shogun],
    [76, 'Ширма открыта', shogun],
    [48, 'Голодный занавес', current.actualHolder],
    [78, 'Ширма открыта', shogun],
  ]) {
    const html = screen(key, { ...data, years: [{ ...current, koku }] })
    shows(html, status)
    shows(html, `Открыть: ${holder}"`)
    shows(html, 'Держатель амбаров')
    shows(html, current.actualHolder)
  }
  rulers('3573fac9-c', [[1004, 'lore-yt-masato'], [1005, 'lore-yt-kazuma'], [1010, 'lore-yt-kazuma']])
})

await test('Одзукава: 3/4/5 минут, все три окна, повторный срыв и передача часов', () => {
  const key = 'tideWindows'
  const data = powerRecord('lore-oz-tide-office', key)
  const now = data.reports.at(-1)
  assert.deepEqual([data.width, data.maxGap, now.date], [12, 4, present])
  const evaluate = (report, repeat = false) => readTideWindows(report, data.width, data.maxGap, repeat)
  for (const gap of [0, 3, 4, 5]) {
    for (const direction of [-1, 1]) {
      for (const i of [0, 1, 2]) {
        const report = { ...now, west: now.east.map((start, index) => start + (i === index ? direction * gap : 0)) }
        const { open, tides } = evaluate(report)
        assert.equal(open, gap <= 4, `Прилив №${i + 1}, разница ${gap}`)
        assert.equal(tides[i].end - tides[i].start, 12 - gap)
      }
    }
  }
  assert.equal(evaluate(now).open, false)
  const closed = screen(key, data)
  shows(closed, 'Глухой рейд')
  shows(closed, '<b>3</b><small>судов ждут у буя</small>')
  assert.equal(evaluate({ ...now, repeat: now.west }, true).open, false)
  assert.equal(evaluate(now, true).open, true)
  const restored = screen(key, { ...data, reports: [{ ...now, west: now.repeat }] })
  shows(restored, 'Рейд открыт по расписанию')
  shows(restored, 'действует на три прилива')
  const oneSignature = { ...now, west: now.repeat, confirmations: [true, false] }
  const unsigned = screen(key, { ...data, reports: [oneSignature] })
  shows(unsigned, 'Подпись · Варутамура</b> · подтверждена')
  shows(unsigned, 'Подпись · Фурунасато</b> · не получена')
  shows(unsigned, 'Глухой рейд')
  const vacancy = { ...now, west: now.repeat, keeper: null, keeperId: null }
  shows(screen(key, { ...data, reports: [vacancy] }), 'свободно до принятия годной таблицы с двумя подписями')
  assert.equal(evaluate(vacancy).open, false)
  shows(restored, '<b>0</b><small>судов ждут у буя</small>')
  for (const [year, id, open] of [
    [986, 'lore-oz-gen', false], [988, 'lore-oz-chiyo', true], [997, 'lore-oz-shigeru', true],
    [1004, 'lore-oz-shigeru', false], [1007, 'lore-oz-rena', true], [1010, 'lore-oz-rena', false],
  ]) {
    const report = data.reports.find((item) => item.year === year)
    assert.equal(report.keeperId, id)
    assert.equal(evaluate(report).open, open)
    rulers('42e6717e-b', [[year, id]])
  }
})

await test('Горы Века: три порога, приоритет основного хода, обход и повторный разрыв', () => {
  const key = 'roadVow'
  const data = powerRecord('lore-gv-road-vow', key)
  const now = data.reports.at(-1)
  assert.deepEqual([data.days, data.minGuides, data.minBeds, now.nights, now.date], [20, 2, 8, 1, present])
  const change = (province, patch) => ({
    ...now, posts: now.posts.map((post) => post.province === province ? { ...post, ...patch } : post),
  })
  const evaluate = (report, trial) => evaluateRoadVow(data, report, trial)
  const operating = (report, trial = false) => evaluate(report, trial).routes.filter((route) => route.operating).map(({ id }) => id)
  const bypass = { guides: 2, beds: 8, overlap: 1 }
  for (const [field, threshold] of Object.entries(bypass)) {
    for (const delta of [-1, 0, 1]) {
      const report = change(4026, { ...bypass, [field]: threshold + delta })
      assert.deepEqual(operating(report), delta === -1 ? ['east'] : ['shelter', 'east'], `${field}: ${threshold + delta}`)
    }
  }
  shows(screen(key, data), 'Пустая дверь')
  const opened = screen(key, { ...data, reports: [change(4026, bypass)] })
  shows(opened, 'Обход открыт')
  shows(opened, 'пошлина действует · Рута')
  shows(opened, 'Спасение')
  shows(screen(key, data), 'пошлина приостановлена до приёмки')
  assert.deepEqual(operating(now, true), ['shelter', 'east'])
  assert.equal(evaluate(now, true).routes.find(({ id }) => id === 'shelter').authority.holderId, 'lore-gv-ruta')
  const repaired = {
    ...now, posts: change(4026, bypass).posts.map((post) => post.province === 3939 ? { ...post, blocked: false } : post),
  }
  assert.deepEqual(operating(repaired), ['salt', 'east'])
  assert.ok(evaluate(repaired).routes.find(({ id }) => id === 'shelter').reserve)
  assert.deepEqual(operating(change(4026, { ...bypass, overlap: 0 })), ['east'])
  assert.deepEqual(operating(change(3975, { beds: 7 }), true), [])
  shows(screen(key, { ...data, reports: [change(3975, { beds: 7 })] }), 'Первый двор закрыт')
  rulers('1267a158-7', data.reports.map(({ year, keeperId }) => [year, keeperId]))
})

await test('Орда: подпись об очередном счёте допускает трёх лидеров', () => {
  const key = 'dryMeasure'
  const data = powerRecord('lore-or-pole', key)
  const leaders = new Set(['stone', 'salt', 'track'])
  const clans = data.clans.map((clan) => leaders.has(clan.id) ? { ...clan, supplies: [10, 10, 10] } : clan)
  shows(screen(key, { ...data, clans }), 'Лидеров: 3.')
})

await test('Ятаган: при возвращении сёгуна шапка описывает восстановленные полномочия', () => {
  const key = 'stipend'
  const data = powerRecord('lore-yt-bakufu', key)
  const current = data.years.find(({ y }) => y === 1010)
  const restored = screen(key, { ...data, years: [{ ...current, koku: 78 }] })
  shows(restored, 'Сёгун Клинка · открытая ширма')
  shows(screen(key, { ...data, years: [{ ...current, koku: 65 }] }), 'Сёгун Клинка · прикрытая ширма')
  shows(screen(key, { ...data, years: [{ ...current, koku: 64 }] }), 'Сиккэн-регент · Голодный занавес')
})
