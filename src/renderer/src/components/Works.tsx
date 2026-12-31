// «Что можно построить»: не прейскурант, а подсказка. Что уже стоит, из чего строить и как об этом написать; саму постройку придумывает игрок.
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { GOOD, fmtPeople, type Good } from '../economy'
import { provincesOf } from '../econCalc'
import { of, projectOf, readyAt } from '../ventures'
import { formatDate } from '../calendar'
import type { Province, WorldState } from '../types'
import { Glyph } from './Glyph'
import { showOnMap } from './onMap'
import './works.css'

/** что даёт постройка, которая уже стоит в области */
const GIVES: Record<string, string> = {
  'рудник': 'добывает руду, уголь или соль', 'порт': 'принимает корабли и собирает пошлину', 'ткацкая мануфактура': 'делает ткань из шерсти и льна', 'верфь': 'строит и чинит корабли',
  'пивоварня': 'варит питьё, люди довольнее', 'банк': 'хранит деньги и даёт взаймы', 'ярмарка': 'сводит купцов, казна берёт место и мыто', 'мельница': 'мелет зерно без потерь', 'литейный двор': 'льёт металл и делает оружие',
  'мастерская луков': 'делает луки и стрелы', 'типография': 'печатает книги и указы'
}
type Idea = { name: string; why: string; when: (goods: Set<Good>, land: Province[]) => boolean }
/** примеры: берём те, для которых в стране есть из чего строить */
const IDEAS: Idea[] = [
  { name: 'Плавучий рынок', why: 'торг на лодках там, где у берега тесно', when: (g, l) => g.has('fish') && l.some((p) => p.coastal) },
  { name: 'Солеварня на морской воде', why: 'своя соль для рыбы и мяса на зиму', when: (_, l) => l.some((p) => p.coastal) },
  { name: 'Дегтярный двор', why: 'дёготь для кораблей и колёс из своего леса', when: (g) => g.has('wood') },
  { name: 'Кузнечная улица с общим горном', why: 'мастера делят уголь и быстрее чинят оружие', when: (g) => g.has('iron') || g.has('copper') },
  { name: 'Постоялый двор на перевале', why: 'купцы ночуют под охраной и платят за проход', when: (_, l) => l.some((p) => p.terrain === 4) },
  { name: 'Ледник для рыбы и мяса', why: 'улов доживает до весны', when: (_, l) => l.some((p) => p.terrain === 5) },
  { name: 'Сушильни и общие закрома', why: 'зерно меньше гниёт, зимой спокойнее', when: (g) => g.has('grain') },
  { name: 'Сукновальня у реки', why: 'грубая шерсть становится дорогой тканью', when: (g) => g.has('cattle') }
]
const ELF: Idea[] = [
  { name: 'Варня сока Ивы', why: 'лечебный сок на продажу, но дереву нужен отдых', when: () => true },
  { name: 'Живая стена из корней', why: 'растёт годами, зато её не проломить тараном', when: () => true },
  { name: 'Плавучая верфь', why: 'корабли-лебеди чинят прямо на воде', when: (_, l) => l.some((p) => p.coastal) }
]

export function Works({ st }: { st: WorldState }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date)
  const [pick, setPick] = useState('')
  const { areas, stands, goods, land } = useMemo(() => {
    const land = provincesOf(world, st.id, date, st), by = new Map<string, Province[]>(), goods = new Set<Good>()
    for (const p of land) { (by.get(p.areaId) ?? by.set(p.areaId, []).get(p.areaId)!).push(p); if (p.res) goods.add(p.res.good) }
    const areas = [...by].map(([id, ps]) => {
      const a = world.adminRegions?.find((x) => x.id === id), res = new Map<Good, Province[]>()
      for (const p of ps) if (p.res) (res.get(p.res.good) ?? res.set(p.res.good, []).get(p.res.good)!).push(p)
      const makers = Object.values(a?.econ?.pop ?? {}).reduce((n, x) => n + ((x as { makers?: number }).makers ?? 0), 0)
      return { id, name: a?.name ?? ps[0].name, ps, res, makers, buildings: a?.econ?.buildings ?? [], coast: ps.filter((p) => p.coastal), towns: ps.filter((p) => ['town', 'city', 'port', 'capital'].includes(p.settlement?.type ?? '')) }
    }).sort((x, y) => y.makers - x.makers)
    const stands = new Map<string, string[]>()
    for (const a of areas) for (const b of a.buildings) (stands.get(b) ?? stands.set(b, []).get(b)!).push(a.name)
    return { areas, stands, goods, land }
  }, [world, st, date])
  const own = of(st.base.econ, date, 'project').filter((v) => projectOf(v))
  const a = areas.find((x) => x.id === pick) ?? areas[0]
  if (!a) return null
  const elf = land.filter((p) => p.culture === 'elven').length > land.length / 2
  const ideas = (elf ? ELF : IDEAS).filter((x) => x.when(goods, land)).slice(0, 3)
  const lacks = ([['wood', 'леса'], ['iron', 'железа'], ['stone', 'камня'], ['coal', 'угля']] as [Good, string][]).filter(([g]) => !a.res.has(g)).map(([, t]) => t)
  const where = (list: Province[]): string => list.slice(0, 4).map((p) => p.name).join(', ') + (list.length > 4 ? ` и ещё ${list.length - 4}` : '')
  return (
    <section className="ew-sec works">
      <h3>Что можно построить</h3>
      <p className="works-lead">Готового списка нет. Построить можно всё, на что хватит людей, материала и денег. Придумай своё и опиши в посте.</p>
      <div className="works-cols">
        <div>
          <h4 className="ed-h4">Уже стоит</h4>
          {own.map((v) => <div key={v.id} className="works-row"><b>{v.what}</b><span>{date < readyAt(v) ? `строят, готово к ${formatDate(world.calendar, readyAt(v))}` : projectOf(v)!.does}</span></div>)}
          {[...stands].sort((x, y) => y[1].length - x[1].length).map(([b, list]) => <div key={b} className="works-row"><b>{b[0].toUpperCase() + b.slice(1)}</b><span>{GIVES[b] ?? 'работает на край'}. {list.slice(0, 3).join(', ')}{list.length > 3 ? ` и ещё ${list.length - 3}` : ''}</span></div>)}
          {!stands.size && !own.length && <p className="ew-muted">Крупных построек пока нет.</p>}
        </div>
        <div>
          <h4 className="ed-h4">Из чего строить</h4>
          <div className="works-pick">
            <select aria-label="Область" value={a.id} onChange={(e) => setPick(e.target.value)}>{areas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            <button type="button" className="btn" onClick={() => showOnMap(a.ps)}>Показать на карте</button>
          </div>
          {[...a.res].map(([g, list]) => <div key={g} className="works-row"><b><Glyph name={g} size={16} /> {GOOD[g].name}</b><span>{where(list)}</span></div>)}
          <div className="works-row"><b>Мастера</b><span>{a.makers ? `${fmtPeople(a.makers)} ремесленников и купцов` : 'своих почти нет, придётся звать'}</span></div>
          <div className="works-row"><b>Берег</b><span>{a.coast.length ? where(a.coast) : 'моря рядом нет'}</span></div>
          <div className="works-row"><b>Города</b><span>{a.towns.length ? where(a.towns) : 'только деревни'}</span></div>
          {lacks.length > 0 && <p className="works-lack">Здесь нет {lacks.join(', ').replace(/, ([^,]*)$/, ' и $1')}: везти из другой области или покупать.</p>}
        </div>
      </div>
      <h4 className="ed-h4">Для примера</h4>
      <div className="works-ideas">
        {ideas.map((x) => <div key={x.name}><b>{x.name}</b><span>{x.why}</span></div>)}
        <div className="own"><b>Придумай своё</b><span>такое, чего нет ни у кого</span></div>
      </div>
      <h4 className="ed-h4">Как написать в посте</h4>
      <p className="works-how">Назови <b>что</b> строишь и <b>где</b>, <b>из чего</b> и <b>откуда</b> возьмёшь материал, <b>кто</b> строит и кто за это отвечает, <b>сколько</b> даёшь денег и <b>зачем</b> это стране. Чего не опишешь, то решат за тебя.</p>
    </section>
  )
}
