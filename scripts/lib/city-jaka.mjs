// Конфиг 2D-планов городов Джаки (задача 31: столица Каслифан, provId = 3061, slug = kaslifan).
export const STATE = 'Джака'
export const STYLE = 'jaka'

const JAKA_ROOF = ['#8c5b3a', '#70442a', '#2c262e', '#a06a42', '#4a362a']

const KASLIFAN_DISTRICTS = [
  'Большой базар Нарги',
  'Двор Девяти Икт',
  'Соборная терраса',
  'Мастерские ярмольских лекарей',
  'Ущелье гулямов',
  'Караванный посад',
  'Ряд медников и ковров',
  'Старая слобода Аль-Джаки',
]

const KASLIFAN_LANDMARKS = [
  [
    'Палата Большого Дивана',
    'assembly',
    'plaza',
    'Резиденция Верховного шейха и палата девяти икт Каслифана.',
  ],
  [
    'Собор Девяти Ламп',
    'temple',
    'temple',
    'Главная соборная мечеть Наллы с золотистым куполом и девятью подвесными медными лампами. Крестов нет.',
  ],
  [
    'Академия и башня Аль-Марсад',
    'tower',
    'citadel',
    'Цитадель звездочётов и врачебной школы Лизы с трёхъярусными латунными часами и арабским куполом.',
  ],
  [
    'Казармы гулямской гвардии',
    'castle',
    'gate',
    'Арсенал купленной гвардии с пороховыми погребами Дзань Цинь у главных ворот.',
  ],
  [
    'Караванный двор ущелья',
    'landmark',
    'edge',
    'Верблюжий караван-сарай с медными бочками воды, навесами и тюками пряностей и соли.',
  ],
]

/** Возвращает спеку поселения Джаки (в задаче 31 — только столица Каслифан 3061). */
export function specFor(p, baseGrow = {}, meta = {}) {
  if (!p || (p.id !== 3061 && meta.slug !== 'kaslifan')) return null

  return {
    name: 'Каслифан',
    style: STYLE,
    hills: true,
    rocky: true,
    forest: 0.03,
    land: '#ccb488',
    roof: JAKA_ROOF,
    citadelName: 'Цитадель Аль-Марсад',
    grow: {
      type: 'castle',
      houses: 1080,
      outside: 0.27,
      axis: baseGrow.axis ?? 320,
      roads: 3,
      stretch: 1.48,
      templeAngle: -0.95,
      plazaAngle: 0.22,
    },
    districts: KASLIFAN_DISTRICTS,
    landmarks: KASLIFAN_LANDMARKS,
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
