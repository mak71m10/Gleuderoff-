export const STATE = 'Ятаган'
export const STYLE = 'yatagan'

const YATAGAN_ROOF = ['#342230', '#4d1b36', '#252630', '#5b1e3f', '#1c1d24']

/**
 * Спецификации 2D-плана поселений Ятагана для city-custom-countries.mjs / city-organic.mjs.
 * В задаче 31 реализована столица Целенталь (provId = 1953, slug = tselental); остальные поселения — в задаче 35.
 */
export function specFor(p, _baseGrow, meta = {}) {
  if (p?.id !== 1953 && meta.slug !== 'tselental') return null

  return {
    name: 'Целенталь',
    style: STYLE,
    hills: true,
    rocky: true,
    forest: 0.08,
    land: '#b9b59e',
    roof: YATAGAN_ROOF,
    citadelName: 'Запретный Двор',
    grow: {
      type: 'castle',
      houses: 1180,
      outside: 0.36,
      axis: 155,
      roads: 3,
      stretch: 1.5,
      templeAngle: -0.9,
      plazaAngle: 0.2,
    },
    districts: [
      'Верхний посад',
      'Сливовые крыши',
      'Камнетёсный ряд',
      'Слобода сёдзи',
      'Кузнечный двор',
      'Амбарный ряд',
      'Южный тракт',
      'Привратье',
    ],
    landmarks: [
      [
        'Великий храм Запретного Двора',
        'temple',
        'citadel',
        'Высокогорная обитель Архонта и святилище Света Орамея и Аматерасу под солнечным диском. Крестов нет.',
      ],
      [
        'Палата Трёх Ширм Бакуфу',
        'assembly',
        'plaza',
        'Ставка Сёгуна и Сиккэна, где сверяют сменные вахты семи замковых домов и Пайковую книгу коку.',
      ],
      [
        'Казармы Первого Пограничного легиона',
        'castle',
        'gate',
        'Плац легионеров в доспехах лорика и сменных когорт со стальными ятаганами.',
      ],
      [
        'Оружейный и литейный цех сменной вахты',
        'landmark',
        'edge',
        'Двор дварфийских кузнецов и гномов-механиков с клепальными навесами и арсеналом коку.',
      ],
    ],
    ...(meta.place ? { place: meta.place.id } : {}),
  }
}
