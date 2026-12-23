// Статья о государстве в карточке страны: src/renderer/src/articles/<id>.md, портреты берутся из мира
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import { renderBody } from './prose'
import { overlayArticle } from '../update/overlay'
import './state-article.css'

const texts = import.meta.glob<string>('../articles/*.md', { query: '?raw', import: 'default' })
const pictures = import.meta.glob<string>('../articles/img/*.webp', { query: '?url', import: 'default', eager: true })
export const hasArticle = (id: string): boolean => `../articles/${id}.md` in texts || overlayArticle(id) != null

export function StateArticle({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const [text, setText] = useState('')
  useEffect(() => {
    let live = true
    setText('')
    const fresh = overlayArticle(id)
    ;(fresh != null ? Promise.resolve(fresh) : texts[`../articles/${id}.md`]?.())?.then((t) => live && setText(t.replace(/\r/g, '')))
    return () => { live = false }
  }, [id])
  const head = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (!head) return null
  const meta = (k: string): string => head[1].match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1] ?? ''
  // картинки стоят отдельными строками: режем по ним, остальное — обычная разметка мира
  const parts = text.slice(head[0].length).replace(/^>> ?/gm, '').split(/^(!\[[^\]]*\]\([^)]+\))$/m)
  return (
    <article className="sa">
      <h3>{meta('title')}</h3>
      {meta('subtitle') && <p className="sa-lead">{meta('subtitle')}</p>}
      {parts.map((p, i) => {
        const m = p.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
        if (!m) return p.trim() ? <div key={i} className="prose">{renderBody(p, world, onOpen)}</div> : null
        const who = m[2].startsWith('portrait:') ? m[2].slice(9) : ''
        const src = who ? assetUrl(world.entries.find((e) => e.id === who)?.base.image) : pictures[`../articles/${m[2]}`]
        if (!src) return null
        return <figure key={i} className={who ? 'sa-face' : 'sa-wide'}><img src={src} alt="" loading="lazy" decoding="async" /><figcaption>{who ? <button onClick={() => onOpen(who)}>{m[1]}</button> : m[1]}</figcaption></figure>
      })}
    </article>
  )
}
