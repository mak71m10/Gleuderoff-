const clamp = (x, lo, hi) => Math.min(hi, Math.max(x, lo))

export function createMap(canvas, w, ids, shields, select) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const paint = document.createElement('canvas').getContext('2d')
  const tip = document.querySelector('#tip')
  const tiles = new Map(), pointers = new Map()
  let width, height, scale, minScale, ratio, left, top, frame, layer, loading
  let selected, world, markers = [], borders = true, moved, origin
  const toCol = w.cols / w.width, toRow = w.rows / w.height
  const at = (x, y) => x >= 0 && y >= 0 && x < w.width && y < w.height
    ? world.owners[ids[Math.floor(y * toRow) * w.cols + Math.floor(x * toCol)]] : null

  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function position(x, y, zoom) {
    scale = clamp(zoom, minScale, 2)
    left = clamp(x, -w.width * scale + width * .4, width * .6)
    top = clamp(y, -w.height * scale + height * .4, height * .6)
    tip.hidden = true
    layer = null
    redraw()
  }
  function fit() {
    position((width - w.width * minScale) / 2, (height - w.height * minScale) / 2, minScale)
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2400000 / (width * height)))
    canvas.width = paint.canvas.width = Math.round(width * ratio)
    canvas.height = paint.canvas.height = Math.round(height * ratio)
    minScale = Math.min(width / w.width, height / w.height)
    fit()
    if (width < 680 && height > width) zoomBy(Math.min(3.6, height / w.height / scale))
    if (selected) focus(selected)
  }
  function zoomBy(factor, x = width / 2, y = height / 2) {
    const next = clamp(scale * factor, minScale, 2)
    position(x - (x - left) * next / scale, y - (y - top) * next / scale, next)
  }
  function anchor(s) {
    const { x, y } = s.label
    return at(x, y) === s ? s.label : s.center
  }
  function focus(s) {
    const p = anchor(s)
    if (!p) return
    const card = document.querySelector('aside').getBoundingClientRect()
    const bottom = card.width >= width * .9
    const z = Math.max(scale, Math.min(1, Math.min(width, height) / (125 * Math.sqrt(s.land.length))))
    position((width + (bottom ? 0 : card.right)) / 2 - p.x * z,
      (height - (bottom ? card.height : 0)) / 2 - p.y * z, z)
  }

  // Держим только видимые тайлы и небольшой запас. До загрузки под ними виден общий план.
  function terrain(z) {
    const step = 1024 / 2 ** z
    const x0 = Math.max(0, Math.floor(-left / scale / step))
    const y0 = Math.max(0, Math.floor(-top / scale / step))
    const x1 = Math.min(w.width, (width - left) / scale) / step
    const y1 = Math.min(w.height, (height - top) / scale) / step
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
      const url = './tiles/' + z + '/' + x + '_' + y + '.webp'
      let img = tiles.get(url)
      if (!img) {
        img = new Image()
        img.onload = img.onerror = redraw
        img.src = url
      }
      tiles.delete(url)
      tiles.set(url, img)
      if (!img.naturalWidth) {
        loading ||= !img.complete
        continue
      }
      const dx = Math.round(left + x * step * scale), dy = Math.round(top + y * step * scale)
      const sw = Math.min(step, w.width - x * step), sh = Math.min(step, w.height - y * step)
      ctx.drawImage(img, 0, 0, sw * 2 ** z, sh * 2 ** z, dx, dy,
        Math.round(left + (x * step + sw) * scale) - dx,
        Math.round(top + (y * step + sh) * scale) - dy)
    }
  }

  // Считаем заливку только для пикселей экрана. Соседние провинции
  // одного владельца получают один код, в том числе при смене даты.
  function tint() {
    const cw = canvas.width, ch = canvas.height
    const image = paint.createImageData(cw, ch)
    const colors = [0], keys = new Uint16Array(65536)
    let chosen = -1
    for (const s of world.states.values()) {
      if (s === selected) chosen = colors.length
      const rgb = parseInt(s.color.slice(1), 16)
      const alpha = !borders ? (s === selected ? 65 : 0) : selected ? (s === selected ? 125 : 51) : 88
      colors.push((alpha << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16))
      s.key = colors.length - 1
    }
    world.owners.forEach((s, id) => { keys[id] = s?.key || 0 })
    const pixels = new Uint32Array(image.data.buffer)
    const land = new Uint16Array(pixels.length)
    const cols = new Int32Array(cw)
    for (let x = 0; x < cw; x++) cols[x] = Math.floor(((x + .5) / ratio - left) / scale * toCol)
    for (let y = 0; y < ch; y++) {
      const row = Math.floor(((y + .5) / ratio - top) / scale * toRow)
      if (row < 0 || row >= w.rows) continue
      for (let x = 0; x < cw; x++) {
        const col = cols[x]
        if (col >= 0 && col < w.cols) land[y * cw + x] = keys[ids[row * w.cols + col]]
      }
    }
    const gap = Math.max(1, Math.round(ratio))
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x, k = land[i]
      if (!k) continue
      const d = k === chosen ? gap * 3 : gap
      const edge = (x >= d && land[i - d] !== k) || (x + d < cw && land[i + d] !== k) ||
        (y >= d && land[i - d * cw] !== k) || (y + d < ch && land[i + d * cw] !== k)
      pixels[i] = edge && k === chosen ? 0xff83ddff : edge && borders ? 0xc9221411 : colors[k]
    }
    paint.putImageData(image, 0, 0)
    return paint.canvas
  }

  function labels() {
    markers = []
    const ordered = [...world.states.values()].sort((a, b) => (b === selected) - (a === selected) || b.land.length - a.land.length)
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    for (const s of ordered) {
      const p = anchor(s)
      if (!p) continue
      const x = Math.round(left + p.x * scale), y = Math.round(top + p.y * scale)
      const importance = Math.sqrt(s.land.length) * scale
      if (importance < .87 && s !== selected) continue
      const size = Math.round(clamp(12 + importance * 1.15, 13, 21))
      const shield = shields[s.shield]
      const h = shield ? Math.round(size * 1.95) : 0
      ctx.font = size + 'px Kurale, Georgia, serif'
      const half = ctx.measureText(s.name).width / 2 + 5
      const a = x - half, b = x + half, c = y - h / 2, d = y + h / 2 + size + 3
      if (a < 0 || b > width || c < 0 || d > height ||
        markers.some(m => a < m.b && b > m.a && c < m.d && d > m.c)) continue
      markers.push({ a, b, c, d, s })
      ctx.shadowColor = '#030c14'
      ctx.shadowBlur = 5
      if (shield?.naturalWidth) ctx.drawImage(shield, x - h / 2, c, h, h)
      ctx.strokeStyle = '#09141fd9'
      ctx.lineWidth = 3
      ctx.strokeText(s.name, x, d - 5)
      ctx.shadowBlur = 0
      ctx.fillStyle = s === selected ? '#ffdb87' : '#fff5db'
      ctx.fillText(s.name, x, d - 5)
    }
  }
  function draw() {
    frame = null
    if (!world || !width || !height) return
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.fillStyle = '#081822'
    ctx.fillRect(0, 0, width, height)
    loading = false
    terrain(-3)
    const z = clamp(Math.ceil(Math.log2(scale * ratio)), -3, 0)
    if (z !== -3) terrain(z)
    canvas.setAttribute('aria-busy', loading)
    while (tiles.size > 24) tiles.delete(tiles.keys().next().value)
    if (borders || selected) ctx.drawImage(layer ||= tint(), 0, 0, width, height)
    labels()
    document.querySelector('#minus').disabled = scale <= minScale
    document.querySelector('#plus').disabled = scale >= 2
  }

  const hit = (x, y) => markers.find(m => x >= m.a && x <= m.b && y >= m.c && y <= m.d)?.s ||
    at((x - left) / scale, (y - top) / scale)
  const point = e => ({ x: e.offsetX, y: e.offsetY })
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  canvas.onpointerdown = e => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, point(e))
    origin = point(e)
    moved = pointers.size > 1
    tip.hidden = true
  }
  canvas.onpointermove = e => {
    const { x, y } = point(e)
    const prev = pointers.get(e.pointerId)
    if (!prev) {
      if (e.pointerType !== 'mouse') return
      const s = hit(x, y)
      canvas.style.cursor = s ? 'pointer' : 'grab'
      tip.hidden = !s
      if (s) {
        tip.textContent = s.name
        tip.style.left = Math.max(0, Math.min(width - tip.offsetWidth, x + 14)) + 'px'
        tip.style.top = Math.min(height - tip.offsetHeight, y + 14) + 'px'
      }
      return
    }
    if (!moved && distance(origin, point(e)) < 5) return
    moved = true
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p !== prev)
      zoomBy(distance(point(e), other) / Math.max(1, distance(prev, other)), other.x, other.y)
    } else position(left + x - prev.x, top + y - prev.y, scale)
    pointers.set(e.pointerId, point(e))
  }
  canvas.onpointerleave = () => { tip.hidden = true }
  canvas.onpointercancel = e => pointers.delete(e.pointerId)
  canvas.onpointerup = e => {
    if (pointers.delete(e.pointerId) && !moved) {
      const country = hit(e.offsetX, e.offsetY)
      select(country)
      if (country) {
        const card = document.querySelector('aside').getBoundingClientRect()
        if (e.clientX <= card.right && e.clientY >= card.top - 24 && e.clientY <= card.bottom) {
          const bottom = card.width >= width * .9
          position(left + (bottom ? 0 : (width + card.right) / 2 - e.offsetX),
            top + (bottom ? (height - card.height) / 2 - e.offsetY : 0), scale)
        }
      }
    }
  }
  canvas.onwheel = e => {
    e.preventDefault()
    zoomBy(Math.exp(clamp(-e.deltaY * .002, -.6, .6)), e.offsetX, e.offsetY)
  }
  canvas.onkeydown = e => {
    const step = { ArrowRight: [-60, 0], ArrowLeft: [60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]
    if (step) position(left + step[0], top + step[1], scale)
    if (['+', '=', '-'].includes(e.key)) zoomBy(e.key === '-' ? 1 / 1.5 : 1.5)
  }
  document.querySelector('#plus').onclick = () => zoomBy(1.5)
  document.querySelector('#minus').onclick = () => zoomBy(1 / 1.5)
  document.querySelector('#reset').onclick = () => { select(null); fit() }
  document.querySelector('#mode').onclick = e => {
    borders = !borders
    e.currentTarget.setAttribute('aria-pressed', borders)
    layer = null
    redraw()
  }
  new ResizeObserver(resize).observe(canvas)
  document.fonts.ready.then(redraw)
  for (const img of shields) img.onload = redraw
  return (data, country, center) => {
    world = data
    selected = country
    layer = null
    tip.hidden = true
    if (center && selected && width) focus(selected)
    redraw()
  }
}
