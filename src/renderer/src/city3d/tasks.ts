import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Дела жителей: что человек делает, чем и где. Движения рук и спины лежат в citizens.ts (animateFolk) */
export type Act = 'cry' | 'listen' | 'cheer' | 'sweep' | 'chop' | 'hammer' | 'dig' | 'wash' | 'fish' | 'read' | 'play' | 'dance' | 'sit' | 'eat' | 'saw' | 'carry' | 'sack' | 'yoke' | 'spar' | 'pray' | 'paint' | 'draw' | 'hoop'

export const TASKS: Record<Act, { name: string; say: string[] }> = {
  cry: { name: 'глашатай', say: ['Всё сказано. Кому мало, приходите завтра.', 'Голос садится. Мёду бы.'] },
  listen: { name: 'слушает глашатая', say: ['Тише, дай дослушать!', 'И что теперь будет?', 'Ну, началось…', 'Опять подати поднимут, помяни моё слово.'] },
  cheer: { name: 'слушает глашатая', say: ['Давно пора!', 'Верно говорит!', 'Слышали? Слышали?'] },
  sweep: { name: 'метёт двор', say: ['Метёшь, метёшь, а они ходят.', 'Ноги вытирай!', 'Осень придёт, вот тогда наметусь.'] },
  chop: { name: 'колет дрова', say: ['Берёза колется, вяз ругается.', 'До зимы бы успеть.', 'Отойди, щепкой заденет.'] },
  hammer: { name: 'куёт', say: ['Куй, пока горячо. Старая шутка, а верная.', 'Подкова за полмонеты, гвозди отдельно.', 'Не слышу! Громче!'] },
  dig: { name: 'копает грядку', say: ['Земля тут жирная, камней больше, чем земли.', 'Репа будет с голову.', 'Спина моя, спина…'] },
  wash: { name: 'стирает', say: ['Холодная вода, хоть плачь.', 'Чья это рубаха? Уже ничья.', 'Осторожно, мокро.'] },
  fish: { name: 'удит рыбу', say: ['Тс-с. Клюёт.', 'Вчера вот такая сорвалась.', 'Не шуми, рыба уйдёт.'] },
  read: { name: 'читает указы', say: ['Мелко пишут, нарочно.', 'Тут сказано «до заката». А если пасмурно?', 'Грамотный? Прочти мне вот эту строку.'] },
  play: { name: 'играет на лютне', say: ['Монетку музыканту!', 'Эту песню ещё дед мой пел.', 'Струна лопнула, а я и на трёх могу.'] },
  dance: { name: 'пляшет', say: ['Давай в круг!', 'Ноги сами идут!'] },
  sit: { name: 'отдыхает', say: ['Присядь, ноги не казённые.', 'Сижу, никого не трогаю.', 'Раньше тут липа росла.'] },
  eat: { name: 'обедает', say: ['Хлеб да лук, что ещё надо.', 'Приятного и тебе.'] },
  saw: { name: 'пилит доски', say: ['Семь раз отмерь… а я три.', 'Это будет лавка. Или гроб. Смотря кто заплатит.'] },
  carry: { name: 'несёт корзину', say: ['Дорогу, дорогу! Тяжело!', 'На рынок опаздываю.', 'Яйца тут, не толкай.'] },
  sack: { name: 'несёт мешок', say: ['Мука. Чихать не вздумай.', 'Ещё два таких, и домой.'] },
  yoke: { name: 'несёт воду', say: ['Расплещу, посторонись!', 'Третий раз к колодцу за утро.'] },
  spar: { name: 'упражняется', say: ['Щит выше!', 'Ещё раз. Медленнее, но злее.'] },
  pray: { name: 'молится', say: ['…', 'И за соседа тоже попрошу.'] },
  paint: { name: 'белит стену', say: ['Не прислоняйся!', 'К празднику велели белую.'] },
  draw: { name: 'набирает воду', say: ['Ведро с дыркой, быстрее пей.', 'Колодец глубокий, эхо доброе.'] },
  hoop: { name: 'играет', say: ['Догоняй!', 'Ты водишь!', 'Чур, я рыцарь!'] }
}

const paint = (g: T.BufferGeometry, hex: string): T.BufferGeometry => {
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new T.BufferAttribute(a, 3))
  return g.index ? g.toNonIndexed() : g
}
const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: string, rx = 0, rz = 0): T.BufferGeometry => paint(new T.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), hex)
const rod = (x: number, y: number, z: number, r0: number, r1: number, h: number, hex: string, rx = 0, rz = 0, n = 10): T.BufferGeometry => paint(new T.CylinderGeometry(r1, r0, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), hex)
const join = (...g: T.BufferGeometry[]): T.BufferGeometry => mergeGeometries(g)!
const WOOD = '#7a5636', DARK = '#4e3826', STEEL = '#aeb5ba', STRAW = '#c9a75c', WATER = '#5f8ea6', LINEN = '#e2d9c4', CLAY = '#a2603c'

/** Вещь в правой руке. Начало координат в кулаке, y вдоль древка */
const HELD: Partial<Record<Act, () => T.BufferGeometry>> = {
  cry: () => join(box(0, 0.02, 0.02, 0.24, 0.34, 0.006, '#e9dcb8'), rod(0, 0.2, 0.02, 0.014, 0.014, 0.3, WOOD, 0, Math.PI / 2), rod(0, -0.16, 0.02, 0.014, 0.014, 0.3, WOOD, 0, Math.PI / 2), box(0.05, -0.09, 0.026, 0.05, 0.05, 0.006, '#a02a22')),
  read: () => box(0, 0, 0, 0.001, 0.001, 0.001, WOOD),
  sweep: () => join(rod(0, -0.25, 0, 0.014, 0.014, 1.35, WOOD), rod(0, -1.02, 0, 0.1, 0.03, 0.34, STRAW)),
  chop: () => join(rod(0, 0.3, 0, 0.016, 0.018, 0.8, WOOD), box(0, 0.64, 0.07, 0.035, 0.14, 0.18, STEEL)),
  hammer: () => join(rod(0, 0.12, 0, 0.014, 0.014, 0.36, WOOD), box(0, 0.31, 0, 0.07, 0.08, 0.16, '#5b6066')),
  dig: () => join(rod(0, -0.25, 0, 0.016, 0.016, 1.1, WOOD), box(0, -0.9, 0, 0.17, 0.26, 0.016, STEEL)),
  wash: () => box(0, -0.06, 0.06, 0.2, 0.16, 0.05, LINEN),
  fish: () => join(rod(0, 0.9, 0, 0.012, 0.004, 2.1, '#8c6a3e'), rod(0, 1.32, 0.42, 0.0015, 0.0015, 1.5, '#ddd', -0.55, 0, 4)),
  play: () => join(rod(-0.12, 0.1, 0.1, 0.13, 0.15, 0.08, '#a8713c', Math.PI / 2), box(0.22, 0.2, 0.1, 0.5, 0.045, 0.03, DARK, 0, 0.3)),
  eat: () => rod(0, 0.05, 0.03, 0.045, 0.05, 0.09, WOOD),
  saw: () => join(box(0, 0, 0.32, 0.006, 0.12, 0.62, STEEL), box(0, 0.02, 0.0, 0.03, 0.12, 0.08, WOOD)),
  carry: () => join(paint(new T.CylinderGeometry(0.2, 0.15, 0.2, 14, 1, true).translate(0.2, 0.03, 0.14), '#a98246'), rod(0.2, 0.09, 0.14, 0.17, 0.17, 0.05, '#7f9a4a'), paint(new T.SphereGeometry(0.05, 8, 6).translate(0.14, 0.13, 0.18), '#b8432f'), paint(new T.SphereGeometry(0.05, 8, 6).translate(0.25, 0.13, 0.12), '#c98a2e'), paint(new T.TorusGeometry(0.2, 0.012, 6, 16).translate(0.2, 0.13, 0.14).rotateX(0), WOOD)),
  spar: () => join(rod(0, 0.36, 0, 0.02, 0.014, 0.75, '#b08a58'), box(0, 0.02, 0, 0.17, 0.03, 0.03, WOOD)),
  paint: () => join(rod(0, 0.18, 0, 0.012, 0.012, 0.42, WOOD), box(0, 0.42, 0, 0.14, 0.09, 0.05, '#efeadd')),
  draw: () => join(rod(0, -0.2, 0.02, 0.1, 0.13, 0.2, WOOD), rod(0, -0.105, 0.02, 0.12, 0.12, 0.01, WATER)),
  hoop: () => paint(new T.TorusGeometry(0.3, 0.014, 6, 24).rotateY(Math.PI / 2).translate(0, -0.12, 0.3), '#b58a50')
}
/** Вещь на спине или плечах */
const WORN: Partial<Record<Act, () => T.BufferGeometry>> = {
  sack: () => paint(new T.SphereGeometry(0.2, 14, 10).scale(1.25, 0.9, 0.95).translate(-0.02, 0.5, -0.19), '#b9a276'),
  yoke: () => join(rod(0, 0.52, -0.09, 0.02, 0.02, 1.3, WOOD, 0, Math.PI / 2), ...[-0.62, 0.62].flatMap((x) => [rod(x, 0.2, -0.09, 0.005, 0.005, 0.64, '#6a5a40', 0, 0, 4), rod(x, -0.2, -0.09, 0.11, 0.14, 0.24, WOOD), rod(x, -0.09, -0.09, 0.128, 0.128, 0.01, WATER)]))
}
/** Что стоит на земле у места работы; житель смотрит вдоль +z */
const PLACE: Partial<Record<Act, () => T.BufferGeometry>> = {
  chop: () => join(rod(0, 0.22, 0.72, 0.2, 0.19, 0.44, '#8a6844'), rod(0, 0.52, 0.72, 0.07, 0.07, 0.18, '#b28a5a'), ...[0, 1, 2, 3, 4, 5].map((i) => rod(-0.85 + (i % 3) * 0.16 + (i > 2 ? 0.08 : 0), 0.08 + (i > 2 ? 0.14 : 0), 0.6, 0.08, 0.08, 0.5, i % 2 ? '#a07a4e' : '#8c6840', Math.PI / 2))),
  hammer: () => join(rod(0, 0.26, 0.55, 0.19, 0.17, 0.52, DARK), box(0, 0.59, 0.55, 0.34, 0.14, 0.17, '#4d5257'), rod(0.25, 0.61, 0.55, 0.055, 0.004, 0.2, '#4d5257', 0, -Math.PI / 2), box(-0.05, 0.675, 0.55, 0.2, 0.02, 0.05, '#ff8b3a'), rod(0.85, 0.4, 0.5, 0.3, 0.36, 0.8, '#6f675e'), rod(0.85, 0.8, 0.5, 0.26, 0.26, 0.04, '#ff6a28')),
  dig: () => join(box(0, 0.05, 0.85, 1.7, 0.1, 1.1, '#54402c'), ...[-0.55, -0.18, 0.2, 0.58].map((x) => rod(x, 0.17, 1.1, 0.07, 0.01, 0.18, '#5f8a3a', 0, 0, 6))),
  wash: () => join(rod(0, 0.22, 0.6, 0.32, 0.38, 0.44, WOOD, 0, 0, 16), rod(0, 0.445, 0.6, 0.35, 0.35, 0.01, WATER, 0, 0, 16), rod(0.95, 0.6, 0.6, 0.03, 0.03, 1.2, WOOD), rod(-0.95, 0.6, 1.0, 0.03, 0.03, 1.2, WOOD), box(-0.3, 0.93, 0.87, 0.36, 0.42, 0.015, LINEN, 0, 0), box(0.3, 0.95, 0.73, 0.3, 0.38, 0.015, '#a9b8c4')),
  fish: () => rod(0.4, 0.12, 0.1, 0.1, 0.13, 0.24, WOOD),
  read: () => join(rod(-0.5, 0.95, 0.75, 0.04, 0.04, 1.9, DARK), rod(0.5, 0.95, 0.75, 0.04, 0.04, 1.9, DARK), box(0, 1.42, 0.75, 1.2, 0.8, 0.05, WOOD), box(0, 1.88, 0.72, 1.36, 0.06, 0.24, DARK), box(-0.3, 1.45, 0.715, 0.3, 0.42, 0.01, '#eadfbf', 0, 0.04), box(0.08, 1.5, 0.715, 0.26, 0.34, 0.01, '#e4d6b0', 0, -0.05), box(0.4, 1.38, 0.715, 0.24, 0.36, 0.01, '#efe6cc', 0, 0.02)),
  sit: () => join(box(0, 0.42, -0.02, 1.5, 0.06, 0.36, WOOD), box(-0.6, 0.2, -0.02, 0.08, 0.4, 0.3, DARK), box(0.6, 0.2, -0.02, 0.08, 0.4, 0.3, DARK)),
  saw: () => join(box(0, 0.72, 0.62, 1.5, 0.05, 0.26, '#b9935f'), ...[-0.5, 0.5].flatMap((x) => [box(x, 0.35, 0.62, 0.06, 0.78, 0.06, WOOD, 0.35), box(x, 0.35, 0.62, 0.06, 0.78, 0.06, WOOD, -0.35)])),
  draw: () => join(rod(0, 0.4, 0.95, 0.55, 0.55, 0.8, '#8f8a80', 0, 0, 18), rod(0, 0.81, 0.95, 0.42, 0.42, 0.02, '#1f2a30', 0, 0, 18), box(-0.5, 1.2, 0.95, 0.09, 1.7, 0.09, DARK), box(0.5, 1.2, 0.95, 0.09, 1.7, 0.09, DARK), rod(0, 1.75, 0.95, 0.06, 0.06, 1.05, WOOD, 0, Math.PI / 2), box(0, 2.2, 0.75, 1.4, 0.05, 0.62, '#8a4a34', -0.62), box(0, 2.2, 1.15, 1.4, 0.05, 0.62, '#8a4a34', 0.62)),
  pray: () => join(box(0, 0.35, 0.8, 0.4, 0.7, 0.3, '#a8a398'), box(0, 0.76, 0.8, 0.52, 0.1, 0.4, '#b8b3a8'), rod(-0.13, 0.87, 0.8, 0.02, 0.02, 0.12, '#f3ead0'), rod(0.13, 0.86, 0.8, 0.02, 0.02, 0.1, '#f3ead0')),
  play: () => rod(0.55, 0.05, 0.4, 0.17, 0.2, 0.07, CLAY)
}
PLACE.eat = PLACE.sit

const cacheOf = (src: Partial<Record<Act, () => T.BufferGeometry>>) => { const had = new Map<Act, T.BufferGeometry | null>(); return (a: Act): T.BufferGeometry | null => { if (!had.has(a)) had.set(a, src[a]?.() ?? null); return had.get(a)! } }
export const heldTool = cacheOf(HELD)
export const wornLoad = cacheOf(WORN)
export const placeProps = (a: Act): T.BufferGeometry | null => PLACE[a]?.() ?? null

/** Помост глашатая: настил на столбах, ступени сзади, полотнища цветов страны, колокол */
export function podium(c1: string, c2: string): T.BufferGeometry {
  const p: T.BufferGeometry[] = [], H = 0.95
  for (let i = 0; i < 7; i++) p.push(box(0, H - 0.03, -0.9 + i * 0.3, 2.7, 0.06, 0.285, i % 2 ? '#8b6540' : '#7d5a38'))
  for (const x of [-1.25, 1.25]) for (const z of [-0.95, 0.95]) p.push(box(x, H / 2 - 0.03, z, 0.14, H - 0.06, 0.14, DARK))
  // ткань по трём сторонам, складками
  const cloth = (x: number, z: number, w: number, ry: number): void => { const n = Math.round(w / 0.16); for (let i = 0; i < n; i++) p.push(paint(new T.BoxGeometry(w / n + 0.01, H - 0.2, 0.02).rotateY(i % 2 ? 0.35 : -0.35).translate(-w / 2 + (i + 0.5) * (w / n), H / 2 + 0.03, 0).rotateY(ry).translate(x, 0, z), Math.floor(i / 2) % 2 ? c1 : c2)) }
  cloth(0, 1.03, 2.6, 0); cloth(1.36, 0, 2.0, Math.PI / 2); cloth(-1.36, 0, 2.0, Math.PI / 2)
  p.push(box(0, H - 0.09, 1.05, 2.8, 0.07, 0.05, '#b8923f'))
  for (let i = 0; i < 4; i++) p.push(box(0.6, (H * (4 - i)) / 5 / 2, -1.22 - i * 0.3, 0.95, (H * (4 - i)) / 5, 0.3, i % 2 ? '#7a5636' : '#866140'))
  for (const x of [-1.2, 1.2]) p.push(rod(x, H + 1.35, -0.92, 0.045, 0.04, 2.7, DARK), paint(new T.SphereGeometry(0.07, 10, 8).translate(x, H + 2.75, -0.92), '#c9a24a'))
  p.push(rod(-0.0, H + 2.5, -0.92, 0.03, 0.03, 2.4, DARK, 0, Math.PI / 2))
  for (let i = 0; i < 6; i++) p.push(box(-0.62 + i * 0.14, H + 1.72 - (i === 0 || i === 5 ? 0 : 0.05), -0.9 + (i % 2 ? 0.015 : -0.015), 0.142, 1.5 - (i === 0 || i === 5 ? 0.1 : 0), 0.015, i === 0 || i === 5 ? c2 : c1))
  p.push(paint(new T.ConeGeometry(0.13, 0.2, 14, 1, true).translate(0.75, H + 2.2, -0.92), '#c9a24a'), rod(0.75, H + 2.38, -0.92, 0.01, 0.01, 0.2, DARK), paint(new T.SphereGeometry(0.03, 8, 6).translate(0.75, H + 2.09, -0.92), '#8a6a2a'))
  return join(...p)
}
export const PODIUM = { h: 0.95, foot: [0.6, -2.7], step: [0.6, -1.1], stand: [0, 0.55] } as const
