import { Emblem } from './Herald'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'

type BroodData = NonNullable<Entry['base']['brood']>
type Child = BroodData['broods'][number]['children'][number]

const FATE: Record<string, string> = { killed: 'пал', given: 'отдан жиле', fled: 'бежал', winner: 'пережил Жатву', alive: 'жив' }
const fateText = (c: Child): string => {
  const f = FATE[c.fate] ?? c.fate
  if (!c.female) return f
  return { killed: 'пала', given: 'отдана жиле', fled: 'бежала', winner: 'пережила Жатву', alive: 'жива' }[c.fate] ?? f
}

/**
 * «Выводок и Жатва» Креита: серебряная стена с именами двенадцати детей ярла. Ползунок идёт по шагам Жатвы —
 * кто пал, кто отдан жиле, кто бежал; цвет полосы — этт матери. Последний выживший получает серебряный венец.
 */
export function BroodView({ data, onOpen }: { data: BroodData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const byId = useMemo(() => new Map(world.entries.map((e) => [e.id, e])), [world.entries])
  // по умолчанию — последняя законченная Жатва
  const [bi, setBi] = useState(() => data.broods.map((b, i) => (b.winner ? i : -1)).filter((i) => i >= 0).pop() ?? 0)
  const brood = data.broods[bi]
  const falls = useMemo(() => brood.children.filter((c) => c.at != null && c.fate !== 'winner').sort((a, b) => a.at! - b.at!), [brood])
  const [step, setStep] = useState<number | null>(null)
  const at = step ?? falls.length
  const doneBy = new Map(falls.slice(0, at).map((c) => [c.name + c.born, c]))
  const last = at > 0 ? falls[at - 1] : null
  const ett = (k: string) => data.etts.find((e) => e.key === k)
  const name = (id: string | null): string => (id ? byId.get(id)?.base.name.replace(/ «.*»$/, '').replace(/ (сын|дочь) .*$/, '') ?? '—' : '—')
  const face = (id: string | null, fallback: string, cls: string) => {
    const src = id ? byId.get(id)?.base.image : ''
    return <span className={cls}>{src ? <img src={assetUrl(src)} alt="" /> : fallback[0]}</span>
  }
  const alive = brood.children.length - [...doneBy.values()].length
  const finished = brood.winner && at === falls.length
  const slots = Array.from({ length: Math.max(data.need, brood.children.length) }, (_, i) => brood.children[i] ?? null)

  const fallen = [...doneBy.values()].length
  return (
    <PowerScreen kind="brood" cls="brood" onOpen={onOpen}
      ruler={brood.father ? { id: brood.father, name: name(brood.father), role: brood.key === 'ingeborg' ? 'Ярл над Жилами' : 'Ярл' } : null}
      why={!brood.winner ? `Наследника ещё нет: ярлу нужно ${data.need} наречённых детей, у него ${brood.children.length}.` : finished ? 'Ярла не выбирают: трон достаётся единственному из детей, кто пережил Жатву.' : 'Ярла не выбирают: его дети бьются в Жатве, пока не останется один.'}
      status={!brood.winner ? 'Выводок не полон' : finished ? 'Жатва кончена' : 'Идёт Жатва'} tone={!brood.winner ? 'warn' : finished ? 'ok' : 'bad'}
      stats={[
        { v: `${brood.children.length} из ${data.need}`, l: 'наречённых детей в выводке' },
        { v: finished ? 1 : alive, l: brood.winner ? 'ещё в живых и в доме' : 'живы' },
        brood.winner ? { v: fallen, l: 'выбыло из Жатвы', tone: fallen ? 'bad' : undefined } : { v: data.need - brood.children.length, l: 'не хватает до закона', tone: 'warn' }
      ]}
      min={0}
      tap="Цвет полосы показывает род матери. Нажмите на имя, чтобы открыть карточку или перейти к выбытию из Жатвы."
      picture={
        <>
          <div className="brood-tabs">
            {data.broods.map((b, i) => (
              <button key={b.key} className={`vl2-btn${i === bi ? ' on' : ''}`} onClick={() => { setBi(i); setStep(null) }}>{b.title}</button>
            ))}
          </div>
          <div className="brood-wall">
            {slots.map((c, i) => {
              if (!c) return <div key={`empty-${i}`} className="brood-knife empty" title="Ребёнок ещё не родился"><span className="brood-face">·</span><span className="brood-name">—</span></div>
              const done = doneBy.get(c.name + c.born)
              const e = ett(c.ett)
              const state = done ? done.fate : c.fate === 'winner' && finished ? 'winner' : brood.winner ? 'in' : 'alive'
              const isLast = last && last.name === c.name && last.born === c.born
              return (
                <button key={c.name + c.born} className={`brood-knife ${state} ${isLast ? 'last' : ''}`} style={{ ['--ett' as string]: e?.color ?? '#555', ['--ett2' as string]: e?.light ?? '#ccc' }} onClick={() => (c.id && byId.has(c.id) ? onOpen(c.id) : setStep(done ? falls.indexOf(done) + 1 : step))} title={c.note}>
                  {face(c.id && byId.has(c.id) ? c.id : null, c.name, 'brood-face')}
                  <span className="brood-name">{c.name}</span>
                  <span className="brood-born">{c.born} · {e?.name ?? ''}</span>
                  <span className="brood-fate">{state === 'given' ? <Emblem name="chains" /> : state === 'winner' && <Emblem name="crown" />}{done ? `${fateText(done)} ${Math.floor(done.at!)}` : state === 'winner' ? 'ярл' : state === 'in' ? 'в Жатве' : 'жив'}</span>
                </button>
              )
            })}
          </div>
        </>
      }
      year={falls.length > 0 ? { label: 'Шаг Жатвы', min: 0, max: falls.length, value: at, onChange: setStep, now: `${at} / ${falls.length}`, from: 'начало', to: 'конец' } : undefined}
      trouble={{
        tone: brood.winner ? undefined : 'warn',
        text: 'Ярл обязан оставить двенадцать наречённых детей (нарекают в семь лет). Без полного выводка законной Жатвы и законного наследника нет.',
        children: falls.length > 0 ? (
          <p>
            {last ? (
              <>
                <b>{Math.floor(last.at!)} г.</b> — {last.name} {fateText(last)}
                {last.by && <> от руки <button className="vl2-btn" onClick={() => onOpen(last.by!)}>{name(last.by)}</button></>}. {last.note}
              </>
            ) : <>{brood.title}: Слушающие нарекли двенадцать детей, Жатва начинается.</>}
          </p>
        ) : null
      }}
      sections={[
        falls.length > 0 && { title: 'Ход Жатвы', body: (
          <div className="brood-list">
                {falls.map((c, i) => (
                  <button key={c.name + c.born} className={`brood-row ${c.fate} ${i + 1 === at ? 'active' : ''}`} onClick={() => setStep(i + 1)}>
                    <b>{Math.floor(c.at!)}</b> {c.name} — {fateText(c)}{c.by ? `, ${name(c.by)}` : ''}
                  </button>
                ))}
          </div>
        ) }
      ]}
    />
  )
}
