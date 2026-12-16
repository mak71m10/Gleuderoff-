type SiteForm = 'hearth' | 'post' | 'hall' | 'lodge' | 'ring' | 'towers' | 'granary' | 'stone' | 'ruin'

interface OrcSite {
  province: number
  type: string
  rule: string
  description: string
  form: SiteForm
  span: [number, number]
}

export const orcSites: Record<string, OrcSite> = {
  'Длинный дом Родов': { province: 4081, type: 'assembly', rule: 'plaza', form: 'hall', span: [24, 11],
    description: 'Над дверьми прибиты птичьи черепа. У каждого столба своё перо Рода.' },
  'Соляной настил': { province: 4081, type: 'landmark', rule: 'water', form: 'granary', span: [15, 9],
    description: 'На настиле под крышей сушат соль перед погрузкой в лодки.' },
  'Двор солеваров': { province: 4135, type: 'landmark', rule: 'plaza', form: 'hearth', span: [13, 13],
    description: 'Здесь над углями выпаривают последние вёдра рассола.' },
  'Кострище пяти поленьев': { province: 3420, type: 'assembly', rule: 'plaza', form: 'hearth', span: [15, 15],
    description: 'На рыночной площади хранители поддерживают пять поленьев соседей. Днём у огня разбирают споры.' },
  'Роща пяти поленьев': { province: 3449, type: 'landmark', rule: 'edge', form: 'post', span: [12, 8],
    description: 'Булг Дровосек выращивает сосны отдельно для каждого из пяти соседних кланов.' },
  'Дозор Стражи Скалы': { province: 3474, type: 'castle', rule: 'citadel', form: 'towers', span: [16, 11],
    description: 'Стража Скалы наблюдает за пятью дорогами.' },
  'Навес Первого столба': { province: 3499, type: 'assembly', rule: 'plaza', form: 'post', span: [18, 12],
    description: 'По шести поясам зарубок читают условия найма вождя и нарушения ряда.' },
  'Обугленная балка с зарубками': { province: 3630, type: 'landmark', rule: 'plaza', form: 'ruin', span: [13, 9],
    description: 'Уцелевшая балка стоянки, сожжённой за отказ принять ряд.' },
  'Остатки сожжённой стоянки': { province: 3711, type: 'landmark', rule: 'plaza', form: 'ruin', span: [13, 9],
    description: 'По условию Вугук-Рука руины остаются незаселёнными.' },
  'Двор книги наделов': { province: 3642, type: 'assembly', rule: 'plaza', form: 'hall', span: [19, 10],
    description: 'Старший Межи принимает перебежчиков по одному. В соседнем дощатом хранилище Булда держит вторую книгу наделов.' },
  'Дозор с рогом': { province: 3673, type: 'castle', rule: 'citadel', form: 'towers', span: [16, 11],
    description: 'Караул следит за самой тревожной частью межи.' },
  'Дом Хозяйки Ложи': { province: 3703, type: 'assembly', rule: 'plaza', form: 'hall', span: [20, 12],
    description: 'Здесь Ругха принимает семьи беженцев и приёмышей.' },
  'Большая Ложа': { province: 3705, type: 'temple', rule: 'temple', form: 'lodge', span: [30, 14],
    description: 'Шестьдесят дубовых лавок с медными именными пластинками. Завешенные закрыты чёрной тканью.' },
  'Ратуша Ругхулмара': { province: 4007, type: 'assembly', rule: 'plaza', form: 'hall', span: [23, 12],
    description: 'В ратуше хранится главная Береговая книга. По реке от города сплавляют корабельный лес.' },
  'Храм Ругхулмара': { province: 4007, type: 'temple', rule: 'temple', form: 'lodge', span: [19, 12],
    description: 'Храм лесного города Волчьего клана.' },
  'Приливный суд': { province: 4015, type: 'temple', rule: 'shore', form: 'stone', span: [15, 10],
    description: 'Приливная шаманка Нгора разбирает споры о выбросах моря.' },
  'Береговой знак из чёрного дуба': { province: 4149, type: 'landmark', rule: 'shore', form: 'post', span: [13, 9],
    description: 'На старом дубовом киле у причала сохранились зарубки Старших Берега.' },
  'Камень трёх кланов': { province: 3281, type: 'landmark', rule: 'edge', form: 'stone', span: [11, 9],
    description: 'На камне к западу от руин вырезаны имена трёх кланов.' },
  'Начало ноши руды': { province: 3295, type: 'landmark', rule: 'river', form: 'stone', span: [12, 9],
    description: 'От стоянки у рудника к реке идёт тропа второго круга турнира.' },
  'Три башни Верп’Рана': { province: 3297, type: 'castle', rule: 'citadel', form: 'towers', span: [23, 12],
    description: 'Третий круг турнира проходит на площадке под тремя дозорными башнями.' },
  'Алтарь Мок’Ран': { province: 3321, type: 'temple', rule: 'plaza', form: 'ring', span: [16, 14],
    description: 'Гарза благословляет вождей и судит борьбу у алтаря первого круга.' },
  'Круг борьбы у очага Хрусы': { province: 3374, type: 'landmark', rule: 'plaza', form: 'ring', span: [19, 16],
    description: 'Круглая площадка для борьбы лежит внутри небольшого частокола у домов старшин.' },
  'Площадка Восьмилетий': { province: 3556, type: 'assembly', rule: 'plaza', form: 'ring', span: [20, 15],
    description: 'Раз в восемь лет возрастные ряды переступают порог на рыночной поляне.' },
  'Храм Восьми Лет': { province: 3621, type: 'temple', rule: 'temple', form: 'lodge', span: [22, 14],
    description: 'Восемь каменных кругов на стене отмечают восемь лет. Мать-хранительница держит книгу десятков.' },
  'Двор сельдяных паёв': { province: 3300, type: 'landmark', rule: 'shore', form: 'granary', span: [16, 10],
    description: 'Рыбаки делят сельдяной улов у коптилен и лодок.' },
  'Зубная казна Ругхага': { province: 3337, type: 'castle', rule: 'citadel', form: 'granary', span: [23, 15],
    description: 'Зубы и штамп держат в железной клети под рыбными амбарами. Над входом висит мерная доска паёв.' },
}
