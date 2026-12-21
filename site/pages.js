// Страницы стран поверх карты. Адреса: #/strany — список, #/strana/<имя>/<вкладка>.
// Разметка в html и text собрана нами при сборке (scripts/site-countries.mjs), там же экранирована.
const TABS = [['o-strane', 'О стране'], ['vlast', 'Система власти'], ['istoriya', 'История']]

function el(tag, className = '', ...kids) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...kids.filter(k => k != null && k !== ''))
  return node
}
const raw = (className, html) => { const node = el('div', className); node.innerHTML = html; return node }
const caption = text => el('h2', 'caption', text)
function picture(src, alt = '') {
  const img = new Image()
  img.alt = alt
  img.loading = 'lazy'
  img.src = './' + src
  return img
}
const face = p => p.face ? picture(p.face, p.name) : el('span', 'noface', (p.name || '?').trim()[0])
const yearText = y => y < 0 ? -y + ' до Г.С.' : String(y)

export function createPages({ load, shieldOf, showOnMap }) {
  const page = document.querySelector('#page'), body = document.querySelector('#page-body')
  const cache = new Map()
  let index, current

  const getIndex = () => index ??= load('./countries.json').then(r => r.json()).catch(e => { index = null; throw e })
  const getCountry = slug => {
    if (!cache.has(slug)) cache.set(slug, load('./countries/' + slug + '.json').then(r => r.json()).catch(e => { cache.delete(slug); throw e }))
    return cache.get(slug)
  }
  function shield(id) {
    const img = shieldOf(id)
    return img ? img.cloneNode() : null
  }

  // ---------- список стран ----------
  function list(countries) {
    const box = el('div', 'wrap')
    const input = el('input')
    input.type = 'search'
    input.placeholder = 'Название страны'
    input.setAttribute('aria-label', 'Найти страну в списке')
    const groups = el('div')
    const card = c => {
      const a = el('a', 'land', shield(c.id), el('div', '', el('h3', '', c.name), el('p', '', c.lead)))
      a.href = '#/strana/' + c.slug
      return a
    }
    const fill = () => {
      const q = input.value.trim().toLowerCase().replaceAll('ё', 'е')
      const fit = countries.filter(c => c.name.toLowerCase().replaceAll('ё', 'е').includes(q))
      groups.replaceChildren()
      const told = fit.filter(c => c.article)
      if (told.length) groups.append(caption('Большие статьи'), el('div', 'lands', ...told.map(card)))
      const rest = fit.filter(c => !c.article)
      for (const land of [...new Set(rest.map(c => c.land))]) {
        groups.append(caption(land), el('div', 'lands', ...rest.filter(c => c.land === land).map(card)))
      }
      if (!fit.length) groups.append(el('p', 'empty', 'Такой страны нет. Проверьте название.'))
    }
    input.oninput = fill
    fill()
    box.append(el('div', 'listhead', el('h1', '', 'Страны мира'), input), groups)
    return box
  }

  // ---------- вкладки ----------
  const person = p => el('div', 'person', face(p), el('div', '', el('h3', '', p.name), p.title && el('small', '', p.title), p.about && el('p', '', p.about)))

  function about(c) {
    const text = el('div', 'text')
    for (const a of c.articles) text.append(el('h2', 'headline', a.title), a.subtitle && el('p', 'sub', a.subtitle), raw('', a.html))
    if (!c.articles.length) text.append(raw('lead', c.about))
    const facts = el('dl')
    for (const [k, v] of c.facts) facts.append(el('dt', '', k), el('dd', '', v))
    const side = el('div', 'side', caption('Коротко'), facts)
    if (c.dynasty) side.append(caption('Династия'), el('h3', '', c.dynasty.name), el('p', '', c.dynasty.about))
    if (!c.articles.length && c.power.guide) text.append(el('h2', 'headline', 'Кто правит'), el('p', '', c.power.guide.authority))
    if (!c.articles.length && c.power.text) {
      const more = el('a', 'more', 'Как устроена власть')
      more.href = '#/strana/' + current + '/vlast'
      text.append(more)
    }
    const out = [el('div', 'columns', text, side)]
    if (c.people.length) out.push(caption('Заметные люди'), el('div', 'people', ...c.people.map(person)))
    return out
  }

  function power(c) {
    const p = c.power
    const node = x => el('div', 'node', el('h3', '', x.name), x.leader && el('small', '', x.leader), x.about && el('p', '', x.about))
    const scheme = el('div', 'scheme')
    scheme.append(el('div', 'row', el('div', 'node ruler', face(p.ruler), el('div', '', el('small', '', p.ruler.title), el('h3', '', p.ruler.name), p.ruler.about && el('p', '', p.ruler.about)))))
    if (p.bodies.length) scheme.append(el('div', 'level', 'Органы власти'), el('div', 'row', ...p.bodies.map(node)))
    if (p.forces.length) scheme.append(el('div', 'level', 'Силы, которые спорят за власть'), el('div', 'row', ...p.forces.map(node)))
    const out = [el('div', 'form', el('h2', 'headline', p.form), p.idea && el('p', 'sub', p.idea)), scheme]
    for (const h of p.halls) {
      const sum = h.factions.reduce((n, f) => n + f.n, 0)
      const bar = el('div', 'bar'), legend = el('ul', 'legend')
      for (const f of [...h.factions].sort((a, b) => b.n - a.n)) {
        const part = el('i'), dot = el('i')
        part.style.flexGrow = f.n
        part.style.background = dot.style.background = f.color
        part.title = f.name
        bar.append(part)
        legend.append(el('li', '', dot, el('span', '', el('b', '', f.name), f.idea && ' · ' + f.idea), el('em', '', Math.round(100 * f.n / sum) + ' %')))
      }
      out.push(el('section', 'hall', el('h2', 'headline', h.name), h.about && el('p', '', h.about), bar, legend))
    }
    const text = el('div', 'text')
    if (p.guide) {
      text.append(el('h2', 'headline', 'Как это работает'), p.guide.authority && el('p', '', p.guide.authority) || '',
        el('ol', 'steps', ...p.guide.steps.map(s => el('li', '', s))), p.guide.example && el('p', 'pull', p.guide.example) || '')
    }
    if (p.text) text.append(raw('', p.text))
    if (text.childNodes.length) out.push(text)
    return out
  }

  function past(c) {
    const out = []
    if (c.rulers.length) out.push(caption('Правители'), el('div', 'rulers', ...c.rulers.map(r =>
      el('div', 'person', face(r), el('div', '', el('small', '', 'с ' + yearText(r.year)), el('h3', '', r.name), r.title && el('p', '', r.title))))))
    if (c.events.length) out.push(caption('События'), el('ol', 'events', ...c.events.map(e =>
      el('li', '', el('b', '', yearText(e.year)), el('div', '', el('h3', '', e.name), e.about && el('p', '', e.about))))))
    if (!out.length) out.push(el('p', 'empty', 'Летопись этой страны ещё не записана.'))
    return out
  }

  function country(c, tab) {
    const back = el('a', 'more', 'Все страны')
    back.href = '#/strany'
    const map = el('button', 'onmap', 'Показать на карте')
    map.onclick = () => showOnMap(c.id)
    const hero = el('div', 'hero', shield(c.id), el('div', '', el('h1', '', c.name), c.fullName && c.fullName !== c.name && el('p', '', c.fullName), c.motto && el('p', 'motto', '«' + c.motto + '»')), map)
    const tabs = el('nav', 'tabs')
    tabs.setAttribute('aria-label', 'Разделы страны')
    for (const [key, name] of TABS) {
      const a = el('a', '', name)
      a.href = '#/strana/' + current + '/' + key
      if (key === tab) a.setAttribute('aria-current', 'page')
      tabs.append(a)
    }
    return el('div', 'wrap', back, hero, tabs, ...(tab === 'vlast' ? power(c) : tab === 'istoriya' ? past(c) : about(c)))
  }

  let turn = 0
  async function route() {
    const [, kind, slug, tab = TABS[0][0]] = location.hash.split('/')
    const mine = ++turn
    if (kind !== 'strany' && kind !== 'strana') {
      page.hidden = true
      document.title = 'Gleuderoff · Атлас мира'
      return
    }
    // смена вкладки той же страны не прыгает наверх
    const keep = kind === 'strana' && slug === current && !page.hidden
    page.hidden = false
    try {
      const data = kind === 'strany' ? await getIndex() : await getCountry(slug)
      if (mine !== turn) return
      current = kind === 'strana' ? slug : null
      const top = page.scrollTop
      body.replaceChildren(kind === 'strany' ? list(data) : country(data, tab))
      page.scrollTop = keep ? Math.min(top, document.querySelector('.tabs').offsetTop) : 0
      document.title = (kind === 'strany' ? 'Страны мира' : data.name) + ' · Gleuderoff'
      if (!keep) page.focus({ preventScroll: true })
    } catch (error) {
      console.error(error)
      if (mine !== turn) return
      current = null
      const a = el('a', 'more', 'Все страны')
      a.href = '#/strany'
      body.replaceChildren(el('div', 'wrap', el('p', 'empty', 'Не удалось открыть страницу. Проверьте соединение или выберите страну из списка.'), a))
    }
  }
  addEventListener('hashchange', route)
  document.querySelector('#page-close').onclick = () => { location.hash = '#/' }
  route()
  return { getIndex }
}
