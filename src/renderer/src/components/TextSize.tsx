import { useState } from 'react'

// Размер текста во всех карточках, залах и книгах; карта и меню остаются прежними. Запоминается на устройстве.
const KEY = 'gleuderoff-text-size'
const SIZES = [
  { k: 1, name: 'обычный' },
  { k: 1.15, name: 'крупный' },
  { k: 1.3, name: 'очень крупный' },
  { k: 1.5, name: 'огромный' }
]
const read = (): number => {
  try { const i = Number(localStorage.getItem(KEY)); return SIZES[i] ? i : 0 } catch { return 0 }
}
const apply = (i: number): void => document.documentElement.style.setProperty('--text-zoom', String(SIZES[i].k))
apply(read())

export function TextSizeButton() {
  const [i, setI] = useState(read)
  const next = (): void => {
    const n = (i + 1) % SIZES.length
    apply(n)
    setI(n)
    try { localStorage.setItem(KEY, String(n)) } catch { /* размер продержится до закрытия */ }
  }
  return (
    <button type="button" className="text-size" onClick={next} title="Нажимайте, чтобы сменить размер текста" aria-label={`Размер текста: ${SIZES[i].name}`}>
      <b aria-hidden="true">Аа</b>
      <span>Текст: {SIZES[i].name}</span>
    </button>
  )
}
