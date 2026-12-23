import { Emblem } from './Herald'
import { useState } from 'react'
import './secret.css'

/** Общая часть экранов тайных земель (Гидра, Дресфент, Хамелига): внешняя личина и тайное устройство */
export interface FaceOffice {
  /** должность на виду */
  title: string
  who: string
  whoId?: string
  /** кто это на самом деле */
  real: string
  realId?: string
}
export interface FaceData {
  /** как земля выглядит снаружи */
  title: string
  text: string
  offices: FaceOffice[]
}

export type Mask = 'face' | 'secret'

export function MaskSwitch({ mask, onChange, secretLabel }: { mask: Mask; onChange: (m: Mask) => void; secretLabel: string }) {
  return (
    <div className="sl-mask" role="group" aria-label="Что показать">
      <button type="button" className={`vl2-btn${mask === 'face' ? ' on' : ''}`} aria-pressed={mask === 'face'} onClick={() => onChange('face')}>Личина: что видят снаружи</button>
      <button type="button" className={`vl2-btn${mask === 'secret' ? ' on' : ''}`} aria-pressed={mask === 'secret'} onClick={() => onChange('secret')}>{secretLabel}</button>
    </div>
  )
}

/** Личина: городок с должностями; нажатие на должность снимает маску */
export function FaceCard({ face, onOpen }: { face: FaceData; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState<number | null>(null)
  const picked = open === null ? null : face.offices[open]
  return (
    <div className="sl-face">
      <h4>{face.title}</h4>
      <p>{face.text}</p>
      <ul className="sl-offices">
        {face.offices.map((o, i) => (
          <li key={o.title}>
            <button type="button" className={`sl-office${open === i ? ' on' : ''}`} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <small>{o.title}</small>
              <b>{o.who}</b>
              <i aria-hidden="true">{open === i ? '◐' : '●'}</i>
            </button>
          </li>
        ))}
      </ul>
      {picked ? (
        <div className="sl-unmasked">
          <b>Под маской:</b> {picked.real}
          {picked.realId && <button type="button" className="vl2-btn" onClick={() => onOpen(picked.realId!)}>{picked.who} →</button>}
        </div>
      ) : (
        <p className="sl-hint"><Emblem name="hand" /> Нажмите на должность: кто на самом деле за ней стоит</p>
      )}
    </div>
  )
}
