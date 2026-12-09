export const STATE = 'Кростфорд'
export const STYLE = 'jaka'

const towns = {
  2572: { houses: 155, fort: 'Имперская таможня Ротрита', souk: 'Сук рыбных рядов', shrine: 'Мечеть Ротрита' },
  2671: { houses: 125, fort: 'Имперская канцелярия Зонерау', souk: 'Крытый сук Зонерау', shrine: 'Мечеть у желобов' },
  2753: { houses: 140, fort: 'Имперская таможня Брукервальда', souk: 'Сук рыбных и пряных рядов', shrine: 'Мечеть Брукервальда' },
  2760: { houses: 145, fort: 'Казармы III легиона', souk: 'Караван-сарай Линбрука', shrine: 'Мечеть караванных ворот' },
  2775: { houses: 240, fort: 'Горный двор Эшфельда', souk: 'Сук медины Эшфельда', shrine: 'Мечеть Утонувших' },
  2809: { houses: 145, stretch: 2, fort: 'Имперская усадьба Фернау', souk: 'Сук у Эринской чаши', shrine: 'Мечеть Эринхайма' },
}

const castleNames = {
  2644: 'Комендатура Ройендорфа',
  2658: 'Комендатура Касенгарда',
  2667: 'Комендатура Марельрита',
  2692: 'Казармы Норельбергской когорты',
  2701: 'Комендатура Морельбурга',
  2732: 'Комендатура Ланденрита',
}

export function specFor(p, autoGrow) {
  const type = p.settlement.type
  const town = towns[p.id]
  const port = type === 'port'
  const castle = type === 'castle' && !town
  const shrine = type === 'temple'
  const fishing = type === 'fishing' || [2747, 2779].includes(p.id)
  const imperial = Boolean(town || castle)
  const walls = Number(imperial)
  const grow = {
    type: port ? 'port' : imperial ? 'road' : shrine ? 'shrine' : 'village',
    axis: autoGrow.axis,
    houses: town?.houses ?? (castle ? 64 : shrine ? 44 : fishing ? 36 : 42),
    roads: town || castle ? 3 : 2,
    stretch: town?.stretch ?? (port ? 1.65 : p.id === 2644 ? 2 : imperial ? 1.6 : 1.35),
    density: imperial ? 0.3 : 0.14,
    outside: town ? 0.16 : 0,
    fields: imperial ? 5 : fishing ? 0 : 4,
    walls,
    localWidth: imperial ? 3 : 2.8,
    roadClearance: 1.05,
    ...(imperial ? { paradeFort: true, citadelAngle: Math.PI, block: 25 } : { mainWidth: fishing ? 4.5 : 5 }),
    ...(!imperial && !shrine ? { layout: fishing ? 'fishing' : 'cluster' } : {}),
  }
  const landmarks = town ? [
    [town.fort, 'landmark', 'citadel', 'Корпус колониальной администрации у строевого плаца.'],
    [town.shrine, 'temple', 'temple', p.id === 2775
      ? 'Соборная мечеть Дома Тьмы. По пятницам здесь читают имена погибших в штольнях.'
      : 'Местная мечеть в старом квартале.'],
    [town.souk, 'landmark', 'gate', p.id === 2760
      ? 'Квадратный двор с колодцем и весами у тракта на Дахабид.'
      : 'Крытые торговые ряды старой медины.'],
  ] : castle ? [
    [castleNames[p.id], 'landmark', 'citadel', 'Имперский гарнизон над посадом.'],
    [p.id === 2667 ? 'Мечеть Марельрита' : 'Мечеть посада', 'temple', 'temple',
      p.id === 2667 ? 'На стене выведены имена тридцати наргов, погибших при затоплении 1003 года.' : 'Мечеть у дворов местных артелей.'],
  ] : shrine ? [
    ['Обитель Тирбурга', 'temple', 'temple', 'Белая часовня Дома Света, где хранят верёвки и свечи замерщиков.'],
  ] : fishing ? [
    ['Рыбачий навес', 'landmark', 'shore', 'Под навесом чинят сети. Отсюда спускаются к лодкам.'],
  ] : [
    ['Кяризный колодец', 'landmark', 'gate', 'У общего двора мираб распределяет воду между домами.'],
  ]
  if (imperial) landmarks.push(['Имперский плац', 'landmark', 'parade', 'Открытый строевой двор за воротами форта.'])

  return {
    grow, gen: { walls, citadel: Number(imperial || shrine), temple: Number(shrine), greens: !fishing, coast: Number(port || fishing) },
    citadelName: imperial ? 'Имперский форт и плац' : 'Обитель',
    districts: port ? ['Старая медина', '~Рыбный берег'] : imperial ? ['Старая медина', town ? 'Торговые ряды' : 'Ремесленный посад'] : [],
    landmarks,
    forest: 0.015,
    rocky: p.terrain === 4,
    roof: ['#c19a68', '#af8758', '#d2ad79', '#9d7957'],
    land: '#c4ac80',
    px: town ? 2 : 1,
  }
}
