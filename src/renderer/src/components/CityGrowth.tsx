// Как рос город: девять шагов от первых дворов до нынешнего вида. Шкала города не трогает дату мира, поэтому карта и страны остаются как были.
import { useEffect, useMemo, useState } from 'react'
import type { CityPlan } from '../city3d'
import { FIRST_HOUSES, foundedOf, growthAt } from '../growth'
import { formatDate } from '../calendar'
import { useStore } from '../store'
import type { MapDef, WorldDate } from '../types'
import { loadPlan } from './ui'
import { Icon } from './Icon'

const many = (n: number, one: string, few: string, lot: string): string => { const a = n % 10, b = n % 100; return `${n} ${a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : lot}` }
export interface GrowthStep { g: number; name: string; text: string }

/** шаги выводятся из самого плана: чего в городе нет, о том и не говорим */
export function growthSteps(plan: CityPlan): GrowthStep[] {
  const S = plan.scene!, N = plan.buildings.length, at = (g: number): number => Math.max(FIRST_HOUSES, Math.round(N * g))
  const X = S as typeof S & { gates?: unknown[]; rivers?: unknown[]; water?: unknown[] }
  const sea = !!S.planks?.length, river = !!X.rivers?.length, water = sea || river || !!X.water?.length
  const names = (plan.landmarks ?? []).map((l) => l.name), seen = (re: RegExp): string | undefined => names.find((n) => re.test(n))
  const farms = names.filter((n) => /хутор|амбар|мельниц|ветрян|коровник|свинарник/i.test(n)).length
  const out: GrowthStep[] = [{ g: 0.001, name: 'Основание', text: `Первые ${FIRST_HOUSES} дома. ${sea ? 'Место выбрали у воды: здесь удобно держать лодки.' : river ? 'Место выбрали у реки: она даёт воду, рыбу и дорогу.' : water ? 'Рядом есть вода, а с ней и пашня.' : 'Поселение живёт от дороги и колодцев.'}` }]
  if (S.roads?.length) out.push({ g: 0.07, name: 'Дороги', text: `Дворы встают вдоль дороги: их уже ${at(0.07)}. ${S.bridges?.length ? 'Появляется первый мост.' : 'Боковых улиц пока нет.'}` })
  if (S.squares?.length) out.push({ g: 0.13, name: 'Рынок', text: 'Там, где сходятся дороги, встают возы. Так появляется первая площадь.' })
  out.push({ g: 0.24, name: 'Посёлок', text: `Домов ${at(0.24)}. ${(seen(/храм|хоф|церк|собор|святилищ/i) ? `Большие здания занимают лучшие места: ${seen(/храм|хоф|церк|собор|святилищ/i)}.` : 'Крыши ещё соломенные, лес подступает близко.')}` })
  if (S.citadel >= 0 && S.walls[S.citadel]) out.push({ g: 0.32, name: 'Крепость', text: 'Власть строит укрепление. Солому на крышах сменяет черепица, на улицах появляется мостовая.' })
  if (plan.districts.filter((d) => d.name).length > 1) out.push({ g: 0.4, name: 'Кварталы', text: `У кварталов появляются имена: ${plan.districts.filter((d) => d.name).slice(0, 3).map((d) => d.name).join(', ')}.` })
  if (S.walls.length > (S.citadel >= 0 ? 1 : 0)) out.push({ g: 0.56, name: 'Стены', text: `Стена обходит то, что успели построить.${X.gates?.length ? ` Ворот: ${X.gates.length}.` : ''} Внутри сразу становится тесно.` })
  out.push({ g: 0.78, name: 'Расцвет', text: `Домов ${at(0.78)}. ${farms ? `Город кормят хутора, амбары и мельницы вокруг: ${farms}.` : S.fields?.length ? `Город кормят ${many(S.fields.length, 'поле', 'поля', 'полей')}.` : 'Свободных участков почти не остаётся.'}` })
  out.push({ g: 1, name: 'Ныне', text: `${many(N, 'дом', 'дома', 'домов')}. Таким город стоит сейчас.` })
  return out
}
/** в каком году город дорос до доли g */
export function yearOf(founded: WorldDate | null, present: WorldDate, id: string, g: number): WorldDate | null {
  if (founded == null) return null
  if (g >= 1) return present
  let a = founded, b = present
  for (let i = 0; i < 40 && b - a > 1; i++) { const m = Math.floor((a + b) / 2); if (growthAt(founded, present, m, id) < g) a = m; else b = m }
  return b
}

export function CityGrowth({ map, heavy, at, onChange, onClose }: { map: MapDef; heavy: boolean; at: number | null; onChange: (g: number | null) => void; onClose: () => void }) {
  const world = useStore((s) => s.world!), [plan, setPlan] = useState<CityPlan>(), [play, setPlay] = useState(false)
  useEffect(() => { let on = true; void loadPlan<CityPlan>(map.plan!).then((p) => on && setPlan(p)).catch(() => {}); return () => { on = false } }, [map.plan])
  const steps = useMemo(() => (plan?.scene ? growthSteps(plan) : []), [plan])
  const now = at ?? 1, k = Math.max(0, steps.filter((q) => q.g <= now + 1e-6).length - 1)
  useEffect(() => {
    if (!play || !steps.length) return
    if (k >= steps.length - 1) { setPlay(false); return }
    const t = setTimeout(() => onChange(steps[k + 1].g), heavy ? 6000 : 3200)
    return () => clearTimeout(t)
  }, [play, k, steps, heavy]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!steps.length) return null
  const s = steps[k], founded = foundedOf(world, map.id), year = yearOf(founded, world.calendar.present, map.id, s.g)
  const go = (i: number): void => { setPlay(false); onChange(steps[i].g) }
  return (
    <section className="city-growth" aria-label="Как рос город">
      <header>
        <button type="button" className="growth-play" aria-label={play ? 'Остановить' : 'Показать рост города'} onClick={() => { if (!play && k >= steps.length - 1) onChange(steps[0].g); setPlay(!play) }}><Icon name={play ? 'pause' : 'play'} size={18} /></button>
        <div><b>{s.name}</b>{year != null && <span>{s.g >= 1 ? 'сейчас' : formatDate(world.calendar, year, false)}</span>}</div>
        <button type="button" className="growth-close" aria-label="Закрыть" onClick={() => { onChange(null); onClose() }}><Icon name="x" size={16} /></button>
      </header>
      <p aria-live="polite">{k === 0 && map.ancient ? <><b>Древний город.</b> {map.ancient}</> : s.text}</p>
      <ol style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
        {steps.map((q, i) => <li key={q.name} className={i === k ? 'on' : i < k ? 'past' : ''}><button type="button" aria-current={i === k ? 'step' : undefined} onClick={() => go(i)}><i /><span>{q.name}</span></button></li>)}
      </ol>
    </section>
  )
}
