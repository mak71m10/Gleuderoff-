import { cityLandscape } from '../cityLandscape'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { foundedOf } from '../growth'
import { cityOwner, tidings, type HeraldNews } from '../tidings'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildCity, type CityPlace, type CityPlan, type CityWorld } from '../city3d'
import { weatherNames, type Weather } from '../city3d/weather'
import { buildProceduralCity, DEFAULT_LAYERS, type CityDiagnostics, type LayerToggles, type ProceduralCityHandle } from '../city3d/index'
import type { PersonInfo } from '../city3dLife'
import { useStore } from '../store'
import { planAt, typeAt } from '../growth'
import { placeVisible } from '../temporal'
import { assetUrl, loadPlan } from './ui'
import { bannerOf } from './Heraldry'
import { BattleButton } from './BattleReplay'
import type { MapDef } from '../types'

export type View3D = 'orbit' | 'walk'
const DAY = 13, EVENING = 19.2, NIGHT = 23.6
const clock = (h: number): string => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`

/** 3D-вид поселения поверх карты: облёт мышью и прогулка от первого лица. Здания выбираются кликом, как на плане. */
export function City3D({ mapDef, mode, setMode, grown = 1 }: { /** доля роста города на выбранную дату */ grown?: number; mapDef: MapDef; mode: View3D; setMode: (m: View3D) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const arrow = useRef<HTMLDivElement>(null)
  const stick = useRef<HTMLDivElement>(null)
  const state = useRef({ mode, hour: DAY, flow: false, fly: false, tour: false, needShadow: true, stickX: 0, stickY: 0 })
  const worldRef = useRef<ProceduralCityHandle | CityWorld | null>(null)
  const bubbleEl = useRef<HTMLDivElement>(null)
  const cryEl = useRef<HTMLDivElement>(null)
  const [hour, setHourState] = useState(DAY)
  const [flow, setFlow] = useState(false)
  const [tour, setTour] = useState(false)
  const [fly, setFly] = useState(false)
  const [clean, setClean] = useState(false)
  const [labels, setLabels] = useState(true)
  const [racesOn, setRacesOn] = useState(false)
  const [diagOn, setDiagOn] = useState(false)
  const [diag, setDiag] = useState<CityDiagnostics | null>(null)
  const [layers, setLayers] = useState<LayerToggles>(DEFAULT_LAYERS)
  const diagOnRef = useRef(false)
  diagOnRef.current = diagOn
  const [census, setCensus] = useState<CityWorld['census']>([])
  const [met, setMet] = useState<PersonInfo | null>(null)
  const world = useStore((s) => s.world!)
  const nowOf = useRef<Map<number, number> | null>(null)
  const date = useStore((s) => s.date)
  const newsNow = (): HeraldNews[] => { const s = useStore.getState(); return tidings(s.world!, mapDef.id, s.date, foundedOf(s.world!, mapDef.id)) }
  // часы мира идут, вести на площади меняются вместе с ними
  useEffect(() => worldRef.current?.setNews(newsNow()), [date])
  const [stages, setStages] = useState(0)
  // к помосту: по кругу, если на площадях несколько глашатаев
  const nextStage = useRef(0)
  const flyRef = useRef<((s: { x: number; z: number; a: number }) => void) | null>(null)
  const toHerald = (): void => { const l = worldRef.current?.stages ?? []; if (l.length) flyRef.current?.(l[nextStage.current++ % l.length]) }
  const placesOf = (): CityPlace[] => {
    const s = useStore.getState(), m = nowOf.current
    return s.world!.places
      .filter((p) => p.mapId === mapDef.id && placeVisible(p, s.date) && (!m || p.building == null || m.has(p.building)))
      .map((p) => ({ id: p.id, name: p.base.name, x: p.x, y: p.y, building: p.building == null ? null : (m?.get(p.building) ?? p.building) }))
  }
  // новая локация или новое имя сразу видны в 3D
  const placeKey = world.places.filter((p) => p.mapId === mapDef.id).map((p) => `${p.id}:${p.base.name}:${p.building ?? ''}`).join('|')
  useEffect(() => worldRef.current?.setPlaces(placesOf()), [placeKey])
  useEffect(() => worldRef.current?.setMarks(racesOn), [racesOn])
  const [status, setStatus] = useState<string | null>('Строю поселение…')
  const [mini, setMini] = useState<{ w: number; h: number; layer: string | null } | null>(null)
  const mobile = window.matchMedia('(pointer: coarse)').matches

  const [weather, setWeather] = useState<Weather>('clear')
  const [effects, setEffects] = useState(!mobile)
  const display = useRef({ weather, effects })
  useEffect(() => {
    display.current = { weather, effects }
    state.current.needShadow = true
  }, [weather, effects])

  const setHour = (h: number): void => {
    state.current.hour = h
    state.current.needShadow = true
    setHourState(h)
  }
  // панели карты (инструменты, слои) в 3D не действуют
  useEffect(() => {
    document.body.classList.add('city3d-open')
    return () => document.body.classList.remove('city3d-open')
  }, [])
  useEffect(() => {
    state.current.mode = mode
    window.dispatchEvent(new Event('city3d-mode'))
  }, [mode])
  useEffect(() => {
    state.current.flow = flow
    state.current.tour = tour
    state.current.fly = fly
  }, [flow, tour, fly])

  useEffect(() => worldRef.current?.setLabels(labels), [labels])
  useEffect(() => {
    const w = worldRef.current as ProceduralCityHandle | null
    w?.setLayers?.(layers)
  }, [layers])

  useEffect(() => {
    if (!mapDef.plan || !host.current) return
    const el = host.current
    let alive = true
    let raf = 0
    let cleanup = (): void => undefined
    setStatus('Строю поселение…')
    const tLoad0 = performance.now()
    loadPlan<CityPlan>(mapDef.plan)
      .then(async (full) => {
        const plan = planAt(full, grown, mapDef.id)
        const oldOf = (i: number): number => plan.index?.[i] ?? i
        nowOf.current = plan.index ? new Map(plan.index.map((o, i) => [o, i])) : null
        const loadMs = Math.round(performance.now() - tLoad0)
        // дать интерфейсу показать надпись: большой город строится пару секунд
        await new Promise((r) => setTimeout(r, 40))
        if (!alive) return
        const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' })
        // телефон: меньше пикселей и простые тени — кадр в 2–3 раза дешевле
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.15 : 2))
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
        renderer.shadowMap.autoUpdate = false
        renderer.outputColorSpace = THREE.SRGBColorSpace
        // киношная цветокоррекция, как в «Семиземье»: мягкие света, плотные тени, тёплые середины
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 0.92
        el.appendChild(renderer.domElement)
        const w = useStore.getState().world!
        // чьё поселение: состав жителей зависит от государства и культуры
        const prov = w.provinces?.find((p) => p.cityMapId === mapDef.id)
        const stateId = cityOwner(w, mapDef.id, useStore.getState().date) ?? prov?.owners?.at(-1)?.[1] ?? prov?.state ?? w.places.find((p) => p.innerMapId === mapDef.id)?.base.stateId
        const country = w.states.find(q => q.id === stateId)?.base ?? w.states.find(q => q.base.name === plan.scene?.country)?.base
        const buildOpts = {
          mobile, settlement: prov?.settlement ? (typeAt(prov.settlement.type, grown) as typeof prov.settlement.type) : undefined, maxTexture: renderer.capabilities.maxTextureSize, places: placesOf(),
          state: country?.name ?? plan.scene?.country ?? '', culture: prov?.culture ?? 'imperial', gov: country?.government,
          population: country?.population, economy: country?.economy, good: prov?.res?.good, heraldry: bannerOf(country), news: newsNow(), loadMs
        }
        let city: ProceduralCityHandle | CityWorld
        try {
          city = buildProceduralCity(plan, mapDef.id, buildOpts)
        } catch {
          city = buildCity(plan, mapDef.id, buildOpts)
        }
        setCensus(city.census)
        setStages(city.stages.length)
        worldRef.current = city
        const landscape = cityLandscape(plan, mapDef.name.replace(/ — план города$/, ''))
        setMini({ w: plan.w, h: plan.h, layer: landscape && 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(landscape) })
        const cam = new THREE.PerspectiveCamera(58, 1, 0.25, 12000)
        const r = city.radius
        const aim = new THREE.Vector3(city.center[0], city.heightAt(city.center[0], city.center[1]), city.center[1])
        cam.aspect = el.clientWidth / Math.max(1, el.clientHeight)
        city.opening(cam, aim)
        // древний город в начале пути мал, а ива или чертог уже огромны: отходим, чтобы не встать внутри кроны
        if (mapDef.ancient && grown < 0.5) {
          const away = cam.position.clone().sub(aim), far = Math.max(away.length(), 330 - grown * 260)
          away.y = Math.max(away.y, away.length() * 0.42)
          cam.position.copy(aim).addScaledVector(away.normalize(), far)
          cam.lookAt(aim)
        }
        const orbit = new OrbitControls(cam, renderer.domElement)
        orbit.target.copy(aim)
        orbit.enableDamping = true
        orbit.dampingFactor = 0.09
        orbit.maxPolarAngle = Math.PI * 0.49
        orbit.minDistance = 3
        orbit.maxDistance = Math.max(500, r * 5)
        orbit.screenSpacePanning = false
        orbit.update()
        // только для разработки: камера и план доступны из консоли (снимки для проверки городов)
        if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) Object.assign(window, { __city3d: { cam, orbit, city, plan, state: state.current } })

        // ---- прогулка ----
        const keys = new Set<string>()
        const walk = { yaw: 0, pitch: -0.05, vy: 0, y: 0 }
        const eye = 1.68
        const enterWalk = (): void => {
          const [x, z] = city.spawn()
          walk.y = city.heightAt(x, z)
          cam.position.set(x, walk.y + eye, z)
          city.streetView(cam)
          walk.pitch = cam.rotation.x
          walk.yaw = cam.rotation.y
          state.current.needShadow = true
        }
        const leaveWalk = (): void => {
          const dir = new THREE.Vector3()
          cam.getWorldDirection(dir)
          const dist = Math.max(40, Math.min(r, 120))
          orbit.target.set(cam.position.x + dir.x * dist, city.heightAt(cam.position.x, cam.position.z), cam.position.z + dir.z * dist)
          cam.position.set(cam.position.x - dir.x * 30, Math.max(cam.position.y, orbit.target.y + 40), cam.position.z - dir.z * 30)
          cam.up.set(0, 1, 0)
          orbit.update()
          state.current.needShadow = true
        }
        let lastMode: View3D = 'orbit'
        const applyMode = (): void => {
          const m = state.current.mode
          if (m === lastMode) return
          lastMode = m
          orbit.enabled = m === 'orbit'
          if (m === 'walk') enterWalk()
          else leaveWalk()
        }
        window.addEventListener('city3d-mode', applyMode)
        applyMode()

        flyRef.current = (s) => {
          const y = city.heightAt(s.x, s.z)
          state.current.tour = false
          setTour(false)
          if (state.current.mode === 'walk') {
            cam.position.set(s.x + Math.sin(s.a + 0.35) * 9, 0, s.z + Math.cos(s.a + 0.35) * 9)
            walk.y = city.heightAt(cam.position.x, cam.position.z)
            cam.position.y = walk.y + eye
            walk.yaw = s.a + 0.35
            walk.pitch = 0.08
          } else {
            orbit.target.set(s.x + Math.sin(s.a) * 1.5, y + 1.7, s.z + Math.cos(s.a) * 1.5)
            cam.position.set(s.x + Math.sin(s.a + 0.62) * 11, y + 4.6, s.z + Math.cos(s.a + 0.62) * 11)
            orbit.update()
          }
          state.current.needShadow = true
        }

        const isField = (t: EventTarget | null): boolean => t instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(t.tagName)
        const onKey = (e: KeyboardEvent): void => {
          if (isField(e.target)) return
          if (e.type === 'keydown') {
            keys.add(e.code)
            if (state.current.mode === 'walk' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
            if (e.code === 'KeyF' && state.current.mode === 'walk') setFly((v) => !v)
            if (e.code === 'Space' && state.current.mode === 'walk' && walk.vy === 0 && !state.current.fly) walk.vy = 4.6
          } else keys.delete(e.code)
        }
        window.addEventListener('keydown', onKey)
        window.addEventListener('keyup', onKey)

        // перетаскивание: в прогулке — взгляд; короткий клик — выбор здания
        const dom = renderer.domElement
        dom.addEventListener('pointerleave', () => { hovered = null })
        let down: { x: number; y: number; id: number; t: number } | null = null
        let moved = 0
        const onDown = (e: PointerEvent): void => {
          down = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }
          moved = 0
          if (state.current.mode === 'walk') dom.setPointerCapture(e.pointerId)
        }
        const hoverRay = new THREE.Raycaster()
        let hovered: number | null = null
        const onMove = (e: PointerEvent): void => {
          // наведение: как на плане, здание подсвечивается ещё до клика
          if (!down && e.pointerType === 'mouse') {
            const b = dom.getBoundingClientRect()
            hoverRay.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), cam)
            hovered = city.pick(hoverRay.ray.origin, hoverRay.ray.direction)
            dom.style.cursor = hovered === null ? '' : 'pointer'
          }
          if (!down || down.id !== e.pointerId) return
          const dx = e.clientX - down.x, dy = e.clientY - down.y
          moved += Math.abs(dx) + Math.abs(dy)
          if (state.current.mode === 'walk') {
            walk.yaw -= dx * 0.0042
            walk.pitch = Math.max(-1.45, Math.min(1.45, walk.pitch - dy * 0.0042))
            down.x = e.clientX
            down.y = e.clientY
          }
        }
        const onUp = (e: PointerEvent): void => {
          if (!down || down.id !== e.pointerId) return
          const wasClick = moved < 6 && performance.now() - down.t < 450
          down = null
          if (!wasClick) return
          const b = dom.getBoundingClientRect()
          const ray = new THREE.Raycaster()
          ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), cam)
          const who = city.pickPerson(ray.ray.origin, ray.ray.direction)
          if (who) {
            setMet(who)
            return
          }
          setMet(null)
          // тап/клик по воротам открывает или закрывает их (на телефоне — тот же тап)
          if (city.toggleGate(ray.ray.origin, ray.ray.direction)) return
          const i = city.pick(ray.ray.origin, ray.ray.direction)
          const s = useStore.getState()
          if (i === null || s.tool.kind !== 'select') return
          const place = s.world!.places.find((p) => p.mapId === mapDef.id && p.building === oldOf(i))
          s.select(place ? { type: 'place', id: place.id } : { type: 'building', id: `${mapDef.id}#${oldOf(i)}` })
        }
        dom.addEventListener('pointerdown', onDown)
        dom.addEventListener('pointermove', onMove)
        dom.addEventListener('pointerup', onUp)

        // метка выбранного здания
        const markGeo = new THREE.OctahedronGeometry(1.1)
        const markMat = new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false })
        const marker = new THREE.Mesh(markGeo, markMat)
        marker.visible = false
        city.scene.add(marker)

        const resize = (): void => {
          const w = el.clientWidth || 1, h = el.clientHeight || 1
          renderer.setSize(w, h)
          cam.aspect = w / h
          cam.updateProjectionMatrix()
        }
        const ro = new ResizeObserver(resize)
        ro.observe(el)
        resize()

        const focus = new THREE.Vector3()
        const lastShadow = new THREE.Vector3(1e9, 0, 0)
        let tourSpeed = 0
        let lastHourShadow = -1
        let lastT = performance.now()
        let uiTick = 0
        const dir = new THREE.Vector3()
        let lastSpeak = 0
        const cryPos = new THREE.Vector3()
        let speech: { pos: THREE.Vector3; until: number } | null = null
        const frame = (now: number): void => {
          raf = requestAnimationFrame(frame)
          // поверх города открыта битва: сам город ждёт и не тратит видеокарту
          if (document.hidden || document.querySelector('.br-dialog')) return
          const dt = Math.min(0.08, (now - lastT) / 1000)
          lastT = now
          const st = state.current
          if (st.flow) {
            st.hour = (st.hour + dt * 0.25) % 24
          }
          if (st.mode === 'orbit') {
            tourSpeed = THREE.MathUtils.damp(tourSpeed, st.tour ? .68 : 0, 3.2, dt)
            orbit.autoRotate = tourSpeed > .001
            orbit.autoRotateSpeed = tourSpeed
            orbit.update(dt)
          } else {
            const turn = dt * 1.5
            if (keys.has('ArrowLeft')) walk.yaw += turn
            if (keys.has('ArrowRight')) walk.yaw -= turn
            if (keys.has('ArrowUp')) walk.pitch = Math.min(1.45, walk.pitch + turn)
            if (keys.has('ArrowDown')) walk.pitch = Math.max(-1.45, walk.pitch - turn)
            let fw = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) - st.stickY
            let rt = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + st.stickX
            const len = Math.hypot(fw, rt)
            if (len > 1) { fw /= len; rt /= len }
            const fast = keys.has('ShiftLeft') || keys.has('ShiftRight')
            const speed = (st.fly ? (fast ? 60 : 24) : fast ? 8.5 : 4) * dt
            const sy = Math.sin(walk.yaw), cy = Math.cos(walk.yaw)
            const mx = (-sy * fw + cy * rt) * speed, mz = (-cy * fw - sy * rt) * speed
            if (st.fly) {
              cam.position.x += mx
              cam.position.z += mz
              cam.position.y += ((keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)) * speed
              cam.position.y = Math.max(city.heightAt(cam.position.x, cam.position.z) + 1, cam.position.y)
              walk.vy = 0
            } else {
              const pad = 0.35
              // пол с учётом высоты: лестницы, пандусы и верх стен; ступень — не выше ~0.8 м, через стену не пройти
              const fy = walk.y
              const free = (x: number, z: number): boolean => city.floorAt(x + Math.sign(mx || 1) * pad, z, fy) !== null && city.floorAt(x, z + Math.sign(mz || 1) * pad, fy) !== null && city.floorAt(x, z, fy) !== null
              if (free(cam.position.x + mx, cam.position.z)) cam.position.x += mx
              if (free(cam.position.x, cam.position.z + mz)) cam.position.z += mz
              const g = city.floorAt(cam.position.x, cam.position.z, fy) ?? city.heightAt(cam.position.x, cam.position.z)
              // сход по лестнице вниз — без «прыжков»
              if (walk.vy === 0 && walk.y > g && walk.y - g < 0.5) walk.y = g
              // приземлиться, если до этого летали
              if (walk.y > g + 0.01 || walk.vy !== 0) {
                walk.vy -= 12 * dt
                walk.y += walk.vy * dt
                if (walk.y <= g) { walk.y = g; walk.vy = 0 }
              } else walk.y = g
              if (cam.position.y - eye > g + 0.5 && walk.vy === 0 && walk.y === g) walk.y = g
              cam.position.y = walk.y + eye
            }
            if (st.fly) walk.y = cam.position.y - eye
            cam.rotation.order = 'YXZ'
            cam.rotation.set(walk.pitch, walk.yaw, 0)
          }
          // тень обновляется, только когда сдвинулось солнце или камера ушла от места: город статичен
          focus.copy(st.mode === 'orbit' ? orbit.target : cam.position)
          focus.y = st.mode === 'orbit' ? 99 : cam.position.y - city.heightAt(cam.position.x, cam.position.z) > 30 ? 99 : 0
          const hourMoved = Math.abs(st.hour - lastHourShadow) > 0.04
          const placeMoved = focus.distanceTo(lastShadow) > (st.mode === 'walk' ? 45 : 1e8)
          if (city.takeDirty()) st.needShadow = true
          if (st.needShadow || hourMoved || placeMoved) {
            const { weather, effects } = display.current
            renderer.toneMapping = effects ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping
            city.setTime(st.hour, focus, weather, effects)
            renderer.toneMappingExposure = city.exposure()
            lastHourShadow = st.hour
            lastShadow.copy(focus)
            st.needShadow = false
            renderer.shadowMap.needsUpdate = true
          }
          city.tick(dt, now / 1000, cam)
          // реплика жителя над головой: в режиме прогулки, когда подошли близко
          const bub = bubbleEl.current
          if (bub) {
            if (st.mode === 'walk' && now - lastSpeak > 300) {
              lastSpeak = now
              cam.getWorldDirection(dir)
              const sp = (!speech || now > speech.until) ? city.speak(cam.position, dir, 3.8, now / 1000) : null
              if (sp) {
                speech = { pos: new THREE.Vector3(sp.x, sp.y, sp.z), until: now + 2800 + sp.text.length * 55 }
                bub.textContent = sp.text
              }
            }
            if (speech && (now > speech.until || st.mode !== 'walk')) speech = null
            if (speech) {
              const p = speech.pos.clone().project(cam)
              const el2 = bub.parentElement!
              const w = el2.clientWidth, h = el2.clientHeight
              if (p.z < 1 && p.z > -1) {
                const bw = bub.offsetWidth
                const x = Math.max(bw / 2 + 8, Math.min(w - bw / 2 - 8, ((p.x + 1) / 2) * w))
                const y = Math.max(bub.offsetHeight + 8, Math.min(h - 8, ((1 - p.y) / 2) * h))
                bub.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
                bub.style.opacity = String(Math.min(1, (speech.until - now) / 400))
              } else bub.style.opacity = '0'
            } else bub.style.opacity = '0'
          }
          // свиток глашатая: виден и сверху, пока камера недалеко от помоста
          const cry = cryEl.current
          if (cry) {
            const c = city.crying(st.mode === 'orbit' ? orbit.target : cam.position), near2 = c && cam.position.distanceTo(cryPos.set(c.x, c.y, c.z)) < 95
            if (c && near2) {
              const key = c.who + c.text
              if (cry.dataset.key !== key) { cry.dataset.key = key; (cry.firstElementChild as HTMLElement).textContent = c.who; (cry.lastElementChild as HTMLElement).textContent = c.text }
              const p = cryPos.project(cam), w = cry.parentElement!.clientWidth, h = cry.parentElement!.clientHeight
              const shown = p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.25
              cry.style.opacity = shown ? '1' : '0'
              const bw = cry.offsetWidth / 2 + 10
              cry.style.transform = `translate(${Math.max(bw, Math.min(w - bw, ((p.x + 1) / 2) * w))}px, ${Math.max(cry.offsetHeight + 60, Math.min(h - 8, ((1 - p.y) / 2) * h))}px) translate(-50%, -100%)`
            } else cry.style.opacity = '0'
          }
          // мини-карта и метка выбранного
          if (arrow.current) {
            cam.getWorldDirection(dir)
            const [w, h] = city.size
            arrow.current.style.left = `${Math.max(0, Math.min(100, (cam.position.x / w) * 100))}%`
            arrow.current.style.top = `${Math.max(0, Math.min(100, (cam.position.z / h) * 100))}%`
            arrow.current.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dir.x, -dir.z)}rad)`
          }
          const sel = useStore.getState().selection
          let bi: number | null = null
          if (sel?.type === 'building' && sel.id.startsWith(`${mapDef.id}#`)) bi = Number(sel.id.split('#')[1])
          if (sel?.type === 'place') { const p = useStore.getState().world!.places.find((q) => q.id === sel.id); if (p?.mapId === mapDef.id && p.building != null) bi = p.building }
          if (bi !== null && nowOf.current) bi = nowOf.current.get(bi) ?? null // дома на эту дату может ещё не быть
          const top = bi === null ? null : city.buildingTop(bi)
          city.setHighlight(hovered, bi)
          marker.visible = !!top
          if (top) {
            marker.position.set(top[0], top[1] + 3 + Math.sin(now / 400) * 0.4, top[2])
            marker.rotation.y = now / 700
          }
          if (st.flow && ++uiTick % 20 === 0) setHourState(st.hour)
          renderer.render(city.scene, cam)
          if (diagOnRef.current && uiTick % 25 === 0 && 'getDiagnostics' in city) {
            setDiag(city.getDiagnostics(renderer, cam.position))
          }
          if (!st.flow) uiTick++
        }
        city.setTime(state.current.hour, aim, display.current.weather, display.current.effects)
        renderer.toneMappingExposure = city.exposure()
        city.setLabels(labels)
        setStatus(null)
        raf = requestAnimationFrame(frame)

        cleanup = () => {
          cancelAnimationFrame(raf)
          ro.disconnect()
          window.removeEventListener('city3d-mode', applyMode)
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('keyup', onKey)
          dom.removeEventListener('pointerdown', onDown)
          dom.removeEventListener('pointermove', onMove)
          dom.removeEventListener('pointerup', onUp)
          orbit.dispose()
          markGeo.dispose()
          markMat.dispose()
          city.dispose()
          renderer.dispose()
          renderer.forceContextLoss()
          dom.remove()
          worldRef.current = null
        }
      })
      .catch((e) => setStatus(`Не удалось построить: ${e?.message ?? e}`))
    return () => {
      alive = false
      cleanup()
    }
  }, [mapDef.id, mapDef.plan])

  // виртуальный джойстик прогулки на телефоне
  const onStick = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId)
    const b = e.currentTarget.getBoundingClientRect()
    if (e.type === 'pointerup' || e.type === 'pointercancel') {
      state.current.stickX = state.current.stickY = 0
    } else if (e.buttons || e.pointerType === 'touch') {
      const x = ((e.clientX - b.left) / b.width) * 2 - 1, y = ((e.clientY - b.top) / b.height) * 2 - 1
      const l = Math.max(1, Math.hypot(x, y))
      state.current.stickX = x / l
      state.current.stickY = y / l
    }
    if (stick.current) stick.current.style.transform = `translate(${state.current.stickX * 26}px, ${state.current.stickY * 26}px)`
  }

  const phase = (h: number): string => (h >= 6 && h < 17.5 ? 'день' : h >= 17.5 && h < 21 ? 'вечер' : 'ночь')
  return (
    <div className="city3d">
      <div ref={host} className="city3d-canvas" />
      {status && <div className="city3d-status">{status}</div>}
      {!clean ? (
        <div className="city3d-bar">
          <div className="city3d-group">
            <button className={phase(hour) === 'день' ? 'on' : ''} onClick={() => setHour(DAY)}>День</button>
            <button className={phase(hour) === 'вечер' ? 'on' : ''} onClick={() => setHour(EVENING)}>Вечер</button>
            <button className={phase(hour) === 'ночь' ? 'on' : ''} onClick={() => setHour(NIGHT)}>Ночь</button>
          </div>
          <label className="city3d-clock">
            <span>{clock(hour)}</span>
            <input type="range" min={0} max={23.9} step={0.1} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Время суток" />
          </label>
          {!!worldRef.current?.weather.length && (
            <button title="Сменить погоду" onClick={() => {
              const list = worldRef.current!.weather
              setWeather(list[(list.indexOf(weather) + 1) % list.length])
            }}>{weatherNames[worldRef.current.weather.includes(weather) ? weather : 'clear']}</button>
          )}
          <button aria-pressed={effects} title="Цветокоррекция и мягкие тени у стен" className={effects ? 'on' : ''} onClick={() => setEffects(!effects)}>Эффекты</button>
          <button className={flow ? 'on' : ''} onClick={() => setFlow(!flow)}>{flow ? 'Пауза' : 'Время идёт'}</button>
          {mode === 'orbit' && <button className={tour ? 'on' : ''} onClick={() => setTour(!tour)}>Облёт</button>}
          {mode === 'walk' && <button className={fly ? 'on' : ''} onClick={() => setFly(!fly)}>{fly ? 'Приземлиться' : 'Полёт'}</button>}
          {stages > 0 && <button title="Подойти к помосту и послушать вести этого года" onClick={toHerald}>Глашатай</button>}
          <BattleButton city={mapDef.id} label="Битвы" />
          <button className={labels ? 'on' : ''} onClick={() => setLabels(!labels)}>Подписи</button>
          <button className={racesOn ? 'on' : ''} onClick={() => setRacesOn(!racesOn)}>Расы</button>
          <button className={diagOn ? 'on' : ''} onClick={() => setDiagOn(!diagOn)}>Диагностика</button>
          <button onClick={() => setClean(true)}>Чистый вид</button>
        </div>
      ) : (
        <button className="city3d-unclean" onClick={() => setClean(false)}>Показать панель</button>
      )}
      {diagOn && !clean && diag && (
        <div className="city3d-races" style={{ left: 16, right: 'auto', minWidth: 245, fontSize: 12 }}>
          <b>Диагностика 3D-движка</b>
          <div><span>Город:</span><em>{diag.cityId}</em></div>
          <div><span>Профиль:</span><em>{diag.styleId} ({diag.era})</em></div>
          <div><span>Зданий:</span><em>{diag.buildings}</em></div>
          <div><span>Треугольников:</span><em>{diag.triangles.toLocaleString('ru-RU')}</em></div>
          <div><span>Draw calls:</span><em>{diag.drawCalls}</em></div>
          <div><span>Текстуры:</span><em>{diag.textures}</em></div>
          <div><span>Уровень LOD:</span><em>{diag.activeLod}</em></div>
          <div><span>Генерация / Загрузка:</span><em>{diag.genMs} / {diag.loadMs} мс</em></div>
          {diag.memoryMb !== null && <div><span>Память JS:</span><em>{diag.memoryMb} МБ</em></div>}
          {diag.errors.length > 0 && <small style={{ color: '#e57373' }}>Замечания парсера: {diag.errors.length}</small>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
            {([
              ['buildings', 'Здания'],
              ['roofs', 'Крыши'],
              ['roads', 'Дороги'],
              ['vegetation', 'Растит.'],
              ['props', 'Декор/люди'],
              ['lighting', 'Свет']
            ] as [keyof LayerToggles, string][]).map(([k, lbl]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input type="checkbox" checked={layers[k]} onChange={(e) => setLayers((p) => ({ ...p, [k]: e.target.checked }))} />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {racesOn && !clean && (
        <div className="city3d-races">
          <b>Кто на улицах</b>
          {census.map((q) => (
            <div key={q.race.id}>
              <i style={{ background: q.race.mark }} />
              <span>{q.race.name}</span>
              <em>{q.count}</em>
            </div>
          ))}
          <small>Клик по жителю покажет, кто это.</small>
        </div>
      )}
      <div ref={bubbleEl} className="city3d-say" aria-live="polite" />
      <div ref={cryEl} className="city3d-cry"><b /><span /></div>
      {met && (
        <div className="city3d-met" role="status">
          <i style={{ background: met.race.mark }} />
          <div>
            <b>{met.race.name}</b>
            <span>{met.role}</span>
            {met.say && <q className="city3d-met-say">{met.say}</q>}
            {(() => {
              const e = world.entries.find((q) => q.id === met.race.entry)
              const text = (e?.base as { summary?: string } | undefined)?.summary
              return text ? <p>{text}</p> : null
            })()}
          </div>
          <button aria-label="Закрыть" onClick={() => setMet(null)}>×</button>
        </div>
      )}
      {!clean && (
        <div className="city3d-hint">
          {mode === 'orbit'
            ? mobile ? 'Один палец — вращать, два — масштаб и сдвиг, касание — здание (можно сделать локацией) или житель' : 'Мышь — вращать, правая кнопка — сдвиг, колесо — масштаб, клик — здание (можно сделать локацией) или житель'
            : mobile ? 'Джойстик — идти, палец по экрану — взгляд' : fly ? 'WASD — лететь, Q/E — высота, Shift — быстрее, F — приземлиться' : 'WASD — идти, перетаскивание — взгляд, Shift — бежать, пробел — прыжок, F — полёт'}
        </div>
      )}
      {mini && !clean && (
        <button
          className="city3d-mini"
          style={{ aspectRatio: `${mini.w} / ${mini.h}` }}
          aria-label="Вернуться к обзору"
          title={mode === 'walk' ? 'Вернуться к обзору' : 'Пойти пешком'}
          onClick={() => setMode(mode === 'walk' ? 'orbit' : 'walk')}
        >
          <img src={assetUrl(mapDef.image)} alt="" />
          {mini.layer && <img src={mini.layer} alt="" />}
          <div ref={arrow} className="city3d-arrow" />
        </button>
      )}
      {mode === 'walk' && mobile && (
        <div className="city3d-stick" onPointerDown={onStick} onPointerMove={onStick} onPointerUp={onStick} onPointerCancel={onStick}>
          <div ref={stick} />
        </div>
      )}
    </div>
  )
}
