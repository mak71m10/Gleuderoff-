import type { Intel, Range } from '../player/full'
import { fmtMarks } from '../economy'

// Что своя разведка знает о чужой стране. Вилки — оценка, не правда: при слабой разведке сведения бывают ложными.
const grade = (l: number): string => l >= 70 ? 'надёжные' : l >= 45 ? 'неполные' : l >= 25 ? 'смутные' : 'слухи'
const num = (n: number): string => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' млн' : n >= 1e4 ? Math.round(n / 1e3) + ' тыс.' : n.toLocaleString('ru-RU')
export const fmtRange = (r: Range | undefined, f: (n: number) => string = num): string => !r ? 'нет сведений' : r[0] === r[1] ? '≈ ' + f(r[0]) : f(r[0]) + ' – ' + f(r[1])

export function IntelCard({ intel, name }: { intel?: Intel; name: string }) {
  if (!intel) return (
    <section className="intel">
      <h3>Разведка</h3>
      <p className="hint">Чтобы видеть, что ваши люди знают о стране «{name}», введите код своей страны.</p>
    </section>
  )
  const rows: [string, string][] = [
    ['Казна', fmtRange(intel.treasury, fmtMarks)],
    ['Доход в месяц', fmtRange(intel.income, fmtMarks)],
    ['Войско', fmtRange(intel.soldiers)],
    ['Корабли', fmtRange(intel.ships)],
    ['Стабильность', fmtRange(intel.stability, (n) => n + '%')]
  ]
  return (
    <section className="intel">
      <div className="intel-head">
        <h3>Донесения разведки</h3>
        <span className={`intel-grade intel-${grade(intel.level)}`}>{grade(intel.level)} · {intel.level}/100</span>
      </div>
      <div className="intel-meter"><i style={{ width: intel.level + '%' }} /></div>
      <dl className="intel-rows">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <div className="intel-sources">
        {intel.sources?.length ? intel.sources.map((x) => <span key={x} className={x.startsWith('у них') ? 'intel-against' : ''}>{x}</span>) : <span>своих людей там нет — только то, что все знают по отношениям</span>}
      </div>
      <p className="hint">Числа — то, что доносят ваши люди. Чем слабее разведка, тем шире вилка; при слабой разведке донесение может оказаться ложным.</p>
    </section>
  )
}
