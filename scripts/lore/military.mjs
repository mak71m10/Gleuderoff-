// Армии стран ВПИ (docs/впи-армия.md): названия ступеней, законы призыва, уставные роты по культурам,
// свои рода войск стран, имена командиров и названия частей. Используется scripts/military-seed.mjs.
// Устав роты: [id, название, род войск, { слот: деталь }, [снаряжение и магия], заметка]

const tpl = (id, name, arm, parts, kit = [], note = '') => ({ id, name, arm, parts, kit, note })

// ---------- лестницы: рота, батальон, полк, корпус, армия ----------
export const LADDER = {
  imperial: ['центурия', 'когорта', 'легион', 'крыло', 'армия'],
  nordic: ['сотня', 'хирд', 'дружина ярла', 'ополчение кланов', 'великий поход'],
  dwarven: ['щит', 'стена', 'чертог', 'гора', 'войско Камня'],
  romance: ['компания', 'баталия', 'кондотта', 'терция', 'армата'],
  eleon: ['вымпел', 'отряд', 'полк', 'эскадра суши', 'армия Лиги'],
  elven: ['ветвь', 'роща', 'дубрава', 'лес', 'воинство Ивы'],
  eluin: ['очаг', 'круг', 'род', 'племя', 'сбор Эрэдама'],
  church: ['копьё', 'знамя', 'орденский полк', 'святое воинство', 'крестовое воинство'],
  kaltrans: ['абордажная команда', 'отряд', 'капитанский полк', 'флотилия суши', 'армада'],
  desert: ['ряд', 'знамя', 'полк', 'крыло', 'войско'],
  cin: ['пятёрка', 'сотня', 'знамя', 'армия', 'великая армия'],
  zlatay: ['сотня', 'курень', 'полк', 'войско', 'рать'],
  orcish: ['кулак', 'банда', 'клан', 'орда', 'великая орда'],
  yut: ['десяток', 'сотня', 'полк', 'войско', 'великое войско'],
  dark: ['стая', 'когорта Тьмы', 'легион Тьмы', 'воинство', 'тьма']
}
export const LADDER_STATE = {
  'Республика': ['рота', 'батальон', 'полк', 'дивизия', 'армия'],
  'Корона Аргус': ['копьё', 'знамя', 'хоругвь', 'войско Совета', 'королевская армия'],
  'Креит': ['сотня', 'хирд', 'дружина ярла', 'ополчение Выводка', 'великий поход'],
  'Фарвольская лига': ['щит', 'стена', 'чертог', 'гора', 'войско Лиги'],
  'Крайдонианская Лига': ['вымпел', 'отряд', 'полк морской пехоты', 'эскадра суши', 'армия Лиги'],
  'Святая церковь': ['копьё', 'знамя', 'орденский полк', 'святое воинство', 'войско Света'],
  'Семья Каяя': ['вольная рота', 'компания', 'кондотта', 'наёмное войско', 'войско контор'],
  'Королевство Редания': ['стража моста', 'застава', 'полк переправ', 'войско короны', 'королевская рать'],
  'Империя Кагия': ['копьё', 'когорта', 'Багряный полк', 'гвардия ворот', 'армия Семи ворот'],
  'Северная Башня': ['дозор', 'стража', 'гарнизон Башни', '—', '—']
}

// ---------- законы призыва ----------
export const LAW = {
  imperial: { name: 'Набор по податным дворам', levy: 0.03, standing: 0.004, nobles: true, mercs: true, unfree: false, orders: true, text: 'Каждый тридцатый двор даёт рекрута; постоянные легионы на жалованье; знать служит со своими людьми.' },
  nordic: { name: 'Право стрелы', levy: 0.08, standing: 0.003, nobles: true, mercs: false, unfree: true, orders: false, text: 'Ярл пускает стрелу по хуторам — каждый свободный, способный держать топор, идёт в поход; трэлли гребут.' },
  dwarven: { name: 'Долг чертога', levy: 0.06, standing: 0.008, nobles: true, mercs: false, unfree: false, orders: true, text: 'Каждый взрослый дварф и гном — щит своего чертога; рунные жрецы ведут священные роты.' },
  romance: { name: 'Кондотта', levy: 0.015, standing: 0.003, nobles: true, mercs: true, unfree: true, orders: true, text: 'Город нанимает кондотьеров на договор; ополчение — только в крайней беде.' },
  eleon: { name: 'Морской сбор', levy: 0.03, standing: 0.006, nobles: true, mercs: true, unfree: true, orders: false, text: 'Порты дают моряков и морскую пехоту; галеры гребут должники.' },
  elven: { name: 'Зов Ивы', levy: 0.04, standing: 0.006, nobles: true, mercs: false, unfree: false, orders: true, text: 'Дома Ивы держат стражу; в беде весь лес берёт луки.' },
  eluin: { name: 'Сбор очагов', levy: 0.06, standing: 0.003, nobles: true, mercs: false, unfree: false, orders: false, text: 'Каждый очаг даёт воинов в круг рода.' },
  church: { name: 'Обет служения', levy: 0.01, standing: 0.004, nobles: true, mercs: true, unfree: false, orders: true, text: 'Святое воинство — ордена паладинов и обетные роты; миряне служат лишь в святом походе.' },
  kaltrans: { name: 'Капитанский набор', levy: 0.04, standing: 0.005, nobles: true, mercs: true, unfree: true, orders: false, text: 'Кланы капитанов ставят команды; оружейни Вактхана вооружают.' },
  desert: { name: 'Право шейха', levy: 0.05, standing: 0.004, nobles: true, mercs: true, unfree: true, orders: true, text: 'Племена дают всадников, города — пехоту; рабы-воины служат беку.' },
  cin: { name: 'Реестр знамён', levy: 0.03, standing: 0.006, nobles: true, mercs: false, unfree: false, orders: false, text: 'Каждая семья записана в реестр знамени; чиновники знают, сколько придёт.' },
  zlatay: { name: 'Реестр и вольница', levy: 0.06, standing: 0.004, nobles: true, mercs: true, unfree: false, orders: false, text: 'Реестровые казаки на жалованье, вольные — за добычу; бояре ведут свои дружины.' },
  orcish: { name: 'Закон кулака', levy: 0.15, standing: 0.01, nobles: true, mercs: false, unfree: true, orders: false, text: 'Каждый, кто может держать оружие, идёт за вождём; рабы тащат обоз.' },
  yut: { name: 'Служба домов', levy: 0.04, standing: 0.006, nobles: true, mercs: false, unfree: false, orders: true, text: 'Дома самураев держат дружины; крестьяне — копейщики в беде.' },
  dark: { name: 'Призыв Тьмы', levy: 0.1, standing: 0.01, nobles: true, mercs: false, unfree: true, orders: true, text: 'Жрецы зовут всех; обречённых гонят впереди.' }
}
export const LAW_STATE = {
  'Ятаган': { name: 'Пайковая вахта', levy: 0.03, standing: 0.012, nobles: true, mercs: false, unfree: false, orders: false, text: 'Семь замковых домов выставляют сменные когорты за зерновую долю. При нехватке хлеба легионы и общий склад переходят под пайковую печать регента.' },
  'Орда': { name: 'Договор сухого года', levy: 0.1, standing: 0.045, nobles: false, mercs: false, unfree: false, orders: false, text: 'Каждый клан выставляет свой постоянный караул. Первый клык распоряжается общим запасом и созывает временный табор по договорным долям.' },
  'Ноксворд': { name: 'Устав трёх служб', levy: 0.025, standing: 0.007, nobles: false, mercs: false, unfree: false, orders: false, text: 'Округа содержат постоянные когорты по договору службы. Общий сбор объявляет державный хранитель после сверки, а при междуслужье действуют окружные караулы.' },
  'Пустошь Наллы': { name: 'Обычай колодца', levy: 0.04, standing: 0.004, nobles: false, mercs: true, unfree: false, orders: false, text: 'Общего закона нет: каждый клан выходит за свой колодец, пока хочет вожак.' },
  'Пираты': { name: 'Кодекс Берега', levy: 0.03, standing: 0.015, nobles: false, mercs: true, unfree: false, orders: false, text: 'Экипажи набирают капитаны за долю; деревни выставляют дружины, когда чужие паруса у бухты. Весь Берег вместе поднимает только Хранитель клада.' },
  "О'Ндар Хаэль": { name: 'Долг крови', levy: 0.1, standing: 0.03, nobles: true, mercs: false, unfree: false, orders: true, text: 'Дома выставляют дочерей в Ночную стражу и сыновей в первый ряд — тем больше, чем больше должен Дом.' },
  'Республика': { name: 'Закон о народном ополчении 977 г.', levy: 0.05, standing: 0.006, nobles: false, mercs: true, unfree: false, orders: false, text: 'Каждый гражданин записан в ополчение и держит ружьё дома; постоянная армия — на жалованье Союза ветеранов.' },
  'Корона Аргус': { name: 'Право Совета', levy: 0.02, standing: 0.005, nobles: true, mercs: true, unfree: true, orders: true, text: 'Знать Совета ставит хоругви; Цепной народ идёт в копейщики по приказу надзирателей.' },
  'Семья Каяя': { name: 'Договор контор', levy: 0, standing: 0.002, nobles: false, mercs: true, unfree: false, orders: false, text: 'Своих солдат почти нет — Семья нанимает вольные роты на договор.' },
  'Святая церковь': { name: 'Обет служения', levy: 0.01, standing: 0.005, nobles: true, mercs: true, unfree: false, orders: true, text: 'Паладины Света, монашеские щитоносцы и морская стража паломников.' },
  'Когалым': { name: 'Сельский сбор с оружием', levy: 0.05, standing: 0.001, nobles: false, mercs: false, unfree: false, orders: false, text: 'Каждый двор держит пику; войско собирается решением сбора.' },
  'Креит': { name: 'Право Выводка', levy: 0.09, standing: 0.004, nobles: true, mercs: false, unfree: true, orders: false, text: 'Последний выживший Выводка зовёт ярлов; трэлли Фросланда гребут и копают.' }
}

// ---------- уставные роты по культурам (общие) ----------
export const BASIC = {
  imperial: [
    tpl('hastati', 'Центурия гастатов', 'line', { weapon: 'gladius', armor: 'lorica', shield: 'scutum', training: 'trained', formation: 'manipular', banner: 'eagle', train: 'normal' }, ['drums']),
    tpl('principes', 'Центурия принципов', 'line', { weapon: 'gladius', armor: 'lorica', shield: 'scutum', training: 'veteran', formation: 'manipular', banner: 'eagle', train: 'normal' }, ['drums', 'medic']),
    tpl('sagittarii', 'Центурия лучников', 'archers', { weapon: 'compbow', armor: 'gambeson', shield: 'noshield', training: 'trained', formation: 'skirmish', banner: 'company', train: 'normal' }),
    tpl('equites', 'Ала всадников', 'lightcav', { weapon: 'lance', armor: 'mail', shield: 'kite', mount: 'riding', training: 'trained', formation: 'charge', banner: 'company', train: 'normal' }),
    tpl('ballistarii', 'Центурия баллистариев', 'siege', { weapon: 'ballista', armor: 'gambeson', training: 'trained', formation: 'close', banner: 'company', train: 'full' }, ['sappertools']),
    tpl('levy', 'Ополчение податных дворов', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'levy', formation: 'close', banner: 'company', train: 'normal' })
  ],
  // феодальные королевства и графства имперской культуры (кроме самой Империи с её легионами)
  feudal: [
    tpl('spearmen', 'Копейщики', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'kite', training: 'trained', formation: 'close', banner: 'house', train: 'normal' }),
    tpl('swordsmen', 'Мечники в кольчугах', 'line', { weapon: 'sword', armor: 'mail', shield: 'kite', training: 'veteran', formation: 'close', banner: 'house', train: 'normal' }),
    tpl('halberdiers', 'Алебардщики', 'line', { weapon: 'halberd', armor: 'brigandine', shield: 'noshield', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }, ['drums']),
    tpl('bowmen', 'Лучники', 'archers', { weapon: 'longbow', armor: 'gambeson', shield: 'noshield', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('crossbows', 'Арбалетчики', 'xbow', { weapon: 'xbow', armor: 'gambeson', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('menatarms', 'Конные латники', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'warhorse', training: 'veteran', formation: 'charge', banner: 'house', train: 'full' }),
    tpl('sergeants', 'Конные сержанты', 'lightcav', { weapon: 'lance', armor: 'mail', shield: 'kite', mount: 'riding', training: 'trained', formation: 'charge', banner: 'company', train: 'normal' }),
    tpl('levy', 'Ополчение', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'levy', formation: 'close', banner: 'company', train: 'normal' })
  ],
  nordic: [
    tpl('karls', 'Сотня карлов', 'line', { weapon: 'axe', armor: 'mail', shield: 'round', training: 'trained', formation: 'shieldwall', banner: 'house', train: 'light' }, ['horns']),
    tpl('huscarls', 'Хускарлы', 'line', { weapon: 'daneaxe', armor: 'mail', shield: 'round', training: 'veteran', formation: 'wedge', banner: 'house', train: 'light' }, ['horns']),
    tpl('bowmen', 'Сотня лучников', 'archers', { weapon: 'shortbow', armor: 'hide', shield: 'noshield', training: 'trained', formation: 'skirmish', banner: 'company', train: 'light' }),
    tpl('bondi', 'Бонды с копьями', 'line', { weapon: 'spear', armor: 'hide', shield: 'round', training: 'levy', formation: 'shieldwall', banner: 'company', train: 'forager' }),
    tpl('skiers', 'Лыжники', 'scouts', { weapon: 'javelin', armor: 'hide', training: 'trained', formation: 'skirmish', banner: 'company', train: 'light' }, ['skis'])
  ],
  dwarven: [
    tpl('shieldwall', 'Щит хирдманов камня', 'line', { weapon: 'axe', armor: 'plate', shield: 'tower', training: 'veteran', formation: 'shieldwall', banner: 'house', train: 'normal' }, ['horns']),
    tpl('xbows', 'Щит арбалетчиков', 'xbow', { weapon: 'heavyxbow', armor: 'mail', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('miners', 'Рудничная стража', 'line', { weapon: 'mace', armor: 'mail', shield: 'round', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }, ['sappertools']),
    tpl('engineers', 'Камнемёты чертога', 'siege', { weapon: 'trebuchet', armor: 'gambeson', training: 'trained', formation: 'close', banner: 'company', train: 'full' }, ['mechanism'])
  ],
  romance: [
    tpl('pikemen', 'Компания пикинёров', 'line', { weapon: 'pike', armor: 'brigandine', shield: 'noshield', training: 'trained', formation: 'phalanx', banner: 'company', train: 'normal' }, ['drums']),
    tpl('crossbows', 'Генуэзские арбалетчики', 'xbow', { weapon: 'xbow', armor: 'brigandine', shield: 'pavise', training: 'veteran', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('gendarmes', 'Жандармы кондотты', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'noshield', mount: 'warhorse', training: 'veteran', formation: 'charge', banner: 'house', train: 'full' }),
    tpl('rodeleros', 'Щитоносцы с мечами', 'line', { weapon: 'sword', armor: 'halfplate', shield: 'buckler', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }),
    tpl('militia', 'Городская милиция', 'line', { weapon: 'glaive', armor: 'gambeson', shield: 'noshield', training: 'levy', formation: 'close', banner: 'company', train: 'normal' })
  ],
  eleon: [
    tpl('marines', 'Морская пехота', 'marines', { weapon: 'sword', armor: 'brigandine', shield: 'round', training: 'veteran', formation: 'boarding', banner: 'company', train: 'normal' }),
    tpl('xbmen', 'Корабельные арбалетчики', 'xbow', { weapon: 'xbow', armor: 'gambeson', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('coastguard', 'Береговая стража', 'line', { weapon: 'halberd', armor: 'mail', shield: 'noshield', training: 'trained', formation: 'close', banner: 'company', train: 'normal' })
  ],
  elven: [
    tpl('wardens', 'Стражи рощ', 'line', { weapon: 'elfblade', armor: 'elfmail', shield: 'kite', training: 'veteran', formation: 'close', banner: 'house', train: 'light' }),
    tpl('longbows', 'Лучники Корня', 'archers', { weapon: 'elfbow', armor: 'gambeson', shield: 'noshield', training: 'veteran', formation: 'skirmish', banner: 'house', train: 'light' }, ['treesong']),
    tpl('riders', 'Всадники на оленях', 'lightcav', { weapon: 'lance', armor: 'elfmail', shield: 'buckler', mount: 'stag', training: 'trained', formation: 'swarm', banner: 'house', train: 'light' })
  ],
  eluin: [
    tpl('hearth', 'Воины очага', 'line', { weapon: 'axe', armor: 'hide', shield: 'round', training: 'trained', formation: 'shieldwall', banner: 'house', train: 'light' }, ['amulets']),
    tpl('hunters', 'Охотники', 'archers', { weapon: 'shortbow', armor: 'hide', training: 'trained', formation: 'ambush', banner: 'company', train: 'forager' })
  ],
  church: [
    tpl('lancers', 'Копьё рыцарей веры', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'destrier', training: 'veteran', formation: 'charge', banner: 'holy', train: 'full' }, ['blessing']),
    tpl('monks', 'Монашеские щитоносцы', 'line', { weapon: 'mace', armor: 'mail', shield: 'tower', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['priest']),
    tpl('pilgrims', 'Обетные паломники', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'levy', formation: 'close', banner: 'holy', train: 'normal' }, ['vow'])
  ],
  kaltrans: [
    tpl('boarders', 'Абордажная команда', 'marines', { weapon: 'blunder', armor: 'brigandine', shield: 'buckler', training: 'veteran', formation: 'boarding', banner: 'house', train: 'normal' }),
    tpl('musketeers', 'Мушкетёры оружейни', 'guns', { weapon: 'arquebus', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' })
  ],
  desert: [
    tpl('cameliers', 'Верблюжья конница', 'lightcav', { weapon: 'sabre', armor: 'mail', shield: 'round', mount: 'camel', training: 'trained', formation: 'swarm', banner: 'house', train: 'light' }),
    tpl('archers', 'Лучники пустыни', 'archers', { weapon: 'compbow', armor: 'gambeson', training: 'trained', formation: 'skirmish', banner: 'company', train: 'light' }),
    tpl('mamluks', 'Рабы-воины бека', 'heavycav', { weapon: 'sabre', armor: 'lamellar', shield: 'round', mount: 'warhorse', training: 'guard', formation: 'charge', banner: 'house', train: 'normal' })
  ],
  cin: [
    tpl('spears', 'Копейщики знамени', 'line', { weapon: 'glaive', armor: 'lamellar', shield: 'wicker', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }, ['drums', 'banners2']),
    tpl('xbows', 'Арбалетчики реестра', 'xbow', { weapon: 'heavyxbow', armor: 'lamellar', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' })
  ],
  zlatay: [
    tpl('cossacks', 'Казачья сотня', 'lightcav', { weapon: 'sabre', armor: 'gambeson', shield: 'noshield', mount: 'steppe', training: 'veteran', formation: 'swarm', banner: 'company', train: 'light' }),
    tpl('streltsy', 'Стрелецкая сотня', 'guns', { weapon: 'handgonne', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }),
    tpl('boyars', 'Боярская дружина', 'heavycav', { weapon: 'sabre', armor: 'scale', shield: 'kite', mount: 'warhorse', training: 'veteran', formation: 'charge', banner: 'house', train: 'normal' }),
    tpl('smerds', 'Ополчение посадов', 'line', { weapon: 'axe', armor: 'gambeson', shield: 'round', training: 'levy', formation: 'close', banner: 'company', train: 'normal' })
  ],
  orcish: [
    tpl('fists', 'Кулак клана', 'line', { weapon: 'axe', armor: 'hide', shield: 'wicker', training: 'levy', formation: 'wedge', banner: 'house', train: 'forager' }, ['paint']),
    tpl('wolfriders', 'Волчьи всадники', 'beasts', { weapon: 'javelin', armor: 'hide', mount: 'wolf', training: 'trained', formation: 'swarm', banner: 'house', train: 'forager' }),
    tpl('trolls', 'Тролли-таранщики', 'beasts', { weapon: 'club', armor: 'none', training: 'levy', formation: 'charge', banner: 'nobanner', train: 'forager' }, ['chains'])
  ],
  yut: [
    tpl('samurai', 'Сотня домов', 'line', { weapon: 'sword', armor: 'lamellar', shield: 'noshield', training: 'veteran', formation: 'close', banner: 'house', train: 'normal' }),
    tpl('yari', 'Копейщики', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'noshield', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }),
    tpl('yumi', 'Лучники', 'archers', { weapon: 'longbow', armor: 'lamellar', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' })
  ],
  dark: [
    tpl('damned', 'Стая обречённых', 'line', { weapon: 'scythe', armor: 'none', training: 'levy', formation: 'wedge', banner: 'nobanner', train: 'forager' }, ['curse']),
    tpl('darkguard', 'Стража Тьмы', 'line', { weapon: 'glaive', armor: 'plate', shield: 'tower', training: 'guard', formation: 'close', banner: 'holy', train: 'normal' }, ['darkward'])
  ]
}

// ---------- свои рода войск стран (уникальные уставы) ----------
const U = (id, name, arm, parts, kit = [], note = '') => ({ ...tpl(id, name, arm, parts, kit, note), unique: true })
export const UNIQUE = {
  'Империя': [
    U('legionaries', 'Легионеры старой когорты', 'line', { weapon: 'gladius', armor: 'lorica', shield: 'scutum', training: 'guard', formation: 'testudo', banner: 'eagle', train: 'full' }, ['drums', 'medic', 'forge'], 'Десять знаменитых легионов'),
    U('cataphracts', 'Имперские катафракты', 'heavycav', { weapon: 'warlance', armor: 'scale', shield: 'kite', mount: 'destrier', training: 'veteran', formation: 'charge', banner: 'eagle', train: 'full' }, [], 'тяжёлая конница знати'),
    U('teyberguard', 'Стражи Тейбера', 'line', { weapon: 'sword', armor: 'gothic', shield: 'kite', training: 'guard', formation: 'close', banner: 'legend', train: 'full' }, ['wine'], 'личная гвардия императора'),
    U('kruggmages', 'Лицензированные маги Кругов', 'mages', { weapon: 'firestaff', armor: 'robes', training: 'trained', formation: 'circle', banner: 'company', train: 'normal' }, [], 'по лицензии Круга')
  ],
  'Республика': [
    U('musketmilitia', 'Ружейное ополчение 977 г.', 'guns', { weapon: 'arquebus', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'legend', train: 'normal' }, ['drums'], 'граждане с ружьями Брандштеттеров'),
    U('scissors', '«Ножницы» — ночная стража', 'light', { weapon: 'sword', armor: 'brigandine', shield: 'buckler', training: 'veteran', formation: 'ambush', banner: 'legend', train: 'light' }, ['nets'], 'Ночь Ножниц'),
    U('brandfels', 'Ветеранские роты Брандфельса', 'line', { weapon: 'halberd', armor: 'halfplate', shield: 'noshield', training: 'veteran', formation: 'square', banner: 'legend', train: 'normal' }, ['drums', 'medic']),
    U('gunners', 'Канониры Брандштеттеров', 'cannon', { weapon: 'culverin', armor: 'gambeson', training: 'trained', formation: 'close', banner: 'company', train: 'full' }, ['sappertools'])
  ],
  'Корона Аргус': [
    U('chainspears', 'Цепные копейщики', 'line', { weapon: 'pike', armor: 'gambeson', shield: 'noshield', training: 'levy', formation: 'phalanx', banner: 'company', train: 'normal' }, ['chains'], 'рабы Цепного народа'),
    U('fjalrangers', 'Фьяльские горные стрелки', 'xbow', { weapon: 'heavyxbow', armor: 'mail', training: 'veteran', formation: 'ambush', banner: 'house', train: 'light' }, ['maps']),
    U('councilknights', 'Рыцари Совета', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'destrier', training: 'veteran', formation: 'charge', banner: 'house', train: 'full' }),
    U('kirchguns', 'Литейщики Кирхерталя', 'cannon', { weapon: 'bombard', armor: 'gambeson', training: 'trained', formation: 'close', banner: 'company', train: 'full' })
  ],
  'Креит': [
    U('broodhird', 'Хирдманы Выводка', 'line', { weapon: 'daneaxe', armor: 'mail', shield: 'round', training: 'guard', formation: 'wedge', banner: 'house', train: 'light' }, ['horns', 'seidr']),
    U('berserkers', 'Берсерки', 'light', { weapon: 'daneaxe', armor: 'hide', shield: 'noshield', training: 'veteran', formation: 'wedge', banner: 'nobanner', train: 'light' }, ['bloodrite'], 'бьются без доспеха'),
    U('longship', 'Драккарная дружина', 'marines', { weapon: 'axe', armor: 'mail', shield: 'round', training: 'veteran', formation: 'boarding', banner: 'house', train: 'river' }, ['boats']),
    U('thralls', 'Трэлли-гребцы', 'sappers', { weapon: 'club', armor: 'none', training: 'levy', formation: 'close', banner: 'nobanner', train: 'forager' }, ['chains'])
  ],
  'Земли Севера': [
    U('ulfhednar', 'Ульфхеднары', 'light', { weapon: 'axe', armor: 'hide', shield: 'noshield', training: 'veteran', formation: 'wedge', banner: 'nobanner', train: 'light' }, ['paint', 'seidr'], 'волчьи шкуры'),
    U('greyclans', 'Кланы Седых', 'line', { weapon: 'axe', armor: 'mail', shield: 'round', training: 'veteran', formation: 'shieldwall', banner: 'house', train: 'light' }, ['horns'])
  ],
  'Фарвольская лига': [
    U('runeshields', 'Рунные щитоносцы', 'line', { weapon: 'runeaxe', armor: 'runeplate', shield: 'runeshield', training: 'guard', formation: 'shieldwall', banner: 'legend', train: 'normal' }, ['runes'], 'дварфы Азгов'),
    U('gnomexbows', 'Гномьи самострельщики', 'xbow', { weapon: 'gnomexbow', armor: 'mail', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, ['mechanism', 'spyglass']),
    U('blasters', 'Рудничные подрывники', 'sappers', { weapon: 'mace', armor: 'brigandine', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }, ['oil', 'sappertools'], 'горный порох в бою'),
    U('steamram', 'Огненный насос-таран', 'siege', { weapon: 'trebuchet', armor: 'plate', training: 'trained', formation: 'close', banner: 'legend', train: 'full' }, ['mechanism', 'ram'], 'опытная паровая машина — одна в мире')
  ],
  'Высокогорное Княжество': [
    U('passguard', 'Хранители перевалов', 'line', { weapon: 'halberd', armor: 'plate', shield: 'tower', training: 'veteran', formation: 'shieldwall', banner: 'house', train: 'normal' }, ['runes']),
    U('tunnelers', 'Подземные тоннельщики', 'sappers', { weapon: 'mace', armor: 'mail', training: 'trained', formation: 'close', banner: 'company', train: 'normal' }, ['sappertools', 'ladders'])
  ],
  'Эльфборн': [
    U('willowguard', 'Стражи Ивы', 'line', { weapon: 'elfblade', armor: 'elfmail', shield: 'runeshield', training: 'guard', formation: 'close', banner: 'holy', train: 'light' }, ['treesong'], 'клянутся Серебряной Иве'),
    U('rootbows', 'Длинные луки Корня', 'archers', { weapon: 'elfbow', armor: 'elfmail', training: 'guard', formation: 'volley', banner: 'house', train: 'light' }),
    U('treeguards', 'Древесные стражи', 'beasts', { weapon: 'club', armor: 'bark', training: 'trained', formation: 'close', banner: 'nobanner', train: 'light' }, ['treesong'], 'ожившие деревья — по зову Стража Корня'),
    U('herbalists', 'Травники-лекари', 'sappers', { weapon: 'club', armor: 'gambeson', training: 'trained', formation: 'loose', banner: 'company', train: 'normal' }, ['medic'])
  ],
  'Сильвленд': [
    U('vineweavers', 'Сильва-лозоплёты', 'line', { weapon: 'spear', armor: 'bark', shield: 'wicker', training: 'trained', formation: 'ambush', banner: 'company', train: 'light' }, ['treesong']),
    U('guardians', 'Опекуны Опушки', 'archers', { weapon: 'elfbow', armor: 'elfmail', training: 'veteran', formation: 'ambush', banner: 'house', train: 'light' }),
    U('edgehunters', 'Ловчие Опушки', 'scouts', { weapon: 'javelin', armor: 'hide', training: 'veteran', formation: 'ambush', banner: 'company', train: 'light' }, ['nets'])
  ],
  'Святая церковь': [
    U('paladins', 'Паладины Света', 'templars', { weapon: 'sword', armor: 'plate', shield: 'kite', training: 'guard', formation: 'close', banner: 'holy', train: 'full' }, ['blessing', 'vow']),
    U('inquisitors', 'Огненные инквизиторы', 'mages', { weapon: 'firestaff', armor: 'robes', training: 'veteran', formation: 'circle', banner: 'holy', train: 'normal' }, ['firecircle']),
    U('pilgrimguard', 'Морская стража паломников', 'marines', { weapon: 'mace', armor: 'mail', shield: 'kite', training: 'trained', formation: 'boarding', banner: 'holy', train: 'normal' }, ['priest'])
  ],
  'Крайдонианская Лига': [
    U('rokmarines', 'Рокская морская пехота', 'marines', { weapon: 'blunder', armor: 'brigandine', shield: 'buckler', training: 'guard', formation: 'boarding', banner: 'legend', train: 'normal' }, ['drums'], '12 000 «рокских»'),
    U('fireships', 'Команды брандеров', 'sappers', { weapon: 'club', armor: 'gambeson', training: 'veteran', formation: 'loose', banner: 'company', train: 'river' }, ['oil']),
    U('coastguns', 'Береговые канониры', 'cannon', { weapon: 'culverin', armor: 'gambeson', training: 'trained', formation: 'close', banner: 'company', train: 'full' })
  ],
  'Семья Каяя': [
    U('freecompany', 'Вольная рота по договору', 'line', { weapon: 'halberd', armor: 'brigandine', shield: 'noshield', training: 'veteran', formation: 'close', banner: 'company', train: 'normal' }, ['wine'], 'наёмники на рынке Каяи'),
    U('officeguard', 'Стража контор', 'xbow', { weapon: 'xbow', armor: 'brigandine', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' })
  ],
  'Магнолия': [
    U('bloodblades', 'Сумеречные клинки крови', 'light', { weapon: 'elfblade', armor: 'elfmail', shield: 'buckler', training: 'guard', formation: 'ambush', banner: 'house', train: 'light' }, ['bloodrite']),
    U('nightriders', 'Ночные всадники', 'lightcav', { weapon: 'sabre', armor: 'elfmail', mount: 'riding', training: 'veteran', formation: 'swarm', banner: 'house', train: 'light' })
  ],
  'Дзань Цинь': [
    U('rocketeers', 'Ракетчики «огненных цветов»', 'archers', { weapon: 'rockets', armor: 'lamellar', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, ['rockets'], 'праздник, ставший оружием'),
    U('borderarchers', 'Конные лучники границы', 'horsearch', { weapon: 'compbow', armor: 'lamellar', mount: 'steppe', training: 'veteran', formation: 'swarm', banner: 'company', train: 'light' })
  ],
  'Златайская Гетманщина': [
    U('registered', 'Реестровые казаки с пищалями', 'guns', { weapon: 'handgonne', armor: 'gambeson', training: 'veteran', formation: 'volley', banner: 'legend', train: 'light' }),
    U('gulyai', 'Гуляй-город', 'sappers', { weapon: 'spear', armor: 'gambeson', training: 'trained', formation: 'wagenburg', banner: 'company', train: 'wagons' })
  ],
  'Джака': [
    U('nargbows', 'Лучники наргов', 'archers', { weapon: 'compbow', armor: 'gambeson', training: 'veteran', formation: 'skirmish', banner: 'house', train: 'light' }),
    U('starsignal', 'Звездочёты-сигнальщики', 'scouts', { weapon: 'javelin', armor: 'gambeson', training: 'trained', formation: 'loose', banner: 'company', train: 'light' }, ['spyglass', 'banners2'])
  ],
  'Орда': [
    U('greatwolves', 'Волчьи всадники Орды', 'beasts', { weapon: 'axe', armor: 'hide', mount: 'wolf', training: 'veteran', formation: 'charge', banner: 'house', train: 'forager' }, ['shaman']),
    U('gremlinfire', 'Гремлины-поджигатели', 'light', { weapon: 'javelin', armor: 'none', training: 'levy', formation: 'skirmish', banner: 'nobanner', train: 'forager' }, ['oil'])
  ],
  'Империя Кагия': [
    U('crimsonguard', 'Багряная гвардия', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'warhorse', training: 'guard', formation: 'charge', banner: 'legend', train: 'full' }, [], 'покупает трон на торгах'),
    U('gatespears', 'Копейщики Семи ворот', 'line', { weapon: 'pike', armor: 'mail', training: 'trained', formation: 'phalanx', banner: 'company', train: 'normal' })
  ],
  'Королевство Редания': [
    U('bridgewatch', 'Мостовая стража', 'line', { weapon: 'halberd', armor: 'brigandine', shield: 'noshield', training: 'veteran', formation: 'close', banner: 'legend', train: 'normal' }, ['drums'], 'держат пять переправ')
  ],
  'Королевство Болетария': [
    U('ashguard', 'Пепельная стража Предков', 'line', { weapon: 'sword', armor: 'plate', shield: 'kite', training: 'guard', formation: 'close', banner: 'holy', train: 'normal' }, ['vow'])
  ],
  'Рейх': [
    U('convicts', 'Каторжные рудокопы с кайлом', 'light', { weapon: 'club', armor: 'hide', training: 'veteran', formation: 'wedge', banner: 'nobanner', train: 'forager' }, [], 'вчерашние каторжники')
  ],
  'Северная Башня': [
    U('towerwatch', 'Стража Башни', 'xbow', { weapon: 'gnomexbow', armor: 'mail', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, ['spyglass', 'rockets']),
    U('stormmages', 'Маги бурь', 'mages', { weapon: 'firestaff', armor: 'robes', training: 'veteran', formation: 'circle', banner: 'company', train: 'normal' })
  ],
  'Олекохт': [
    U('spherekeepers', 'Держатели сфер', 'templars', { weapon: 'mace', armor: 'scale', shield: 'round', training: 'veteran', formation: 'circle', banner: 'holy', train: 'light' }, ['amulets'])
  ],
  'Фейноко': [
    U('topknots', 'Пучки девяти камней', 'line', { weapon: 'glaive', armor: 'lamellar', training: 'veteran', formation: 'close', banner: 'house', train: 'light' }, ['vow'])
  ],
  'Пираты': [
    U('corsairs', 'Корсары', 'marines', { weapon: 'blunder', armor: 'gambeson', shield: 'buckler', training: 'veteran', formation: 'boarding', banner: 'nobanner', train: 'light' }, ['wine'])
  ],
  'Церковь Тьмы': [
    U('nightpriests', 'Жрецы-маги Тьмы', 'mages', { weapon: 'firestaff', armor: 'robes', training: 'veteran', formation: 'circle', banner: 'holy', train: 'normal' }, ['darkward'])
  ],
  'Таварвайт': [
    U('yewbows', 'Тисовые лучники', 'archers', { weapon: 'longbow', armor: 'gambeson', training: 'veteran', formation: 'ambush', banner: 'company', train: 'light' })
  ],
  'Когалым': [
    U('yardpikes', 'Пики хозяйских дворов', 'line', { weapon: 'pike', armor: 'gambeson', training: 'trained', formation: 'phalanx', banner: 'company', train: 'normal' })
  ]
}

// ---------- свои рода войск остальных стран Лоры (23.11.2026) — по лору их власти и войск ----------
const UNIQUE_LORA = {
  'Имперские Изгнанники': [
    U('xoath', 'Ветераны Последней клятвы', 'line', { weapon: 'gladius', armor: 'lorica', shield: 'scutum', training: 'veteran', formation: 'testudo', banner: 'legend', train: 'full' }, ['drums', 'trophies'], 'X легион, присягнувший Пустому трону'),
    U('icegarde', 'Ледяная гвардия', 'heavycav', { weapon: 'sabre', armor: 'lamellar', shield: 'round', mount: 'warhorse', training: 'guard', formation: 'charge', banner: 'eagle', train: 'normal' }, ['skis'], 'конница ставки, зимует в седле')
  ],
  'Уунааш': [
    U('keybearers', 'Ключники', 'line', { weapon: 'mace', armor: 'brigandine', shield: 'round', training: 'guard', formation: 'close', banner: 'house', train: 'normal' }, ['hounds'], 'стража Ворот и Книги Дымов'),
    U('smokelevy', 'Дворовые дымы', 'light', { weapon: 'spear', armor: 'gambeson', shield: 'wicker', training: 'levy', formation: 'loose', banner: 'company', train: 'light' }, [], 'ополчение приписанных дворов — в День Ворот может уйти')
  ],
  'Княжества Гарефорда': [
    U('flamekeepers', 'Хранители Пламени', 'templars', { weapon: 'mace', armor: 'mail', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['priest', 'vow'], 'стража Светоча'),
    U('ringxbows', 'Кольцевые арбалетчики', 'xbow', { weapon: 'heavyxbow', armor: 'brigandine', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, [], 'по роте от каждого из десяти княжеств')
  ],
  'Объединённые Берега Гренинсворда': [
    U('sarentoboarders', 'Абордажники Саренто', 'marines', { weapon: 'sword', armor: 'brigandine', shield: 'buckler', training: 'trained', formation: 'boarding', banner: 'company', train: 'river' }, ['boats', 'nets'], 'команды Общего флота'),
    U('harbourxbows', 'Арбалетчики гаваней', 'xbow', { weapon: 'xbow', armor: 'gambeson', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'house', train: 'normal' }, [], 'стража пяти полисов на стенах гаваней')
  ],
  'Графство Штирия': [
    U('nightrotes', 'Вольные роты Ночного рынка', 'light', { weapon: 'sword', armor: 'brigandine', shield: 'buckler', training: 'veteran', formation: 'ambush', banner: 'company', train: 'light' }, ['chains'], 'служат графу днём и рынку ночью'),
    U('mutes', 'Немые', 'scouts', { armor: 'gambeson', training: 'veteran', formation: 'ambush', banner: 'nobanner', train: 'light' }, ['nets', 'maps'], 'люди Немой палаты')
  ],
  'Республика Чеафарал': [
    U('freebanners', 'Вольные хоругви', 'line', { weapon: 'daneaxe', armor: 'mail', shield: 'round', training: 'veteran', formation: 'shieldwall', banner: 'house', train: 'normal' }, ['horns'], 'пять мест в Совете Двадцати'),
    U('saltbows', 'Соляные лучники', 'archers', { weapon: 'longbow', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, [], 'нанимает Соляная гильдия')
  ],
  'Кулагон': [
    U('ringwardens', 'Стража Колец', 'line', { weapon: 'spear', armor: 'mail', shield: 'kite', training: 'guard', formation: 'close', banner: 'house', train: 'normal' }, ['hounds'], 'двое на каждого наследника-заложника'),
    U('fordmen', 'Перевозчики бродов', 'light', { weapon: 'javelin', armor: 'gambeson', shield: 'wicker', training: 'trained', formation: 'skirmish', banner: 'company', train: 'river' }, ['boats'], 'Братство Перевозчиков')
  ],
  'Графство Мангениум': [
    U('countguard', 'Графская стража', 'line', { weapon: 'halberd', armor: 'brigandine', shield: 'noshield', training: 'trained', formation: 'square', banner: 'house', train: 'normal' }, ['drums'], 'по старому кодексу'),
    U('secondchancery', 'Люди Второй канцелярии', 'scouts', { armor: 'gambeson', training: 'veteran', formation: 'ambush', banner: 'nobanner', train: 'light' }, ['maps'], 'тайная служба графа')
  ],
  'Протекторат Лирия': [
    U('namedcohort', 'Когорта Имён', 'line', { weapon: 'gladius', armor: 'lorica', shield: 'scutum', training: 'veteran', formation: 'manipular', banner: 'legend', train: 'normal' }, ['trophies'], 'каждый воин — Имя со Стены'),
    U('hundredsbows', 'Лучники Сотен', 'archers', { weapon: 'longbow', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'house', train: 'normal' }, [], 'по десятку от каждой Сотни')
  ],
  'Павильон Грёз': [
    U('dreampatrol', 'Патруль границ Грёз', 'lightcav', { weapon: 'sabre', armor: 'mail', mount: 'riding', training: 'trained', formation: 'skirmish', banner: 'company', train: 'light' }, [], 'платят слитками Хранилища'),
    U('vaultwardens', 'Стражи Хранилища', 'line', { weapon: 'glaive', armor: 'halfplate', shield: 'noshield', training: 'guard', formation: 'close', banner: 'house', train: 'normal' }, [], 'у замка с двумя ключами')
  ],
  'Королевство Темерия': [
    U('thresholdhird', 'Дружина Порога', 'line', { weapon: 'axe', armor: 'mail', shield: 'round', training: 'trained', formation: 'shieldwall', banner: 'house', train: 'normal' }, ['tents'], 'кормится у дверей Очагов'),
    U('opendoor', 'Странники Открытой Двери', 'light', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'trained', formation: 'loose', banner: 'holy', train: 'light' }, ['priest'], 'орден, дающий кров')
  ],
  'Династия Креццака': [
    U('beebows', 'Бортники-лучники', 'archers', { weapon: 'longbow', armor: 'hide', training: 'trained', formation: 'ambush', banner: 'house', train: 'forager' }, ['oil'], 'стреляют из дупел и с бортей'),
    U('mothersguard', 'Стража Матерей', 'line', { weapon: 'spear', armor: 'mail', shield: 'round', training: 'guard', formation: 'shieldwall', banner: 'house', train: 'normal' }, [], 'клянутся Поясу Старшей Матери')
  ],
  'Княжество Харнмарк': [
    U('razryadhorse', 'Полки по разряду', 'heavycav', { weapon: 'lance', armor: 'mail', shield: 'kite', mount: 'warhorse', training: 'veteran', formation: 'charge', banner: 'house', train: 'normal' }, [], 'место в строю — по службе дедов'),
    U('housemilitia', 'Ополчение Домов', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'levy', formation: 'close', banner: 'house', train: 'normal' }, [], 'обиженный Дом не выходит')
  ],
  'Обливиум Каэлорум': [
    U('silentguard', 'Молчащие стражи', 'templars', { weapon: 'mace', armor: 'mail', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['vow'], 'обет молчания и в бою'),
    U('silentbows', 'Безмолвные лучники', 'archers', { weapon: 'longbow', armor: 'gambeson', training: 'trained', formation: 'volley', banner: 'holy', train: 'normal' }, [], 'стреляют по знаку, без команды голосом')
  ],
  'Архиепархия Луправена': [
    U('luprbrothers', 'Орденские братья Луправены', 'templars', { weapon: 'sword', armor: 'mail', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['priest'], 'командор ордена в святом совете'),
    U('luprpilgrims', 'Паломническая стража', 'light', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'trained', formation: 'loose', banner: 'holy', train: 'light' }, [], 'охраняет дороги паломников')
  ],
  'Архиепархия Ошоморида': [
    U('oshoknights', 'Рыцари Ошоморидского креста', 'heavycav', { weapon: 'lance', armor: 'mail', shield: 'kite', mount: 'warhorse', training: 'trained', formation: 'charge', banner: 'holy', train: 'normal' }, [], 'малое орденское рыцарство'),
    U('oshoguard', 'Соборная стража Ошомориды', 'templars', { weapon: 'mace', armor: 'mail', shield: 'kite', training: 'trained', formation: 'close', banner: 'holy', train: 'normal' }, ['priest'])
  ],
  'Архиепископия Окрупия': [
    U('okrupspears', 'Окрупийские копейщики веры', 'line', { weapon: 'pike', armor: 'gambeson', shield: 'noshield', training: 'trained', formation: 'phalanx', banner: 'holy', train: 'normal' }, ['priest'], 'набор с церковных деревень'),
    U('okruptemplars', 'Братья соборного ключа', 'templars', { weapon: 'sword', armor: 'mail', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['vow'])
  ],
  'Архиепархия Бувезеона': [
    U('buvkeyknights', 'Рыцари Ключа Бувезеоны', 'heavycav', { weapon: 'warlance', armor: 'mail', shield: 'kite', mount: 'warhorse', training: 'veteran', formation: 'charge', banner: 'holy', train: 'normal' }, [], 'держат ключ над Ла Роше'),
    U('buvtemplars', 'Стража святого совета', 'templars', { weapon: 'mace', armor: 'mail', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['priest'])
  ],
  'Тоскана': [
    U('falconieri', 'Кондоттьеры Фальконьери', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'destrier', training: 'veteran', formation: 'charge', banner: 'house', train: 'full' }, ['wine'], 'платят векселями банковского совета'),
    U('akelataxbow', 'Арбалетчики Акелаты', 'xbow', { weapon: 'heavyxbow', armor: 'brigandine', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'company', train: 'normal' }, [], 'конторщики и ткачи на стенах')
  ],
  'Кальтранская Республика': [
    U('clanrotes', 'Вольные роты кланов', 'marines', { weapon: 'axe', armor: 'brigandine', shield: 'buckler', training: 'veteran', formation: 'boarding', banner: 'house', train: 'river' }, ['boats'], 'нанимаются с согласия Совета кланов'),
    U('fishermen', 'Рыбацкое ополчение', 'light', { weapon: 'javelin', armor: 'gambeson', shield: 'wicker', training: 'levy', formation: 'skirmish', banner: 'company', train: 'light' }, ['nets'], 'каждый грамотен — закон о букваре')
  ],
  'Ла Роше': [
    U('vineguard', 'Стража Лозы', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'kite', training: 'trained', formation: 'shieldwall', banner: 'holy', train: 'normal' }, ['priest'], 'мягкий устав сестёр'),
    U('coastsisters', 'Береговые сёстры', 'light', { weapon: 'javelin', armor: 'gambeson', shield: 'wicker', training: 'levy', formation: 'skirmish', banner: 'holy', train: 'light' }, ['boats'])
  ],
  'Вуфинская Республика': [
    U('consulmarines', 'Морская пехота консулов', 'marines', { weapon: 'sword', armor: 'brigandine', shield: 'buckler', training: 'trained', formation: 'boarding', banner: 'company', train: 'river' }, ['boats'], 'Совет консулов гаваней'),
    U('orsolinolances', 'Копья Орсолино', 'heavycav', { weapon: 'lance', armor: 'mail', shield: 'kite', mount: 'warhorse', training: 'trained', formation: 'charge', banner: 'house', train: 'normal' }, [], 'конница бессменного канцлера')
  ],
  'Республика Шеша': [
    U('swordsenate', 'Полки Сената Меча', 'line', { weapon: 'pike', armor: 'halfplate', shield: 'noshield', training: 'veteran', formation: 'square', banner: 'legend', train: 'full' }, ['drums'], 'офицеры-помещики голосуют в Сенате'),
    U('debtors', 'Отработчики долгов', 'light', { weapon: 'spear', armor: 'gambeson', shield: 'wicker', training: 'levy', formation: 'loose', banner: 'company', train: 'light' }, ['chains'], 'должник «отрабатывает» в кондотте')
  ],
  'Братство Бездны': [
    U('drybrothers', 'Сухие братья Колодца', 'line', { weapon: 'mace', armor: 'hide', shield: 'round', training: 'trained', formation: 'close', banner: 'holy', train: 'normal' }, ['vow'], 'отказались от имущества'),
    U('descenders', 'Спускающиеся', 'scouts', { armor: 'hide', training: 'veteran', formation: 'ambush', banner: 'nobanner', train: 'light' }, ['ladders'], 'прошедшие Спуск')
  ],
  // вторые рода войск тем, у кого был один
  'Королевство Редания': [U('ferryxbow', 'Паромные арбалетчики', 'xbow', { weapon: 'xbow', armor: 'gambeson', shield: 'pavise', training: 'trained', formation: 'volley', banner: 'house', train: 'river' }, ['boats'], 'Паромное братство на пяти переправах')],
  'Королевство Болетария': [U('griffinknights', 'Рыцари Ордена Грифона', 'heavycav', { weapon: 'warlance', armor: 'plate', shield: 'kite', mount: 'destrier', training: 'veteran', formation: 'charge', banner: 'holy', train: 'full' }, ['blessing'], 'орден под Святой Инквизицией Дагота')],
  'Рейх': [U('dayhunt', 'Дневная охота', 'archers', { weapon: 'shortbow', armor: 'hide', training: 'trained', formation: 'skirmish', banner: 'nobanner', train: 'forager' }, ['hounds'], 'охота каждый день — и война тоже')],
  'Олекохт': [U('kaiteda', 'Отряды Кайтеды', 'light', { weapon: 'spear', armor: 'elfmail', shield: 'round', training: 'trained', formation: 'skirmish', banner: 'house', train: 'light' }, [], 'повинность три зимы')],
  'Фейноко': [U('ridgeguard', 'Горная стража Гряды', 'line', { weapon: 'club', armor: 'hide', shield: 'round', training: 'trained', formation: 'shieldwall', banner: 'house', train: 'normal' }, ['horns'], 'стерегут девять камней')],
  'Таварвайт': [U('forestspears', 'Копейщики Лесного двора', 'line', { weapon: 'spear', armor: 'gambeson', shield: 'round', training: 'trained', formation: 'close', banner: 'house', train: 'normal' }, [], 'жалованье скрепляет кредитор')],
  'Когалым': [U('cartbows', 'Лучники Воза', 'archers', { weapon: 'shortbow', armor: 'gambeson', training: 'levy', formation: 'volley', banner: 'company', train: 'wagons' }, [], 'Право Копья: любой вправе взять оружие')]
}
for (const [k, list] of Object.entries(UNIQUE_LORA)) UNIQUE[k] = [...(UNIQUE[k] ?? []), ...list]

// ---------- имена командиров ----------
export const NAMES = {
  imperial: [['Ансельм', 'Бертольд', 'Конрад', 'Дитрих', 'Эберхард', 'Готфрид', 'Хайнрих', 'Людвиг', 'Отто', 'Рупрехт', 'Зигмунд', 'Вильгельм', 'Альбрехт', 'Ульрих', 'Маркус', 'Лотар', 'Гериберт', 'Фалько'], ['Штайн', 'Вальдек', 'Фернау', 'Кельбург', 'Остерхольц', 'Брандт', 'Хаген', 'Лихтенау', 'Мюллер', 'Шварц', 'Райнер', 'фон Тальберг', 'Аурих', 'Грауэр', 'Зоммер', 'Вебер']],
  nordic: [['Бьёрн', 'Эйрик', 'Торвальд', 'Ульф', 'Харальд', 'Сигурд', 'Кнут', 'Халльдор', 'Ингвар', 'Асгейр', 'Гуннар', 'Рагнар', 'Ивар', 'Торстейн', 'Сверре'], ['Железнобокий', 'сын Олава', 'Рыжий', 'Кривая Шея', 'Тихий', 'Медведь', 'сын Грима', 'Секира', 'Хромой', 'Седой', 'Морской Волк', 'сын Кетиля']],
  dwarven: [['Торгрим', 'Балин', 'Дурин', 'Гронд', 'Кхазрак', 'Ульдрих', 'Ортвин', 'Гилдартс', 'Бурин', 'Нурри', 'Фалин'], ['Железный', 'Каменнорукий', 'из Азгов', 'Молотобоец', 'Рудознатец', 'Глубинный', 'Щитоносец', 'Чёрная Борода']],
  romance: [['Лоренцо', 'Джакомо', 'Франческо', 'Бартоломео', 'Пьетро', 'Альвизе', 'Риккардо', 'Сандро', 'Марко', 'Козимо'], ['Орсолино', 'да Тореццо', 'Кастельмаре', 'Фальконьери', 'Сфорцони', 'Барбьери', 'Россеттини', 'делла Скала']],
  eleon: [['Кассиан', 'Рокруа', 'Мерен', 'Доннар', 'Элинор', 'Тьерри', 'Арно', 'Габриэль'], ['ван Рокруа', 'ван Доненвирен', 'Меренруа', 'де Хофдейк', 'Линден', 'Брайс']],
  elven: [['Эларион', 'Таэль', 'Сильвиен', 'Аэрин', 'Лоридан', 'Келебрин', 'Нимраэль', 'Иларион', 'Фаэлан'], ['из Дома Ивы', 'Тавэлин', 'Аурелан', 'Риорэн', 'Серебролистый', 'Звездоокий', 'из Корня']],
  eluin: [['Каидо', 'Тоомас', 'Ильмар', 'Арво', 'Яак', 'Рейн', 'Индрек', 'Ханнес'], ['из очага Антслы', 'сын Мярта', 'Огненный', 'Тулакрольский', 'Лесной']],
  church: [['Бенедикт', 'Игнаций', 'Северин', 'Клемент', 'Амброзий', 'Лука', 'Тадеуш'], ['брат Света', 'из Сантареи', 'Огненный', 'Смиренный', 'Святой Стражи']],
  kaltrans: [['Тархад', 'Корвин', 'Эрван', 'Марек', 'Доннел'], ['Тархад', 'Вактханский', 'Морской', 'Абордажник']],
  desert: [['Халид', 'Юсуф', 'Тарик', 'Саид', 'Амр', 'Насир', 'Идрис'], ['ибн Рашид', 'аль-Джаки', 'Звездочёт', 'из Офира', 'ибн Наср']],
  cin: [['Ли', 'Чжан', 'Вэй', 'Хань', 'Сюй', 'Лун'], ['Минь', 'Тао', 'Чэн', 'Фэн', 'Юэ', 'Шэн']],
  zlatay: [['Богдан', 'Остап', 'Тарас', 'Святослав', 'Мстислав', 'Ярема', 'Добрыня', 'Всеволод'], ['Сирко', 'Наливайко', 'Вольный', 'Хмельный', 'Остроглазый', 'Буревой']],
  orcish: [['Грук', 'Ургаш', 'Мордак', 'Зоргул', 'Хракк', 'Брогаш', 'Тугар'], ['Кровавый Клык', 'Сломанный Нос', 'Череполом', 'Волчий', 'Одноглазый', 'Железная Челюсть']],
  yut: [['Хидэо', 'Кэнсин', 'Масамунэ', 'Нобутада', 'Рё', 'Такэда'], ['Одзукава', 'Сэйдзи', 'Хаяси', 'Мори', 'Такэути']],
  dark: [['Мор', 'Велиар', 'Скорг', 'Нахт', 'Азраэль'], ['Чёрный', 'Пепельный', 'Безликий', 'из Пустоши']]
}
export const CMD_TRAITS = ['храбрец', 'осторожный', 'хитрец', 'любимец солдат', 'жестокий', 'пьяница', 'старый служака', 'молодой и горячий', 'книжник-стратег', 'трус', 'честолюбец', 'набожный', 'везучий', 'мститель', 'дипломат']

// названия частей
export const ORDINAL = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']
export const EPITHETS = ['Каменный', 'Пепельный', 'Северный', 'Южный', 'Морской', 'Лесной', 'Горный', 'Железный', 'Верный', 'Стойкий', 'Быстрый', 'Красный', 'Чёрный', 'Золотой', 'Старый', 'Новый', 'Пограничный', 'Речной', 'Святой', 'Волчий']

// народ своих родов войск (если задан — рота набирается из него, а не из области)
export const TEMPLATE_RACE = {
  chainspears: 'Цепной народ', fjalrangers: 'Фьяли', runeshields: 'Дварфы', gnomexbows: 'Гномы', blasters: 'Дварфы', steamram: 'Гномы',
  passguard: 'Дварфы', tunnelers: 'Дварфы', willowguard: 'Эльфы', rootbows: 'Эльфы', treeguards: 'Сильва', vineweavers: 'Сильва',
  guardians: 'Эльфы', bloodblades: 'Сумеречные эльфы', nightriders: 'Сумеречные эльфы', topknots: 'Момиты', greatwolves: 'Орки',
  gremlinfire: 'Гремлины', nargbows: 'Нарги', berserkers: 'Норды', broodhird: 'Норды', ulfhednar: 'Норды', spherekeepers: 'Элуины',
  trolls: 'Тролли', wolfriders: 'Орки', shieldwall: 'Дварфы', xbows_dw: 'Дварфы'
}

// ---------- утечки на войске (видит мастер): доля, кто наживается, через какие статьи ----------
export const GRAFT = {
  imperial: { rate: 0.11, who: 'полковые казначеи и подрядчики', through: 'кормовые и сукно' },
  orcish: { rate: 0.02, who: 'вожди, что придерживают долю добычи', through: 'кормовые' },
  nordic: { rate: 0.04, who: 'херсиры и их люди', through: 'кормовые' },
  elven: { rate: 0.05, who: 'родовые распорядители', through: 'снаряжение' },
  eluin: { rate: 0.05, who: 'родовые распорядители', through: 'снаряжение' },
  dark: { rate: 0.12, who: 'надсмотрщики и храмовые ключники', through: 'жалованье и припасы' },
  zlatay: { rate: 0.1, who: 'посадские откупщики', through: 'подряды и кормовые' },
  desert: { rate: 0.13, who: 'визири казны и караванные поставщики', through: 'кормовые и кони' }
}

// ---------- утечки на войске (видит мастер): по стране; кто наживается, через какие статьи, как это связано с властью ----------
export const GRAFT_STATE = {
  // ---- Лора ----
  'Империя': { rate: 0.22, who: 'интенданты Верховной ставки и генералитет', through: 'кормовые, сукно, «мёртвые души» в списках легионов', note: 'Армия — каста со своим судом: ревизоров туда пускают неохотно, а ревизия заденет фракции генералитета в Верховном совете.' },
  'Республика': { rate: 0.14, who: 'подрядчики и банкирские дома', through: 'подряды на снаряжение и подвоз', note: 'Поставщики сидят в тех же комиссиях Народного собрания, что принимают поставки.' },
  'Корона Аргус': { rate: 0.12, who: 'казначеи Совета Крови и сенатские откупщики', through: 'кормовые и жалованье горным ротам', note: 'Сенат раздаёт округа младшим родам — и подряды на замковые хоругви вместе с ними.' },
  'Креит': { rate: 0.06, who: 'дети ярла и их хирдманы', through: 'кормовые и добыча', note: 'Каждый наречённый ребёнок кормит свой хирд из общего котла — готовится к Жатве.' },
  'Земли Севера': { rate: 0.04, who: 'херсиры кланов', through: 'кормовые ледунга', note: 'Седые считают камни, а не мешки зерна.' },
  'Имперские Изгнанники': { rate: 0.16, who: 'генералы ставки', through: '«мёртвые души» — лишние сабли в списках', note: 'Голос генерала в Сабельной ставке равен числу его сабель: списки раздувают ради голосов, а не только ради жалованья.' },
  'Фарвольская лига': { rate: 0.09, who: 'Палата Печатей и горновые подрядчики', through: 'снаряжение и починка', note: 'Перепись Наковальни раз в семь лет пересчитывает и щиты дозора — между переписями их считают «на глаз».' },
  'Высокогорное Княжество': { rate: 0.08, who: 'дома с верхних уступов', through: 'подвоз по Великому Вороту', note: 'Подъём грузов Воротом идёт по высоте дома — нижние платят за всех.' },
  'Графство Штирия': { rate: 0.24, who: 'Немая палата и Ночной рынок', through: 'жалованье вольным ротам и «ночная подать»', note: 'Роты получают и от графа, и от Ночного рынка за то, чтобы «ничего не случилось».' },
  'Графство Мангениум': { rate: 0.06, who: 'писари Второй канцелярии', through: 'кормовые графской стражи', note: 'Опись Жанны держит подати в строгости — воруют по мелочи.' },
  'Республика Чеафарал': { rate: 0.13, who: 'Соляная гильдия и Счётный ряд', through: 'подряды на соль и кормовые вольных хоругвей', note: 'Пять мест в Совете Двадцати у Соли и пять у Счёта — они же и поставщики хоругвей.' },
  'Крайдонианская Лига': { rate: 0.1, who: 'Рейдовая страховая палата и капитаны вымпелов', through: 'припасы и починка', note: 'Пятьсот вымпелов голосуют на Рейде — капитану выгодно держать вымпел на плаву за счёт Адмиралтейства.' },
  'Княжества Гарефорда': { rate: 0.15, who: 'Цепная канцелярия и Пфандхаус Хельмбрехт', through: 'жалованье Кольцевого войска', note: 'Залог очереди закладывает и жалованье: войско платят в долг под Светоч.' },
  'Королевство Темерия': { rate: 0.07, who: 'хозяева Очагов', through: 'кормовые Дружины Порога', note: 'Дружина кормится у дверей Очагов — хозяева записывают больше, чем ставят на стол.' },
  'Протекторат Лирия': { rate: 0.05, who: 'Сотни изгнанников', through: 'снаряжение когорты', note: 'Имя на Стене дороже марок: Суд Чести вычёркивает за кражу у когорты.' },
  'Олекохт': { rate: 0.06, who: 'хранители сфер и труппы', through: 'кормовые отрядов Кайтеды', note: 'Повинность три зимы: зимние пайки делят Три труппы.' },
  'Уунааш': { rate: 0.12, who: 'владетели с приписанными дворами', through: 'кормовые ополчения', note: 'Владетель силён дымами: дворы в Книге Дымов числятся, а в ополчение не выходят.' },
  'Княжество Харнмарк': { rate: 0.11, who: 'Дома по Разрядной книге', through: 'жалованье полковым местам', note: 'Место в полку — по службе дедов: Дом получает жалованье за место, даже когда обижен и не служит.' },
  'Объединённые Берега Гренинсворда': { rate: 0.1, who: 'Хлебный ряд Саренто', through: 'кормовые общего флота', note: 'Каждый полис кормит Общий флот, пока держит Стяг, — и подсчитывает щедро.' },
  'Кулагон': { rate: 0.05, who: 'Бродовые Дома', through: 'кормовые Стражи Колец', note: 'Черепки вольных изгоняют за воровство — воруют осторожно.' },
  'Королевство Болетария': { rate: 0.14, who: 'Угольные ямы Хальвейнов и казначеи Инквизиции', through: 'снаряжение Ордена Грифона и уголь', note: 'Огненные статьи о Десятине суду не подсудны — по ним и списывают.' },
  'Империя Кагия': { rate: 0.2, who: 'Ценовая палата и Багряная гвардия', through: 'жалованье «на копьё»', note: 'Трон покупают по цене за копьё — гвардия держит в списках копья, которых нет, чтобы цена росла.' },
  'Республика Шеша': { rate: 0.13, who: 'канцлер-генерал и Совет полков', through: 'отработка долговых контрактов в полках', note: 'Должники «отрабатывают» в кондоттах — жалованье за них идёт кредиторам.' },
  'Королевство Редания': { rate: 0.08, who: 'Мостовые переправ', through: 'кормовые Речной стражи', note: 'Мостовое вето позволяет закрыть переправу — и подвоз вместе с ней.' },
  'Вуфинская Республика': { rate: 0.11, who: 'консулы гаваней', through: 'подвоз морем и кормовые', note: 'Без таможен с Республикой подряды гуляют по обе стороны границы.' },
  'Магнолия': { rate: 0.07, who: 'касты Чистых', through: 'снаряжение Тихих клинков' },
  'Павильон Грёз': { rate: 0.04, who: 'Нотный двор', through: 'жалованье Патруля границ', note: 'От двадцати слитков нужна подпись Ревизора — ворованное дробят под порог.' },
  'Когалым': { rate: 0.02, who: 'старосты Воза', through: 'кормовые училен', note: 'Бирки в Хранилище считают каждый мешок — коммуна почти не ворует.' },
  'Таварвайт': { rate: 0.15, who: 'кредиторы паёв: Дом Каяя, Харнмарк, Ценовая палата', through: 'жалованье стрелков', note: 'Заложенный венец: указ о жалованье скрепляет кредитор — и берёт долю.' },
  'Тоскана': { rate: 0.12, who: 'банковский совет и Дом Фальконьери', through: 'векселя на жалованье кондоттьерам', note: 'Закон о векселе ставит долг банку выше долга государству.' },
  'Кальтранская Республика': { rate: 0.1, who: 'капитаны рот и главы кланов', through: 'наём рот', note: 'Роты нанимаются только с согласия Совета кланов — а в Совете сидят те же капитаны.' },
  'Рейх': { rate: 0.03, who: 'писари Книги Сроков', through: 'общий котёл', note: 'Всё общее, охота каждый день — красть почти нечего.' },
  'Династия Креццака': { rate: 0.03, who: 'Медовый торг', through: 'кормовые Бортной дружины' },
  'Фейноко': { rate: 0.09, who: 'старейшины племён', through: 'Поход дани', note: 'Дань с похода делят до того, как она доходит до Гряды.' },
  'Семья Каяя': { rate: 0.05, who: 'конторы Каяя', through: 'жалованье Стражи Купола', note: 'Банк считает до медяка — утечки только в долях за картами в Ночь Карт.' },
  'Северная Башня': { rate: 0.03, who: 'Хранитель Ключа', through: 'снаряжение серых плащей' },
  'Обливиум Каэлорум': { rate: 0.03, who: 'келари капитула', through: 'кормовые стражи', note: 'Молчащие не торгуются — и не жалуются.' },
  'Братство Бездны': { rate: 0.05, who: 'Сухие братья', through: 'выкуп и припасы' },
  'Ла Роше': { rate: 0.09, who: 'держатели двух ключей: архиепископ Бувезеоны и Дом Каяя', through: 'дань за грамоту вольностей', note: 'Часть платы за стражу уходит в дань ключникам.' },
  'Архиепархия Луправена': { rate: 0.1, who: 'каноники святого совета', through: 'кормовые орденской стражи' },
  'Архиепархия Ошоморида': { rate: 0.1, who: 'каноники святого совета', through: 'кормовые орденской стражи' },
  'Архиепископия Окрупия': { rate: 0.1, who: 'каноники святого совета', through: 'кормовые орденской стражи' },
  'Архиепархия Бувезеона': { rate: 0.12, who: 'каноники и командор ордена', through: 'снаряжение орденской стражи' },
  // ---- другие континенты ----
  'Ноксворд': { rate: 0.16, who: 'интенданты и старые имперские семьи', through: 'кормовые и сукно' },
  'Пираты': { rate: 0.03, who: 'квартирмейстеры', through: 'припасы' },
  'Орден Порядка': { rate: 0.03, who: 'келари капитула', through: 'снаряжение' },
  'Церковь Тьмы': { rate: 0.15, who: 'храмовые ключники', through: 'жалованье и реагенты' }
}

/** стартовые отряды для стран, у которых в лоре нет войска, а по численности его не набралось */
export const EXTRA_FORCE = {
  'Архиепархия Луправена': [{ name: 'Стража святого совета', men: 700, kind: 'guard' }, { name: 'Орденская хоругвь Луправены', men: 500, kind: 'line' }],
  'Архиепархия Ошоморида': [{ name: 'Стража святого совета', men: 600, kind: 'guard' }, { name: 'Орденская хоругвь Ошомориды', men: 400, kind: 'line' }],
  'Архиепископия Окрупия': [{ name: 'Стража святого совета', men: 700, kind: 'guard' }, { name: 'Орденская хоругвь Окрупии', men: 600, kind: 'line' }],
  'Архиепархия Бувезеона': [{ name: 'Стража святого совета', men: 700, kind: 'guard' }, { name: 'Орденская хоругвь Бувезеоны', men: 600, kind: 'line' }],
  'Ла Роше': [{ name: 'Стража Лозы', men: 450, kind: 'guard' }, { name: 'Береговые сёстры', men: 300, kind: 'levy' }],
  'Обливиум Каэлорум': [{ name: 'Молчащая стража', men: 500, kind: 'guard' }],
  'Братство Бездны': [{ name: 'Стража Колодца', men: 350, kind: 'guard' }, { name: 'Ополчение деревень острова', men: 400, kind: 'levy' }]
}
