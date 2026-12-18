import type { Entry, Legislature, Place, Province, WorldState } from '../types'
import type { Snapshot } from './updates'
import { readBytes } from './updates'

export interface Domain {
  state: WorldState
  entries: Entry[]
  legislatures: Legislature[]
  places: Place[]
  provinces: Province[]
}

export interface Directory {
  salt: string
  ids: Record<string, string>
}

const utf8 = new TextEncoder()
const decode = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export function importCode(code: string) {
  return crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits'])
}

async function derive(key: CryptoKey, salt: Uint8Array) {
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, key, 256)
}

// Отдельная случайная соль на выпуск. Не перебираем все страны при каждом входе.
export async function locate(dir: Directory, code: CryptoKey) {
  const bits = await derive(code, decode(dir.salt))
  return dir.ids[btoa(String.fromCharCode(...new Uint8Array(bits)))]
}

export async function unlock(snapshot: Snapshot, id: string, code: CryptoKey): Promise<Domain> {
  const bytes = decode(snapshot.blocks[id])
  if (bytes.length < 48 || new TextDecoder().decode(bytes.slice(0, 4)) !== 'GCB1') throw Error('Неверный формат блока')
  const bits = await derive(code, bytes.slice(4, 20))
  const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['decrypt'])
  const compressed = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: bytes.slice(20, 32), additionalData: utf8.encode('GCB1:' + id)
  }, key, bytes.slice(32))
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const domain: Domain = JSON.parse(await (await readBytes(stream, 32 * 1024 * 1024)).text())
  if (domain.state.id !== id) throw Error('Блок другой страны')
  return domain
}
