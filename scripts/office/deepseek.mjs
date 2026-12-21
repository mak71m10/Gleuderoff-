// Почтовый работник для внешних моделей: локальная Qwen (Ollama) или бесплатные облачные (Groq, Cerebras, Gemini API, OpenRouter).
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync, appendFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { allMail, BOX, DIRECTOR, reply, requeue, send, take } from './mail.mjs'

// Облачные бесплатные модели (OpenAI-совместимый API). Ключ автор кладёт в переменную окружения сам; модель можно
// сменить переменной <ИМЯ>_MODEL, если провайдер переименовал. DeepSeek уволен 04.12.2026 (платный, баланс пуст).
const CLOUD = {
  groq: { name: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', key: 'GROQ_API_KEY', model: 'llama-3.3-70b-versatile' },
  cerebras: { name: 'Cerebras', url: 'https://api.cerebras.ai/v1/chat/completions', key: 'CEREBRAS_API_KEY', model: 'gpt-oss-120b' },
  gemini: { name: 'GeminiAPI', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', key: 'GEMINI_API_KEY', model: 'gemini-3.5-flash' },
  // FreeLLMAPI — программа автора (порт 31415): сама раздаёт бесплатные модели разных сервисов по одному ключу
  freellm: { name: 'FreeLLM', url: 'http://127.0.0.1:31415/v1/chat/completions', key: 'FREELLMAPI_KEY', model: 'auto' },
  openrouter: { name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', key: 'OPENROUTER_API_KEY', model: 'z-ai/glm-5.3:free', spare: ['google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-lightning:free'] },
}
const args = process.argv.slice(2)
const local = args[0] === 'qwen'
const cloud = CLOUD[args[0]]
if (local || cloud) args.shift()
if (!local && !cloud) { console.error('Укажи работника: qwen | ' + Object.keys(CLOUD).join(' | ')); process.exit(1) }
const NAME = local ? 'Qwen' : cloud.name
// 27B (17 ГБ) не помещалась в 16 ГБ памяти этого ПК и не отвечала — с 04.12.2026 работает 8B (~5 ГБ, модели на E:\Ollama\models)
const MODEL = process.env.QWEN_MODEL || 'qwen3:8b'
const INVITATION = 'Приглашение на собеседование'
const INTERVIEW = `Собеседование: ${NAME}`
const statusPath = path.join(BOX, '..', 'статус.json')
const knownErrors = { 401: 'Ключ API отклонён', 402: 'Недостаточно средств на балансе API', 429: 'Достигнут лимит запросов' }

async function ask(text) {
  if (!text.trim()) throw new Error('В поручении нет текста.')
  if (local) {
    const response = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL, stream: false, think: false, keep_alive: '30s',
        // num_gpu: 0 — на R9 380 (Vulkan) Ollama выдаёт мусор из иероглифов; на процессоре ~2,5 ток/с, но верно
        options: { num_ctx: 4096, num_predict: 1000, num_gpu: 0 },
        messages: [{ role: 'system', content: 'Ты редактор офиса Gleuderoff. Пиши по-русски. Приводи основания из поручения, помечай нехватку данных и не заявляй о выполненных командах.' }, { role: 'user', content: text }],
      }),
      signal: AbortSignal.timeout(900_000),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(`Ollama (HTTP ${response.status}): ${result.error || 'запрос отклонён'}`)
    const answer = result.message?.content?.trim()
    if (!answer || result.done_reason !== 'stop') throw new Error('Qwen не вернула полный текст ответа.')
    return answer
  }
  // ключ: переменная окружения или строка ИМЯ=ключ в E:\AI-data\office-keys.env (файл вне проекта, его пишет только автор)
  const fromFile = () => { try { return readFileSync('E:/AI-data/office-keys.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith(cloud.key + '='))?.slice(cloud.key.length + 1) } catch { return '' } }
  const key = (process.env[cloud.key] || fromFile() || '').trim()
  if (!key) throw new Error(`Нет ключа ${cloud.key} (переменная окружения или E:\\AI-data\\office-keys.env).`)
  const response = await fetch(cloud.url, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env[cloud.name.toUpperCase() + '_MODEL'] || cloud.model, max_tokens: 8192,
      // OpenRouter сам переходит к запасной модели, если первая занята или снята
      ...(cloud.spare && !process.env[cloud.name.toUpperCase() + '_MODEL'] ? { models: [cloud.model, ...cloud.spare] } : {}),
      // рассуждающие модели тратили весь лимит на мысли и присылали пустой ответ
      ...(cloud.name === 'OpenRouter' ? { max_tokens: 16000, reasoning: { effort: 'low', exclude: true } } : {}),
      messages: [
        { role: 'system', content: 'Ты редактор и проверяющий проекта Gleuderoff. Пиши по-русски. ' + (/^Задача 64/m.test(text) ? 'Дай только готовый литературный текст: без допущений, оснований, примечаний и пояснений.' : 'Помечай допущения и приводи основания из материалов поручения.') },
        { role: 'user', content: text },
      ],
    }),
    signal: AbortSignal.timeout(240_000),
  })
  if (!response.ok) throw new Error(`${knownErrors[response.status] || `Ошибка ${NAME}`} (HTTP ${response.status}).`)
  const result = await response.json()
  const choice = result.choices?.[0]
  const answer = choice?.message?.content?.trim()
  if (!answer) throw new Error(`${NAME}: пустой ответ.`)
  // длинную таблицу модель может оборвать по лимиту — берём то, что есть, с пометкой
  if (choice.finish_reason !== 'stop') { if (answer.length < 400) throw new Error(`${NAME}: ответ неполный.`); return answer + '\n\n_Ответ оборван по длине — проверить конец._' }
  return answer
}

function status(состояние, делаю, задача = '', сказал = '') {
  const data = existsSync(statusPath) ? JSON.parse(readFileSync(statusPath, 'utf8')) : {}
  data[NAME] = { состояние, делаю, задача, сказал, время: new Date().toISOString() }
  writeFileSync(statusPath, JSON.stringify(data, null, 2) + '\n')
}

function log(id, text) {
  const dir = path.join(BOX, '..', 'журнал')
  mkdirSync(dir, { recursive: true })
  const time = new Intl.DateTimeFormat('sv-SE', { timeStyle: 'medium', timeZone: 'Europe/Riga' }).format(new Date())
  appendFileSync(path.join(dir, id + '.log'), `[${time}] ${NAME}: ${text}\n`)
}

function pending(mail) {
  return mail.filter((m) => m.от === DIRECTOR && m.кому === NAME && m.статус !== 'готово')
    .sort((a, b) => Number(b.тема === INVITATION) - Number(a.тема === INVITATION) || Number(b.приоритет || 0) - Number(a.приоритет || 0) || a.время.localeCompare(b.время) || Number(a.задача) - Number(b.задача))
}

function accepted(mail) {
  return mail.some((m) => m.от === NAME && m.кому === DIRECTOR && m.тема === INTERVIEW && m.статус === 'готово' && /### Ответ Директор[^\n]*\n\s*Принят(?=[.!\s]|$)/u.test(m.body))
}

async function dispatch() {
  mkdirSync(BOX, { recursive: true })
  const lockName = `.${NAME.toLowerCase()}.lock`
  const lock = path.join(BOX, lockName)
  let fd
  // замок от упавшего процесса снимаем сами
  if (existsSync(lock)) { const pid = Number(readFileSync(lock, 'utf8')); try { process.kill(pid, 0) } catch { unlinkSync(lock) } }
  try { fd = openSync(lock, 'wx') } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Очередь уже запущена. Если прежний процесс прерван, проверь файл ${lockName} в папке почты.`)
    throw error
  }
  try {
    writeFileSync(fd, `${process.pid}\n`)
    // замок наш — значит, письма «в работе» остались от прерванного процесса: вернуть в очередь
    for (const m of allMail()) if (m.кому === NAME && m.статус === 'в работе') requeue(m.id)
    const mail = allMail()
    const hired = accepted(mail)
    const jobs = pending(mail).filter((m) => hired || m.тема === INVITATION)
    if (!jobs.length && !hired) {
      status('ждёт автора', 'жду решения директора', '', 'Собеседование требует решения директора.')
      return
    }
    // несколько писем разом (FREELLM_PARALLEL, по умолчанию 4): бесплатный роутер раздаёт их разным моделям
    let fails = 0, stop = null
    const PAR = Number(process.env[NAME.toUpperCase() + '_PARALLEL'] || (local ? 1 : 4))
    const queue = [...jobs]
    const one = async () => {
      for (let job; !stop && (job = queue.shift());) {
        const briefing = job.body.split(new RegExp(`\n(?:_${NAME} взял в работу|### Ответ)`))[0].trim()
        take(job.id, NAME)
        log(job.id, 'Поручение взято.')
        status('работает', job.тема.slice(0, 60), job.задача)
        let answer
        try { answer = await ask(briefing); fails = 0 } catch (error) {
          requeue(job.id)
          log(job.id, error.message)
          // 502/таймаут бесплатной модели: письмо остаётся в ящике; три ошибки подряд или нет ключа — пауза до следующего прогона
          if (++fails >= 3 || /ключ|Ключ|средств/.test(error.message)) { stop = error; status('ждёт автора', 'очередь на паузе', job.задача, error.message); return }
          await new Promise((r) => setTimeout(r, 20_000))
          continue
        }
        if (job.тема === INVITATION) send(NAME, DIRECTOR, INTERVIEW, answer, job.задача)
        reply(job.id, NAME, answer, true)
        log(job.id, 'Ответ записан в офисную почту.')
        console.log(`Ответ получен по задаче ${job.задача || job.id}.`)
      }
    }
    await Promise.all(Array.from({ length: PAR }, one))
    if (stop) throw stop
    if (hired) status('отдыхает', '', '', 'Очередь выполнена.')
    else status('ждёт автора', 'жду решения директора', '', 'Ответ на собеседование в почте директора.')
  } finally {
    closeSync(fd)
    unlinkSync(lock)
  }
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const [mode, file, ...extra] = args
  const usage = 'Запуск: deepseek.mjs qwen|groq|cerebras|gemini|openrouter queue|dispatch|loop или preview|run <поручение.md>'
  try {
    if (extra.length) throw new Error(usage)
    if (mode === 'queue' && !file) {
      for (const job of pending(allMail())) console.log(`${job.задача} · ${job.статус} · ${job.тема}`)
    } else if (mode === 'dispatch' && !file) {
      await dispatch()
    } else if (mode === 'loop' && !file) {
      // постоянная смена: очередь раз в 5 минут; ошибки не роняют цикл (диспетчер видит процесс «deepseek.mjs <имя> loop»)
      for (;;) {
        try { await dispatch() } catch (error) { console.error(new Date().toISOString().slice(0, 19), error.message) }
        await new Promise((r) => setTimeout(r, 60_000))
      }
    } else if (file && (mode === 'preview' || mode === 'run')) {
      const text = readFileSync(file, 'utf8').trim()
      console.log(mode === 'preview' ? text : await ask(text))
    } else {
      throw new Error(usage)
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
