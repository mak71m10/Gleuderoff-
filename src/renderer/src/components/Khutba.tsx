import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { toParts } from '../calendar'
import { assetUrl } from './ui'
import { EMBLEMS } from './Heraldry'
import { PowerScreen, Hot, type Tone } from './PowerScreen'
import { TrialToggle } from './PowerFrame'

export interface KhutbaData {
  yearFrom: number
  yearTo: number
  need: number
  total: number
  graftRate: number
  sides: { key: string; name: string; color: string; who: string }[]
  minbars: {
    key: string
    city: string
    provId: number
    house: string
    houseId: string
    color: string
    emblem: string
    troopTag: string
    role: string
  }[]
  houses: {
    key: string
    name: string
    color: string
    bg: string
    emblem: string
    headId: string
    headName: string
    seat: string
    provId: number
    side: string
    iqta: number
    troops: string
    text: string
    houseId: string
  }[]
  years: {
    y: number
    ruler: string
    rulerId: string
    title: string
    spoken: string[]
    silent: string[]
    mode: 'full' | 'strained' | 'schism'
    ghulams: number
    iqtaRatio: number
    clockState: 'steady' | 'eclipse' | 'halt'
    treasuryNote: string
  }[]
  crises: {
    y: number
    title: string
    city: string
    minbar: string
    trigger: string
    result: string
  }[]
  reigns: {
    from: number
    to: number
    id: string
    name: string
    title: string
    how: string
    note: string
  }[]
  armyEffects: {
    mode: 'full' | 'strained' | 'schism'
    label: string
    tone: Tone
    levyMod: string
    moraleMod: string
    upkeepMod: string
    summary: string
    blockedCities: string[]
  }[]
  rules: string[]
}

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

const CLOCK_LABEL: Record<'steady' | 'eclipse' | 'halt', [string, string]> = {
  steady: ['Часы идут ровно', '#66c8b0'],
  eclipse: ['Сдвиг часа затмения', '#e6a844'],
  halt: ['Часы заперты', '#e0584a'],
}

const MODE_META: Record<'full' | 'strained' | 'schism', { status: string; tone: Tone }> = {
  full: { status: 'Хутба звучит · диван един', tone: 'ok' },
  strained: { status: 'На пороге 6/9 · немые минбары', tone: 'warn' },
  schism: { status: 'Смута бейликов · присяга сорвана', tone: 'bad' },
}

const STYLES = `
.kh { --acc: #ffd800; }
.kh-svg { display: block; width: 100%; max-height: min(520px, 72vh); }
.kh-arch-title { fill: #f4e6be; font-size: 10.5px; font-weight: 700; text-anchor: middle; }
.kh-arch-sub { fill: #b7ad92; font-size: 8.5px; text-anchor: middle; }
.kh-muted { fill: #9c8a78; }
.kh-rule-tag { fill: #ffd800; font-size: 10.5px; font-weight: 700; letter-spacing: .04em; }
.kh-warn-tag { fill: #f06e58; font-size: 10.5px; font-weight: 700; }
.kh-card { display: grid; gap: 10px; }
.kh-card-head { display: flex; align-items: center; gap: 10px; }
.kh-crest { width: 42px; height: 42px; border-radius: 50%; border: 2px solid; display: grid; place-items: center; flex: none; background: #141010; }
.kh-face { width: 42px; height: 42px; border-radius: 50%; overflow: hidden; border: 1px solid #ffd80066; background: #1c1614; color: #ffd800; font-weight: 700; flex: none; padding: 0; }
.kh-face img { width: 100%; height: 100%; object-fit: cover; display: block; }
.kh-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.kh-tag { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid #ffffff26; background: rgba(255,255,255,.04); }
.kh-crises { display: grid; gap: 8px; }
.kh-crisis { text-align: left; padding: 9px 12px; border-radius: 10px; border: 1px solid #483b2c; background: rgba(255,255,255,.03); color: inherit; cursor: pointer; display: grid; gap: 3px; }
.kh-crisis.on { border-color: #ffd800; background: rgba(255, 216, 0, .09); }
.kh-crisis small { opacity: .75; font-size: 12px; }
.kh-houses { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
.kh-house { text-align: left; padding: 9px 11px; border-radius: 10px; border: 1px solid #3c3128; border-left-width: 4px; background: rgba(0,0,0,.22); color: inherit; display: grid; gap: 4px; cursor: pointer; }
.kh-house:hover { border-color: #ffd80088; }
.kh-army-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; margin-top: 6px; }
.kh-army-box { padding: 9px 11px; border-radius: 10px; border: 1px solid #3c3128; background: rgba(255,255,255,.03); display: grid; gap: 4px; }
.kh-army-box.active { border-color: #ffd800; background: rgba(255,216,0,.08); }
@media (max-width: 760px), (max-height: 520px) and (orientation: landscape) {
  .kh-svg { max-height: 92vh; }
  .kh-houses, .kh-army-grid { grid-template-columns: 1fr; }
}
`

/**
 * «Хутба и икта» Джаки: девять соборных минбаров на дуге, порог 6/9, немая хутба беков,
 * весы икт против гулямов и механический хронометр обсерватории Аль-Марсад.
 */
export function KhutbaView({ data, onOpen }: { data: KhutbaData; onOpen?: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [year, setYear] = useState(() => Math.max(data.yearFrom, Math.min(toParts(world.calendar, date).year, data.yearTo)))
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [whatIfHarsarum, setWhatIfHarsarum] = useState(false)

  const baseState = data.years.find((x) => x.y === year) ?? data.years[data.years.length - 1]
  // Интерактивное допущение «Что если в 1010 г. Харсарум погасит лампу вслед за затмением»
  const simActive = whatIfHarsarum && year >= 1010 && !baseState.silent.includes('kharsarum')
  const silent = simActive ? [...baseState.silent, 'kharsarum'] : baseState.silent
  const spoken = data.minbars.map((m) => m.key).filter((k) => !silent.includes(k))
  const count = spoken.length
  const decreesActive = count >= data.need
  const khutbaName = world.entries.find((entry) => entry.id === baseState.rulerId)?.base.name ?? baseState.ruler
  // Архив хранит годовые итоги, поэтому по ним можно указать год, но не день пятницы.
  let since = baseState.y
  for (let i = data.years.indexOf(baseState) - 1; i >= 0; i--) {
    const previous = data.years[i]
    if (previous.y !== since - 1 || (data.total - previous.silent.length >= data.need) !== decreesActive) break
    since = previous.y
  }
  const friday = simActive ? 'С пятницы пробной хутбы.' : decreesActive
    ? `С первой подтверждённой пятницы ${since} г.; точный день в архиве не указан.`
    : `С пятницы, когда число кафедр упало ниже порога (${since} г.); точный день в архиве не указан.`
  const mode: 'full' | 'strained' | 'schism' = count < data.need ? 'schism' : count === data.need ? 'strained' : 'full'
  const clockState: 'steady' | 'eclipse' | 'halt' = simActive ? 'halt' : baseState.clockState

  const meta = MODE_META[mode]
  const activeEffect = data.armyEffects.find((e) => e.mode === mode) ?? data.armyEffects[0]
  const pickedMinbar = pickedKey ? data.minbars.find((m) => m.key === pickedKey) : undefined
  const pickedHouse = pickedMinbar ? data.houses.find((h) => h.key === pickedMinbar.house) : undefined
  const [clockLabel, clockColor] = CLOCK_LABEL[clockState]

  // Геометрия 9 арок минбаров в SVG 640×375
  const W = 640, H = 375
  // Сортируем в визуальный порядок: первые 6 (порог) — говорящие первыми, затем замолчавшие
  const ordered = useMemo(() => {
    const on = data.minbars.filter((m) => spoken.includes(m.key))
    const off = data.minbars.filter((m) => !spoken.includes(m.key))
    return [...on, ...off]
  }, [data.minbars, spoken])

  const W_BAR = 44
  const iqtaW = Math.round((baseState.iqtaRatio / 100) * 280)
  const ghulW = 280 - iqtaW

  return (
    <>
      <style>{STYLES}</style>
      <PowerScreen
        kind="khutba"
        cls="kh"
        title="Диван Девяти минбаров"
        ruler={{ id: baseState.rulerId, name: baseState.ruler, role: baseState.title }}
        onOpen={onOpen}
        why={
          mode === 'schism'
            ? `Звучит лишь ${count} из ${data.total} минбаров (меньше порога ${data.need}): Немая хутба разорвала соборный строй, беки заперли полки в крепостях.`
            : mode === 'strained'
              ? `Горят ровно ${count} из ${data.total} минбаров — на лезвии порога: одно слово Харсарума обрушит власть в Смуту бейликов.`
              : `Имя шейха звучит на ${count} из ${data.total} минбаров: беки держат икты в обмен на верблюжью и тяжёлую конницу.`
        }
        status={simActive ? 'Если Харсарум замолчит: Смута 5/9' : meta.status}
        tone={meta.tone}
        stats={[
          { v: `${count} / ${data.total}`, l: `читают имя, нужно ${data.need}`, tone: count < data.need ? 'bad' : count === data.need ? 'warn' : 'ok' },
          { v: `${baseState.iqtaRatio}% / ${baseState.ghulams}%`, l: 'икты беков / гвардия гулямов', tone: baseState.ghulams >= 50 ? 'warn' : 'ok' },
          { v: `${Math.round(data.graftRate * 100)} %`, l: 'утечка кормовых в диване', tone: 'warn' },
        ]}
        min={440}
        wide
        tap="Выберите минбар, чтобы узнать, кто держит знамёна."
        picture={
          <svg viewBox={`0 0 ${W} ${H}`} className="kh-svg" role="group" aria-label="Схема девяти минбаров, баланса икт и часов обсерватории">
            <defs>
              <pattern id="kh-silent-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
                <rect width="7" height="7" fill="#171214" />
                <line x1="0" y1="0" x2="0" y2="7" stroke="#5a3630" strokeWidth="2.2" />
              </pattern>
              <radialGradient id="kh-lamp-glow">
                <stop offset="0" stopColor="#ffe278" stopOpacity=".95" />
                <stop offset="1" stopColor="#ffd800" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="kh-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#141118" />
                <stop offset="1" stopColor="#1d1612" />
              </linearGradient>
            </defs>

            {/* Фон пустынного свода и плашка статуса */}
            <rect x="0" y="0" width={W} height={H} rx="14" fill="url(#kh-sky)" stroke="#4c3d2c" />
            <text x="18" y="24" className="kh-rule-tag">ПРАВИЛО: ПОКА ИМЯ В ХУТБЕ НА ≥ {data.need} ИЗ {data.total} МИНБАРОВ — ВОЙСКО БЕКОВ ВЫХОДИТ ПО ЗОВУ ДИВАНА</text>

            {/* Пороговая черта между 6-м и 7-м минбарами (отсчёт слева) */}
            {(() => {
              const splitX = 16 + 6 * 56 - 5
              return (
                <g>
                  <line x1={splitX} y1="36" x2={splitX} y2="232" stroke={count >= data.need ? '#ffd800' : '#f06e58'} strokeWidth="2" strokeDasharray="5 4" />
                  <rect x={splitX - 42} y="34" width="84" height="16" rx="4" fill="#181214" stroke={count >= data.need ? '#ffd800' : '#f06e58'} />
                  <text x={splitX} y="45.5" textAnchor="middle" fill={count >= data.need ? '#ffd800' : '#f06e58'} fontSize="9.5" fontWeight="700">
                    ПОРОГ {data.need} / {data.total}
                  </text>
                </g>
              )
            })()}

            {/* 9 стрельчатых минбаров (слева 6 обязательных мест, справа 3 резервных; погасшие уходят вправо штриховкой) */}
            {ordered.map((m, idx) => {
              const x = 18 + idx * 56
              const y = 56
              const isSpoken = spoken.includes(m.key)
              const isSel = pickedKey === m.key
              const houseObj = data.houses.find((h) => h.key === m.house)
              const lampColor = isSpoken ? '#ffd84d' : '#6c5a52'
              return (
                <Hot key={m.key} tip={`${m.city}: ${isSpoken ? 'имя шейха звучит' : 'имя шейха опущено'}`} expanded={isSel} onClick={() => setPickedKey(isSel ? null : m.key)}>
                  {/* Заострённая восточная арка без креста */}
                  <path
                    d={`M${x} ${y + 98} V${y + 34} Q${x} ${y + 8} ${x + W_BAR / 2} ${y} Q${x + W_BAR} ${y + 8} ${x + W_BAR} ${y + 34} V${y + 98} Z`}
                    fill={isSpoken ? '#241c14' : 'url(#kh-silent-hatch)'}
                    stroke={isSel ? '#ffffff' : isSpoken ? m.color : '#8c443c'}
                    strokeWidth={isSel ? 2.4 : 1.5}
                  />
                  {/* Полумесяц Наллы над шпилем (без креста) */}
                  <path d={`M${x + W_BAR / 2 + 2} ${y - 9} a4.5 4.5 0 1 0 0 8 a3.5 3.5 0 0 1 0 -8 z`} fill={isSpoken ? m.color : '#6d5750'} />

                  {/* Лампа хутбы под сводом */}
                  {isSpoken && <circle cx={x + W_BAR / 2} cy={y + 27} r="13" fill="url(#kh-lamp-glow)" />}
                  <path d={`M${x + W_BAR / 2 - 4} ${y + 28} h8 l-2 7 h-4 z`} fill={lampColor} stroke="#141010" strokeWidth=".8" />
                  {!isSpoken && (
                    <>
                      <path d={`M${x + W_BAR / 2 - 2} ${y + 22} q3 -5 -1 -9`} stroke="#a98e82" strokeWidth="1.2" fill="none" />
                      <line x1={x + 8} y1={y + 18} x2={x + W_BAR - 8} y2={y + 52} stroke="#e0584a" strokeWidth="2.2" />
                    </>
                  )}

                  {/* Герб дома в круге */}
                  <circle cx={x + W_BAR / 2} cy={y + 56} r="12" fill={houseObj?.bg ?? '#151210'} stroke={isSpoken ? m.color : '#735048'} strokeWidth="1.4" />
                  <g transform={`translate(${x + W_BAR / 2 - 8.5} ${y + 56 - 8.5}) scale(.17)`} opacity={isSpoken ? 1 : 0.45}>
                    {EMBLEMS[m.emblem]?.draw(m.color, houseObj?.bg ?? '#151210')}
                  </g>

                  {/* Подпись города */}
                  <text x={x + W_BAR / 2} y={y + 82} className={`kh-arch-title${isSpoken ? '' : ' kh-muted'}`}>
                    {m.city.length > 8 ? m.city.slice(0, 7) + '…' : m.city}
                  </text>
                  <text x={x + W_BAR / 2} y={y + 93} className="kh-arch-sub">
                    {isSpoken ? 'звучит' : 'немая ✕'}
                  </text>

                  {/* Нижняя связь к войску бейлика: целая стрелка = знамя в строю; красный разрыв = заперто */}
                  <line
                    x1={x + W_BAR / 2}
                    y1={y + 100}
                    x2={x + W_BAR / 2}
                    y2={y + 126}
                    stroke={isSpoken ? m.color : '#c0483c'}
                    strokeWidth="2"
                    strokeDasharray={isSpoken ? undefined : '3 3'}
                  />
                  <rect
                    x={x + 1}
                    y={y + 126}
                    width={W_BAR - 2}
                    height="36"
                    rx="5"
                    fill={isSpoken ? '#1e221b' : '#261414'}
                    stroke={isSpoken ? '#5b7a4a' : '#a8443a'}
                  />
                  <text x={x + W_BAR / 2} y={y + 141} textAnchor="middle" fill={isSpoken ? '#d8e6c8' : '#e09a90'} fontSize="8.5" fontWeight="700">
                    {isSpoken ? 'В ПОХОД' : 'ЗАПЕРТ'}
                  </text>
                  <text x={x + W_BAR / 2} y={y + 154} textAnchor="middle" fill="#a89e8c" fontSize="7.6">
                    {m.troopTag.split(' ')[0]}
                  </text>
                </Hot>
              )
            })}

            {/* Правая панель SVG: Механические часы Обсерватории Аль-Марсад (скрытое вето) */}
            {(() => {
              const ox = 576, oy = 116
              return (
                <g>
                  <rect x="524" y="42" width="104" height="178" rx="10" fill="#12181a" stroke={clockColor} strokeWidth="1.4" />
                  <text x={ox} y="59" textAnchor="middle" fill="#bfe8dc" fontSize="9.5" fontWeight="700">АЛЬ-МАРСАД</text>
                  <circle cx={ox} cy={oy} r="36" fill="#0c1112" stroke={clockColor} strokeWidth="2" />
                  <circle cx={ox} cy={oy} r="28" fill="none" stroke={clockColor} strokeWidth="0.8" strokeDasharray="3 4" />
                  {Array.from({ length: 12 }, (_, k) => {
                    const a = (k / 12) * Math.PI * 2
                    return <line key={k} x1={ox + Math.cos(a) * 30} y1={oy + Math.sin(a) * 30} x2={ox + Math.cos(a) * 34} y2={oy + Math.sin(a) * 34} stroke={clockColor} strokeWidth="1.3" />
                  })}
                  {/* Стрелки часов / затмение */}
                  {clockState === 'eclipse' && <circle cx={ox + 9} cy={oy - 6} r="14" fill="#1d0e12" stroke="#e6a844" strokeWidth="1.3" />}
                  <line x1={ox} y1={oy} x2={ox + (clockState === 'halt' ? -14 : 18)} y2={oy + (clockState === 'eclipse' ? -14 : -18)} stroke="#ffd84d" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1={ox} y1={oy} x2={ox + (clockState === 'eclipse' ? 21 : 4)} y2={oy + (clockState === 'halt' ? 18 : -24)} stroke="#66c8b0" strokeWidth="1.7" strokeLinecap="round" />
                  <circle cx={ox} cy={oy} r="3.2" fill="#ffd84d" />
                  <text x={ox} y="168" textAnchor="middle" fill={clockColor} fontSize="8.8" fontWeight="700">{clockLabel}</text>
                  <text x={ox} y="182" textAnchor="middle" fill="#a8b4b0" fontSize="8">Скрытое вето:</text>
                  <text x={ox} y="193" textAnchor="middle" fill="#a8b4b0" fontSize="8">час хутбы в руках</text>
                  <text x={ox} y="204" textAnchor="middle" fill="#a8b4b0" fontSize="8">звездочётов</text>
                </g>
              )
            })()}

            {/* Нижний ярус: Весы силы — Икты беков против Гвардии гулямов и утечка 15 % */}
            <rect x="18" y="236" width="610" height="126" rx="10" fill="#161210" stroke="#42362a" />
            <text x="32" y="256" fill="#ffd800" fontSize="10" fontWeight="700">ВЕСЫ СИЛЫ ДИВАНА ({year} г.): ЗЕМЛЯНЫЕ ИКТЫ БЕКОВ ↔ НЕВОЛЬНИКИ-ГУЛЯМЫ И ПОРОХ ЦИНЬ</text>

            {/* Полоса баланса */}
            <rect x="32" y="266" width={iqtaW} height="22" rx="4" fill="#d4a238" />
            <rect x={32 + iqtaW} y="266" width={ghulW} height="22" rx="4" fill="#9c4034" />
            <text x={32 + iqtaW / 2} y="281" textAnchor="middle" fill="#18120c" fontSize="10" fontWeight="700">Икты беков {baseState.iqtaRatio}%</text>
            <text x={32 + iqtaW + ghulW / 2} y="281" textAnchor="middle" fill="#fff0e0" fontSize="10" fontWeight="700">Гулямы {baseState.ghulams}%</text>

            {/* Индикатор утечки казны и вердикт по армии прямо на графике */}
            <rect x="330" y="266" width="284" height="22" rx="4" fill="#231915" stroke="#845238" />
            <text x="472" y="280.5" textAnchor="middle" fill="#e8b888" fontSize="9.5" fontWeight="700">
              Утечка {Math.round(data.graftRate * 100)} % · {mode === 'full' ? 'полный сбор' : mode === 'strained' ? 'частичный сбор' : 'призыв сорван'}
            </text>

            <text x="32" y="307" fill="#e5d9bc" fontSize="10" fontWeight="700">Состояние казны и войск: {activeEffect.label}</text>
            <text x="32" y="324" fill="#bfb49b" fontSize="9.2">{baseState.treasuryNote}</text>
            <text x="32" y="340" fill={mode === 'schism' ? '#f07c6a' : mode === 'strained' ? '#e8ba64' : '#8ac894'} fontSize="9.2" fontWeight="700">
              Военное следствие: {activeEffect.moraleMod} · {activeEffect.upkeepMod}
            </text>
            <text x="32" y="354" fill="#9a8f7a" fontSize="8.6">
              Невышедшие полки: {activeEffect.blockedCities.length ? activeEffect.blockedCities.join(', ') : 'нет — все 11 знамён икт и флот на сборе'}
            </text>
          </svg>
        }
        onUnpick={() => setPickedKey(null)}
        picked={
          pickedMinbar && (
            <div className="kh-card">
              <div className="kh-card-head">
                <div className="kh-crest" style={{ borderColor: pickedMinbar.color, background: pickedHouse?.bg }}>
                  <svg viewBox="0 0 100 100" width="28" height="28">
                    {EMBLEMS[pickedMinbar.emblem]?.draw(pickedMinbar.color, pickedHouse?.bg ?? '#141010')}
                  </svg>
                </div>
                <div>
                  <small>{pickedMinbar.role} · пров. #{pickedMinbar.provId}</small>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {pickedMinbar.city} — {spoken.includes(pickedMinbar.key) ? 'хутба читается' : 'НЕМАЯ ХУТБА'}
                  </div>
                </div>
              </div>
              <p><b>Полковая опора:</b> {pickedMinbar.troopTag}.</p>
              {pickedHouse && (
                <>
                  <div className="kh-card-head">
                    {pickedHouse.headId && (
                      <button type="button" className="kh-face" onClick={() => onOpen?.(pickedHouse.headId)} aria-label={`Открыть: ${pickedHouse.headName}`}>
                        {img.get(pickedHouse.headId) ? <img src={assetUrl(img.get(pickedHouse.headId)!)} alt="" /> : pickedHouse.headName[0]}
                      </button>
                    )}
                    <div>
                      <small>Держит бек / собор · икт: {pickedHouse.iqta}</small>
                      <div>
                        <button type="button" className="vl2-btn" onClick={() => onOpen?.(pickedHouse.houseId)}>{pickedHouse.name} →</button>
                      </div>
                    </div>
                  </div>
                  <p>{pickedHouse.text}</p>
                  <div className="kh-tags">
                    <span className="kh-tag">Глава: {pickedHouse.headName}</span>
                    <span className="kh-tag">Войска: {pickedHouse.troops}</span>
                  </div>
                </>
              )}
            </div>
          )
        }
        year={{
          min: data.yearFrom,
          max: data.yearTo,
          value: year,
          onChange: (y) => {
            setYear(y)
            setPickedKey(null)
          },
        }}
        trouble={{
          tone: mode === 'schism' ? 'bad' : mode === 'strained' ? 'warn' : undefined,
          text: 'Если 4+ из 9 минбаров опускают имя шейха (Немая хутба), беки законно запирают знамёна у себя: призыв обрывается и власть падает в Смуту бейликов, пока гулямы с циньским порохом или новый шейх не купят 6 кафедр.',
          children: (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <TrialToggle
                  label="Молчание Харсарума"
                  pressed={simActive}
                  onClick={() => {
                    if (year < 1010) setYear(1010)
                    setWhatIfHarsarum(!simActive)
                  }}
                />
              </div>
              <p><b>Трещина 1010 года:</b> Фархад аль-Джаки держится ровно на шести горящих лампах из девяти. В Дахабиде, Хазманане и Захджаране его имя уже не читают; портовый Харсарум держит порох Дзань Цинь и ждёт верного часа затмения на башне Аль-Марсад.</p>
            </>
          ),
        }}
        rules={data.rules}
        about={
          <p>
            <b>Механика Джаки («Хутба и икта»):</b> Верховный шейх правит диваном Каслифана (3061), пока его имя звучит не менее чем на <b>6 из 9 минбаров</b>. Урезание икты или задержка динара бекам законно тушит лампу города (Немая хутба) и выводит полк из похода.
          </p>
        }
        record={{
          title: 'Пятничный протокол',
          body: <ul>
            <li><b>Хутба</b> · {count ? khutbaName : 'Имя не звучит'} · {count} из {data.total} кафедр</li>
            <li><b>Общие указы</b> · {decreesActive ? 'действуют' : 'приостановлены'}. {friday}</li>
            <li><b>Сигнал Аль-Марсад</b> · {clockLabel}</li>
          </ul>,
        }}
        sections={[
          {
            title: 'Последствия для войск',
            body: (
              <div className="kh-army-grid">
                {data.armyEffects.map((ef) => (
                  <div key={ef.mode} className={`kh-army-box${ef.mode === mode ? ' active' : ''}`}>
                    <b>{ef.label}</b>
                    <small>Призыв: {ef.levyMod}</small>
                    <small>Бой: {ef.moraleMod}</small>
                    <small>Казна: {ef.upkeepMod}</small>
                    <p style={{ margin: '4px 0 0', fontSize: 13 }}>{ef.summary}</p>
                  </div>
                ))}
              </div>
            ),
          },
          {
            title: 'Кризисы хутбы (977–1010)',
            body: (
              <div className="kh-crises">
                {data.crises.map((c) => (
                  <button
                    key={c.y + c.title}
                    type="button"
                    className={`kh-crisis${c.y === year ? ' on' : ''}`}
                    aria-current={c.y === year ? 'date' : undefined}
                    onClick={() => {
                      setYear(c.y)
                      setPickedKey(c.minbar)
                    }}
                  >
                    <b>{c.y} г. · {c.title} ({c.city})</b>
                    <span>{c.trigger} → <b>{c.result}</b></span>
                  </button>
                ))}
              </div>
            ),
          },
          {
            title: 'Семь домов и соборов',
            body: (
              <div className="kh-houses">
                {data.houses.map((h) => (
                  <button
                    key={h.key}
                    type="button"
                    className="kh-house"
                    style={{ borderLeftColor: h.color }}
                    onClick={() => onOpen?.(h.houseId)}
                  >
                    <b>{h.name} · {h.seat} (#{h.provId})</b>
                    <small>Глава: {h.headName} · Икт: {h.iqta}</small>
                    <span>{h.troops}</span>
                  </button>
                ))}
              </div>
            ),
          },
          {
            title: 'Правители и смена престола',
            body: (
              <div className="kh-crises">
                {data.reigns.map((r) => (
                  <div key={r.from + r.name} className="kh-crisis" style={{ cursor: 'default' }}>
                    <b>{r.from}–{r.to === 1015 ? 'н.в.' : r.to} г. · {r.name}</b>
                    <small>{r.title} · {r.how}</small>
                    <span>{r.note}</span>
                    {r.id && (
                      <div>
                        <button type="button" className="vl2-btn" onClick={() => onOpen?.(r.id)}>Карточка правителя →</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ),
          },
        ]}
      />
    </>
  )
}
