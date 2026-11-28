import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const output = fileURLToPath(new URL('../resources/default-world/portraits', import.meta.url))
const usage = 'node scripts/portraits-grid.mjs <папка с листами> docs/портреты-chatgpt/боги.md'
const safeId = /^[a-z0-9][a-z0-9_-]*$/
const deviceName = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/

function readSheets(markdown) {
  const sections = markdown.split(/^## Лист((?:[ \t][^\r\n]*)?)\r?$/m)
  if (sections.length === 1) throw new Error('Нет разделов «## Лист 01»')
  const sheets = new Map()
  const ids = new Set()
  for (let i = 1; i < sections.length; i += 2) {
    const number = sections[i].trim()
    if (!/^\d{2,}$/.test(number)) throw new Error(`Неверный номер листа: ${number}`)
    const file = `лист-${number}.png`
    const row = sections[i + 1].match(/^\s*ID по порядку:[ \t]*(.+)/)
    const slots = row?.[1].trim().split(/[ \t]+/).map((part) => part.match(/^`([^`]+)`$/)?.[1])
    if (sheets.has(file) || slots?.length !== 4 || slots.every((id) => id === '—')) {
      throw new Error(`Ожидались уникальный номер листа и четыре позиции ID: ${file}`)
    }
    for (const id of slots) {
      if (id === '—') continue
      if (!id || !safeId.test(id) || deviceName.test(id) || ids.has(id)) {
        throw new Error(`Неверный или повторный ID «${id ?? ''}»: ${file}`)
      }
      ids.add(id)
    }
    sheets.set(file, slots)
  }
  return sheets
}

function splitAxis(data, size, vertical) {
  const middle = Math.floor(size / 2)
  const radius = Math.max(2, Math.round(size * 0.04))
  const maxWidth = Math.max(2, Math.round(size * 0.025))
  // Образцы по обе стороны от перекрестия, вдали от внешних краёв.
  const samples = Array.from({ length: 20 }, (_, i) => (i + 1) / 21)
    .filter((fraction) => Math.abs(fraction - 0.5) > 0.08)
    .map((fraction) => Math.floor(fraction * size))
  const offset = (line, sample) => 3 * (vertical ? sample * size + line : line * size + sample)
  const distance = (a, b) => Math.max(
    Math.abs(data[a] - data[b]), Math.abs(data[a + 1] - data[b + 1]), Math.abs(data[a + 2] - data[b + 2]),
  )
  const referenceSample = samples[Math.floor(samples.length / 4)]
  const reference = (line) => offset(line, referenceSample)
  const similar = (line, color) => samples.filter((sample) => distance(offset(line, sample), color) <= 24).length
  const uniform = (line, color) => similar(line, color) >= samples.length * 0.9

  let best = [middle, middle]
  let bestDistance = Infinity
  for (let start = middle - radius; start <= middle + radius;) {
    const color = reference(start)
    if (!uniform(start, color)) {
      start++
      continue
    }
    let end = start + 1
    while (end <= middle + radius && uniform(end, color)) end++
    const fromCenter = Math.abs((start + end) / 2 - size / 2)
    // Отсекаем однотонные участки, у которых нет двух различимых краёв.
    const edgeGap = Math.max(1, Math.round(size * 0.002))
    if (end - start <= maxWidth && fromCenter < bestDistance &&
        similar(start - edgeGap, color) <= samples.length * 0.6 &&
        similar(end + edgeGap - 1, color) <= samples.length * 0.6) {
      best = [start, end]
      bestDistance = fromCenter
    }
    start = end
  }
  return best
}

async function cutSheet(input, slots, staging) {
  const image = sharp(input)
  const { format, width, height } = await image.metadata()
  if (format !== 'png' || width !== height || width < 32) {
    throw new Error('Ожидался квадратный PNG размером от 32×32')
  }
  const { data, info } = await image.flatten({ background: '#ffffff' }).toColourspace('srgb')
    .raw().toBuffer({ resolveWithObject: true })
  const [leftEnd, rightStart] = splitAxis(data, width, true)
  const [topEnd, bottomStart] = splitAxis(data, width, false)
  const columns = [[0, leftEnd], [rightStart, width]]
  const rows = [[0, topEnd], [bottomStart, height]]
  for (const [i, id] of slots.entries()) {
    if (id === '—') continue
    const [left, right] = columns[i % 2]
    const [top, bottom] = rows[Math.floor(i / 2)]
    await sharp(data, { raw: { width, height, channels: info.channels } })
      .extract({ left, top, width: right - left, height: bottom - top })
      .resize(512, 640)
      .webp({ quality: 86 })
      .toFile(path.join(staging, `${id}.webp`))
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage)
    return
  }
  if (args.length !== 2) throw new Error(usage)
  const [folder, manifest] = args
  const sheets = readSheets(await fs.readFile(manifest, 'utf8'))
  const available = new Set(await fs.readdir(folder))
  const missing = [...sheets.keys()].filter((file) => !available.has(file))
  if (missing.length) throw new Error(`Не найдены листы: ${missing.join(', ')}`)

  await fs.mkdir(output, { recursive: true })
  const staging = await fs.mkdtemp(path.join(output, '.grid-'))
  try {
    for (const [file, slots] of sheets) {
      try {
        await cutSheet(path.join(folder, file), slots, staging)
      } catch (error) {
        throw new Error(`${file}: ${error.message}`)
      }
    }
    const portraits = await fs.readdir(staging)
    for (const file of portraits) await fs.rename(path.join(staging, file), path.join(output, file))
    console.log(`Листов обработано: ${sheets.size}. Портретов сохранено: ${portraits.length}.`)
  } finally {
    await fs.rm(staging, { recursive: true, force: true })
  }
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
