import { useMemo } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'

/** Ряд лиц под экраном власти (волна А): портрет, имя и строка о человеке; нажатие открывает карточку. */
export function Faces({ list, onOpen }: { list: { id: string | null; name: string; sub?: string; note?: string; color?: string; on?: boolean; key?: string }[]; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  return (
    <div className="vf-list">
      {list.map((p, i) => {
        const src = p.id ? img.get(p.id) : undefined
        return (
          <button key={p.key ?? `${p.id ?? p.name}-${i}`} type="button" className={`vf ${p.on ? 'on' : ''}`} disabled={!p.id} style={p.color ? { borderLeftColor: p.color } : undefined} onClick={() => p.id && onOpen(p.id)}>
            <span className="vf-face">{src ? <img src={assetUrl(src)} alt="" /> : p.name.replace(/^[^A-Za-zА-ЯЁа-яё]+/, '').charAt(0)}</span>
            <span className="vf-text">
              <b>{p.name}</b>
              {p.sub && <small>{p.sub}</small>}
              {p.note && <small>{p.note}</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
