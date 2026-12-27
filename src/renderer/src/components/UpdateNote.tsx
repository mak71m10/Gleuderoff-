// Плашка обновления: что пришло, сколько весит, как идёт загрузка. Появляется только когда есть о чём сказать.
import { useEffect, useState } from 'react'
import { PLAYER, SITE } from '../player/full'
import { useStore } from '../store'
import { RELEASES, download, useNet, watchUpdates } from '../update/net'
import { nativeShell } from '../update/shell'

const mb = (n: number): string => (n < 1048576 ? 'меньше 1 МБ' : Math.round(n / 1048576) + ' МБ')

export function UpdateNote() {
  const n = useNet(), saved = useStore((s) => s.saveState === 'saved'), [hidden, setHidden] = useState('')
  useEffect(watchUpdates, [])
  const key = n.step + n.title
  if (SITE || n.step === 'idle' || hidden === key) return null
  const open = async (): Promise<void> => { const s = nativeShell(); if (s) await s.restart(); else location.reload() }
  const part = n.bytes ? Math.min(100, Math.round(n.done / n.bytes * 100)) : 0
  return (
    <div className="update-note" role="status">
      <b>{n.step === 'ready' ? 'Обновление готово' : n.step === 'loading' ? 'Скачиваю обновление' : n.step === 'installer' ? n.title : 'Есть обновление'}</b>
      <p>{n.step === 'installer' ? 'Её нужно один раз скачать и поставить заново. ' + n.note : n.title + (n.note ? '. ' + n.note : '')}</p>
      {n.step === 'loading' && <div className="update-bar" role="progressbar" aria-valuenow={part} aria-valuemin={0} aria-valuemax={100}><i style={{ width: part + '%' }} /></div>}
      {n.error && <p className="update-error">{n.error}</p>}
      <div>
        {n.step === 'found' && <button type="button" className="btn btn-primary" onClick={() => void download()}>Скачать, {mb(n.bytes)}</button>}
        {n.step === 'ready' && <button type="button" className="btn btn-primary" disabled={!PLAYER && !saved} onClick={() => void open()}>Открыть новое</button>}
        {n.step === 'master' && <button type="button" className="btn btn-primary" onClick={() => useStore.getState().setView('settings')}>Посмотреть</button>}
        {n.step === 'installer' && <a className="btn btn-primary" href={RELEASES} target="_blank" rel="noreferrer">Открыть страницу</a>}
        {n.step !== 'loading' && <button type="button" className="btn" onClick={() => setHidden(key)}>Позже</button>}
      </div>
    </div>
  )
}
