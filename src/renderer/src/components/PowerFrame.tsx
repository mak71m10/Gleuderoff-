import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'

/**
 * Общий каркас экрана власти. У каждой страны свой рисунок механики, а вокруг него всё одинаковое:
 * шапка (орган, правитель, «как считается власть»), ползунок года и правила под «Подробнее».
 */

/** Что знает о себе карточка организации: имя органа и описание подставляются в шапку и в «Подробнее» */
export interface OrganInfo {
  name: string
  summary?: string
  onOpenCard?: () => void
}
export const OrganContext = createContext<OrganInfo | null>(null)

export function TrialToggle({ label, pressed, onClick, className = 'vl2-btn', context }: {
  label: string
  pressed: boolean
  onClick: () => void
  className?: string
  context?: string
}) {
  return (
    <button type="button" className={className} aria-label={context ? `${label} · ${context}` : label} aria-pressed={pressed} onClick={onClick}>
      {label}{' '}<span className="vl-trial-state" aria-hidden="true">{pressed ? 'Вкл.' : 'Выкл.'}</span>
    </button>
  )
}

export type PowerKind =
  | 'stavka' | 'ting' | 'brood' | 'vault' | 'heights' | 'urn' | 'fleet' | 'lantern' | 'razryad' | 'threshold' | 'wall'
  | 'auction' | 'ridge' | 'pledge' | 'reserve' | 'star' | 'cart' | 'ford' | 'willow' | 'bans' | 'knots' | 'smoke' | 'ice'
  | 'council' | 'tower' | 'descent' | 'ash' | 'chalice' | 'belt' | 'sentence' | 'silence' | 'ledger' | 'keys' | 'standing' | 'disc' | 'bags' | 'primer' | 'anvil' | 'mouths' | 'road' | 'parishes'
  | 'council' | 'tower' | 'descent' | 'ash' | 'chalice' | 'belt' | 'sentence' | 'silence' | 'ledger' | 'keys' | 'veils' | 'sky' | 'threads' | 'hoard' | 'oases' | 'mandate' | 'dryMeasure' | 'khutba' | 'stipend' | 'tideWindows' | 'roadVow' | 'consignment' | 'reversePrint' | 'adit' | 'priceBook' | 'casket' | 'wound' | 'charters' | 'mercy'

/** Одна строка «как считается власть» — коротко то, что подробно расписано в правилах органа */
export const HOW: Record<PowerKind, string> = {
  priceBook: 'Каждый дом сам называет цену своей земли, платит с неё десятину и обязан продать по ней; жезл вице-короля — у самой большой оплаченной суммы.',
  casket: 'Слово князя — закон; имя наследника лежит в запечатанном ларце, и смута начнётся, если за соперником окажется пятнадцать куреней из двадцати девяти.',
  wound: 'Стратегию Союза держит полис с самой свежей раной: счёт сгоревших дворов стынет вдвое за год, а ниже двадцати стратега нет.',
  charters: 'Каждая живая торговая грамота — голос дома-держателя; архонт у кого их больше, а меньше пяти — Закрытые ворота.',
  mercy: 'Магистр правит, пока милует не меньше каждого седьмого и не больше каждого третьего; два года вне меры — его снимают.',
  adit: 'Девять шахт — девять голосов: голос шахты у того, чья штольня спускает её воду; пять голосов дают власть. Голосуют только имперские дома, а чистят штольни местные.',
  reversePrint: 'Двор держит временное полномочие до срока на доске. Суд возвращает обычный порядок после приёмки оборота.',
  consignment: 'Правит тот, кто под залог своего добра проведёт партию зерна через пристань, мельницу и артель и примет муку за пятьдесят дней.',
  roadVow: 'Право открыть путь принадлежит дежурным на непрерывной цепи монастырских постов.',
  tideWindows: 'Держатель часов открывает внешний рейд, когда две башни согласовали окна на все три прилива.',
  stipend: 'Сёгун командует легионами, пока хватает 65 коку зерна. Ниже этой границы амбарами и пайками распоряжается сиккэн.',
  khutba: 'Диван сохраняет власть, пока имя шейха читают на шести кафедрах из девяти. Военные беки получают долю налогов только за службу.',
  dryMeasure: 'Силу клана определяет его самый малый запас: вода, корм или обоз. Правит клан с наибольшей подтверждённой мерой.',
  mandate: 'Хранитель ведёт общий сбор, пока ни одна из трёх служб не провалила две сверки подряд.',
  council: 'Правителя выбирает совет рода кругами: кто набрал нужное число голосов, тот и правит.',
  stavka: 'У каждого генерала столько голоса, сколько сабель ему присягнуло; добыча набегов двигает власть.',
  ting: 'Девять Седых выбирают конунга Круга; вызвать его может любой хёвдинг, если за вызов положат три камня.',
  brood: 'Из двенадцати наречённых детей ярла в Жатве остаётся один — он и становится ярлом.',
  vault: 'Раз в семь лет Перепись Наковальни делит 56 мест между Камнем и Шестернёй; ещё 5 мест у людей; большинство — 31.',
  heights: 'Чей очаг выше над Подошвой, того голос и весит больше; князь раз в год поднимает и опускает дома.',
  urn: 'Двадцать мест тайно голосуют белыми и чёрными шарами: Протектору нужно одиннадцать белых.',
  fleet: 'Верховного адмирала выбирают два ветра разом: колонны кораблей и тайный голос Коллегии Флагов.',
  lantern: 'Десять княжеств по очереди держат Светоч по три года; очередь можно заложить, а князя отвести свечами.',
  razryad: 'Место у княжьего стола даётся по ступени Дома в Разрядной книге; обиженный Дом не служит.',
  threshold: 'Указу нужны три Ключа из пяти, войне — четыре, выдаче беглеца — все пять; корону даёт Обход семи Очагов.',
  wall: 'Тридцать Сотен имён голосуют по одному голосу: законы и война проходят большинством Сотен.',
  auction: 'Трон покупают у Багряной гвардии за семь ежегодных взносов; пропустил — ворота открыты и начинаются торги.',
  ridge: 'Венец стоит, пока на Гряде лежит не меньше шести камней из девяти.',
  pledge: 'Король абсолютен, пока держит 51 лесной пай из ста; заложенный пай голосует за кредитора.',
  reserve: 'Каждая Грёза стоит слитков: дешевле двадцати решает Хранитель, дороже — только с Ревизором.',
  star: 'Король держится клятвой пяти Мостовых; закрыты все пять переправ — у него нет ни денег, ни дорог.',
  cart: 'Шестьдесят Достойных тянут общий Воз; если груз тяжелее тянущих, Воз встаёт и созывается Общий Сход.',
  ford: 'Семь Домов держат броды и отдают наследников по кругу; треть черепков может изгнать любого.',
  willow: 'Страж Корня правит, пока зелёных ветвей двенадцати Домов не меньше пяти.',
  bans: 'Правит Опекун с самым длинным шнуром запретов, если на нём не меньше семи узлов.',
  knots: 'Три узла за нерешённые жалобы темнят сферу; пять тёмных сфер — Сумерки власти Эрэдама.',
  smoke: 'Сила владетеля — его дымы; пока у князя с присяжными больше половины, ключ у него.',
  ice: 'Дни золотого Стяга в году делятся между полисами по чистым дням их гаваней.',
  tower: 'Набравший больше всех и не меньше 210 из 300 на Великом испытании — Магистр на десять лет.',
  descent: 'Магистра даёт старшая ступень Лестницы, в которой ещё жива треть набора.',
  ash: 'Старые законы живут вечно; отменить закон можно, только осудив мёртвого короля пятью судьями из семи.',
  chalice: 'Правит только Чистая кровь; чем меньше Чистых взрослых, тем ближе Предел Тридцати Трёх.',
  belt: 'Князь правит, пока на нём Пояс: Старшая Мать может снять его, развязав один из семи узлов.',
  sentence: 'Правит род, дольше всех отсидевший из тех, чей срок ещё не кончился.',
  silence: 'Голос приора весит столько лет, сколько он молчит; решение — больше половины всех лет.',
  ledger: 'Сто Долей — сто голосов: 51 решает всё, а Доли переходят только за карточным столом.',
  keys: 'Сёстры Лозы правят сами, пока оба чужих соправителя возвращают им грамоту за дань.',
  standing: 'Канцлер-генерал — кто дольше всех простоял на щите над носильщиками, и не меньше двенадцати склянок.',
  disc: 'Канцлер правит там, чей осколок разбитого диска лежит перед ним: пять из семи — вся страна, меньше — только части.',
  bags: 'Приоров на сто дней тянут жребием из кожаных сумок; кто кладёт имена и пишет долги — тот и правит.',
  primer: 'Закон — только из слов Букваря, который семеро выпускников читают вслух: пятеро прочли и пересказали — действует.',
  anvil: 'Голос мастера весит столько, сколько его клеймёных вещей ещё целы; лопнула партия на пробе — власть убыла.',
  mouths: 'Великий инквизитор — тот из семи, на кого донесли меньше всех; тринадцать листов лишают голоса, а если чистых нет, правит архиепископ.',
  road: 'Старший Чашник — приор того дома на паломничьей дороге, где за год выжило больше всех; любой приор может опустить заставу.',
  parishes: 'Орден правит, пока тёмных приходов не меньше четырёх из одиннадцати; всё бело — Орден сдаёт ключи за сто дней.',
  veils: 'Семеро выбирают главу по голосу из-за ширмы; она правит, пока её лицо знают не больше семи человек.',
  threads: 'Королева сидит на троне, пока ей должны жизнь не меньше шести из одиннадцати Домов Матерей.',
  hoard: 'Вождь Берега — только тот клан, что собрал семь из двенадцати клочьев карты общего клада.',
  oases: 'Власти здесь нет: кто стоит у колодца с оружием, тот и берёт плату, пока стоит; засуха перерисовывает всё.',
  sky: 'Правит год глава той школы, чьи предсказания за три года чаще и крупнее сбывались; сбылось ли — решают семь немагов.'
}

export interface PowerRuler {
  id?: string | null
  name: string
  /** кто это: «князь», «Магистр», «ярл» */
  role?: string
}

type Tone = 'ok' | 'warn' | 'bad' | 'mute'
const TONES: Record<string, Tone> = {
  ok: 'ok', calm: 'ok', good: 'ok',
  edge: 'warn', warn: 'warn', due: 'warn', open: 'warn', one: 'warn',
  hot: 'bad', bad: 'bad', miss: 'bad', surface: 'bad', denied: 'bad',
  empty: 'mute', blind: 'mute', mute: 'mute'
}

/** Шапка: портрет правителя, имя органа, кто правит, состояние на выбранный год и «как считается власть» */
export function PowerHead({
  kind,
  title,
  ruler,
  kicker,
  headline,
  sub,
  status,
  tone,
  color,
  onOpen
}: {
  kind: PowerKind
  /** название органа, если экран открыт без карточки организации */
  title?: string
  ruler?: PowerRuler | null
  /** подпись к состоянию: «Книга Дымов, 1010 г.» */
  kicker?: ReactNode
  /** главное на выбранный год: «Отмар Штайн — 72 м. на копьё» */
  headline?: ReactNode
  sub?: ReactNode
  status?: ReactNode
  /** модификатор статуса из экрана (ok / edge / hot / …) */
  tone?: string
  /** цвет статуса, если экран задаёт его сам */
  color?: string
  onOpen?: (id: string) => void
}) {
  const organ = useContext(OrganContext)
  const world = useStore((s) => s.world!)
  const man = ruler?.id ? world.entries.find((e) => e.id === ruler.id) : undefined
  const clickable = !!(man && onOpen)
  const face = ruler ? (
    <button type="button" className="vl-face" disabled={!clickable} onClick={() => man && onOpen?.(man.id)} aria-label={clickable ? `Открыть: ${ruler.name}` : ruler.name}>
      {man?.base.image ? <img src={assetUrl(man.base.image)} alt="" /> : <span>{ruler.name.replace(/^[^A-Za-zА-ЯЁа-яё]+/, '').charAt(0) || '♛'}</span>}
    </button>
  ) : null
  return (
    <>
      <header className="vl-head">
        {face}
        <div className="vl-title">
          <div className="vl-organ">
            <h3>{organ?.name ?? title}</h3>
            {organ?.onOpenCard && <button type="button" className="vl-open" onClick={organ.onOpenCard}>карточка →</button>}
          </div>
          {ruler && (
            <p className="vl-ruler">
              {ruler.role ?? 'Правит'}: {clickable ? <button type="button" onClick={() => onOpen!(man!.id)}>{ruler.name}</button> : <b>{ruler.name}</b>}
            </p>
          )}
          {(kicker || headline) && (
            <p className="vl-state">
              {kicker && <small>{kicker}</small>}
              {headline && <b>{headline}</b>}
            </p>
          )}
          {sub && <p className="vl-sub">{sub}</p>}
        </div>
        {status && (
          <div className={`vl-status ${tone ? (TONES[tone] ?? tone) : ''}`} style={color ? { borderColor: color, color } : undefined}>
            {status}
          </div>
        )}
      </header>
      <p className="vl-how"><span>{kind === 'oases' ? 'Как живут без власти' : 'Как считается власть'}</span>{HOW[kind]}</p>
    </>
  )
}

/** Ползунок года (или шага) с крупными кнопками «назад» и «вперёд» */
export function YearSlider({
  min,
  max,
  value,
  onChange,
  from,
  to,
  now,
  step = 1,
  label = 'Год'
}: {
  min: number
  max: number
  value: number
  onChange: (v: number) => void
  /** подписи краёв и текущего значения, если ползунок ходит по номерам, а не по годам */
  from?: ReactNode
  to?: ReactNode
  now?: ReactNode
  step?: number
  label?: string
}) {
  const set = (v: number): void => onChange(Math.min(max, Math.max(min, v)))
  return (
    <div className="vl-year">
      <div className="vl-now"><small>{label}</small><b>{now ?? value}</b></div>
      <button type="button" aria-label={`${label}: назад`} aria-disabled={value <= min} onClick={() => value > min && set(value - step)}>‹</button>
      <div className="vl-range">
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={typeof now === 'string' ? now : undefined} onChange={(e) => onChange(Number(e.target.value))} />
        <div className="vl-ends"><span>{from ?? min}</span><span>{to ?? max}</span></div>
      </div>
      <button type="button" aria-label={`${label}: вперёд`} aria-disabled={value >= max} onClick={() => value < max && set(value + step)}>›</button>
    </div>
  )
}

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

/** Правила и пояснения, свёрнутые под «Подробнее» */
export function PowerRules({ rules, children }: { rules?: string[]; children?: ReactNode }) {
  const organ = useContext(OrganContext)
  if (!rules?.length && !organ?.summary && !children) return null
  return (
    <details className="vl-more">
      <summary>Подробнее: правила и пояснения</summary>
      {organ?.summary && <p className="vl-summary">{bold(organ.summary)}</p>}
      {children}
      {!!rules?.length && (
        <ul>
          {rules.map((r) => <li key={r}>{bold(r)}</li>)}
        </ul>
      )}
    </details>
  )
}

/** Широкий рисунок: на узком экране не сжимается в мелочь, а листается вбок (min — его наименьшая читаемая ширина) */
export function Pic({ min, children }: { min: number; children: ReactNode }) {
  const scroll = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)

  useEffect(() => {
    const element = scroll.current
    if (!element) return
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [min])

  return (
    <div className="vl-pic" style={{ ['--minw' as string]: `${min}px` }}>
      <div ref={scroll} className="vl-scroll" tabIndex={overflow ? 0 : undefined} role={overflow ? 'region' : undefined} aria-label={overflow ? 'Схема власти с прокруткой' : undefined}>{children}</div>
      {overflow && <span className="vl-hint">⇆ Прокрутка схемы</span>}
    </div>
  )
}
