// Герой без страны на сайте мира: личная ссылка …/#g=КОД открывает тот же сайт с разделом «Мой герой» и меткой на карте.
// Данные собирает scripts/build-heroes.mjs, на сайте они лежат зашифрованными.
import { create } from 'zustand'

/** свой вид страницы у каждого героя; без него показывается старая книга */
export interface HeroLook { вид: 'книга' | 'кости' | 'чешуя' | 'зал' | 'хутор'; сцена?: string; печать?: string; цвета?: Record<string, string> }
export interface Hero {
  облик?: HeroLook
  имя: string; кто: string; страна: string; портрет: string; сейчас: string; место: { слова: string }
  анкета: [string, string][]; здоровье: string; кошель: string
  черты: [string, string, number, string][]; шкалы: [string, number, number, string][]
  козырь: [string, string]; сила: string; слабость: string; тайна: string; вещи: string[]
  люди: [string, string, string, string][]; летопись: [string, string][]
  хозяйство?: { слова: string; строки: [string, string][] }
  путь: { цель: string; шаги: [string, boolean][]; награда: string }
  /** он возглавляет фракцию внутри страны */
  фракция?: import('../domain').DomainPack
  карта?: { x: number; y: number; имя: string; город?: string; страна?: string }
}
export const useHero = create<{ hero: Hero | null; note: string; near: number }>(() => ({ hero: null, note: '', near: 0 }))
export const heroCode = (): string | undefined => /^#g=([\w-]+)$/.exec(location.hash)?.[1]

export async function loadHero(): Promise<boolean> {
  const code = heroCode()
  if (!code) return false
  try {
    const te = new TextEncoder(), raw = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits'])
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: te.encode('gleuderoff-geroy') }, raw, 384))
    const r = await fetch(`geroy/d/${[...b.slice(32)].map((x) => x.toString(16).padStart(2, '0')).join('')}.bin`, { cache: 'no-cache' })
    if (!r.ok) { useHero.setState({ note: 'Личная ссылка не подошла. Попросите у мастера новую.' }); return false }
    const d = new Uint8Array(await r.arrayBuffer()), key = await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['decrypt'])
    const z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12))
    useHero.setState({ note: '', hero: JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text()) })
    return true
  } catch {
    useHero.setState({ note: 'Герой не загрузился. Проверьте связь и обновите страницу.' })
    return false
  }
}
