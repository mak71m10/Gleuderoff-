// Герои игроков без своей страны. Запись живёт в мире мастера (world.heroes), к игроку уходит только зашифрованной под его личный код.
// Вид записи тот же, что у файлов «люди» в закрытой базе вердиктов, поэтому их можно открывать прямо в приложении.
import type { WorldData } from './types'
import type { Hero } from './player/hero'

export interface HeroRecord extends Partial<Omit<Hero, 'место' | 'карта' | 'люди' | 'фракция'>> {
  id: string; имя: string; код?: string
  место: { провинция?: number; слова: string }
  люди?: string[][]
  /** id фракции, которую он возглавляет (world.domains) */
  фракция?: string
  /** заметки мастера: игроку не показываются */
  мастеру?: Record<string, string>
}
export const HERO = 'geroy-'
const EMPTY: Omit<Hero, 'имя' | 'место' | 'карта'> = { кто: '', страна: '', портрет: '', сейчас: '', анкета: [], здоровье: '', кошель: '', черты: [], шкалы: [], козырь: ['', ''], сила: '', слабость: '', тайна: '', вещи: [], люди: [], летопись: [], путь: { цель: '', шаги: [], награда: '' } }

/** страница игрока: без кода и заметок мастера, с точкой на карте */
export function heroPage(w: WorldData, r: HeroRecord): Hero {
  const { код: _, мастеру: __, id: ___, фракция: ____, ...h } = r
  const p = w.provinces?.find((x) => x.id === r.место.провинция) as unknown as { x: number; y: number; name: string; state?: string; cityMapId?: string; settlement?: { x: number; y: number } } | undefined
  return {
    ...EMPTY, ...h, люди: (r.люди ?? []) as Hero['люди'],
    страна: h.страна || w.states.find((s) => s.id === p?.state)?.base.name || '',
    карта: p ? { x: p.settlement?.x ?? p.x, y: p.settlement?.y ?? p.y, имя: p.name, город: p.cityMapId, страна: p.state } : undefined
  } as Hero
}
export const newCode = (): string => { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; while (s.length < 24) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < A.length * 8 && s.length < 24) s += A[b % A.length]; return s }
const LAT: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' }
export const heroId = (name: string, used: string[]): string => {
  const a = [...name.toLowerCase()].map((c) => LAT[c] ?? (/[a-z0-9]/.test(c) ? c : c === ' ' || c === '-' ? '-' : '')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'geroy'
  let id = a; for (let i = 2; used.includes(id); i++) id = `${a}-${i}`
  return id
}

// ---------- вставленная анкета ----------
const LABELS: [string, RegExp][] = [
  ['есть', /^персонаж уже есть/i], ['роль', /^роль/i], ['имя', /^(имя|как зовут)/i], ['народ', /^(раса|народ)/i], ['возраст', /^(пол|возраст)/i], ['где', /^(страна|город|место|откуда)/i],
  ['семья', /^(дом|семья|вера)\b|^(дом|семья|вера)[ ,:]/i], ['внешность', /^внешность/i], ['характер', /^характер/i], ['умеет', /^что умеет/i], ['плохо', /^что .{0,6}да[её]тся|^что плохо|^слабост/i], ['магия', /^магия/i],
  ['биография', /^биограф/i], ['цель', /^(чего .{0,8}хочет|цель)/i], ['люди', /^(друзья|связи)/i], ['арт', /^(арт|портрет|только для нового)/i], ['тайна', /^тайна/i], ['страх', /^(чего .{0,8}бо[ия]|страх)/i]
]
/** раскладывает текст анкеты по пунктам; номера и подсказки шаблона не важны */
export function readForm(text: string): Record<string, string> {
  const out: Record<string, string[]> = {}
  let key = ''
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const t = line.replace(/^[\s◆•*—–-]*(\d{1,2}\s*[.)])?\s*/, '').trim(), hit = LABELS.find(([k, re]) => re.test(t) && (/^\s*\d{1,2}\s*[.)]/.test(line) || t.indexOf(':') > 0 && t.indexOf(':') < 90) && !(k in out))
    if (hit) { key = hit[0]; out[key] = []; const v = t.includes(':') ? t.slice(t.indexOf(':') + 1).trim().replace(/^(две сильные стороны и две слабые|три-пять событий с годами)[.:]?\s*/i, '') : ''; if (v) out[key].push(v) }
    else if (/^\s*◆/.test(line)) key = ''
    else if (key && t && !/^\((основам|скопируйте)/i.test(t)) out[key].push(line.replace(/^[\s•*—–-]+/, '').trim())
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join('\n').trim()]).filter(([, v]) => v))
}
export const lines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean)
/** «Имя: кто это» → пара */
export const pair = (s: string): [string, string] => { const i = s.search(/[:—–]/); return i > 0 && i < 70 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : [s.trim(), ''] }
/** город или деревня, названная в тексте: берём самое длинное совпадение */
export function findPlace(w: WorldData, text: string): number | undefined {
  const t = text.toLowerCase().replace(/ё/g, 'е'), stem = (n: string): string => { const x = n.toLowerCase().replace(/ё/g, 'е'); return x.length > 5 ? x.replace(/[аеиоуыьйя]$/, '') : x }
  return (w.provinces ?? []).filter((p) => (p as { name?: string }).name && t.includes(stem((p as { name: string }).name))).sort((a, b) => (b as { name: string }).name.length - (a as { name: string }).name.length)[0]?.id
}
export function fromForm(w: WorldData, text: string): HeroRecord | null {
  const f = readForm(text)
  if (!f.имя) return null
  const rec: HeroRecord = {
    id: heroId(f.имя.split('\n')[0], (w.heroes ?? []).map((h) => h.id)), имя: f.имя.split('\n')[0].replace(/[.;,]$/, ''), кто: f.роль && !/^—/.test(f.роль) ? f.роль.split('\n').at(-1)!.slice(0, 90) : '',
    место: { провинция: findPlace(w, f.где ?? ''), слова: f.где ?? '' }, сейчас: '',
    анкета: ([['Народ', f.народ], ['Возраст', f.возраст], ['Дом и вера', f.семья], ['Магия', f.магия]] as [string, string | undefined][]).filter((x): x is [string, string] => !!x[1]).map(([a, b]) => [a, b.split('\n')[0].slice(0, 140)]),
    черты: lines(f.характер ?? '').flatMap((l) => l.includes(':') ? [l] : l.split(/[,;]/)).slice(0, 8).map((l) => { const [a, b] = pair(l); return [a, '', 0, b] }),
    сила: f.умеет ?? '', слабость: f.плохо ?? '', тайна: f.тайна ?? '',
    люди: lines(f.люди ?? '').map((l) => { const [a, b] = pair(l); return [a, b, ''] }),
    летопись: lines(f.биография ?? '').map((l) => { const m = /^(?:в )?(\d{3,4})\s*(?:г\.|год[ау]?)?[\s:.,—–-]*(.+)$/i.exec(l); return m ? [m[1], m[2]] : ['', l] }),
    путь: { цель: f.цель ?? '', шаги: [], награда: '' }, вещи: [], кошель: '', здоровье: 'Здоров'
  }
  const own = Object.fromEntries(Object.entries({ Внешность: f.внешность, Страх: f.страх }).filter((x): x is [string, string] => !!x[1]))
  if (Object.keys(own).length) rec.мастеру = own
  return rec
}
