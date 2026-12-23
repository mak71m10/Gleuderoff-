import { Emblem, Seal } from './Herald'
import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { toParts } from '../calendar'
import { assetUrl } from './ui'
import { EMBLEMS } from './Heraldry'
import { PowerScreen, Hot, type Tone } from './PowerScreen'
import { TrialToggle } from './PowerFrame'

export interface StipendData {
  yearFrom: number
  yearTo: number
  needKoku: number
  maxKoku: number
  graftRate: number
  veils: { key: string; n: number; title: string; role: string; sign: string }[]
  sides: { key: string; name: string; color: string; who: string }[]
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
    kokuShare: number
    troops: string
    text: string
    houseId: string
  }[]
  years: {
    y: number
    koku: number
    raidsLost: number
    curtain: 'open' | 'half' | 'shut'
    ruler: string
    rulerId: string
    actualHolder: string
    actualId: string
    title: string
    dutyHouse: string
    note: string
  }[]
  shifts: { y: number; title: string; kind: string; result: string; note: string }[]
  reigns: {
    from: number
    to: number
    id: string
    actualId: string
    actualHolder: string
    name: string
    title: string
    curtain: 'open' | 'half' | 'shut'
    how: string
    note: string
  }[]
  armyEffects: {
    curtain: 'open' | 'half' | 'shut'
    label: string
    tone: Tone
    payNote: string
    statMod: string
    legionState: string
  }[]
  rules: string[]
}

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

const CURTAIN_META: Record<'open' | 'half' | 'shut', { status: string; tone: Tone; label: string }> = {
  open: { status: 'Ширма открыта · полная вахта', tone: 'ok', label: 'ОТКРЫТА' },
  half: { status: 'Тугой пояс · тень сиккэна', tone: 'warn', label: 'ПРИКРЫТА' },
  shut: { status: 'Голодный занавес · < 65 коку', tone: 'bad', label: 'ЗАДВИНУТ ✕' },
}

const OPEN_KOKU = 75

const LEGION_SUMMARY = {
  open: ['Полный паёк и сменные когорты', 'Сёгун ведёт оба легиона'],
  half: ['Сукно и овёс дорожают', 'Сёгун командует, сиккэн распределяет паи'],
  shut: ['Половина хлебного пайка', 'Поход и обоз требуют печати сиккэна'],
}

const STYLES = `
.st { --acc: #d0466c; }
.st-svg { display: block; width: 100%; max-height: min(540px, 74vh); }
.st-card { display: grid; gap: 10px; }
.st-card-head { display: flex; align-items: center; gap: 10px; }
.st-crest { width: 42px; height: 42px; border-radius: 50%; border: 2px solid; display: grid; place-items: center; flex: none; background: #141016; }
.st-face { width: 42px; height: 42px; border-radius: 50%; overflow: hidden; border: 1px solid #d0466c77; background: #1d1218; color: #f0d8a8; font-weight: 700; flex: none; padding: 0; }
.st-face img { width: 100%; height: 100%; object-fit: cover; display: block; }
.st-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.st-tag { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid #ffffff26; background: rgba(255,255,255,.04); }
.st-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 8px; }
.st-item { text-align: left; padding: 9px 11px; border-radius: 10px; border: 1px solid #3f2b36; background: rgba(255,255,255,.03); color: inherit; display: grid; gap: 4px; cursor: pointer; }
.st-item.on { border-color: #d0466c; background: rgba(208,70,108,.1); }
.st-item small { opacity: .78; font-size: 12px; }
@media (max-width: 760px), (max-height: 520px) and (orientation: landscape) {
  .st-svg { max-height: 92vh; }
  .st-grid { grid-template-columns: 1fr; }
}
`

/**
 * «Пайковая роспись и Занавес Сёгуна» Ятагана: три раздвижные ширмы (Архонт — Сёгун — Сиккэн),
 * хлебный мерник коку (0/65/100) с морским привозом в Шёненхольм и 7 замков на сменной вахте легионов.
 */
export function StipendView({ data, onOpen }: { data: StipendData; onOpen?: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [year, setYear] = useState(() => Math.max(data.yearFrom, Math.min(toParts(world.calendar, date).year, data.yearTo)))
  const [pickedHouseKey, setPickedHouseKey] = useState<string | null>(null)
  const [scenario, setScenario] = useState<'blockade' | 'convoy' | null>(null)

  const base = data.years.find((x) => x.y === year) ?? data.years[data.years.length - 1]
  const activeScenario = year >= 1010 ? scenario : null
  const koku = activeScenario === 'blockade' ? 48 : activeScenario === 'convoy' ? Math.min(data.maxKoku, base.koku + 16) : base.koku
  const raidsLost = activeScenario === 'blockade' ? 28 : base.raidsLost
  const curtain: 'open' | 'half' | 'shut' = koku >= OPEN_KOKU ? 'open' : koku >= data.needKoku ? 'half' : 'shut'
  const meta = CURTAIN_META[curtain]
  const activeEffect = data.armyEffects.find((e) => e.curtain === curtain) ?? data.armyEffects[0]
  const pickedHouse = pickedHouseKey ? data.houses.find((h) => h.key === pickedHouseKey) : undefined
  const granaryKeeperId = base.actualId !== base.rulerId ? base.actualId : undefined
  const activeRulerId = curtain === 'shut' ? granaryKeeperId : base.rulerId
  const shogunName = world.entries.find((entry) => entry.id === base.rulerId)?.base.name ?? base.ruler
  const granaryKeeper = granaryKeeperId ? base.actualHolder : 'Сиккэн, хранитель Пайковой книги'
  const activeRulerName = curtain === 'shut' ? granaryKeeper : shogunName
  const activeTitle = curtain === 'shut' ? 'Сиккэн-регент · Голодный занавес' : curtain === 'half' ? 'Сёгун Клинка · прикрытая ширма' : 'Сёгун Клинка · открытая ширма'

  // SVG 640x390 координатная сетка
  const W = 640, H = 390
  const barMaxH = 148
  const kokuH = Math.round((koku / data.maxKoku) * barMaxH)
  const needY = 230 - Math.round((data.needKoku / data.maxKoku) * barMaxH)
  const openY = 230 - Math.round((OPEN_KOKU / data.maxKoku) * barMaxH)
  const toggleScenario = (next: NonNullable<typeof scenario>) => {
    if (year < 1010) setYear(1010)
    setScenario(activeScenario === next ? null : next)
  }

  return (
    <>
      <style>{STYLES}</style>
      <PowerScreen
        kind="stipend"
        cls="st"
        title="Ставка Трёх Ширм (Целенталь)"
        ruler={{
          id: activeRulerId,
          name: activeRulerName,
          role: activeTitle,
        }}
        onOpen={onOpen}
        why={
          curtain === 'shut'
            ? `В амбарах ${koku} коку (< ${data.needKoku}): сиккэн опускает Голодный занавес, отдаёт приказ легионам и распоряжается запасом.`
            : curtain === 'half'
              ? `В амбарах ${koku} коку (${data.needKoku}–${OPEN_KOKU - 1}): ширма прикрыта, сёгун приказывает легионам, сиккэн распределяет паи.`
              : `В амбарах ${koku} из ${data.maxKoku} коку: сменная вахта всех 7 замков полна, Сёгун открыто командует обоими легионами.`
        }
        status={activeScenario === 'blockade' ? 'Блокада пролива: 48 коку' : activeScenario === 'convoy' ? `Конвой доставил зерно: ${koku} коку` : meta.status}
        tone={meta.tone}
        stats={[
          { v: `${koku} / ${data.maxKoku}`, l: `коку хлеба в Шёненхольме (пороги ${data.needKoku} и ${OPEN_KOKU})`, tone: meta.tone },
          { v: `−${raidsLost} коку`, l: 'ушло на шторм и налёты Яны', tone: raidsLost >= 12 ? 'bad' : 'warn' },
          { v: `${Math.round(data.graftRate * 100)} %`, l: 'подрядная усушка (сукно и овёс)', tone: 'warn' },
        ]}
        min={450}
        wide
        tap="Выберите замок, чтобы увидеть его запасы и гарнизон."
        picture={
          <svg viewBox={`0 0 ${W} ${H}`} className="st-svg" role="group" aria-label="Тройная ширма власти, хлебный мерник коку и семь замковых домов Ятагана">
            <defs>
              <pattern id="st-shoji" width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill="#21161e" />
                <path d="M0 0h12v12" fill="none" stroke="#4f3344" strokeWidth="1" />
              </pattern>
              <pattern id="st-shut-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="8" height="8" fill="#180d12" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#9e364c" strokeWidth="2.4" />
              </pattern>
              <linearGradient id="st-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#161019" />
                <stop offset="1" stopColor="#1f141c" />
              </linearGradient>
            </defs>

            <rect x="0" y="0" width={W} height={H} rx="14" fill="url(#st-bg)" stroke="#543346" />
            <text x="18" y="23" fill="#e8c47a" fontSize="9.8" fontWeight="700" letterSpacing=".04em">
              НИЖЕ {data.needKoku} КОКУ ВЛАСТЬ ПЕРЕХОДИТ К СИККЭНУ
            </text>

            {/* ЛЕВЫЙ БЛОК: Мерник привозного хлеба (коку 0..100 + порог 65) */}
            <g>
              <rect x="16" y="36" width="144" height="222" rx="10" fill="#130e14" stroke="#4a3742" />
              <text x="88" y="54" textAnchor="middle" fill="#e8d6b4" fontSize="9.8" fontWeight="700">АМБАРЫ ШЁНЕНХОЛЬМА</text>
              <text x="88" y="67" textAnchor="middle" fill="#9ea8b8" fontSize="8.2">(своей пашни: 0)</text>

              {/* Шкала коку */}
              <rect x="34" y="82" width="44" height={barMaxH} rx="4" fill="#1a1418" stroke="#5a4550" strokeWidth="1.3" />
              <rect
                x="35"
                y={230 - kokuH}
                width="42"
                height={kokuH}
                rx="3"
                fill={curtain === 'shut' ? '#b8404a' : curtain === 'half' ? '#d49a3a' : '#70b468'}
              />
              {/* Красная черта порога 65 */}
              <line x1="26" y1={needY} x2="152" y2={needY} stroke="#f05a5a" strokeWidth="2" strokeDasharray="4 3" />
              <text x="84" y={needY - 3} fill="#f07c7c" fontSize="8.8" fontWeight="700">ПРИКАЗ · {data.needKoku}</text>
              <line x1="26" y1={openY} x2="152" y2={openY} stroke="#a8dfa8" strokeWidth="2" strokeDasharray="4 3" />
              <text x="84" y={openY - 3} fill="#a8dfa8" fontSize="8.8" fontWeight="700">ОТКРЫТА · {OPEN_KOKU}</text>
              <text x="56" y={230 - kokuH + 14} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">{koku}</text>

              {/* Морской завоз и утечки справа от столбика */}
              <text x="86" y="87" fill="#86c6d6" fontSize="8.5" fontWeight="700">Морем из Лагосы</text>
              <text x="86" y="99" fill="#86c6d6" fontSize="8">за серебро и сталь</text>
              <text x="86" y="156" fill="#e89a78" fontSize="8.3">Налёты Яны: −{raidsLost}</text>
              <text x="86" y="170" fill="#d8b468" fontSize="8.3">Подряды: −{Math.round(data.graftRate * 100)}%</text>
              <rect x="26" y="236" width="124" height="16" rx="4" fill={curtain === 'shut' ? '#3a161c' : '#18241b'} />
              {curtain === 'shut' && <Seal name="lock" x={39} y={244} size={13} />}
              <text x="88" y="247.5" textAnchor="middle" fill={curtain === 'shut' ? '#f49a9a' : '#a8dfa8'} fontSize="8.4" fontWeight="700">
                {curtain === 'shut' ? 'КЛЮЧИ ЗАПЕРТЫ' : '✓ ВЫДАЧА ПАЙКОВ'}
              </text>
            </g>

            {/* ПРАВЫЙ ВЕРХНИЙ БЛОК: Тройная Занавесь Двора Целенталя (Архонт — Сёгун — Сиккэн) */}
            <g>
              <rect x="172" y="36" width="452" height="126" rx="10" fill="#151018" stroke="#543848" />
              <text x="184" y="53" fill="#e8d6b4" fontSize="9.8" fontWeight="700">ТРОЙНАЯ ШИРМА ДВОРА ЦЕЛЕНТАЛЯ ({year} г.): КТО НА САМОМ ДЕЛЕ ДЕРЖИТ РУЛЬ</text>

              {/* 1. Ширма Архонта (всегда освящает, меча нет; солнечный знак БЕЗ креста) */}
              <rect x="184" y="63" width="132" height="86" rx="7" fill="url(#st-shoji)" stroke="#d8b468" strokeWidth="1.4" />
              <circle cx="212" cy="92" r="14" fill="#221912" stroke="#e0b868" strokeWidth="1.3" />
              <g transform="translate(202 82) scale(.2)">{EMBLEMS['sun-eye']?.draw('#e0b868', '#221912')}</g>
              <text x="234" y="83" fill="#e0b868" fontSize="9.2" fontWeight="700">I. АРХОНТ</text>
              <text x="234" y="96" fill="#c8beac" fontSize="8">За Первой ширмой</text>
              <text x="192" y="122" fill="#bfb49b" fontSize="8">• Ставит солнечную печать</text>
              <text x="192" y="135" fill="#bfb49b" fontSize="8">• Войском не командует</text>

              {/* 2. Ширма Сёгуна Клинка — открыта >=75, прикрыта 65..74, ЗАДВИНУТА КРАСНОЙ ШТРИХОВКОЙ <65 */}
              <rect
                x="328"
                y="63"
                width="142"
                height="86"
                rx="7"
                fill={curtain === 'shut' ? 'url(#st-shut-hatch)' : '#26131c'}
                stroke={curtain === 'shut' ? '#9e364c' : '#d0466c'}
                strokeWidth={curtain === 'open' ? 2.4 : 1.4}
              />
              <circle cx="356" cy="92" r="14" fill="#180e13" stroke={curtain === 'shut' ? '#8c5660' : '#d0466c'} strokeWidth="1.3" />
              <g transform="translate(346 82) scale(.2)" opacity={curtain === 'shut' ? 0.45 : 1}>
                {EMBLEMS.sword?.draw('#d0466c', '#180e13')}
              </g>
              <text x="377" y="83" fill={curtain === 'shut' ? '#e88894' : '#ff8aa8'} fontSize="9.2" fontWeight="700">II. СЁГУН</text>
              <text x="377" y="96" fill="#d8c8d0" fontSize="8" fontWeight="700">Ширма: {meta.label}</text>
              <text x="336" y="122" fill="#d8c4cc" fontSize="8">
                {curtain === 'shut' ? '✕ Легионы без хлебной печати' : '✓ Ведёт I и II легионы'}
              </text>
              <text x="336" y="135" fill="#d8c4cc" fontSize="8">
                {curtain === 'shut' ? '✕ Обоз заперт в Шёненхольме' : '✓ Сбор 7 замков на вахте'}
              </text>
              {curtain !== 'open' && (
                /* Визуальная сдвижная шторка сёдзи поверх сёгуна */
                <rect
                  x={curtain === 'shut' ? 328 : 408}
                  y="63"
                  width={curtain === 'shut' ? 142 : 62}
                  height="16"
                  rx="4"
                  fill={curtain === 'shut' ? '#8c283c' : '#785428'}
                />
              )}
              {curtain !== 'open' && (
                <text x={curtain === 'shut' ? 399 : 439} y="74" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">
                  {curtain === 'shut' ? 'ЗАНАВЕС ЗАКРЫТ' : 'ПОЛУТЕНЬ'}
                </text>
              )}

              {/* 3. Ширма Сиккэна-Регента — вспыхивает как реальная власть при <65 коку */}
              <rect
                x="482"
                y="63"
                width="132"
                height="86"
                rx="7"
                fill={curtain === 'shut' ? '#241e12' : '#191612'}
                stroke={curtain === 'shut' ? '#ffd060' : '#7c6b42'}
                strokeWidth={curtain === 'shut' ? 2.4 : 1.3}
              />
              <circle cx="510" cy="92" r="14" fill="#17140d" stroke="#c9a24a" strokeWidth="1.3" />
              <g transform="translate(500 82) scale(.2)">{EMBLEMS.scales?.draw('#c9a24a', '#17140d')}</g>
              <text x="531" y="83" fill="#ffd060" fontSize="9.2" fontWeight="700">III. СИККЭН</text>
              <text x="531" y="96" fill="#d8cca8" fontSize="8">{curtain === 'shut' ? 'ПРАВИТ ЗА ШИРМОЙ' : 'Держит книгу коку'}</text>
              <text x="490" y="122" fill="#e2d6b6" fontSize="8">
                {curtain === 'shut' ? <><Emblem name="star" /> Указ скреплён амбаром</> : '• Ведёт 13 % смету сукна'}
              </text>
              <text x="490" y="135" fill="#e2d6b6" fontSize="8">
                {curtain === 'shut' ? <><Emblem name="star" /> Союз с гаванью #1985</> : '• Ждёт падения < 65 коку'}
              </text>
            </g>

            {/* ПРАВЫЙ СРЕДНИЙ БЛОК: Следствие для I Пограничного и II Речного легионов */}
            <g>
              <rect x="172" y="170" width="452" height="88" rx="10" fill={curtain === 'shut' ? '#241218' : '#141a18'} stroke={curtain === 'shut' ? '#b84050' : '#4a6b54'} />
              <text x="184" y="188" fill={curtain === 'shut' ? '#ff9aa8' : '#a8dfb8'} fontSize="9.8" fontWeight="700">
                ВОЙСКО НА ВЕСАХ ПАЙКА: {activeEffect.label}
              </text>
              <text x="184" y="211" fill="#ece0c8" fontSize="10">{LEGION_SUMMARY[curtain][0]}</text>
              <text x="184" y="231" fill="#e4cda0" fontSize="10">{LEGION_SUMMARY[curtain][1]}</text>
            </g>

            {/* НИЖНИЙ ЯРУС: Семь замковых пагод на сменной вахте (все кликабельны) */}
            <text x="18" y="278" fill="#e8c47a" fontSize="9.6" fontWeight="700">
              СЕМЬ ЗАМКОВЫХ ДОМОВ (СМЕННАЯ ВАХТА ПРИ ЦЕЛЕНТАЛЕ И ДОЛИ В КОКУ):
            </text>
            {data.houses.map((h, i) => {
              const x = 16 + i * 88
              const y = 286
              const isDuty = base.dutyHouse === h.key
              const isSel = pickedHouseKey === h.key
              const barW = Math.max(16, Math.round((h.kokuShare / 25) * 62))
              return (
                <Hot key={h.key} tip={`${h.name} · ${h.seat}`} expanded={isSel} onClick={() => setPickedHouseKey(isSel ? null : h.key)}>
                  {/* Замковая башня-дзёкамати: изогнутая крыша сверху без креста + каменный низ */}
                  <path d={`M${x + 8} ${y + 12} Q${x + 41} ${y + 3} ${x + 74} ${y + 12} L${x + 70} ${y + 19} H${x + 12} Z`} fill={h.color} opacity=".88" />
                  <rect
                    x={x + 4}
                    y={y + 19}
                    width="74"
                    height="72"
                    rx="6"
                    fill={h.bg}
                    stroke={isSel ? '#ffffff' : isDuty ? '#ffd060' : h.color}
                    strokeWidth={isSel || isDuty ? 2.2 : 1.2}
                  />
                  {isDuty && (
                    <>
                      <rect x={x + 10} y={y + 22} width="62" height="12" rx="3" fill="#ffd060" />
                      <text x={x + 41} y={y + 31} textAnchor="middle" fill="#1a120a" fontSize="7.4" fontWeight="700">НА ВАХТЕ</text>
                    </>
                  )}
                  <circle cx={x + 41} cy={y + 49} r="12" fill="#120e12" stroke={h.color} strokeWidth="1.2" />
                  <g transform={`translate(${x + 32.5} ${y + 40.5}) scale(.17)`}>
                    {EMBLEMS[h.emblem]?.draw(h.color, '#120e12')}
                  </g>
                  <text x={x + 41} y={y + 71} textAnchor="middle" fill="#f0e4cc" fontSize="8.6" fontWeight="700">
                    {h.seat.length > 9 ? h.seat.slice(0, 8) + '…' : h.seat}
                  </text>
                  {/* Полоска пая коку дома */}
                  <rect x={x + 10} y={y + 76} width="62" height="9" rx="3" fill="#0d0a0d" />
                  <rect x={x + 10} y={y + 76} width={barW} height="9" rx="3" fill={curtain === 'shut' && h.key !== 'helm' && h.key !== 'stein' ? '#a8444a' : h.color} />
                  <text x={x + 41} y={y + 83.5} textAnchor="middle" fill="#fff" fontSize="7.5" fontWeight="700">{h.kokuShare} коку</text>
                </Hot>
              )
            })}
          </svg>
        }
        onUnpick={() => setPickedHouseKey(null)}
        picked={
          pickedHouse && (
            <div className="st-card">
              <div className="st-card-head">
                <div className="st-crest" style={{ borderColor: pickedHouse.color, background: pickedHouse.bg }}>
                  <svg viewBox="0 0 100 100" width="28" height="28">
                    {EMBLEMS[pickedHouse.emblem]?.draw(pickedHouse.color, pickedHouse.bg)}
                  </svg>
                </div>
                <div>
                  <small>{pickedHouse.seat} (пров. #{pickedHouse.provId}) · доля {pickedHouse.kokuShare} коку</small>
                  <div>
                    <button type="button" className="vl2-btn" onClick={() => onOpen?.(pickedHouse.houseId)}>{pickedHouse.name} →</button>
                  </div>
                </div>
              </div>
              <div className="st-card-head">
                {pickedHouse.headId && (
                  <button type="button" className="st-face" onClick={() => onOpen?.(pickedHouse.headId)} aria-label={`Открыть: ${pickedHouse.headName}`}>
                    {img.get(pickedHouse.headId) ? <img src={assetUrl(img.get(pickedHouse.headId)!)} alt="" /> : pickedHouse.headName[0]}
                  </button>
                )}
                <div>
                  <small>Глава дома</small>
                  <div>
                    <button type="button" className="vl2-btn" onClick={() => onOpen?.(pickedHouse.headId)}>{pickedHouse.headName} →</button>
                  </div>
                </div>
              </div>
              <p>{pickedHouse.text}</p>
              <div className="st-tags">
                <span className="st-tag">Войска/ресурс: {pickedHouse.troops}</span>
                {base.dutyHouse === pickedHouse.key && <span className="st-tag">На сменной вахте в Целентале ({year} г.)</span>}
              </div>
            </div>
          )
        }
        year={{
          min: data.yearFrom,
          max: data.yearTo,
          value: year,
          onChange: (y) => {
            setYear(y)
            setPickedHouseKey(null)
          },
        }}
        trouble={{
          tone: meta.tone,
          text: 'Остров не родит зерна: как только морские потери или обвалы рудников сбивают хлеб в Шёненхольме ниже 65 коку, сиккэн задвигает Третью ширму за сёгуном, запирает склады и переводит оба легиона на половинный паёк.',
          children: (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <TrialToggle label="Блокада пролива" pressed={activeScenario === 'blockade'} onClick={() => toggleScenario('blockade')} />
                <TrialToggle label="Прибытие конвоя" pressed={activeScenario === 'convoy'} onClick={() => toggleScenario('convoy')} />
              </div>
              <p><b>Трещина 1010 года:</b> В амбарах осталось ровно 62 коку. Молодой сёгун Кадзума подвёл I Пограничный легион к Шёненхольму, Акира Хольм держит решётку на замке, а Архонт Аманэ грозит впервые за двести лет выйти из-за Первой ширмы.</p>
            </>
          ),
        }}
        rules={data.rules}
        about={
          <p>
            <b>Механика Ятагана («Пайковая роспись и Занавес Сёгуна»):</b> Архонт Целенталя (1953) освящает печать, Сёгун ведёт два легиона, Сиккэн держит Пайковую книгу коку. При запасе привозного зерна <b>&lt; 65 коку</b> сёгун теряет приказ, а власть уходит за Занавес сиккэна и морских цехов Шёненхольма (1985).
          </p>
        }
        record={{
          title: 'Приказ и амбары',
          body: <ul>
            <li><b>Приказ легионам</b> · {activeRulerName}</li>
            <li><b>Держатель амбаров</b> · {granaryKeeper}</li>
          </ul>,
        }}
        sections={[
          {
            title: 'Три ширмы и последствия для легионов',
            body: (
              <div className="st-grid">
                {data.veils.map((v) => (
                  <div key={v.key} className="st-item" style={{ cursor: 'default' }}>
                    <b>{v.title}</b>
                    <small>{v.role}</small>
                    <span>{v.sign}</span>
                  </div>
                ))}
                {data.armyEffects.map((e) => (
                  <div key={e.curtain} className={`st-item${e.curtain === curtain ? ' on' : ''}`} style={{ cursor: 'default' }}>
                    <b>{e.label}</b>
                    <small>{e.payNote}</small>
                    <span>{e.statMod}</span>
                    <small>{e.legionState}</small>
                  </div>
                ))}
              </div>
            ),
          },
          {
            title: 'Хроника хлебных срывов',
            body: (
              <div className="st-grid">
                {data.shifts.map((s) => (
                  <button
                    key={s.y + s.title}
                    type="button"
                    className={`st-item${s.y === year ? ' on' : ''}`}
                    aria-current={s.y === year ? 'date' : undefined}
                    onClick={() => setYear(s.y)}
                  >
                    <b>{s.y} г. · {s.title}</b>
                    <small>{s.kind} → {s.result}</small>
                    <span>{s.note}</span>
                  </button>
                ))}
              </div>
            ),
          },
          {
            title: 'Семь замковых домов',
            body: (
              <div className="st-grid">
                {data.houses.map((h) => (
                  <button key={h.key} type="button" className="st-item" style={{ borderLeft: `4px solid ${h.color}` }} onClick={() => onOpen?.(h.houseId)}>
                    <b>{h.name}</b>
                    <small>{h.seat} (#{h.provId}) · пай {h.kokuShare} коку · глава {h.headName}</small>
                    <span>{h.troops}</span>
                  </button>
                ))}
              </div>
            ),
          },
          {
            title: 'Сёгуны и регенты',
            body: (
              <div className="st-grid">
                {data.reigns.map((r) => (
                  <div key={r.from + r.name} className="st-item" style={{ cursor: 'default' }}>
                    <b>{r.from}–{r.to} г. · {r.name}</b>
                    <small>{r.title} · {r.how}</small>
                    <span>{r.note}</span>
                    <div>
                      <button type="button" className="vl2-btn" onClick={() => onOpen?.(r.actualId)}>Карточка правителя →</button>
                    </div>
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
