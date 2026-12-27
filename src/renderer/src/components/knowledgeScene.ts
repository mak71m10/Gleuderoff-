import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { kinds, marks, type CountryTree, type Knowledge, type Status } from '../techTree'
import { SPROUT } from '../techGrowth'
import { softwareGraphics } from './graphics'
import { grow } from './knowledgeWood'

type Point = { n: Knowledge; x: number; y: number; z: number; radius: number }
type Label = { p: Point; x: number; y: number; w: number }
const paths = new Map(Object.entries(marks).map(([s, [, d]]) => [s, new Path2D(d)]))
const color = (s?: Status) => s ? marks[s][0] : '#84939d'
const shapes = {
  tech: () => new T.DodecahedronGeometry(1),
  resource: () => new T.OctahedronGeometry(1.2).scale(.82, 1.18, .82),
  institution: () => new T.BoxGeometry(1.55, 1.55, 1.55),
  magic: () => new T.LatheGeometry([
    new T.Vector2(0, -1.65), new T.Vector2(.55, -.46), new T.Vector2(1.46, 0),
    new T.Vector2(.55, .46), new T.Vector2(0, 1.65)
  ], 6)
}

export function mountTree(host: HTMLElement, nodes: Knowledge[], tree: CountryTree, second: CountryTree | undefined, buds: Set<string>,
  choose: (id: string) => void) {
  const renderer = new T.WebGLRenderer({ antialias: !document.documentElement.dataset.softwareGraphics, alpha: true, powerPreference: 'low-power' })
  const software = softwareGraphics(renderer.getContext())
  const scene = new T.Scene()
  const fog = new T.Fog(0x14262b, 20, 48)
  scene.fog = fog
  scene.add(new T.HemisphereLight(0xdfeaf2, 0x4a3b2a, 1.5))
  const sun = new T.DirectionalLight(0xffdca6, 3.3)
  sun.position.set(-7, 12, 7)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(host.clientWidth < 600 ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -8, near: 1, far: 34 })
  sun.shadow.bias = -.0012
  sun.shadow.normalBias = .03
  const moon = new T.DirectionalLight(0x8bcfff, 1.5)
  moon.position.set(3, 5, -4)
  scene.add(sun, moon)
  const small = host.clientWidth < 600
  const knows = (id: string) => ['знают', 'тайна'].includes((tree[id] ?? second?.[id])?.s ?? '')
  const { positions, foliage, age } = grow(scene, nodes, knows, small || software)
  // у ростка камера чуть ближе, но он всё равно мал на поляне; плоды мельче
  const middle = new T.Vector3(0, .6 * age - 4.55 * (1 - age), 0), near0 = .62 + .38 * age
  // свет и дерево неподвижны: тени считаем один раз
  renderer.shadowMap.enabled = !software
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const status = (id: string): Status | undefined => (tree[id] ?? second?.[id])?.s
  const camera = new T.PerspectiveCamera(36, 1, .1, 100)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = .15
  controls.minPolarAngle = .18
  controls.maxPolarAngle = Math.PI * .53
  controls.minDistance = 2.2
  controls.maxDistance = 44
  controls.zoomToCursor = true
  controls.rotateSpeed = .65
  const overlay = document.createElement('canvas')
  const ctx = overlay.getContext('2d')!
  host.replaceChildren(renderer.domElement, overlay)
  const points = new Map(nodes.map(n => [n.id, { n, x: 0, y: 0, z: 0, radius: 0 }]))
  const edges = nodes.flatMap(n => n.needs.flatMap(need => {
    const source = points.get(need.id)
    if (!source) return []
    const mid = positions.get(n.id)!.clone().lerp(positions.get(need.id)!, .5)
    mid.y += .58
    mid.multiply(new T.Vector3(1.19, 1, 1.19))
    return [{ a: source, b: points.get(n.id)!, mid, magic: source.n.kind === 'magic' || n.kind === 'magic' }]
  }))

  // Один экземпляр геометрии на вид и страну, фильтр меняет только буферы.
  const groups = [tree, second].flatMap((data, layer) => !data ? [] :
    (Object.keys(kinds) as Knowledge['kind'][]).map(kind => {
      const members = nodes.filter(n => n.kind === kind && data[n.id] && !SPROUT.has(n.id))
      const mesh = new T.InstancedMesh(shapes[kind](), new T.MeshPhongMaterial(layer
        ? { transparent: true, depthWrite: false, opacity: .43, side: T.BackSide }
        : { flatShading: true, shininess: 22 }), members.length)
      mesh.frustumCulled = false
      scene.add(mesh)
      return { mesh, members, data, layer }
    }))
  // плоды выросших ветвей: золотой — знают, иной цвет — по статусу; почка зелёная и острая
  const sprouts = nodes.filter(n => SPROUT.has(n.id))
  const fruit = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .3, emissive: 0x5a4218, emissiveIntensity: .8 }), Math.max(1, sprouts.length))
  const bud = new T.InstancedMesh(new T.OctahedronGeometry(1).scale(.62, 1.5, .62), new T.MeshStandardMaterial({ roughness: .4, emissive: 0x3f8f2c, emissiveIntensity: .9 }), Math.max(1, sprouts.length))
  fruit.frustumCulled = bud.frustumCulled = false
  scene.add(fruit, bud)
  let visible = new Set(nodes.map(n => n.id)), selected = '', hover = '', focus = ''
  let near = new Set<string>()
  const size = (n: Knowledge) => (SPROUT.has(n.id) ? (buds.has(n.id) ? .075 : .045) : n.only ? .2 : .15) * (n.id === focus ? 1.42 : 1) * (.5 + .5 * age)
  function stones() {
    focus = hover || selected
    near = new Set([focus])
    for (const { a, b } of edges) {
      if (a.n.id === focus) near.add(b.n.id)
      if (b.n.id === focus) near.add(a.n.id)
    }
    const obj = new T.Object3D()
    for (const { mesh, members, data, layer } of groups) {
      mesh.count = 0
      for (const n of members) {
        if (!visible.has(n.id)) continue
        obj.position.copy(positions.get(n.id)!)
        obj.scale.setScalar(size(n) * (layer ? 1.53 : 1))
        obj.rotation.y = n.tier * .41 + .45
        obj.updateMatrix()
        const c = new T.Color(color(data[n.id]?.s))
        if (focus && !near.has(n.id)) c.multiplyScalar(.34)
        mesh.setMatrixAt(mesh.count, obj.matrix)
        mesh.setColorAt(mesh.count++, c)
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    fruit.count = bud.count = 0
    for (const n of sprouts) {
      if (!visible.has(n.id)) continue
      const b = buds.has(n.id), mesh = b ? bud : fruit
      obj.position.copy(positions.get(n.id)!)
      obj.rotation.set(0, 0, 0)
      obj.scale.setScalar(size(n) * (n.id === focus ? 1.5 : 1))
      obj.updateMatrix()
      const c = new T.Color(b ? '#8fe06a' : color(status(n.id)))
      if (focus && !near.has(n.id)) c.multiplyScalar(.45)
      mesh.setMatrixAt(mesh.count, obj.matrix)
      mesh.setColorAt(mesh.count++, c)
    }
    for (const mesh of [fruit, bud]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
    foliage.color.set(visible.size < nodes.length ? '#6f7a6c' : focus ? '#b4bbae' : '#ffffff')
    invalidate()
  }

  let width = 0, height = 0, home = 19, frame = 0
  let goal: { eye: T.Vector3; center: T.Vector3 } | null = null
  let drawn: Point[] = [], labels: Label[] = []
  let hoveredLabel: Label | undefined
  let moving = false
  const widths = new Map<string, number>()
  const v = new T.Vector3()
  function project(p: T.Vector3) {
    v.copy(p).project(camera)
    v.x = (1 + v.x) * width / 2
    v.y = (1 - v.y) * height / 2
    return v
  }

  function paint() {
    // Сохраняем глубину и при отдалении на узком экране.
    fog.near = Math.max(4, controls.getDistance() - 1)
    fog.far = fog.near + 18
    renderer.render(scene, camera)
    ctx.clearRect(0, 0, width, height)
    drawn = []
    const factor = height / (2 * Math.tan(Math.PI / 10))
    for (const p of points.values()) {
      if (!visible.has(p.n.id)) continue
      const pos = positions.get(p.n.id)!
      const screen = project(pos)
      p.x = screen.x
      p.y = screen.y
      p.z = screen.z
      p.radius = size(p.n) * factor / pos.distanceTo(camera.position)
      if (Math.abs(p.z) < 1 && p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height) drawn.push(p)
    }
    // Кривые проецируются из пространства дерева. Острие нити указывает на следствие.
    if (focus) for (const { a, b, mid, magic } of edges) {
      if (!visible.has(a.n.id) || !visible.has(b.n.id) || Math.max(Math.abs(a.z), Math.abs(b.z)) >= 1) continue
      const incoming = b.n.id === focus, active = incoming || a.n.id === focus
      // нити видны только у выбранного: дерево не должно прятаться за паутиной
      if (!active) continue
      const m = project(mid)
      const ink = active ? (incoming ? '#73fbe5' : '#ffca69') : magic ? '#5fecea' : '#d8b478'
      ctx.strokeStyle = ctx.fillStyle = ink
      ctx.globalAlpha = active ? .96 : magic ? .5 : .21
      ctx.lineWidth = active ? 2 : 1
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.quadraticCurveTo(m.x, m.y, b.x, b.y)
      ctx.stroke()
      const dx = b.x - a.x, dy = b.y - a.y
      if (Math.hypot(dx, dy) < 24 && !active) continue
      const t = .65, u = 1 - t
      const x = u * u * a.x + 2 * t * u * m.x + t * t * b.x
      const y = u * u * a.y + 2 * t * u * m.y + t * t * b.y
      const angle = Math.atan2(u * (m.y - a.y) + t * (b.y - m.y), u * (m.x - a.x) + t * (b.x - m.x))
      const l = active ? 10 : 5
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (const d of [-.42, .42]) ctx.lineTo(x - l * Math.cos(angle + d), y - l * Math.sin(angle + d))
      ctx.fill()
    }
    ctx.globalAlpha = 1
    drawn.sort((a, b) => b.z - a.z)
    for (const p of drawn) {
      const { x, y, radius: r, n } = p
      const mark = status(n.id)
      if (SPROUT.has(n.id) && !near.has(n.id) && r < 9) continue
      const lit = !focus || near.has(n.id)
      const tint = buds.has(n.id) ? '#9be87a' : color(mark)
      const special = n.only || mark === 'тайна' || mark === 'запрет'
      if (lit && (special || n.kind === 'magic' || near.has(n.id))) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.9)
        glow.addColorStop(0, (n.kind === 'magic' ? '#54faff' : tint) + (near.has(n.id) ? 'ab' : '55'))
        glow.addColorStop(1, 'transparent')
        ctx.fillStyle = glow
        ctx.fillRect(x - 3 * r, y - 3 * r, 6 * r, 6 * r)
      }
      if (lit && (near.has(n.id) || n.only || (second?.[n.id] && second[n.id]?.s !== tree[n.id]?.s))) {
        ctx.beginPath()
        ctx.arc(x, y, r * (second ? 1.6 : 1.34) + 1, 0, Math.PI * 2)
        ctx.strokeStyle = n.id === focus ? '#fff5db' : second?.[n.id] ? color(second[n.id]?.s) + 'bb' : tint
        ctx.lineWidth = near.has(n.id) ? 1.7 : 1
        ctx.stroke()
      }
      if (!lit || (r < 5 && !special)) continue
      ctx.save()
      ctx.translate(x, y)
      const scale = Math.min(1.6, Math.max(special ? .85 : .6, r / 10))
      ctx.scale(scale, scale)
      ctx.translate(-8, -8)
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.lineWidth = 2.1
      ctx.strokeStyle = '#0c1820'
      if (mark) ctx.stroke(paths.get(mark)!)
      ctx.restore()
    }
    caption()
  }

  function caption() {
    labels = []
    const rank = ({ n }: Point) => n.id === focus ? 4 : near.has(n.id) ? 3 : n.only ? 2 : SPROUT.has(n.id) ? -1 : tree[n.id]?.how ? 1 : 0
    const order = drawn.slice().reverse().sort((a, b) => rank(b) - rank(a))
    ctx.textBaseline = 'middle'
    ctx.font = '600 14px "Alegreya Sans", sans-serif'
    for (const p of order) {
      const { x, y, n } = p
      if (focus && !near.has(n.id)) continue
      if (SPROUT.has(n.id) && !near.has(n.id) && p.radius < 7) break
      const main = n.id === focus
      const title = n.name + (main ? ' · ' + (status(n.id) ?? (buds.has(n.id) ? 'можно изучить' : 'нет')) : '')
      if (!widths.has(title)) widths.set(title, Math.ceil(ctx.measureText(title).width) + 18)
      const w = Math.min(width - 16, widths.get(title)!)
      const gap = Math.max(12, p.radius * 1.5 + 5)
      const right = x > width / 2 ? 1 : -1
      const starts = [right, -right].map(d => d === 1 ? x + gap : x - gap - w)
      const candidates = [0, -23, 23, -46, 46].flatMap(dy => starts.map(left => ({ x: left, y: y + dy })))
      if (n.only || main) {
        const left = T.MathUtils.clamp(x - w / 2, 8, width - w - 8)
        for (const dy of [-1, 1]) candidates.push({ x: left, y: y + dy * (gap + 12) })
      }
      const free = (s: { x: number; y: number }) => s.x >= 6 && s.x + w <= width - 6 &&
        s.y >= 15 && s.y <= height - 33 && !(s.x < 155 && s.y < 53) && !(s.x + w > width - 54 && s.y < 145) &&
        !labels.some(l => Math.abs(l.y - s.y) < 28 && l.x < s.x + w + 6 && l.x + l.w > s.x - 6)
      const covers = (s: { x: number; y: number }, q: Point) => {
        const r = q.radius * (second || q.n.only || near.has(q.n.id) ? 1.65 : 1)
        return Math.abs(q.y - s.y) < 12 + r && q.x > s.x - r && q.x < s.x + w + r
      }
      let label = candidates.find(s => free(s) && !drawn.some(q => covers(s, q)))
      if (!label && !near.has(n.id) && !n.only) continue
      // При плотной кроне ищем место для соседей вдоль внешнего края.
      if (!label) {
        const left = x < width / 2 ? 8 : width - w - 8
        let best = Infinity
        for (let cy = 17; cy <= height - 33; cy += 14) {
          const s = { x: left, y: cy }
          if (!free(s) || covers(s, p)) continue
          let score = Math.abs(cy - y)
          for (const q of drawn) {
            if (score >= best) break
            if (covers(s, q)) score += q.n.only || near.has(q.n.id) ? 240 : 38
          }
          if (score < best) { best = score; label = s }
        }
      }
      if (!label) continue
      const { x: left, y: cy } = label
      labels.push({ p, x: left, y: cy, w })
      const tint = buds.has(n.id) ? '#9be87a' : color(status(n.id))
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(Math.max(left, Math.min(left + w, x)), cy)
      ctx.strokeStyle = tint + '99'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.beginPath()
      ctx.roundRect(left, cy - 11, w, 22, 4)
      ctx.fillStyle = '#0c191ff2'
      ctx.fill()
      if (main || n.only) ctx.stroke()
      ctx.fillStyle = tint
      ctx.fillText(title, left + 9, cy + 1, w - 18)
      if (labels.length >= (width < 490 ? 6 : 11)) break
    }
  }

  let lastFrame = 0
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(now => {
      frame = 0
      if (goal) {
        const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-T.MathUtils.clamp(now - lastFrame, 0, 100) / 80)
        camera.position.lerp(goal.eye, step)
        controls.target.lerp(goal.center, step)
        if (camera.position.distanceTo(goal.eye) + controls.target.distanceTo(goal.center) < .01) goal = null
        else invalidate()
      }
      lastFrame = now
      controls.update()
      paint()
    })
  }
  function move(center: T.Vector3, distance: number, reset = false) {
    lastFrame = performance.now()
    const dir = reset ? new T.Vector3(.27, .17, 1) : camera.position.clone().sub(controls.target)
    goal = { center, eye: dir.setLength(T.MathUtils.clamp(distance, 2.2, 44)).add(center) }
    invalidate()
  }
  function reset() { move(middle.clone(), home, true) }
  // В системе координат камеры вписываем обе стороны пути, сохраняя угол обзора.
  function focusPath(pos: T.Vector3) {
    const inverse = camera.quaternion.clone().invert()
    const path = [...near].filter(id => visible.has(id)).map(id => positions.get(id)!.clone().applyQuaternion(inverse))
    const center = pos.clone().multiplyScalar(.78).applyQuaternion(inverse)
    const fit = () => {
      const tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
      return Math.max(...path.map(p => p.z - center.z + Math.max(
        (Math.abs(p.x - center.x) + .55) / camera.aspect, Math.abs(p.y - center.y) + .55
      ) / (tan * .83)))
    }
    if (fit() > 13) new T.Box3().setFromPoints(path).getCenter(center)
    const distance = Math.max(SPROUT.has(focus) ? 6.5 : 13, fit())
    move(center.applyQuaternion(camera.quaternion), distance)
  }
  function resize() {
    if (width === host.clientWidth && height === host.clientHeight) return
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    const ratio = Math.min(devicePixelRatio, width < 600 ? 1.35 : 1.75)
    // Подписи и выбор узлов остаются в исходном разрешении даже без видеокарты.
    renderer.setPixelRatio(software ? Math.min(ratio, .75) : ratio)
    renderer.setSize(width, height)
    overlay.width = width * ratio
    overlay.height = height * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    home = Math.min(44, Math.max(21, 24 / camera.aspect)) * near0
    controls.target.copy(middle)
    camera.position.set(.27, .17, 1).setLength(home).add(controls.target)
    goal = null
    invalidate()
  }

  function pick(e: PointerEvent) {
    const bounds = overlay.getBoundingClientRect()
    const x = e.clientX - bounds.left, y = e.clientY - bounds.top
    // При наведении подпись расширяется. Пока мышь над исходной надписью,
    // клик должен выбирать тот же камень, даже если его подпись сместилась.
    const inside = (l: Label) => x >= l.x && x <= l.x + l.w && Math.abs(y - l.y) < 12
    if (hoveredLabel && inside(hoveredLabel)) return hoveredLabel.p.n.id
    const hit = labels.find(inside)
    hoveredLabel = e.pointerType === 'mouse' ? hit : undefined
    if (hit) return hit.p.n.id
    let best = Infinity, id = ''
    for (const p of drawn) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d <= best && d < Math.max(e.pointerType === 'touch' ? 18 : 10, p.radius * 1.35) && (d < best || !SPROUT.has(p.n.id))) {
        best = d
        id = p.n.id
      }
    }
    return id
  }
  let tap: PointerEvent | null = null
  function highlight(id: string) {
    if (!id) hoveredLabel = undefined
    if (id === hover) return
    hover = id
    host.style.cursor = id ? 'pointer' : ''
    stones()
  }
  const events = new AbortController()
  const opts = { signal: events.signal }
  host.addEventListener('pointerdown', e => { tap = e.isPrimary ? e : null }, opts)
  host.addEventListener('pointermove', e => {
    if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 5) tap = null
    if (e.pointerType === 'mouse') highlight(e.buttons ? '' : pick(e))
  }, opts)
  host.addEventListener('pointerleave', () => highlight(''), opts)
  host.addEventListener('pointercancel', () => { tap = null }, opts)
  host.addEventListener('pointerup', e => {
    if (tap?.pointerId === e.pointerId && e.button === 0) {
      const id = pick(e)
      if (!id || visible.has(id)) choose(id)
    }
    tap = null
  }, opts)
  const observer = new ResizeObserver(resize)
  document.fonts.ready.then(() => {
    widths.clear()
    if (!events.signal.aborted) invalidate()
  })
  observer.observe(host)
  controls.addEventListener('start', () => { goal = null; moving = true })
  controls.addEventListener('end', () => { moving = false; invalidate() })
  controls.addEventListener('change', invalidate)
  resize()
  return {
    display(subset: Knowledge[], id: string) {
      visible = new Set(subset.map(n => n.id))
      hover = ''
      hoveredLabel = undefined
      host.style.cursor = ''
      selected = id
      stones()
      const pos = positions.get(id)
      if (pos) focusPath(pos)
      else if (subset.length && subset.length < 10) {
        const box = new T.Box3().setFromPoints(subset.map(n => positions.get(n.id)!))
        const size = box.getSize(new T.Vector3())
        move(box.getCenter(new T.Vector3()), Math.min(home, 6 + 1.8 * Math.max(size.y, Math.hypot(size.x, size.z) / camera.aspect)))
      } else reset()
    },
    reset,
    zoom: (k: number) => move(controls.target.clone(), controls.getDistance() * k),
    dispose() {
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      controls.dispose()
      scene.traverse(o => {
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.Mesh || o instanceof T.Line) { o.geometry.dispose(); o.material.dispose() }
      })
      renderer.dispose()
      host.replaceChildren()
    }
  }
}
