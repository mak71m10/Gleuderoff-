// «О мире»: общеизвестное одним разделом — народы, вера, правители, летопись
import { useState } from 'react'
import { useStore } from '../store'
import { CodexView } from '../components/Codex'
import type { EntryKind } from '../types'
import { playerHome } from './full'
import './public-world.css'

const TABS: [EntryKind, string][] = [['people', 'Народы'], ['religion', 'Вера'], ['god', 'Боги'], ['event', 'Летопись'], ['character', 'Знаменитые люди']]

export function PublicWorld() {
  const select = useStore((s) => s.select)
  const [kind, setKind] = useState<EntryKind>('people')
  // у вошедшего игрока для людей есть свой раздел
  const tabs = playerHome() ? TABS.slice(0, 4) : TABS
  return (
    <div className="pub">
      <nav aria-label="О мире">{tabs.map(([k, name]) => <button key={k} aria-pressed={k === kind} onClick={() => { select(null); setKind(k) }}>{name}</button>)}</nav>
      <CodexView key={kind} kind={kind} />
    </div>
  )
}
