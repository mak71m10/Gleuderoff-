import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const scripts = path.dirname(fileURLToPath(import.meta.url))
const root = path.dirname(scripts)
const support = path.join(scripts, 'portraits-cloud')
const portraits = 'resources/default-world/portraits'
const safeName = /^[a-z0-9][a-z0-9_-]*$/i
const notDevice = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i
const validName = (s) => typeof s === 'string' && safeName.test(s) && !notDevice.test(s)
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const batchId = (manifest) => createHash('sha256').update(manifest).digest('hex')
const help = `
Подготовить портреты персонажей и богов: node scripts/portraits-cloud.mjs prepare [id …]
Старый экспорт: node scripts/portraits-cloud.mjs prepare --prompts <prompts.json> [--tree <ветка>]
Разложить: node scripts/portraits-cloud.mjs place <папка-пачки> <portraits.zip> [--worktrees <папка>]
`.trim()

function run(program, args) {
  const result = spawnSync(program, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(result.stderr.trim() || `Команда завершилась с кодом ${result.status}`)
  return result.stdout
}

function validate(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('В пачке нет запросов')
  const files = new Set()
  for (const q of rows) {
    if (!validName(q?.id) || (q.tree !== undefined && !validName(q.tree)) ||
        typeof q.prompt !== 'string' || !q.prompt.trim() || typeof q.negative !== 'string' ||
        typeof q.crop !== 'boolean' || !Number.isSafeInteger(q.seed)) {
      throw new Error(`Неверный запрос для «${q?.id}»`)
    }
    const file = pngName(q).toLowerCase()
    if (files.has(file)) throw new Error(`Повтор в пачке: ${file}`)
    files.add(file)
  }
}

function pngName(q) {
  return (q.tree ? `${q.tree}__${q.id}` : q.id) + '.png'
}

function notebook(provider, rows, id) {
  const colab = provider === 'Colab'
  const intro = colab
    ? 'Выберите GPU в настройках среды и нажмите **Среда выполнения → Выполнить всё**. В конце браузер предложит скачать `portraits.zip`.'
    : 'В настройках блокнота включите GPU и Internet. Выберите **Save Version → Save & Run All**. Скачайте `portraits.zip` из раздела **Output** сохранённой версии.'
  const [install, model, render, pack] = fs.readFileSync(path.join(support, 'render.py'), 'utf8').trim().split(/\r?\n# ---\r?\n/)
  const data = JSON.stringify(rows.map((q) => ({ ...q, file: pngName(q) })))
  const setup = [
    'import json',
    'from pathlib import Path',
    `PROMPTS = json.loads(${JSON.stringify(data)})`,
    `BATCH_ID = "${id}"`,
    `WORK = Path("${colab ? '/content' : '/kaggle/working'}")`,
    `OUT = Path("${colab ? '/content' : '/kaggle/temp'}") / ("gleuderoff-" + BATCH_ID)`,
    'OUT.mkdir(parents=True, exist_ok=True)',
  ].join('\n')
  const download = colab ? '\nfrom google.colab import files\nfiles.download(str(archive))' : ''
  const code = (source) => ({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source })
  return {
    nbformat: 4,
    nbformat_minor: 0,
    metadata: {
      ...(colab ? { accelerator: 'GPU', colab: { gpuType: 'T4', provenance: [] } } : {}),
      kernelspec: { name: 'python3', display_name: 'Python 3', language: 'python' },
    },
    cells: [
      { cell_type: 'markdown', metadata: {}, source: `# Портреты Gleuderoff — ${provider}\n\n${intro}\n\nПортретов в пачке — ${rows.length}. Если рисование прервалось, в той же сессии можно повторить ячейку рисования или запустить последнюю ячейку для архива готовых кадров.` },
      code(install),
      code(setup),
      code(model),
      code(render),
      code(pack + download),
    ],
  }
}

function prepare(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: { prompts: { type: 'string' }, tree: { type: 'string' } },
  })
  if ((values.tree && !values.prompts) || (values.prompts && positionals.length)) throw new Error(help)
  const raw = values.prompts
    ? readJson(values.prompts)
    : JSON.parse(run(process.execPath, [path.join(scripts, 'portraits.mjs'), '--export-prompts', ...positionals]))
  if (!Array.isArray(raw)) throw new Error('Нужен JSON-массив запросов')
  const rows = values.tree ? raw.filter((q) => q?.tree === values.tree) : raw
  validate(rows)
  const manifest = JSON.stringify(rows)
  const id = batchId(manifest)
  const base = path.join(root, 'tools/sd/cloud')
  fs.mkdirSync(base, { recursive: true })
  const folder = fs.mkdtempSync(path.join(base, 'batch-'))
  fs.writeFileSync(path.join(folder, 'prompts.json'), manifest)
  for (const provider of ['Colab', 'Kaggle']) {
    fs.writeFileSync(path.join(folder, `${provider}.ipynb`), JSON.stringify(notebook(provider, rows, id), null, 1))
  }
  console.log(`Пачка из ${rows.length} портретов: ${folder}\nБлокноты: Colab.ipynb и Kaggle.ipynb`)
}

function outputDirs(rows, worktrees) {
  if (!worktrees) {
    if (new Set(rows.map((q) => q.tree)).size > 1) {
      throw new Error('Для пачки из нескольких веток укажите --worktrees <папка> или соберите пачку с --tree')
    }
    return new Map([[rows[0].tree, path.join(root, portraits)]])
  }
  if (rows.some((q) => !q.tree)) throw new Error('--worktrees применяется к запросам с именами веток')
  const parent = fs.realpathSync(worktrees)
  return new Map([...new Set(rows.map((q) => q.tree))].map((tree) => {
    const treeRoot = path.join(parent, tree)
    const out = path.join(treeRoot, portraits)
    if (fs.realpathSync(treeRoot) !== treeRoot || !fs.existsSync(path.join(treeRoot, 'resources/default-world/world.json'))) {
      throw new Error(`Не найдена рабочая копия ${treeRoot}`)
    }
    return [tree, out]
  }))
}

async function place(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: { worktrees: { type: 'string' } },
  })
  if (positionals.length !== 2) throw new Error(help)
  const [folder, archive] = positionals
  const manifest = fs.readFileSync(path.join(folder, 'prompts.json'), 'utf8')
  const rows = JSON.parse(manifest)
  validate(rows)
  const dirs = outputDirs(rows, values.worktrees)
  const { default: sharp } = await import('sharp')
  const scratch = fs.mkdtempSync(path.join(path.resolve(folder), '.place-'))
  const staged = new Map()
  try {
    const python = process.env.PORTRAITS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const files = new Set(JSON.parse(run(python, [
      '-X', 'utf8', path.join(support, 'read-archive.py'), path.resolve(archive), path.resolve(folder, 'prompts.json'),
      scratch, batchId(manifest),
    ])))
    const missing = []
    const ready = []
    for (const q of rows) {
      const file = pngName(q)
      if (!files.has(file)) {
        missing.push(file)
        continue
      }
      const image = sharp(path.join(scratch, file), { limitInputPixels: 768 * 960 })
      const { format, width, height } = await image.metadata()
      if (format !== 'png' || width !== 768 || height !== 960) throw new Error(`Ожидался PNG 768×960: ${file}`)
      const out = dirs.get(q.tree)
      if (!staged.has(out)) {
        const parent = path.dirname(out)
        if (fs.realpathSync(parent) !== parent) throw new Error(`Папка мира перенаправлена: ${parent}`)
        fs.mkdirSync(out, { recursive: true })
        if (fs.realpathSync(out) !== out) throw new Error(`Папка портретов перенаправлена: ${out}`)
        staged.set(out, fs.mkdtempSync(path.join(out, '.cloud-')))
      }
      const dest = q.id + '.webp'
      const tmp = path.join(staged.get(out), dest)
      await (q.crop
        ? image.extract({ left: 41, top: 48, width: 686, height: 864 }).resize(456, 576)
        : image.resize(512, 640)).webp({ quality: 86 }).toFile(tmp)
      ready.push([tmp, path.join(out, dest)])
    }
    for (const [from, to] of ready) fs.renameSync(from, to)
    console.log(`Разложено ${ready.length} из ${rows.length} портретов`)
    if (missing.length) console.log(`В архиве нет: ${missing.join(', ')}`)
  } finally {
    for (const dir of [scratch, ...staged.values()]) fs.rmSync(dir, { recursive: true, force: true })
  }
}

const [cmd, ...args] = process.argv.slice(2)
try {
  if (cmd === 'prepare') prepare(args)
  else if (cmd === 'place') await place(args)
  else if (!cmd || cmd === '--help') console.log(help)
  else throw new Error(help)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
