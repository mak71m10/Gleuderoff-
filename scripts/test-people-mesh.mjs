import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'
import * as T from 'three'
const bundle = buildSync({
  stdin: {
    contents: ['city3dRaces', 'city3d/citizens', 'city3d/wardrobe', 'city3d/citizenBody']
      .map(f => "export * from './" + f + "'").join('\n'), resolveDir: process.cwd() + '/src/renderer/src'
  }, platform: 'node', bundle: true, format: 'cjs', packages: 'external', logLevel: 'error', loader: { '.webp': 'empty', '.bin': 'empty' }, write: false
})
const mod = { exports: {} }
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url))
const { RACES, wardrobe, createCitizens } = mod.exports
function outfit(seed, role = 'man', race = RACES[0], style = 'empire') {
  return wardrobe(style === 'coast' ? 'Западная Яна' : 'Империя', style)({ seed, role, race, skin: race.skin[0], hair: race.hair[0], cloth: '#345151', legs: '#443833', skirt: role === 'woman' ? '#565062' : null })
}
const scene = new T.Scene(), citizens = createCitizens(scene, 2)
function show(look, fine = true, ph = 0) {
  citizens.show([{ key: look, look, ph, moving: true, x: 0, y: 0, z: 0, a: 0, scale: 1, fine }], 2)
  scene.updateMatrixWorld()
  return scene.children.find(c => c.visible)
}
// Пересекаем настоящий скинненный подол лучом от оси к каждой точке ноги.
// На косом нижнем крае нога уже может быть открыта.
const material = new T.MeshBasicMaterial()
function clearance(mesh, audit) {
  const v = new T.Vector3(), hit = v.clone(), ray = new T.Ray()
  const rows = audit.hems.map(row => row.map(id => mesh.getVertexPosition(id, new T.Vector3())))
  const levels = rows.map(row => row.map(p => p.y))
  const min = levels.map(a => Math.min(...a)), max = levels.map(a => Math.max(...a))
  let gap = Infinity
  for (const id of audit.legs) {
    mesh.getVertexPosition(id, v)
    if (v.y < min.at(-1)) continue
    ray.origin.set(0, v.y, 0)
    ray.direction.subVectors(v, ray.origin).normalize()
    let found = false
    for (let j = 1; j < rows.length; j++) {
      if (v.y > max[j - 1] || v.y < min[j]) continue
      const bottom = rows[j], top = rows[j - 1]
      for (let i = 0; i < bottom.length; i++) {
        const k = (i + 1) % bottom.length
        if (ray.intersectTriangle(bottom[i], bottom[k], top[k], false, hit) ||
          ray.intersectTriangle(bottom[i], top[k], top[i], false, hit)) {
          found = true
          gap = Math.min(gap, hit.sub(v).dot(ray.direction))
        }
      }
    }
    assert.ok(found || v.y <= max.at(-1), 'Отверстие в подоле')
  }
  assert.ok(Number.isFinite(gap))
  return gap
}
const roles = ['man', 'woman', 'guard', 'vendor', 'child']
const styles = ['empire', 'coast', 'south', 'odzukava', 'orda']
const limits = [1800, 9000], peak = [0, 0]
const a = new T.Vector3(), b = a.clone(), c = a.clone(), normal = a.clone()
function geometry(mesh, fine, label) {
  const g = mesh.geometry, attr = g.attributes, p = attr.position
  const level = Number(fine)
  assert.equal(g.groups.length, 0)
  peak[level] = Math.max(peak[level], g.index.count / 3)
  assert.ok(peak[level] <= limits[level], label + ' треугольники ' + peak[level])
  for (const key of Object.keys(attr)) assert.ok(attr[key].array.every(Number.isFinite), key)
  let mixed = 0
  for (let i = 0; i < p.count; i++) {
    let total = 0
    for (let j = 0; j < 4; j++) {
      const w = attr.skinWeight.array[i * 4 + j]
      assert.ok(w >= 0 && w <= 1 && attr.skinIndex.array[i * 4 + j] < mesh.skeleton.bones.length)
      total += w
      if (w > 0 && w < 1) mixed++
    }
    assert.ok(Math.abs(total - 1) < 1e-6)
    assert.ok(Math.abs(normal.fromBufferAttribute(attr.normal, i).length() - 1) < 1e-5, label + ' нормаль ' + i)
  }
  assert.ok(mixed > 100)
  const ix = g.index.array
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i])
    b.fromBufferAttribute(p, ix[i + 1]).sub(a)
    c.fromBufferAttribute(p, ix[i + 2]).sub(a)
    normal.fromBufferAttribute(attr.normal, ix[i])
    normal.add(a.fromBufferAttribute(attr.normal, ix[i + 1])).add(a.fromBufferAttribute(attr.normal, ix[i + 2]))
    if (b.cross(c).dot(normal) <= 0) throw Error(label + ' вывернута грань ' + i / 3 + ' ' + a.fromBufferAttribute(p, ix[i]).toArray())
  }
}
let distance = Infinity
for (const fine of [false, true]) for (let i = 0; i < RACES.length * 3; i++) {
  const race = RACES[i % RACES.length]
  const look = outfit((i * 2654435761) >>> 0, roles[i % 5], race, styles[Math.floor(i / 5) % 5])
  const label = [i, race.id, look.cut, look.role, fine].join(' ')
  const audit = { hems: [], legs: [], layers: [] }
  const animate = mod.exports.inspectCitizen(look, fine, audit, material)
  const mesh = animate(0)
  geometry(mesh, fine, label)
  assert.ok(audit.layers.length > 200)
  for (let j = 0; j < 8; j++) {
    animate(j * Math.PI / 4)
    for (const { id, inner, outer, normal } of audit.layers) {
      mesh.applyBoneTransform(id, a.copy(inner))
      mesh.applyBoneTransform(id, b.copy(outer))
      mesh.applyBoneTransform(id, c.copy(inner).add(normal))
      assert.ok(b.sub(a).dot(c.sub(a)) > 1e-6, label + ' порядок слоёв ' + id)
    }
    const gap = clearance(mesh, audit)
    assert.ok(gap > 0, label + ' фаза ' + j + ' зазор ' + gap)
    distance = Math.min(gap, distance)
  }
  assert.ok(clearance(animate(0, false), audit) > 0, label + ' положение стоя')
  mesh.geometry.dispose()
  mesh.skeleton.dispose()
}
material.dispose()

// Обмер силуэта в одной и той же исходной позе. Срезы каждые 25 мм,
// ширину округляем до сантиметров. Не учитываем цвета, UV и число вершин.
function silhouette(g) {
  const p = g.attributes.position, ix = g.index.array
  const out = []
  for (let axis of [0, 2]) {
    const low = Array(80).fill(0), high = low.slice()
    for (let i = 0; i < ix.length; i++) {
      const j = ix[i], k = ix[i % 3 === 2 ? i - 2 : i + 1]
      const y = p.getY(j) * 40, end = p.getY(k) * 40
      if (end <= y) continue
      const x = p.array[j * 3 + axis], dx = p.array[k * 3 + axis] - x
      for (let h = Math.max(0, Math.ceil(y)); h < end && h < 80; h++) {
        const u = x + dx * (h - y) / (end - y)
        low[h] = Math.min(low[h], u)
        high[h] = Math.max(high[h], u)
      }
    }
    out.push(...high.map((x, j) => Math.round((x - low[j]) * 100)))
  }
  return out.join(',')
}
// Проверяем опору на реальной подошве после смешивания костей.
for (const role of ['man', 'woman']) {
  const look = outfit(123, role)
  const stride = mod.exports.strideFor(look)
  const mesh = show(look, true)
  const p = mesh.geometry.attributes.position
  const sole = []
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -.043 && p.getX(i) < 0) sole.push(i)
  assert.ok(sole.length >= 12)
  const contact = sole.map(id => mesh.getVertexPosition(id, new T.Vector3()))
  for (let j = 0; j <= 32; j++) {
    show(look, true, j * Math.PI / 32)
    for (const [k, id] of sole.entries()) {
      mesh.getVertexPosition(id, a)
      a.z += j * stride / 64
      assert.ok(Math.abs(a.y) < 1e-6 && a.distanceTo(contact[k]) < 1e-6, 'Скольжение подошвы')
    }
  }
}

const silhouettes = new Set()
let previous
for (let i = 0; i < 500; i++) {
  const seed = i * 2654435761 >>> 0
  const look = outfit(seed)
  const mesh = show(look)
  geometry(mesh, true, 'seed ' + seed)
  const shape = silhouette(mesh.geometry)
  assert.notEqual(shape, previous, 'Повтор у соседей ' + i)
  previous = shape
  silhouettes.add(shape)
  if (i % 50 === 0) {
    const copy = show(outfit(seed))
    for (const key of Object.keys(mesh.geometry.attributes))
      assert.deepEqual(copy.geometry.attributes[key].array, mesh.geometry.attributes[key].array)
    assert.deepEqual(copy.geometry.index.array, mesh.geometry.index.array)
  }
}
assert.ok(silhouettes.size >= 300)
citizens.dispose()
const queue = createCitizens(scene, 12)
const poses = Array.from({ length: 12 }, (_, i) => ({ key: {}, look: outfit(i), scale: 1, ph: 0, x: 0, y: 0, z: 0, a: 0, moving: false, fine: i < 4 }))
queue.show(poses, 0)
assert.ok(scene.children.length > 0 && scene.children.length <= 3)
for (let i = 1; i <= 12; i++)queue.show(poses, i)
assert.ok(poses.every(p => queue.visible(p.key)))
const stable = scene.children.slice()
queue.show(poses, 13)
assert.ok(stable.every((mesh, i) => mesh === scene.children[i]))
const hand = new T.Vector3()
const torch = { ...poses[0], torch: true, lift: 0 }
queue.show([torch], 1)
assert.ok(queue.hand(torch.key, hand))
const low = hand.y
queue.show([{ ...torch, lift: 1 }], 2)
assert.ok(queue.hand(torch.key, hand) && hand.y > low + .15)
assert.ok(!queue.hand(poses[1].key, hand))
queue.dispose()
assert.equal(scene.children.length, 0)
console.log('Народы', RACES.length, '· силуэты', silhouettes.size, '/ 500 · треугольники улица/вблизи', peak, '· минимальный зазор, мм', (distance * 1000).toFixed(2))
