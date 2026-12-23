// Склад персонажа: пять качеств, сильная сторона, слабость и примета (docs/склад-персонажа.md)
import type { CharacterSheet } from '../types'
import './sheet.css'

export const QUALITIES = [
  { name: 'Тело', note: 'сила, здоровье, выносливость' },
  { name: 'Рука', note: 'оружие, ремесло, ловкость' },
  { name: 'Ум', note: 'счёт, наука, расчёт' },
  { name: 'Слово', note: 'речь, торг, посольство' },
  { name: 'Воля', note: 'страх, соблазн, долгий труд' }
]
export const STEPS = ['', 'слабо', 'как у всех', 'крепко', 'на редкость', 'один на страну']

export function Sheet({ sheet, omen }: { sheet?: CharacterSheet; omen?: string }) {
  if (!sheet && !omen) return null
  return (
    <section className="sheet" aria-label="Склад персонажа">
      {sheet && <ul className="sheet-q">{QUALITIES.map((q, i) => (
        <li key={q.name} className={`q${sheet.t[i]}`} title={q.note}>
          <b>{q.name}</b>
          <span className="sheet-bar" role="img" aria-label={`${sheet.t[i]} из 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= sheet.t[i] ? 'on' : ''} />)}</span>
          <em>{STEPS[sheet.t[i]]}</em>
        </li>
      ))}</ul>}
      {(sheet?.edge || sheet?.flaw || omen) && <dl className="sheet-w">
        {sheet?.edge && <div className="edge"><dt><small>Сила</small>{sheet.edge[0]}</dt><dd>{sheet.edge[1]}</dd></div>}
        {sheet?.flaw && <div className="flaw"><dt><small>Слабость</small>{sheet.flaw[0]}</dt><dd>{sheet.flaw[1]}</dd></div>}
        {omen && <div className="omen"><dt>Примета</dt><dd>{omen}</dd></div>}
      </dl>}
    </section>
  )
}

/** Правка склада мастером */
export function SheetEditor({ sheet, omen, onChange }: { sheet?: CharacterSheet; omen?: string; onChange: (p: { sheet?: CharacterSheet; omen?: string }) => void }) {
  const s: CharacterSheet = sheet ?? { t: [2, 2, 2, 2, 2] }
  const pair = (k: 'edge' | 'flaw', i: 0 | 1, v: string): void => { const p: [string, string] = [...(s[k] ?? ['', ''])] as [string, string]; p[i] = v; onChange({ sheet: { ...s, [k]: p } }) }
  return (
    <fieldset className="sheet-edit">
      <legend>Склад персонажа</legend>
      <div className="sheet-steps">{QUALITIES.map((q, i) => (
        <label key={q.name} title={q.note}>{q.name}
          <select value={s.t[i]} onChange={(e) => onChange({ sheet: { ...s, t: s.t.map((x, n) => (n === i ? Number(e.target.value) : x)) } })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} · {STEPS[n]}</option>)}
          </select>
        </label>
      ))}</div>
      {(['edge', 'flaw'] as const).map((k) => (
        <div key={k} className="sheet-pair">
          <label>{k === 'edge' ? 'Сильная сторона' : 'Слабость'}<input value={s[k]?.[0] ?? ''} onChange={(e) => pair(k, 0, e.target.value)} /></label>
          <label>В чём она<input value={s[k]?.[1] ?? ''} onChange={(e) => pair(k, 1, e.target.value)} /></label>
        </div>
      ))}
      <label>Примета: её видят все<input value={omen ?? ''} onChange={(e) => onChange({ omen: e.target.value })} /></label>
    </fieldset>
  )
}
