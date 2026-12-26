// Рисование через открытые демо Hugging Face (без ключа, у каждого гостя бесплатная дневная норма).
// Наружу уходит только текст описания. Когда норма кончилась, возвращает ошибку «quota» — ждём, не обходим.
const SP = {
  zimage: { host: 'https://mrfakename-z-image-turbo.hf.space', fn: 'generate_image', args: (p, w, h, s) => [p, h, w, 9, s, false] },
  zimage2: { host: 'https://tongyi-mai-z-image-turbo.hf.space', fn: 'generate', args: (p, w, h, s) => [p, '896x1152 ( 7:9 )', s, 8, 3, false, []] },
  klein: { host: 'https://black-forest-labs-flux-2-klein-4b.hf.space', fn: 'infer', args: (p, w, h, s) => [p, [], 'Distilled (4 steps)', s, false, w, h, 4, 1, false] },
  flux2: { host: 'https://black-forest-labs-flux-2-dev.hf.space', fn: 'infer', args: (p, w, h, s) => [p, [], s, false, w, h, 30, 4, false] },
  krea: { host: 'https://black-forest-labs-flux-1-krea-dev.hf.space', fn: 'infer', args: (p, w, h, s) => [p, s, false, w, h, 4.5, 28] },
  qwen: { host: 'https://qwen-qwen-image-2512.hf.space', fn: 'infer', args: (p, w, h, s) => [p, s, false, '3:4', 4, 30, false] },
}
export async function draw(name, prompt, { w = 832, h = 1040, seed = 1, timeout = 200000 } = {}) {
  const S = SP[name], end = AbortSignal.timeout(timeout)
  const r = await fetch(`${S.host}/gradio_api/call/${S.fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: S.args(prompt, w, h, seed) }), signal: end })
  const j = await r.json().catch(() => ({}))
  if (!j.event_id) throw new Error(`${r.status} ${JSON.stringify(j).slice(0, 200)}`)
  const t = await (await fetch(`${S.host}/gradio_api/call/${S.fn}/${j.event_id}`, { signal: end })).text()
  const url = (t.match(/"url":\s*"([^"]+)"/) || [])[1]
  if (!url) throw new Error((/quota/i.test(t) ? 'quota ' : '') + t.slice(-300).replace(/\s+/g, ' '))
  if (new URL(url).host !== new URL(S.host).host) throw new Error('чужой адрес картинки')
  return Buffer.from(await (await fetch(url, { signal: end })).arrayBuffer())
}
export const spaces = Object.keys(SP)
