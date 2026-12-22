// Лист флагов: node scripts/flags-sheet.mjs <куда.jpg> [с какого] [сколько] [--arms] — из scripts/data/флаги.txt
//   node scripts/flags-sheet.mjs apply — записать флаги странам в мир
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const W = 'resources/default-world/world.json', w = JSON.parse(readFileSync(W, 'utf8'))
const rows = readFileSync('scripts/data/флаги.txt', 'utf8').trim().split(/\r?\n/).map((l) => { const [id, layout, border, frame, emblem, colors, emblemColor] = l.split('|'); return { id, h: { layout, colors: colors.split(','), emblem, emblemColor, border, frame } } })
for (const r of rows) { r.st = w.states.find((s) => s.id.startsWith(r.id)); if (!r.st) throw Error('Нет страны ' + r.id) }
if (process.argv[2] === 'apply') {
  for (const r of rows) { r.st.base.heraldry = r.h; const x = r.st.history?.find((y) => y.id === 'lore-reign-13'); if (x) x.patch.heraldry = r.h } // у Империи до провозглашения герб княжества
  writeFileSync(W, JSON.stringify(w, null, 1)); console.log('флаги:', rows.length)
} else {
  const js = await build({ stdin: { contents: `import {Flag,CoatOfArms} from './src/renderer/src/components/Heraldry';import {renderToStaticMarkup as r} from 'react-dom/server';import {createElement as e} from 'react';export const flag=(h,arms)=>r(e(arms?CoatOfArms:Flag,arms?{heraldry:h,size:400}:{heraldry:h,width:480}))`, resolveDir: '.', loader: 'tsx' }, bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic', banner: { js: "import {createRequire} from 'node:module';const require=createRequire('file:///E:/');" }, define: { 'import.meta.env': '{}' }, loader: { '.css': 'empty', '.webp': 'empty', '.png': 'empty' }, logLevel: 'error' })
  const t = `scripts/.flags-${process.pid}.mjs`; writeFileSync(t, js.outputFiles[0].text)
  const { flag } = await import(`./.flags-${process.pid}.mjs`); (await import('node:fs')).rmSync(t)
  const arms = process.argv.includes('--arms'), from = +(process.argv[3] ?? 0), list = rows.slice(from, from + +(process.argv[4] ?? 24)), C = 6, w1 = 400, h1 = arms ? 460 : 310
  const cells = await Promise.all(list.map(async (r) => { const svg = flag(r.h, arms).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '); return { b: await sharp(Buffer.from(svg)).resize(380, h1 - 50, { fit: 'inside' }).png().toBuffer(), n: r.st.base.name } }))
  await sharp({ create: { width: C * w1, height: Math.ceil(cells.length / C) * h1, channels: 3, background: '#14171c' } }).composite(cells.flatMap((c, i) => { const left = i % C * w1 + 10, top = Math.floor(i / C) * h1 + 8; return [{ input: c.b, left, top }, { input: Buffer.from(`<svg width="380" height="34"><text x="190" y="24" fill="#e8d8b0" font-size="22" text-anchor="middle" font-family="Georgia">${c.n.replace(/[&<]/g, '')}</text></svg>`), left, top: top + h1 - 46 }] })).jpeg({ quality: 88 }).toFile(process.argv[2])
}
