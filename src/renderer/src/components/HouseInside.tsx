// Дом изнутри: план этажа, жильцы и сохранение картинкой
import { useEffect, useMemo, useState } from 'react'
import type { CityPlan } from '../city3d'
import { populationFor } from '../city3dRaces'
import { floorPlan, houseOf, kindOf } from '../houseInside'
import { useStore } from '../store'
import { cityOwner } from '../tidings'
import { Button, loadPlan } from './ui'

const median = (a: number[]): number => a.sort((x, y) => x - y)[a.length >> 1] || 300
const areaOf = (b: number[]): number => { let s = 0; const n = (b.length - 2) / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += b[2 + i * 2] * b[3 + j * 2] - b[2 + j * 2] * b[3 + i * 2] } return Math.abs(s / 2) }

export function HouseInside({ mapId, index, name }: { mapId: string; index: number; name?: string }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), [plan, setPlan] = useState<CityPlan>(), [level, setLevel] = useState(0)
  const map = world.maps.find((m) => m.id === mapId)
  useEffect(() => { let on = true; if (map?.plan) void loadPlan<CityPlan>(map.plan).then((p) => on && setPlan(p)).catch(() => {}); return () => { on = false } }, [map?.plan])
  useEffect(() => setLevel(0), [mapId, index])
  const house = useMemo(() => {
    const b = plan?.buildings[index], S = plan?.scene
    if (!plan || !b || !S) return null
    const mark = name ?? plan.landmarks?.find((l) => l.b === index)?.name ?? (b[1] === 1 ? 'Главный замок' : undefined)
    if (mark && kindOf(mark) === null) return null
    const id = cityOwner(world, mapId, date), country = world.states.find((s) => s.id === id)?.base, prov = world.provinces?.find((p) => p.cityMapId === mapId)
    const folk = populationFor({ population: country?.population, state: country?.name ?? '', culture: prov?.culture ?? 'imperial', style: S.style, forest: S.forest, hills: false, rocky: false, water: !!S.planks?.length, buildings: plan.buildings.length })
    const metre = S.metric && S.s > 0 ? S.s : Math.max(0.6, Math.min(Math.sqrt(median(plan.buildings.map(areaOf)) / 62), 12))
    return houseOf({ id: mapId, index, ring: b.slice(2), metre, race: folk.reduce((x, y) => (y.weight > x.weight ? y : x)).race.id, name: mark })
  }, [plan, index, name, mapId, date, world])
  const svg = useMemo(() => (house ? floorPlan(house, level) as string : ''), [house, level])
  if (!house) return null
  const save = (): void => {
    const [, , w, h] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number), img = new Image(), k = Math.min(2400 / w, 2400 / h)
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `${house.name}, этаж ${level + 1}.png`; a.click() }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${w * k}" height="${h * k}" `))
  }
  return (
    <div className="house-inside">
      <div className="field-label">{house.name}: изнутри</div>
      {house.floors > 1 && <div className="house-floors" role="group" aria-label="Этаж">{Array.from({ length: house.floors }, (_, i) => <button type="button" key={i} aria-pressed={i === level} className={i === level ? 'on' : ''} onClick={() => setLevel(i)}>Этаж {i + 1}</button>)}</div>}
      <div className="house-plan" role="img" aria-label={`План этажа ${level + 1}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="muted small">{house.L.toFixed(0)} × {house.W.toFixed(0)} м, этажей: {house.floors}</p>
      {house.folk.length > 0 && <ul className="house-folk">{house.folk.map((f, i) => <li key={i}><b>{f.name}</b> {f.role}</li>)}</ul>}
      <Button icon="image" onClick={save}>Сохранить картинкой</Button>
    </div>
  )
}
