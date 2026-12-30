// Герой игрока без своей страны: вставить анкету, поправить поля, выдать личный код. Открывается со страницы «Персонажи».
import { useMemo, useState } from 'react'
import { fromForm, heroId, lines, newCode, pair, type HeroRecord } from '../heroes'
import { useStore } from '../store'
import { Button, Modal, RefField, TextField } from './ui'

const GAME = 'https://mak71m10.github.io/Gleuderoff-/igra/#k='
const blank = (): HeroRecord => ({ id: '', имя: '', место: { слова: '' }, здоровье: 'Здоров' })
const pick = (f: File): Promise<string> => new Promise((ok, no) => { // портрет хранится прямо в записи, уменьшенным
  const img = new Image(), url = URL.createObjectURL(f)
  img.onload = () => { const k = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/webp', 0.86)) }
  img.onerror = () => { URL.revokeObjectURL(url); no(Error('Картинка не открылась')) }
  img.src = url
})

/** список строк как обычный текст: одна строка, одна запись */
function List({ label, hint, value, onChange }: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(() => value.join('\n'))
  return <TextField label={label} multiline rows={3} value={text} placeholder={hint} onChange={(t) => { setText(t); onChange(lines(t)) }} />
}
const joined = (a = '', b = ''): string => (b ? `${a}: ${b}` : a)

export function HeroMaker({ onClose }: { onClose: () => void }) {
  const world = useStore((s) => s.world!), mutate = useStore((s) => s.mutate), heroes = world.heroes ?? []
  const [h, setH] = useState<HeroRecord | null>(null), [text, setText] = useState(''), [msg, setMsg] = useState(''), [version, setVersion] = useState(0), [saved, setSaved] = useState<HeroRecord | null>(null)
  const places = useMemo(() => (world.provinces ?? []).map((p) => ({ id: p.id, name: (p as { name?: string }).name ?? '', state: world.states.find((s) => s.id === (p as { state?: string }).state)?.base.name ?? '' })).filter((p) => p.name).sort((a, b) => a.name.localeCompare(b.name)), [world.provinces, world.states])
  const label = (id?: number): string => { const p = places.find((x) => x.id === id); return p ? `${p.name}, ${p.state || 'ничья земля'}` : '' }
  const [town, setTown] = useState('')
  const start = (r: HeroRecord): void => { setH(structuredClone(r)); setTown(label(r.место.провинция)); setVersion((v) => v + 1); setMsg(''); setSaved(null) }
  const set = (p: Partial<HeroRecord>): void => setH((x) => ({ ...x!, ...p }))
  const read = (): void => { const r = fromForm(world, text); if (r) start(r); else setMsg('Не нашёл в тексте имени. Нужна строка «Имя: …».') }
  const file = async (f: File): Promise<void> => { try { const r = JSON.parse(await f.text()) as HeroRecord; if (!r.имя || !r.место) throw 0; if (r.портрет && !r.портрет.startsWith('data:')) { delete r.портрет; setMsg('Портрет добавьте отдельно: в файле только его имя.') } start({ ...r, id: r.id || heroId(r.имя, heroes.map((q) => q.id)) }) } catch { setMsg('Это не файл героя.') } }
  const save = (): void => {
    if (!h?.имя.trim()) return setMsg('Впишите имя.')
    if (h.место.провинция == null) return setMsg('Выберите город или деревню из списка: по ней герой встанет на карту.')
    const r = { ...h, имя: h.имя.trim(), id: h.id || heroId(h.имя, heroes.map((q) => q.id)), код: h.код ?? newCode() }
    mutate((w) => { const l = (w.heroes ??= []), i = l.findIndex((q) => q.id === r.id); if (i < 0) l.push(r); else l[i] = r })
    setSaved(r); setH(null); setMsg('')
  }
  const copy = (t: string): void => { void navigator.clipboard.writeText(t).then(() => setMsg('Скопировано.')).catch(() => setMsg(t)) }
  const invite = (r: HeroRecord): string => `Твой герой: ${r.имя}\nЛичный код: ${r.код}\nВ приложении нажми «Ввести код». Сеть должна быть включена.\nЕсли приложения нет, игра в браузере: ${GAME}${r.код}`
  return (
    <Modal onClose={onClose} wide>
      <div className="hero-maker">
        <h2>Герой игрока</h2>
        {!h && <>
          <p>Для тех, кто играет не за страну. Вставьте анкету целиком: приложение само разложит её по полям.</p>
          <textarea aria-label="Анкета" rows={8} value={text} placeholder="Имя и прозвище: …" onChange={(e) => setText(e.target.value)} />
          <div className="row">
            <Button variant="primary" disabled={!text.trim()} onClick={read}>Разобрать анкету</Button>
            <Button onClick={() => start(blank())}>Заполнить самому</Button>
            <label className="btn">Открыть файл героя<input hidden type="file" accept=".json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void file(f) }} /></label>
          </div>
          {saved && <div className="hero-ready"><b>Герой «{saved.имя}» теперь в мире.</b><p>Игрок увидит героя, когда вы нажмёте «Отправить всем» в настройках.</p><Button variant="primary" onClick={() => copy(invite(saved))}>Скопировать приглашение</Button></div>}
          {heroes.length > 0 && <ul className="hero-list">{heroes.map((r) => <li key={r.id}>{r.портрет && <img src={r.портрет} alt="" />}<div><b>{r.имя}</b><span>{label(r.место.провинция)}</span></div><Button onClick={() => start(r)}>Изменить</Button><Button onClick={() => copy(invite(r))}>Приглашение</Button><Button variant="danger" onClick={() => { if (confirm(`Убрать героя «${r.имя}»? Его код перестанет работать.`)) mutate((w) => { w.heroes = w.heroes?.filter((q) => q.id !== r.id) }) }}>Убрать</Button></li>)}</ul>}
        </>}
        {h && <div key={version} className="hero-form">
          <div className="hero-face"><label>{h.портрет ? <img src={h.портрет} alt="Портрет" /> : <span>Добавить портрет</span>}<input hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f).then((d) => set({ портрет: d })).catch((x: Error) => setMsg(x.message)) }} /></label></div>
          <div>
            <TextField label="Имя и прозвище" value={h.имя} onChange={(v) => set({ имя: v })} />
            <TextField label="Кто он сейчас" value={h.кто ?? ''} placeholder="Наёмный работник на хуторах" onChange={(v) => set({ кто: v })} />
            <label className="field"><span className="field-label">Город или деревня</span><input list="hero-places" value={town} placeholder="Начните писать название" onChange={(e) => { setTown(e.target.value); set({ место: { ...h.место, провинция: places.find((p) => label(p.id) === e.target.value)?.id } }) }} /></label>
            {(world.domains?.length ?? 0) > 0 && <RefField label="Глава фракции" value={h.фракция ?? ''} items={world.domains!.map((d) => ({ id: d.id, name: `${d.name}, ${world.states.find((s) => s.id === d.stateId)?.base.name ?? ''}` }))} onChange={(v) => set({ фракция: v || undefined })} />}
            <datalist id="hero-places">{places.map((p) => <option key={p.id} value={label(p.id)} />)}</datalist>
          </div>
          <TextField label="Что вокруг него" multiline rows={2} value={h.место.слова} onChange={(v) => set({ место: { ...h.место, слова: v } })} />
          <TextField label="Чем живёт сейчас" multiline rows={2} value={h.сейчас ?? ''} onChange={(v) => set({ сейчас: v })} />
          <List label="Коротко о нём" hint="Возраст: 30 лет" value={(h.анкета ?? []).map(([a, b]) => joined(a, b))} onChange={(v) => set({ анкета: v.map(pair) })} />
          <List label="Черты" hint="Холодная голова: сначала считает, потом делает" value={(h.черты ?? []).map(([a, , , t]) => joined(a, t))} onChange={(v) => set({ черты: v.map((l) => { const [a, b] = pair(l), old = h.черты?.find((q) => q[0] === a); return [a, old?.[1] ?? '', old?.[2] ?? 0, b] }) })} />
          <TextField label="Сильная сторона" multiline rows={2} value={h.сила ?? ''} onChange={(v) => set({ сила: v })} />
          <TextField label="Слабость" multiline rows={2} value={h.слабость ?? ''} onChange={(v) => set({ слабость: v })} />
          <TextField label="Деньги" value={h.кошель ?? ''} onChange={(v) => set({ кошель: v })} />
          <TextField label="Здоровье" value={h.здоровье ?? ''} onChange={(v) => set({ здоровье: v })} />
          <List label="Вещи" hint="Каждая вещь с новой строки" value={h.вещи ?? []} onChange={(v) => set({ вещи: v })} />
          <List label="Кто рядом" hint="Орм Лосиная Нога: старший бонд, хозяин" value={(h.люди ?? []).map(([a, b, c]) => joined(a, [b, c].filter(Boolean).join('. ')))} onChange={(v) => set({ люди: v.map((l) => [...pair(l), '']) })} />
          <List label="Прошлое" hint="1002: женился" value={(h.летопись ?? []).map(([a, b]) => (a ? `${a}: ${b}` : b))} onChange={(v) => set({ летопись: v.map((l) => { const [a, b] = pair(l); return b ? [a, b] : ['', a] }) })} />
          <TextField label="Чего хочет" multiline rows={2} value={h.путь?.цель ?? ''} onChange={(v) => set({ путь: { шаги: [], награда: '', ...h.путь, цель: v } })} />
          <TextField label="Тайна (видит только этот игрок)" multiline rows={4} value={h.тайна ?? ''} onChange={(v) => set({ тайна: v })} />
          <TextField label="Заметки мастера (игрок не увидит)" multiline rows={3} value={Object.entries(h.мастеру ?? {}).map(([a, b]) => joined(a, b)).join('\n')} onChange={(v) => set({ мастеру: v.trim() ? { Заметки: v } : undefined })} />
          <div className="row wide"><Button variant="primary" onClick={save}>Сохранить героя</Button><Button onClick={() => { setH(null); setMsg('') }}>Отмена</Button></div>
        </div>}
        <p role="status">{msg}</p>
      </div>
    </Modal>
  )
}
