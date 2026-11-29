import { useState } from 'react'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'

type Data = NonNullable<Entry['base']['primer']>
type Law = Data['laws'][number]

/**
 * «Закон из Букваря» Кальтрании: слева — Букварь (дощечки со словами: созрело, ещё зреет, вычеркнуто), справа — законы года
 * и семь чтецов. Нажатие на слово показывает, какие законы умрут, если его вычеркнуть.
 */
export function PrimerView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const [i, setI] = useState(data.years.length - 1)
  const year = data.years[i]
  const [lawId, setLawId] = useState<string | null>(null)
  const [word, setWord] = useState<string | null>(null)
  const find = (w: string) => data.words.find((x) => x.word === w)!
  const wordState = (w: string): 'none' | 'dead' | 'ripe' | 'green' => {
    const x = find(w)
    if (x.added > year) return 'none'
    if (x.removed && x.removed <= year) return 'dead'
    return x.added === data.first || year - x.added >= data.wait ? 'ripe' : 'green'
  }
  const readOk = (l: Law): number => l.read.filter(Boolean).length
  const lawState = (l: Law): 'alive' | 'dark' | 'dead' | 'wait' | 'risk' => {
    if (word && l.words.includes(word) && readOk(l) >= data.need) return 'risk'
    if (!l.read.length) return 'wait'
    if (l.words.some((w) => wordState(w) === 'dead')) return 'dead'
    return readOk(l) >= data.need ? 'alive' : 'dark'
  }
  const laws = data.laws.filter((l) => l.year <= year)
  const law = laws.find((l) => l.id === lawId) ?? laws[laws.length - 1]
  const size = [...data.size].reverse().find(([y]) => y <= year)?.[1] ?? data.size[0][1]
  const alive = laws.filter((l) => lawState(l) === 'alive' || lawState(l) === 'risk').length
  const NAME = { alive: 'действует', dark: 'тёмный', dead: 'умер со словом', wait: 'ждёт чтения', risk: 'умрёт, если вычеркнуть' }
  const state = lawState(law)
  return (
    <PowerScreen kind="primer" cls="prm" onOpen={onOpen} rules={data.rules}
      ruler={i === data.years.length - 1 ? { id: 'lore-kal-dorvah', name: 'Дорвах Тархад', role: 'Канцлер' } : null}
      why="Законом считается только текст из слов Букваря, который нужное число выпускников прочли без запинки и пересказали."
      status={`«${law.name}»: ${NAME[state]}`} tone={state === 'alive' ? 'ok' : state === 'wait' ? 'warn' : 'bad'}
      stats={[
        { v: law.read.length ? `${readOk(law)} из ${data.readers}` : '?', l: `прочли этот закон (нужно ${data.need})`, tone: law.read.length ? (readOk(law) >= data.need ? 'ok' : 'bad') : 'warn' },
        { v: alive, l: `законов действует, ${year} г.` },
        { v: size, l: 'слов в Букваре' }
      ]}
      min={0}
      tap="Другой закон — в разделе «Законы»; вычеркнуть слово — кнопки ниже"
      picture={
    <div className="vl-card prm-read">
      <b>{law.name}</b> <small>{law.year} г.</small>
      <div className="prm-text">{law.words.map((w) => <span key={w} className={wordState(w)}>{w}</span>)}</div>
      <div className="prm-kids">
        {Array.from({ length: data.readers }, (_, k) => {
          const v = law.read.length ? law.read[k] : -1
          return (
            <svg key={k} viewBox="0 0 40 62" className={v === -1 ? 'wait' : v ? 'ok' : 'no'}>
              <circle cx="20" cy="13" r="9" /><path d="M20 23 C 6 26 7 46 9 58 H31 C33 46 34 26 20 23 Z" />
              <text x="20" y="48" textAnchor="middle">{v === -1 ? '?' : v ? '✓' : '✗'}</text>
            </svg>
          )
        })}
      </div>
      <p>{law.read.length ? `Прочли и пересказали ${readOk(law)} из ${data.readers} — нужно ${data.need}. ` : 'Чтение впереди. '}{law.note}</p>
    </div>
      }
      year={{ min: 0, max: data.years.length - 1, value: i, onChange: (v) => { setI(v); setLawId(null); setWord(null) }, now: year, from: data.years[0], to: data.years[data.years.length - 1] }}
      trouble={{
        tone: state === 'dead' || state === 'dark' ? 'bad' : state === 'risk' ? 'warn' : undefined,
        text: 'Вычеркнули слово (две трети Школьного совета) — в тот же день умирают все законы с этим словом. Год без выпуска — новых законов нет.',
        children: (
          <>
            <p><b>Что если вычеркнуть слово?</b> Нажмите на дощечку.</p>
            <div className="prm-words">
              {data.words.filter((x) => x.added <= year).map((x) => {
                const st = wordState(x.word)
                return (
                  <button key={x.word} type="button" className={`${st} ${law.words.includes(x.word) ? 'in' : ''} ${word === x.word ? 'pick' : ''}`} onClick={() => setWord(word === x.word ? null : x.word)}>
                    {x.word}
                    <small>{st === 'dead' ? 'вычеркнуто' : st === 'green' ? `зреет до ${x.added + data.wait}` : `с ${x.added}`}</small>
                  </button>
                )
              })}
            </div>
            {word && (
              <p className="prm-what">Вычеркнуть «{word}» (нужно 10 голосов из 15) — умрут: <b>{laws.filter((l) => l.words.includes(word) && readOk(l) >= data.need).map((l) => l.name).join(', ') || 'ни один закон'}</b>.</p>
            )}
          </>
        )
      }}
      sections={[
        { title: 'Законы', body: (
          <div className="prm-laws">
            {laws.map((l) => (
              <button key={l.id} type="button" className={`${lawState(l)} ${l.id === law.id ? 'on' : ''}`} onClick={() => setLawId(l.id)}>
                <b>{l.name}</b><small>{l.year} · {NAME[lawState(l)]}</small>
              </button>
            ))}
          </div>
        ) }
      ]}
    />
  )
}
