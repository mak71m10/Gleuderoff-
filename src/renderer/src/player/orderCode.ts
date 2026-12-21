// Код приказа в сообщении ВК: GLP1. + base64url(JSON). Не шифр и не подпись — просто чтобы кавычки не ломались при пересылке.
export interface OrderPack { state: string; words: string; actions: Record<string, unknown>[] }

export function encodeOrder(p: OrderPack): string {
  let s = ''
  for (const b of new TextEncoder().encode(JSON.stringify(p))) s += String.fromCharCode(b)
  return 'GLP1.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeOrder(text: string): OrderPack | null {
  const m = text.match(/GLP1\.([A-Za-z0-9_-]+)/)
  if (!m) return null
  const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))
  const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))) as OrderPack
  if (typeof p?.state !== 'string' || !Array.isArray(p.actions)) throw new Error('код приказа повреждён')
  return p
}
