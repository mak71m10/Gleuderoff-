// Единый файл обновления: установка у игрока и у мастера, сборка у мастера на ПК
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { formatDate } from '../calendar'
import { PLAYER } from '../player/full'
import { openUpdate, type Meta } from '../update/file'
import { hasMasterCode, prepareMaster, type Prepared } from '../update/master'
import { installedMeta, kvGet, kvSet } from '../update/overlay'
import { Button, Section, TextField } from './ui'

const texts = import.meta.glob<string>('../articles/*.md', { query: '?raw', import: 'default' })
const when = (t: number): string => new Date(t).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
const why = (e: unknown): string => (e instanceof Error && /[А-Яа-я]/.test(e.message) ? e.message : 'Не удалось прочитать файл обновления.')

export function UpdateFile() {
  const world = useStore((s) => s.world!), saveState = useStore((s) => s.saveState), pick = useRef<HTMLInputElement>(null)
  const [now, setNow] = useState<Meta>(), [file, setFile] = useState<File>(), [ready, setReady] = useState<Prepared>(), [code, setCode] = useState(''), [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [title, setTitle] = useState('Обновление мира'), [note, setNote] = useState('')
  useEffect(() => { void (PLAYER ? installedMeta() : kvGet<Meta>('meta')).then(setNow).catch(() => {}) }, [])
  const run = async (say: string, fn: () => Promise<string | void>): Promise<void> => {
    setBusy(true); setMsg(say)
    try { setMsg((await fn()) ?? '') } catch (e) { setMsg(why(e)) } finally { setBusy(false) }
  }
  const read = (f: File, typed = ''): Promise<void> => run('Читаю файл…', async () => {
    setReady(undefined); setFile(f)
    if (PLAYER) {
      const u = await openUpdate(f)
      for (const p of ['open', 'dir']) await u.part(p)
      if (now && u.meta.built < now.built) return 'У вас уже стоит обновление новее этого.'
      await kvSet({ file: new Blob([f]) })
      location.reload(); return
    }
    if (!typed && !(await hasMasterCode())) { setAsk(true); return 'Введите код мастера: он открывает закрытую часть файла. Спросим один раз.' }
    setReady(await prepareMaster(f, world, typed)); setAsk(false)
  })
  const c = ready?.changes
  return (
    <Section title="Обновление мира" icon="scroll">
      <p>Один файл .glu подходит и мастеру, и игрокам: в нём новые персонажи, страны, статьи, портреты и ход времени. Само приложение переустанавливать не нужно.</p>
      {now && <p>Стоит: <b>{now.title}</b>, {when(now.built)}, в мире {formatDate(world.calendar, now.date)} {now.note}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="primary" icon="folder" disabled={busy || saveState === 'saving' || saveState === 'dirty'} onClick={() => pick.current?.click()}>Открыть файл обновления</Button>
        <input hidden ref={pick} type="file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f) }} />
      </div>
      {ask && file && <form onSubmit={(e) => { e.preventDefault(); void read(file, code) }} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input type="password" autoComplete="off" aria-label="Код мастера" placeholder="Код мастера" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn primary" disabled={busy || !code.trim()}>Открыть</button>
      </form>}
      {ready && c && <div>
        <p><b>{ready.meta.title}</b>, {when(ready.meta.built)}. {ready.meta.note}</p>
        <p>Новых записей: {c.added}, изменено: {c.changed}, убрано: {c.removed}, картинок: {ready.images}.{c.kept > 0 && ` Ваших правок оставлено поверх обновления: ${c.kept}.`}</p>
        <Button variant="primary" disabled={busy} onClick={() => run('Сохраняю…', async () => { await ready.apply(); location.reload() })}>Установить</Button>
        <p className="hint">Перед установкой прежний мир сохраняется копией{window.api.putImage ? ' в папке backups' : ''}.</p>
      </div>}
      {!PLAYER && window.api.buildUpdate && <details>
        <summary>Собрать файл для игроков</summary>
        <TextField label="Название" value={title} onChange={setTitle} />
        <TextField label="Что нового (увидят все)" value={note} onChange={setNote} />
        <Button disabled={busy || saveState !== 'saved'} onClick={() => run('Собираю, это займёт до минуты…', async () => {
          const articles = Object.fromEntries(await Promise.all(Object.entries(texts).map(async ([p, load]) => [p.split('/').pop()!.slice(0, -3), await load()])))
          return await window.api.buildUpdate!({ title, note, articles }) ?? 'Сборка отменена.'
        })}>Собрать</Button>
        <p className="hint">Понадобится файл с кодами стран. Тайны и чужие казна и войско закрыты шифром: игрок откроет только свою страну.</p>
      </details>}
      <div role="status">{msg}</div>
    </Section>
  )
}
