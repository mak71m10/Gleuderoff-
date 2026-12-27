import { useEffect, useRef, useState } from 'react'
import type { CountryTree, Knowledge, Status } from '../techTree'
import { marks } from '../techTree'
import { mountTree } from './knowledgeScene'

interface Props {
  all: Knowledge[]
  shown: Knowledge[]
  tree: CountryTree
  other?: CountryTree
  buds: Set<string>
  open: (id: string) => void
}

export default function LiveTree({ all, shown, tree, other, buds, open }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof mountTree>>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (!host.current || !all.length) return
    try {
      const view = mountTree(host.current, all, tree, other, buds, open)
      scene.current = view
      fail(false)
      return () => { view.dispose(); scene.current = undefined }
    } catch (e) {
      console.warn('Не удалось открыть древо в 3D', e)
      fail(true)
    }
  }, [all, tree, other, buds, open])
  useEffect(() => { scene.current?.display(shown, '') }, [shown, all, tree, other, buds])
  return <>
    <div className="kt-stage">
      <div ref={host} className="kt-view" role="img" aria-label="Вращайте древо мышью или пальцем. Все знания доступны в книге ниже." />
      {failed ? <p className="kt-empty">3D недоступно. Выберите знание в книге ниже.</p> :
        <div className="kt-camera">
          <button onClick={() => scene.current?.zoom(.78)} aria-label="Приблизить">+</button>
          <button onClick={() => scene.current?.zoom(1.28)} aria-label="Отдалить">−</button>
          <button onClick={() => scene.current?.reset()} aria-label="Вернуть камеру">↺</button>
        </div>}
    </div>
    <div className="kt-legend">
      {(Object.keys(marks) as Status[]).filter(s => s !== 'не знают').map(s =>
        <span key={s} style={{ color: marks[s][0] }}>{s}</span>)}
      <span>Зелёный росток — можно изучить</span>
      {other && <span>Внешняя оболочка — другая страна</span>}
    </div>
  </>
}
