// node scripts/player/diff.mjs старый.json новый.json [папка] [коды.json] [дата]
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { canonical, stamp } from '../../src/renderer/src/player/updates.ts'
import { changedBlocks, codesFrom, pack, prepare, publish } from './export.mjs'

const pointer = key => '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')

export function diff(a, b, path = '', patch = []) {
  if (a === b) return patch
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) {
    patch.push({ op: 'replace', path, value: b })
  } else if (Array.isArray(a)) {
    // Вставки в начало хроники и удаление страны не должны сдвигать всю оставшуюся выдачу.
    let start = 0, endA = a.length, endB = b.length
    if (endA !== endB) {
      while (start < endA && start < endB && canonical(a[start]) === canonical(b[start])) start++
      while (endA > start && endB > start && canonical(a[endA - 1]) === canonical(b[endB - 1])) {
        endA--
        endB--
      }
    }
    const shared = Math.min(endA, endB)
    for (let i = start; i < shared; i++) diff(a[i], b[i], path + '/' + i, patch)
    for (let i = endA - 1; i >= shared; i--) patch.push({ op: 'remove', path: path + '/' + i })
    for (let i = shared; i < endB; i++) patch.push({ op: 'add', path: path + '/' + i, value: b[i] })
  } else {
    for (const k of Object.keys(a)) if (!Object.hasOwn(b, k)) patch.push({ op: 'remove', path: path + pointer(k) })
    for (const k of Object.keys(b)) {
      if (!Object.hasOwn(a, k)) patch.push({ op: 'add', path: path + pointer(k), value: b[k] })
      else diff(a[k], b[k], path + pointer(k), patch)
    }
  }
  return patch
}

function turnName(world) {
  const { date, calendar: { months } } = world
  const days = months.reduce((sum, m) => sum + m.days, 0)
  const year = Math.floor(date / days)
  let rest = date - year * days
  const month = months.findIndex(m => (rest -= m.days) < 0)
  const pad = n => String(n).padStart(2, '0')
  return [year >= 0 ? year + 1 : year, pad(month + 1), pad(rest + months[month].days + 1)].join('-')
}

export async function makeUpdate(oldPath, newPath, folder = 'player-dist', codesPath, date) {
  if (!oldPath || !newPath) throw Error('Укажите старый и новый файлы мира')
  const codes = await codesFrom(codesPath)
  const before = await prepare(oldPath, codes)
  const after = await prepare(newPath, codes)
  if (await stamp(before) === await stamp(after)) throw Error('Нет изменений для игрока')
  const label = date ?? turnName(after.public)
  if (!/^-?\d{1,8}(-\d{1,4}){0,3}$/.test(label)) throw Error('Неверная дата сводки')
  const patch = diff(before.public, after.public)
  const update = await pack(before, after, patch, changedBlocks(before, after, codes))
  await publish(folder, 'сводка-' + label + '.gup', update)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await makeUpdate(...process.argv.slice(2))
}
