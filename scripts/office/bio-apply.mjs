// Вносит docs/правки-мира/биографии.json в мир. Осторожно: рукописные тексты (от 120 знаков) не трогает,
// живым не приписывает смерть. node scripts/office/bio-apply.mjs [--dry]
import { readFileSync, writeFileSync } from 'node:fs'
const F = 'resources/default-world/world.json'
const w = JSON.parse(readFileSync(F, 'utf8')), by = new Map(w.entries.map((e) => [e.id, e])), P = w.calendar.present
const DEATH = /(^|[^а-яё])(умер(ла)?|погиб(ла)?|скончал(ся|ась)|похорон\S+|смерть настигла|е(го|ё) смерт\S+|перед смертью|после (его|её) смерти|при жизни)(?![а-яё])/i
const LEFT = /[A-Za-z]{3,}|черновик|нейросет|не указан|вводн\S+ текст|из материалов|по данным|допущен|основание:|\[доп/i
// служебные пометки моделей: «*(Допущение: …)*», «(Основание: …)», «[доп.]»
const TAIL = /\s*(?:-{3}|\*{3})?\s*[*_(]*\s*(?:Примечани[ея](?: редактора)?|Редактор\S+ (?:примечание|отметка|заметка)|Допущени[ея](?: и основания)?|Основани[ея]|Осн\.)(?:\s*\([^)]*\))?[*_]*\s*(?::|—|,| о | из )[\s\S]*$/
const clean = (t) => t
  .replace(/\s*\*?\((?:Допущение|Основание|Предположение|Источник)[^()]*(?:\([^()]*\)[^()]*)*\)\*?/gi, '').replace(/\s*\[(?:доп|осн)[^\]]*\]/gi, '')
  .replace(/\s*\((?:по сведениям|из|согласно) (?:поручени|задани|материал)[^)]*\)/gi, '')
  .replace(/([.!?»]\s+)Допущение: (?!прозвище|статус|описани|наделени|пророчеств|причина|мотив|мистич|неприязнь|строгий|Характер|Философ|Описани|Поясн|Прозвище)([а-яё])/g, (m, a, b) => a + b.toUpperCase())
  .replace(TAIL, '').replace(/\s*(?:-{3}|\*{3})\s*$/, '')
  .replace(/[^.!?]*(?:детал\S+|черт\S+) из профиля\.?\s*$/i, '').replace(/\s*_Ответ оборван[^_]*_?\s*$/i, '').replace(/\s*\(допущение: руководство; основа\s*$/, '.').replace(/\s+\*+\s*$/, '').trim()
// оборванный по длине конец — до последнего целого предложения
const whole = (t) => { const c = clean(t); if (c === t.trim() || /[.!?…»")]$/.test(c)) return c; const m = c.match(/^[\s\S]*[.!?…]»?(?=\s)/); return m ? m[0] : c }
const n = { вычищено: 0, внесено: 0, рукописных: 0, спорных: 0, уже: 0 }, sample = []
for (const e of w.entries) if (e.kind === 'character' && e.base.body) { const c = whole(e.base.body); if (c !== e.base.body.trim()) { if (process.argv.includes('--dry')) console.log(e.id, '…', c.slice(-90).replace(/\n/g, '⏎')); e.base.body = c; n.вычищено++ } }
for (const x of JSON.parse(readFileSync('docs/правки-мира/биографии.json', 'utf8'))) {
  x.стало = whole(x.стало)
  const e = by.get(x.id); if (!e || e.kind !== 'character') continue
  const old = (e.base.body ?? '').trim()
  if (old === x.стало.trim()) { n.уже++; continue }
  if (old.length >= 120) { n.рукописных++; continue }
  const alive = e.to == null || e.to > P
  if ((alive && DEATH.test(x.стало)) || LEFT.test(x.стало)) { n.спорных++; continue }
  // короткая рукописная строка остаётся первой: в ней точный факт
  e.base.body = old && !x.стало.includes(old) ? `${old}\n\n${x.стало.trim()}` : x.стало.trim()
  n.внесено++; if (n.внесено % 90 === 1) sample.push(`${e.base.name} [${e.from}–${e.to ?? ''}]: ${e.base.body}`)
}
console.log(n); if (process.argv.includes('--dry')) console.log(sample.join('\n---\n'))
else writeFileSync(F, JSON.stringify(w, null, 1) + '\n')
