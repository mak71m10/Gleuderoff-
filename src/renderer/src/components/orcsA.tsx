import { useState, type ReactNode } from 'react'
import { TrialToggle } from './PowerFrame'
import './orcs-a.css'

/** Общее у пяти экранов орочьих кланов (Хай-рок, Рогтер-зок, Крел-уру, Дрофтарруг, Рифлердер): год, выбранное, «что если». */
export interface SheetRecord {
  year: number
  date: number
  ruler: string
  rulerId: string
  note: string
  trials?: { id: string; label: string; why: string }[]
}

export function useSheet<R extends SheetRecord>(records: R[], date: number) {
  const [index, setIndex] = useState(() => records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id)) as NonNullable<R['trials']>
  const change = (next: number): void => { setIndex(next); select(null); setOn([]) }
  const toggle = (id: string): void => setOn(on.includes(id) ? on.filter((x) => x !== id) : [...on, id])
  return { index, record, active, on, selected, select, change, toggle }
}

export function yearSlider<R extends SheetRecord>(records: R[], index: number, change: (n: number) => void, label = 'Год') {
  return { min: 0, max: records.length - 1, value: index, onChange: change, from: records[0].year, to: records.at(-1)?.year, now: `${records[index].year} г.`, label }
}

export function TrialButtons({ record, on, toggle }: { record: SheetRecord; on: string[]; toggle: (id: string) => void }): ReactNode {
  return record.trials?.map((t) => <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => toggle(t.id)} />)
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
