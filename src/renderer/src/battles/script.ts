import type { Battle } from './catalog'

export const duration = 32
/** Цвета сторон на поле. Похожие разводим: вторая сторона надевает второй цвет герба */
export function tints(b: Battle): [string, string] {
  const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0)
  const far = (x: string, y: string): number => { const p = rgb(x), q = rgb(y); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
  const [p, q] = b.sides, a = p.color
  return [a, [q.color, ...(q.heraldry?.colors.slice(1) ?? []), '#d9cba2', '#2f5d7c'].find((c) => /^#[0-9a-f]{6}$/i.test(c) && far(a, c) > 125) ?? q.color]
}
export const clamp = (t: number) => Math.min(1, Math.max(0, t))
export const noise = (n: number) => {
  const x = Math.sin(n * 78.233 + 2.71) * 43758.5453
  return x - Math.floor(x)
}
function progress(t: number, a: number, b: number) {
  const u = clamp((t-a)/(b-a))
  return u*u*(3-2*u)
}
export const stageAt = (t: number) => Math.min(3, Math.floor(clamp(t) * 4))
export const town = (b: Battle) => ['city','execution','strike','gathering'].includes(b.kind)
export function water(b: Battle, x: number, z: number) {
  if (b.kind === 'sea') return true
  if (b.kind === 'ford') return Math.abs(x) < 6
  return b.coast ? z < -23 : b.river && z < -23 && z > -29
}

export type Unit = {
  x: number; z: number; dir: number; side: number; index: number
  down: number; stride: number; swing: number; civilian: boolean; standard: boolean; mounted: boolean
  file: number; row: number
}
/** Сколько человек встаёт в ряд и сколько рядов у каждой стороны: узкая улица вытягивает строй */
export type Order = { ranks: number; files: [number, number] }
export type Frame = {
  units: Unit[]; shots: { x:number; z:number; dir:number; side:number; flight:number; range:number }[]
  time:number; breach:number; fire:number; stage:number
}

// Координаты в метрах относительно центра. Время нормировано, перемотка не требует истории кадров.
export function frame(b: Battle, time: number, mobile = false, order?: Order): Frame {
  const t = clamp(time)
  const { kind } = b
  const siege = kind === 'siege', sea = kind === 'sea', ford = kind === 'ford'
  const city = kind === 'city', ambush = kind === 'ambush', duel = kind === 'duel'
  const quiet = town(b) && !city || siege && b.peaceful
  const ranks = order?.ranks ?? (mobile ? 14 : 28)
  const units: Unit[] = [], shots: Frame['shots'] = []
  const breach = siege && !b.peaceful ? progress(t,.5,.65) : 0
  for (let side=0; side<2; side++) {
    const files = order?.files[side] ?? (mobile ? 3 : 6)
    const count = sea ? b.ships?.[side] ?? 5 : duel ? 1 : files*ranks
    const sign = side ? -1 : 1
    const retreat = side === b.retreat || /ничья/i.test(b.outcome)
    for (let i=0; i<count; i++) {
      const index = i + side*400
      const rand = noise(index+1), file = Math.floor(i/ranks)
      const row = i%ranks - (ranks-1)/2
      const bridge = b.id==='lore-battle-crown-bridge'
      const civilian = town(b) && (side === 1 && (!bridge || file>0) || kind === 'strike' || kind === 'gathering')
      const standard = !town(b) && !duel && file === 1 && Math.abs(Math.abs(row) - Math.round(ranks*.27) - .5*((ranks+1)%2)) < .1
      const reserve = ford && !side && row < -ranks*.26
      const mounted = b.id === 'lore-battle-talfields' && !side && Math.abs(row)<3 && file < 3
      // Положение павшего фиксируется в момент падения, включая угол разворота.
      const canFall = !quiet && !sea && !standard && !reserve && !mounted && (!city || side && row < 0)
      const fall = canFall && (duel ? retreat : rand < (retreat ? .32 : .13)) ?
        .53 + noise(index+331)*.2 : 2
      const at = Math.min(t,fall)
      const down = progress(t,fall,fall+.035)
      const advance = progress(at,.075+Math.min(file,8)*.011,.52)
      const depart = progress(at,.71+rand*.08,1)
      const scatter = progress(at,.42,.8)
      const depth = file * (mobile && !order ? 2.65 : 1.85)
      let dir = sign
      let z = row * (mobile && !order ? 2.15 : 1.21) + Math.sign(row)*.65
      let x = -sign * (depth + 21 - advance*20 + (retreat ? depart*25 : -depart*8))
      if (retreat && at>.73) dir = -sign
      if (sea) {
        z = (i-2)*8.4 + Math.sin(at*10+i)*.9
        x = -sign*(26+rand*5-advance*20 + depart*(retreat ? 14 : -4))
        if(b.ships) {
          const line=Math.floor(i/6)
          x=-sign*(18+line*4.85+rand*.61-advance*14+depart*(retreat?12:-4))
          z=((i%6)-2.5)*6.15+Math.sin(at*10+i)*.75
        }
      } else if (quiet && !siege) {
        const disperse = progress(at,.7+rand*.1,1)
        const crowd = civilian ? 1 : .35
        z = z*.78 + (noise(index+32)-.5)*crowd*5
        x = -sign*(depth+16-advance*11+disperse*(side ? 15 : 10)+crowd*(rand*9-3))
        if(kind==='strike') {
          x += sign*advance*3
          z += Math.sin(rand*12 + at*21)*.65
        }
        if (at>.76) dir = -sign
      } else if (city) {
        z *= .77
        const flee=progress(at,.29+rand*.34,.77+rand*.23)
        if(civilian) {
          z+= (noise(index+5)-.5)*(3+flee*4)
          x = 1+depth+(rand-.5)*6+flee*(16+noise(index+16)*11)
        } else x = side ? 18-advance*17 : -depth-24+advance*22+depart*(bridge?1:6)
        dir = civilian ? 1 : sign
      } else if (siege) {
        const gate = Math.abs(z)<7
        const enter = gate && (!b.peaceful || b.id==='lore-battle-castersfeld') ? progress(at,.61,.94) : 0
        x = side ? 9 + depth + enter*18 : -21 - depth + advance*(b.peaceful ? 19 : 24) + enter*12
        if (side && enter>0) dir = 1
      } else if (ambush) {
        if (side) {
          x = row*1.26
          z = (i%2 ? 1 : -1)*(17 + depth*.42 - progress(at,.36,.68)*13)
          dir = x>0 ? -1 : 1
        } else {
          x = -27 + (row+ranks/2)*.88 + advance*15 - depart*18
          z = (file-files/2)*1.6
        }
      } else if (ford) {
        if (reserve) {
          x = -21-depth + progress(at,.35,.76)*35 - depart*7
          z = -17+file*1.35 + row*.22 + progress(at,.68,.94)*9
          if (at>.76) dir=-1
        } else {
          z *= .65
          x += advance*4
        }
      } else if (mounted) {
        x = -19 - depth + progress(at,.59,.9)*28
      } else if (b.id === 'lore-battle-talfields') {
        x -= progress(at,.5,.72)*5
      }
      if (!sea && !duel) {
        x += (rand-.5)*(.4 + scatter*(civilian ? 3 : 1.35))
        z += (noise(index+74)-.5)*(.42 + scatter*1.7)
      }
      const fight = !quiet && !sea && !civilian && at>.46 && at<.77 && (!siege || Math.abs(z)<7)
      const moving = at>.08 && (at<.53 || at>.72 || civilian || mounted)
      units.push({x,z,side,dir,index,file,row,down,standard,civilian,mounted,
        stride: moving ? Math.sin(at*263+rand*6)*(1-down) : 0,
        swing: fight ? Math.sin(at*171+rand*5)*(1-down) : 0})
      if (!quiet && !city && !ambush && !duel && (sea ? !b.ships || i<6 : file===0 && i%3===0)) {
        const flight = (t-.29-rand*.045) / (sea ? .31 : .135)
        if (flight>=0 && flight<1) shots.push({x,z,dir,side,flight,range:sea ? 22 : siege ? 14 : 11})
      }
    }
  }
  // поединок смотрят обе стороны, кругом
  if (duel) for (let i = 0; i < (mobile ? 26 : 54); i++) {
    const a = (i / (mobile ? 26 : 54)) * Math.PI * 2, r = 9 + noise(i + 60) * 2.4, side = Math.cos(a) > 0 ? 1 : 0
    units.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, dir: side ? -1 : 1, side, index: 200 + i + side * 400, file: 9, row: 0, down: 0, standard: false, civilian: i % 3 > 0, mounted: false, stride: 0, swing: 0 })
  }
  return { units, shots, stage:stageAt(t), time:t, breach, fire:b.fire ? progress(t,.32,.61) : 0 }
}

export function viewWidth(f:Frame, mobile:boolean) {
  let extent=0
  for(const u of f.units) extent=Math.max(extent,Math.abs(u.x))
  return Math.max(mobile ? 48:68,extent*2+14)
}

export function opening(b:Battle,f:Frame) {
  return b.id==='lore-battle-castersfeld' ? progress(f.time,.51,.65) : f.breach
}
