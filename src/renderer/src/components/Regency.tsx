// Смена власти, когда прежний правитель остался только по имени: он слева, погасший, новый справа, под ними печати указа.
import { useStore } from '../store'
import { resolve } from '../temporal'
import type { StateFields } from '../types'
import { assetUrl } from './ui'
import './regency.css'

export function Regency({ r, onOpen }: { r: NonNullable<StateFields['regency']>; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date)
  const face = (id: string, mark: string, cls: string) => {
    const e = world.entries.find((x) => x.id === id)
    if (!e) return null
    const f = resolve(e, date)
    return <button type="button" className={`rg-face ${cls}`} onClick={() => onOpen(id)}>{f.image && <img src={assetUrl(f.image)} alt="" />}<b>{f.name}</b><span>{mark}</span></button>
  }
  return (
    <section className="rg" aria-label={r.title}>
      {face(r.oldId, r.oldMark, 'old')}
      <div className="rg-mid">
        <h3>{r.title}</h3>
        <p>{r.text}</p>
        <div className="rg-seals">{r.seals.map((s) => <span key={s}><i aria-hidden="true" />{s}</span>)}</div>
        <small>Указ действует, только когда стоят обе печати.</small>
      </div>
      {face(r.newId, r.newMark, 'new')}
    </section>
  )
}
