// Мастер заводит фракцию внутри любой страны: земля, глава, казна, своё войско, герб и права
import { useMemo, useState } from 'react'
import { uid, useStore } from '../store'
import type { Domain } from '../domain'
import { ownerAt } from '../provinces'
import { Button, ColorField, Modal, RefField, TextField } from './ui'
import { HeraldryEditor, CoatOfArms } from './Heraldry'

const rows = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean)
export function DomainMaker({ stateId, value, onClose }: { stateId: string; value?: Domain; onClose: () => void }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), mutate = useStore((s) => s.mutate)
  const st = world.states.find((s) => s.id === stateId)!
  const [d, setD] = useState<Domain>(() => structuredClone(value) ?? {
    id: 'dom-' + uid(), stateId, name: '', kind: 'Дом', about: '', leaderTitle: 'Глава', color: st.base.color, areas: [], can: ['Собирает подати со своей земли и тратит свою казну', 'Командует своей дружиной', 'Строит на своей земле'], cannot: ['Говорить от имени всей страны', 'Менять законы страны'],
    heraldry: { layout: 'plain', colors: [st.base.color], emblem: 'crown', emblemColor: '#e8e3d6' }, econ: { treasury: 0, special: [], strengths: [], troubles: [] }
  })
  const [arms, setArms] = useState(false), [msg, setMsg] = useState('')
  const set = (p: Partial<Domain>): void => setD((x) => ({ ...x, ...p }))
  const owned = useMemo(() => new Set((world.provinces ?? []).filter((p) => ownerAt(p, date) === stateId).map((p) => p.areaId)), [world.provinces, date, stateId])
  const areas = (world.adminRegions ?? []).filter((a) => owned.has(a.id)), taken = new Map((world.domains ?? []).filter((x) => x.id !== d.id).flatMap((x) => x.areas.map((a) => [a.id, x.name] as const)))
  const mine = new Set(d.areas.map((a) => a.id)), towns = (world.provinces ?? []).filter((p) => mine.has(p.areaId)) as unknown as { id: number; name?: string }[]
  const people = useMemo(() => world.entries.filter((e) => e.kind === 'character' && e.to == null).map((e) => ({ id: e.id, name: e.base.name })), [world.entries])
  const forms = (st.base.military?.formations ?? []).filter((f) => f.level !== 'battalion'), e = d.econ ?? { treasury: 0, special: [], strengths: [], troubles: [] }
  const save = (): void => {
    if (!d.name.trim()) return setMsg('Впишите название.')
    mutate((w) => { const l = (w.domains ??= []), i = l.findIndex((x) => x.id === d.id); if (i < 0) l.push(d); else l[i] = d })
    onClose()
  }
  return (
    <Modal wide onClose={onClose}>
      <div className="dom-maker">
        <h2>{value ? d.name : 'Новая фракция'}</h2>
        <div className="grid-2">
          <TextField label="Название" value={d.name} onChange={(name) => set({ name })} />
          <TextField label="Кто это: клан, дом, орден, гильдия" value={d.kind} onChange={(kind) => set({ kind })} />
          <TextField label="Девиз или прозвище" value={d.motto ?? ''} onChange={(motto) => set({ motto })} />
          <TextField label="Титул главы" value={d.leaderTitle} onChange={(leaderTitle) => set({ leaderTitle })} />
          <RefField label="Глава" value={d.leaderId ?? ''} items={people} onChange={(leaderId) => set({ leaderId: leaderId || undefined })} />
          <RefField label="Главный город" value={String(d.seat ?? '')} items={towns.filter((p) => p.name).map((p) => ({ id: String(p.id), name: p.name! }))} onChange={(v) => set({ seat: v ? +v : undefined })} />
          <RefField label="Своё войско" value={d.formation ?? ''} items={forms.map((f) => ({ id: f.id, name: f.name }))} onChange={(formation) => set({ formation: formation || undefined })} />
          <TextField label="Казна" value={String(e.treasury)} onChange={(v) => set({ econ: { ...e, treasury: Math.max(0, Math.round(+v) || 0) } })} />
          <ColorField label="Цвет" value={d.color} onChange={(color) => set({ color })} />
          <div className="row"><CoatOfArms heraldry={d.heraldry} size={48} /><Button icon="shield" onClick={() => setArms(true)}>Герб</Button></div>
        </div>
        <TextField label="Описание" multiline rows={4} value={d.about} onChange={(about) => set({ about })} />
        <fieldset><legend>Земля</legend>{areas.map((a) => <label key={a.id}><input type="checkbox" checked={mine.has(a.id)} disabled={taken.has(a.id)} onChange={(x) => set({ areas: x.target.checked ? [...d.areas, { id: a.id, name: a.name }] : d.areas.filter((y) => y.id !== a.id) })} /> {a.name}{taken.has(a.id) ? ` (${taken.get(a.id)})` : ''}</label>)}</fieldset>
        <TextField label="Доходы и расходы, каждый с новой строки: +75 Меха; -90 Дары конунгу" multiline rows={3} value={e.special.map((x) => `${x.kind === 'income' ? '+' : '-'}${x.amount} ${x.name}`).join('\n')}
          onChange={(v) => set({ econ: { ...e, special: rows(v).flatMap((l) => { const m = /^([+-−–]?)\s*(\d+)\s+(.+)$/.exec(l); return m ? [{ name: m[3], amount: +m[2], kind: m[1] && m[1] !== '+' ? 'expense' as const : 'income' as const, text: e.special.find((x) => x.name === m[3])?.text ?? '' }] : [] }) } })} />
        <div className="grid-2">
          <TextField label="Решает сама" multiline rows={4} value={d.can.join('\n')} onChange={(v) => set({ can: rows(v) })} />
          <TextField label="Только вместе со страной" multiline rows={4} value={d.cannot.join('\n')} onChange={(v) => set({ cannot: rows(v) })} />
        </div>
        <TextField label="Тайна (видит только мастер)" multiline rows={2} value={d.secret ?? ''} onChange={(secret) => set({ secret })} />
        <div className="row"><Button variant="primary" onClick={save}>Сохранить</Button><Button onClick={onClose}>Отмена</Button>
          {value && <Button variant="danger" onClick={() => { if (confirm(`Убрать фракцию «${d.name}»? Земля и люди останутся в мире.`)) { mutate((w) => { w.domains = w.domains?.filter((x) => x.id !== d.id) }); onClose() } }}>Убрать</Button>}</div>
        <p role="status">{msg}</p>
        {arms && <HeraldryEditor value={d.heraldry} onSave={(heraldry) => set({ heraldry })} onClose={() => setArms(false)} />}
      </div>
    </Modal>
  )
}
