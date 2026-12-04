// Конфиг 2D-планов поселений Орды (задача 31: только столица Ругхул-Зок, provId = 3086, slug = rughulzok).
export const STATE = 'Орда'
export const STYLE = 'orda'

const ORDA_ROOF = ['#a4523b', '#8c4230', '#cf7954', '#5c3c2e', '#784836']

const RUGHULZOK_DISTRICTS = [
  'Терраса Клыка',
  'Глиняный спуск',
  'Ряд цистерн',
  'Загоны скота',
  'Стан караула',
  'Красный сырец',
  'Кочевой тракт',
  'Нижний торг',
]

const RUGHULZOK_LANDMARKS = [
  [
    'Палата общего счёта Красного Клыка',
    'assembly',
    'plaza',
    'Открытая площадка общего счёта под деревянными решётчатыми навесами со ступенчатой трибуной пяти кланов.',
  ],
  [
    'Великий храм Уктулалана',
    'temple',
    'temple',
    'Святилище Великого духа Света Уктулалана: кольцо алых стел и медная небесная чаша огня. Крестов нет.',
  ],
  [
    'Казармы и загоны Красного Клыка',
    'castle',
    'gate',
    'Укреплённый стан караула (1400 бойцов) и загоны степного скота и вьючных зверей у главных ворот.',
  ],
  [
    'Ставка и три цистерны Клыка',
    'landmark',
    'citadel',
    'Верхний водосборный бастион на склоне с тремя глубокими глинобитными цистернами дождя и сигнальным костром.',
  ],
]

/** Возвращает спеку поселения Орды (в задаче 31 — только столица Ругхул-Зок 3086). */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (p?.id !== 3086 && meta.slug !== 'rughulzok') return null

  return {
    name: 'Ругхул-Зок',
    style: STYLE,
    hills: true,
    rocky: true,
    forest: 0.02,
    land: '#c29874',
    roof: ORDA_ROOF,
    citadelName: 'Холм Трёх Цистерн',
    grow: {
      type: 'castle',
      houses: 860,
      outside: 0.34,
      axis: baseGrow?.axis ?? 180,
      roads: 3,
      stretch: 1.52,
      templeAngle: -0.9,
      plazaAngle: 0.22,
    },
    districts: RUGHULZOK_DISTRICTS,
    landmarks: RUGHULZOK_LANDMARKS,
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
