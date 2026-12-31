// Журнал вердиктов: в мире проекта (он открыт всем) только общие строки, полный журнал — в закрытой базе вердиктов.
import { existsSync, readFileSync } from 'node:fs'

export const LOG = process.env.VPI_LOG ?? 'E:/gleuderoff-verdicts/журнал.json'

/** Строки мира, дополненные закрытыми полями (приказ, вердикт, ответ), если база под рукой */
export function fullLog(w) {
  const open = w.vpiLog ?? []
  if (!open.some((x) => x.closed) || !existsSync(LOG)) return open
  const by = new Map(JSON.parse(readFileSync(LOG, 'utf8')).map((x) => [x.id, x]))
  return open.map((x) => (x.closed ? { ...x, ...by.get(x.id) } : x))
}

/** Разделить журнал: [открытые строки для мира, полные записи для базы] */
export function splitLog(log) {
  const open = [], full = []
  for (const x of log ?? []) {
    if (x.closed) { open.push(x); continue }
    full.push(x)
    open.push({ id: x.id, date: x.date, at: x.at, state: x.state, ...(x.hero ? { hero: x.hero } : {}), title: 'Итог хода', public: x.public ?? '', closed: true })
  }
  return [open, full]
}
