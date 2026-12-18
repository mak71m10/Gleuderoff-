import { install, maxFile, readBytes, stamp, type Snapshot } from './updates'

export const pages = 'https://mak71m10.github.io/Gleuderoff-/player/'

async function download(name: string, limit: number) {
  const response = await fetch(pages + encodeURIComponent(name), {
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(60000)
  })
  if (!response.ok || !response.body) throw Error('Сводка на GitHub Pages недоступна. Можно открыть файл с устройства.')
  return readBytes(response.body, limit)
}

export async function fromPages(current?: Snapshot): Promise<Snapshot> {
  const index = JSON.parse(await (await download('latest.json', 512 * 1024)).text())
  const visited = new Set<string>()
  let next = current
  while (true) {
    const key = next && await stamp(next)
    if (next && key === index.latest) return next
    const name = key ? index.updates[key] : index.start
    if (!name) throw Error('Для этой версии нет продолжения. Нужен начальный файл .gup.')
    if (!/^(начало|сводка-[-\d]+)\.gup$/.test(name) || visited.has(name)) throw Error('Ошибка списка обновлений.')
    visited.add(name)
    next = await install(next, await download(name, maxFile))
    if (visited.size === 32) return next
  }
}

// Один объект в одной транзакции. Не записываем сводку в world.json или историю отмен редактора.
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('gleuderoff-player', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('world')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}

export async function localWorld(): Promise<Snapshot | undefined> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const req = db.transaction('world').objectStore('world').get('current')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    db.close()
  })
}

// Ключ хранится как неэкспортируемый CryptoKey. Открытые данные страны остаются в памяти.
interface Access { id: string; key: CryptoKey }
export async function access(change?: Access | null) {
  const db = await database()
  return new Promise<Access | undefined>((resolve, reject) => {
    const tx = db.transaction('world', change === undefined ? 'readonly' : 'readwrite')
    const store = tx.objectStore('world')
    if (change) store.put(change, 'access')
    if (change === null) store.delete('access')
    const result = store.get('access')
    tx.oncomplete = () => resolve(result.result)
    tx.onabort = () => reject(tx.error)
    db.close()
  })
}

export async function saveWorld(previous: Snapshot | undefined, next: Snapshot) {
  const expected = previous && await stamp(previous)
  const target = await stamp(next)
  const db = await database()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('world', 'readwrite')
    const store = tx.objectStore('world')
    const version = store.get('version')
    version.onsuccess = () => {
      if (version.result !== expected) {
        tx.abort()
        reject(Error('Мир уже обновили в другом окне. Откройте настройки заново.'))
        return
      }
      store.put(next, 'current')
      store.put(target, 'version')
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(Error('Не удалось сохранить сводку. Проверьте свободное место.'))
    db.close()
  })
}
