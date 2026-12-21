// Приказ игрока мастеру: игрок собирает решения в приложении, копирует одним текстом и отправляет мастеру.
// В конце текста — код с действиями ВПИ; мастер читает его командой `node scripts/vpi.mjs приказ <файл>`.
import { useSyncExternalStore } from 'react'
import { PLAYER, playerHome } from './full'
import { encodeOrder } from './orderCode'

export interface PlayerOrder { id: string; text: string; actions: Record<string, unknown>[] }

let list: PlayerOrder[] | null = null
const subs = new Set<() => void>()
const key = (): string => 'gl-orders-' + playerHome()
const read = (): PlayerOrder[] => {
  if (!list) { try { list = JSON.parse(localStorage.getItem(key()) ?? '[]') as PlayerOrder[] } catch { list = [] } }
  return list
}
const write = (next: PlayerOrder[]): void => {
  list = next
  try { localStorage.setItem(key(), JSON.stringify(next)) } catch { /* без памяти устройства приказ живёт до закрытия */ }
  subs.forEach((f) => f())
}
const sub = (f: () => void): (() => void) => { subs.add(f); return () => subs.delete(f) }

export const usePlayerOrders = (): PlayerOrder[] => useSyncExternalStore(sub, read)
/** same — ключ замены: новый приказ о том же уставе или той же подати заменяет прежний */
export const addOrder = (text: string, actions: Record<string, unknown>[], same?: string): void =>
  write([...read().filter((o) => !same || o.id !== same), { id: same ?? 'p' + Date.now().toString(36), text, actions }])
export const removeOrder = (id: string): void => write(read().filter((o) => o.id !== id))
export const clearOrders = (): void => write([])
/** своя ли это страна в приложении игрока: тут он готовит приказы вместо правки мира */
export const canOrder = (stateId: string): boolean => PLAYER && playerHome() === stateId

export function orderMessage(state: string, date: string, orders: PlayerOrder[], words: string): string {
  const lines = orders.map((o, i) => `${i + 1}. ${o.text}`)
  return [`Приказ: ${state}, ${date}`, ...lines, words.trim() && `\n${words.trim()}`, orders.length ? `\nКод для мастера: ${encodeOrder({ state, words: words.trim(), actions: orders.flatMap((o) => o.actions) })}` : '']
    .filter(Boolean).join('\n')
}
