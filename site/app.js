import { eraOf, formatDate, fromParts, toParts, yearStart } from '../src/renderer/src/calendar.ts'
import { changes, decode, snapshot } from './model.mjs'
import { createMap } from './map.js'
import { createPages } from './pages.js'

const $ = selector => document.querySelector(selector)
function element(tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  return node
}
async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw Error(url + ' · ' + response.status)
  return response
}

async function start() {
  const [w, buffer] = await Promise.all([
    load('./atlas.json').then(r => r.json()),
    load('./borders.bin').then(r => r.arrayBuffer())
  ])
  const shields = w.shields.map(svg => {
    const img = new Image()
    img.alt = ''
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    return img
  })
  const cal = w.calendar
  const days = changes(w, yearStart(cal, cal.rangeFrom))
  const time = $('#time'), finder = $('#finder'), search = $('#search'), results = $('#results')
  const panel = $('aside'), article = $('article')
  const renderMap = createMap($('#map'), w, decode(buffer, w.rows * w.cols), shields, choose)
  let world, selected, slugs = new Map()

  function link(s, kind) {
    const button = element('button')
    if (shields[s.shield]) button.append(shields[s.shield].cloneNode())
    button.append(s.name)
    if (kind) button.append(element('small', kind, kind === 'Война' ? 'war' : kind === 'Союз' ? 'ally' : ''))
    button.onclick = () => { choose(s, true); $('#close').focus({ preventScroll: true }) }
    return button
  }

  function card(s) {
    article.replaceChildren()
    const title = element('div', '', 'title')
    if (shields[s.shield]) title.append(shields[s.shield].cloneNode())
    title.append(element('h1', s.name))
    const leader = element('div', '', 'leader')
    if (w.portraits[s.rulerId]) {
      const portrait = new Image()
      portrait.alt = s.ruler
      portrait.src = w.portraits[s.rulerId]
      portrait.onerror = () => portrait.remove()
      leader.append(portrait)
    }
    const name = element('div')
    const titleText = s.rulerTitle && !s.ruler?.startsWith(s.rulerTitle + ' ') ? s.rulerTitle : 'Правитель'
    name.append(element('small', titleText), element('h2', s.ruler || 'Нет сведений'))
    leader.append(name)
    const details = element('dl')
    for (const [label, value] of [['Столица', s.capital], ['Строй', s.government], ['Религия', s.religion]]) {
      details.append(element('dt', label), element('dd', value || 'Нет сведений'))
    }
    article.append(title, leader, details, element('div', 'Отношения', 'caption'))
    if (!s.links.size) article.append(element('p', 'Нет сведений на эту дату'))
    const order = ['Война', 'Союз', 'Сюзерен', 'Вассал']
    for (const [other, type] of [...s.links].sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]))) {
      article.append(link(other, type))
    }
    if (slugs.has(s.id)) {
      const more = element('a', 'Подробнее о стране', 'full')
      more.href = '#/strana/' + slugs.get(s.id)
      leader.after(more)
    }
    panel.scrollTop = 0
  }
  function choose(s, center = false) {
    results.hidden = true
    search.value = ''
    selected = s
    panel.hidden = !s
    if (s) card(s)
    renderMap(world, s, center)
  }
  $('#close').onclick = () => { choose(null); $('#map').focus() }
  function showResults() {
    const normalize = text => text.trim().toLowerCase().replaceAll('ё', 'е')
    const query = normalize(search.value)
    const list = [...world.states.values()].filter(s => normalize(s.name).includes(query))
    results.replaceChildren(...list.sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(s => link(s)))
    if (!list.length) results.append(element('p', 'На эту дату страна не найдена'))
    results.hidden = false
    results.scrollTop = 0
  }
  search.onfocus = search.oninput = search.onclick = showResults
  finder.onkeydown = e => {
    if (e.key === 'Enter' && e.target === search) results.querySelector('button')?.click()
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = e.target === search ? results.firstElementChild : e.target.nextElementSibling
      next?.focus()
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = e.target === search ? results.lastElementChild : e.target.previousElementSibling || search
      prev?.focus()
    }
  }
  document.addEventListener('pointerdown', e => { if (!finder.contains(e.target)) results.hidden = true })
  document.addEventListener('focusin', e => { if (!finder.contains(e.target)) results.hidden = true })
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return
    if (!$('#page').hidden) { location.hash = '#/'; return }
    if (results.hidden) choose(null)
    results.hidden = true
    $('#map').focus()
  })

  time.min = days[0]
  time.max = w.date
  const endYear = toParts(cal, w.date).year
  for (const year of [cal.rangeFrom, 1, 250, 500, 750, endYear]) {
    const tick = element('span', year)
    tick.style.left = 100 * (yearStart(cal, year) - days[0]) / (w.date - days[0]) + '%'
    $('#ticks').append(tick)
  }
  const dialog = $('dialog'), month = $('#month'), day = $('#day'), year = $('#year'), era = $('#era')
  cal.months.forEach((m, i) => month.add(new Option(m.name, i)))
  era.add(new Option(cal.eraAfterShort, 1))
  era.add(new Option(cal.eraBeforeShort, -1))
  month.onchange = () => { day.max = cal.months[month.value].days }
  $('#epoch').onclick = () => {
    const p = toParts(cal, time.valueAsNumber)
    year.value = Math.abs(p.year)
    era.value = Math.sign(p.year)
    month.value = p.month
    month.onchange()
    day.value = p.day
    $('dialog p').textContent = ''
    dialog.showModal()
  }
  $('#cancel').onclick = () => dialog.close()
  $('form').onsubmit = e => {
    e.preventDefault()
    const d = fromParts(cal, { year: year.valueAsNumber * Number(era.value), month: Number(month.value), day: day.valueAsNumber })
    if (d < days[0] || d > w.date) {
      $('dialog p').textContent = 'Доступный период от ' + formatDate(cal, days[0]) + ' до ' + formatDate(cal, w.date)
      return
    }
    dialog.close()
    setDate(d)
  }
  function setDate(d) {
    time.value = d
    const date = formatDate(cal, d)
    time.setAttribute('aria-valuetext', date)
    $('#epoch strong').textContent = date
    $('#epoch small').textContent = eraOf(cal, toParts(cal, d).year)
    $('#back').disabled = d <= days[0]
    $('#next').disabled = $('#now').disabled = d >= w.date
    world = snapshot(w, d)
    const n = world.states.size
    const suffix = n % 100 >= 11 && n % 100 <= 14 ? '' : ['', 'а', 'ы', 'ы', 'ы'][n % 10] || ''
    $('#count').textContent = n + ' стран' + suffix
    choose(world.states.get(selected?.id))
  }
  time.oninput = () => setDate(time.valueAsNumber)
  $('#back').onclick = () => setDate(days.findLast(d => d < time.valueAsNumber))
  $('#next').onclick = () => setDate(days.find(d => d > time.valueAsNumber))
  $('#now').onclick = () => setDate(w.date)
  setDate(w.date)
  $('#notice').hidden = true
  const today = snapshot(w, w.date).states
  const pages = createPages({
    load,
    shieldOf: id => shields[today.get(id)?.shield],
    showOnMap: id => {
      location.hash = '#/'
      $('#page').hidden = true
      setDate(w.date)
      choose(world.states.get(id), true)
    }
  })
  // ссылка «Подробнее» появляется, когда список страниц загружен; без него карта работает как прежде
  pages.getIndex().then(list => {
    slugs = new Map(list.map(c => [c.id, c.slug]))
    if (selected) card(selected)
  }).catch(console.error)
}

start().catch(error => {
  console.error(error)
  $('#notice').textContent = 'Не удалось открыть атлас. Проверьте соединение и обновите страницу.'
})
