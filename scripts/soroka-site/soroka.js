(() => {
  const $ = (s) => document.querySelector(s), book = $('#book'), pages = [...document.querySelectorAll('.page')], N = pages.length, W = 640, H = 900
  let mode = '', at = Math.min(N - 1, Math.max(0, (parseInt(location.hash.slice(1)) || 1) - 1)), leaves = [], busy = false
  // подгонка: страница книги не прокручивается, буквы чуть мельче, пока всё не влезет
  const fit = () => pages.forEach((p) => { const i = p.firstElementChild; let f = 21; i.style.fontSize = f + 'px'; while (i.scrollHeight > i.clientHeight + 1 && f > 11) i.style.fontSize = (f -= .25) + 'px' })
  const layout = () => {
    const vw = innerWidth, vh = innerHeight, k = Math.min((vw - 120) / (2 * W), (vh - 66) / H), m = k > .74 ? 'book' : 'one'
    if (m === 'book') { book.style.setProperty('--k', Math.min(k, 1.35)) } else book.style.removeProperty('--k')
    if (m === mode) return
    mode = m; document.body.className = m + (document.body.classList.contains('opened') ? ' opened' : ''); leaves = []; book.replaceChildren()
    pages.forEach((p) => { p.classList.remove('on', 'back'); p.firstElementChild.style.fontSize = '' })
    if (m === 'book') { for (let i = 0; i < N; i += 2) { const l = document.createElement('div'); l.className = 'leaf'; l.append(pages[i], pages[i + 1]); pages[i + 1].classList.add('back'); book.append(l); leaves.push(l) } fit() } else book.append(...pages)
    show(0)
  }
  const show = (dir) => {
    if (mode === 'book') {
      const t = Math.floor((at + 1) / 2), L = leaves.length
      leaves.forEach((l, i) => { const f = i < t; l.classList.toggle('flip', f); const mv = dir && i === (dir > 0 ? t - 1 : t); l.style.zIndex = mv ? 99 : f ? i + 1 : L - i; if (mv) setTimeout(() => { l.style.zIndex = l.classList.contains('flip') ? i + 1 : L - i }, 900) })
      book.dataset.end = t === 0 ? 'a' : t === L ? 'z' : ''
      $('#num').textContent = t === 0 ? `1 из ${N}` : t === L ? `${N} из ${N}` : `${2 * t} и ${2 * t + 1} из ${N}`
    } else {
      pages.forEach((p, i) => { p.classList.toggle('on', i === at); p.classList.remove('from-r', 'from-l') })
      if (dir) pages[at].classList.add(dir > 0 ? 'from-r' : 'from-l')
      pages[at].scrollTop = 0; $('#num').textContent = `${at + 1} из ${N}`
    }
    const b = mode === 'book' ? Math.floor((at + 1) / 2) : at, e = mode === 'book' ? leaves.length : N - 1
    $('.prev').disabled = b === 0; $('.next').disabled = b === e
    history.replaceState(null, '', location.pathname + location.search + (at ? '#' + (at + 1) : ''))
  }
  const go = (d) => {
    if (busy) return
    if (mode === 'book') { const t = Math.floor((at + 1) / 2) + d; if (t < 0 || t > leaves.length) return; at = Math.max(0, 2 * t - 1) } else { if (at + d < 0 || at + d >= N) return; at += d }
    busy = true; setTimeout(() => { busy = false }, mode === 'book' ? 500 : 260); rustle(); show(d)
  }
  // музыка идёт по кругу без шва: в файле по секунде запаса с каждой стороны
  const LOOP = 96.923076; let ac, gain, on = false, started = false
  const music = async (v) => {
    on = v; $('#snd').setAttribute('aria-pressed', v)
    ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume()
    if (!gain) { gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination) }
    if (v && !started) { started = true; try { const b = await ac.decodeAudioData(await (await fetch('img/melody.mp3')).arrayBuffer()), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .5; s.loopEnd = .5 + LOOP; s.connect(gain); s.start(0, 1); window.sorokaMusic = b.duration } catch { started = false; $('#snd').setAttribute('aria-pressed', on = false) } }
    gain.gain.setTargetAtTime(on ? .55 : 0, ac.currentTime, .5)
  }
  const rustle = () => { if (!ac || !on) return; const n = ac.sampleRate * .42, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const x = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * x) ** 2 * (.5 + .5 * Math.sin(x * 37)) } const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .5; g.gain.value = .09; s.buffer = b; s.connect(f); f.connect(g); g.connect(ac.destination); s.start() }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume() })
  $('#open').onclick = () => { document.body.classList.add('opened'); music(true) }
  $('#snd').onclick = () => music(!on)
  $('.prev').onclick = () => go(-1); $('.next').onclick = () => go(1)
  if ($('#arc')) $('#arc').onchange = (e) => { location.href = e.target.value + '/' }
  addEventListener('keydown', (e) => { if (!document.body.classList.contains('opened')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1); if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1) })
  let sx, sy; book.addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY }, { passive: true })
  book.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 55 && Math.abs(dx) > 1.7 * Math.abs(dy)) go(dx < 0 ? 1 : -1) }, { passive: true })
  book.addEventListener('click', (e) => { if (mode !== 'book' || String(getSelection())) return; const r = book.getBoundingClientRect(); go(e.clientX > r.left + r.width / 2 ? 1 : -1) })
  addEventListener('resize', layout); layout(); document.fonts.ready.then(() => { if (mode === 'book') fit() }); addEventListener('load', () => { if (mode === 'book') fit() })
})()
