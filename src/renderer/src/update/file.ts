// Единый файл обновления .glu: один файл ставят и мастер, и игроки. Внутри готовый мир целиком, поэтому порядок файлов не важен:
// достаточно последнего. Устройство: 'GLU2' · длина заголовка (u32) · заголовок JSON · части подряд.
// Части: open — общий мир (gzip), dir — указатель кодов, c/<id> — закрытый блок страны (GCB1, код страны),
// master — полный мир мастера (GCB1, код мастера), articles — статьи, f/<путь> — новые картинки.
export const MASTER = 'мастер'
export interface Meta {
  format: 2
  title: string
  note: string
  /** app — собрал мастер в приложении (его мир главный), project — новое из проекта (правки мастера главнее) */
  made: 'app' | 'project'
  built: number
  version: number
  date: number
  parts: { name: string; size: number; sha: string }[]
  /** скачано по сети не всё: части, которые этому устройству не нужны (блоки чужих стран) */
  rest?: { name: string; size: number; sha: string }[]
}
export type Bytes = Uint8Array
const utf8 = new TextEncoder()
export const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
const sha = async (b: BufferSource): Promise<string> => hex(await crypto.subtle.digest('SHA-256', b))
const through = async (b: BlobPart, t: CompressionStream | DecompressionStream): Promise<Bytes> => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer())
export const gzip = (b: BlobPart): Promise<Bytes> => through(b, new CompressionStream('gzip'))
export const gunzip = (b: BlobPart): Promise<Bytes> => through(b, new DecompressionStream('gzip'))
export const fromJson = async <T>(b: BlobPart): Promise<T> => JSON.parse(new TextDecoder().decode(await gunzip(b)))
export const toJson = (v: unknown): Promise<Bytes> => gzip(JSON.stringify(v))
export const b64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s) }
export const unb64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

// ---------- шифр GCB1: тот же, что у сводок игрока ----------
export const codeKey = (code: string): Promise<CryptoKey> => crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits'])
export const derive = (key: CryptoKey, salt: BufferSource): Promise<ArrayBuffer> => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, key, 256)
const aes = (bits: ArrayBuffer, use: KeyUsage): Promise<CryptoKey> => crypto.subtle.importKey('raw', bits, 'AES-GCM', false, [use])
/** данные уже сжаты gzip */
export async function seal(id: string, data: Bytes, code: CryptoKey): Promise<Bytes> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode('GCB1:' + id) }, await aes(await derive(code, salt), 'encrypt'), data))
  const out = new Uint8Array(32 + body.length)
  out.set(utf8.encode('GCB1')); out.set(salt, 4); out.set(iv, 20); out.set(body, 32)
  return out
}
export async function unseal(id: string, bytes: Bytes, code: CryptoKey): Promise<Bytes> {
  if (bytes.length < 48 || new TextDecoder().decode(bytes.slice(0, 4)) !== 'GCB1') throw Error('Закрытая часть повреждена.')
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(20, 32), additionalData: utf8.encode('GCB1:' + id) }, await aes(await derive(code, bytes.slice(4, 20)), 'decrypt'), bytes.slice(32)))
}

// ---------- запись и чтение ----------
export async function pack(meta: Omit<Meta, 'format' | 'parts'>, parts: Map<string, Bytes>): Promise<Bytes> {
  const list = await Promise.all([...parts].map(async ([name, b]) => ({ name, size: b.length, sha: await sha(b) })))
  const head = utf8.encode(JSON.stringify({ format: 2, ...meta, parts: list }))
  const out = new Uint8Array(8 + head.length + list.reduce((s, p) => s + p.size, 0))
  out.set(utf8.encode('GLU2')); new DataView(out.buffer).setUint32(4, head.length); out.set(head, 8)
  let at = 8 + head.length
  for (const b of parts.values()) { out.set(b, at); at += b.length }
  return out
}

export const badPath = (p: string): boolean => !/^(portraits|assets|books|maps)\/[^\\:*?"<>|#]+\.(webp|png|jpe?g|gif|svg|json)$/i.test(p) || p.split('/').some((x) => !x || x === '.' || x === '..')

/** файл не читается в память целиком: части берутся срезами */
export async function openUpdate(file: Blob): Promise<{ meta: Meta; has: (name: string) => boolean; slice: (name: string) => Blob; part: (name: string) => Promise<Bytes> }> {
  const bad = (): never => { throw Error('Это не файл обновления Gleuderoff или он скачался не полностью.') }
  const start = await file.slice(0, 8).arrayBuffer()
  if (start.byteLength < 8 || new TextDecoder().decode(start.slice(0, 4)) !== 'GLU2') bad()
  const size = new DataView(start).getUint32(4)
  if (size > 4 << 20) bad()
  let meta!: Meta
  try { meta = JSON.parse(await file.slice(8, 8 + size).text()) } catch { bad() }
  if (meta.format !== 2 || !Array.isArray(meta.parts) || !['app', 'project'].includes(meta.made) || !Number.isFinite(meta.built)) bad()
  const at = new Map<string, { from: number; size: number; sha: string }>()
  let pos = 8 + size
  for (const p of meta.parts) {
    if (!Number.isSafeInteger(p.size) || p.size < 0 || at.has(p.name) || (p.name.startsWith('f/') && badPath(p.name.slice(2)))) bad()
    at.set(p.name, { from: pos, size: p.size, sha: p.sha }); pos += p.size
  }
  if (pos !== file.size || !at.has('open') || !at.has('dir')) bad()
  const slice = (name: string): Blob => { const p = at.get(name); if (!p) throw Error('В файле нет части ' + name); return file.slice(p.from, p.from + p.size) }
  return { meta, has: (n) => at.has(n), slice, part: async (n) => { const b = new Uint8Array(await slice(n).arrayBuffer()); if (await sha(b) !== at.get(n)!.sha) bad(); return b } }
}
