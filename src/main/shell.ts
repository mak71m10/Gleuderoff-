// Обновляемая программа на ПК: скачанные файлы лежат в <данные приложения>/app-update/<номер>, встроенные остаются нетронутыми.
// Если новая версия три раза не запустилась, приложение само возвращается к встроенной.
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

interface File { p: string; size: number; sha: string }
interface App { build: number; files: File[] }
interface State { build: number; tries: number; bad: number[] }
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')
const good = (p: unknown): p is string => typeof p === 'string' && /^(index\.html|build\.json|assets\/[\w.-]+)$/.test(p) && !p.includes('..')

export function makeShell(root: string, builtIn: string) {
  const file = join(root, 'state.json'), folder = (build: number): string => join(root, String(Number(build)))
  const read = (): State => { try { return { build: 0, tries: 0, bad: [], ...JSON.parse(readFileSync(file, 'utf8')) } } catch { return { build: 0, tries: 0, bad: [] } } }
  const write = (s: State): void => { mkdirSync(root, { recursive: true }); writeFileSync(file + '.tmp', JSON.stringify(s)); renameSync(file + '.tmp', file) }
  const own = (): number => { try { return JSON.parse(readFileSync(join(builtIn, 'build.json'), 'utf8')).build } catch { return 0 } }
  const has = (dir: string, f: File): boolean => { const x = join(dir, f.p); return existsSync(x) && sha(readFileSync(x)) === f.sha }
  const checked = (app: App): App => { if (!Number.isSafeInteger(app.build) || app.build <= 0 || !Array.isArray(app.files) || !app.files.every((f) => good(f.p)) || !app.files.some((f) => f.p === 'index.html')) throw Error('Неверный список файлов'); return app }
  return {
    /** папка программы для этого запуска */
    pick(): string {
      const s = read()
      if (!s.build) return builtIn
      if (s.build <= own()) { rmSync(root, { recursive: true, force: true }); return builtIn } // установщик новее
      if (s.tries >= 3 || !existsSync(join(folder(s.build), 'index.html'))) { rmSync(folder(s.build), { recursive: true, force: true }); write({ build: 0, tries: 0, bad: [...s.bad, s.build] }); return builtIn }
      write({ ...s, tries: s.tries + 1 })
      return folder(s.build)
    },
    calls: {
      missing: (app: App): File[] => { checked(app); const old = read().build; return app.files.filter((f) => ![folder(app.build), builtIn, ...(old ? [folder(old)] : [])].some((d) => has(d, f))) },
      put: (build: number, p: string, data: Uint8Array): void => {
        if (!good(p) || !Number.isSafeInteger(build) || build <= 0) throw Error('Неверный путь')
        const to = join(folder(build), p); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, data)
      },
      activate: (app: App): void => {
        checked(app); const s = read(), dir = folder(app.build)
        for (const f of app.files) if (!has(dir, f)) {
          const from = [builtIn, ...(s.build ? [folder(s.build)] : [])].find((d) => has(d, f))
          if (!from) throw Error('Нет файла ' + f.p)
          mkdirSync(dirname(join(dir, f.p)), { recursive: true }); writeFileSync(join(dir, f.p), readFileSync(join(from, f.p)))
        }
        write({ ...s, build: app.build, tries: 0 })
        for (const d of readdirSync(root)) if (/^\d+$/.test(d) && d !== String(app.build) && d !== String(s.build)) rmSync(join(root, d), { recursive: true, force: true })
      },
      ok: (): void => { const s = read(); if (s.build && s.tries) write({ ...s, tries: 0 }) },
      bad: (): number[] => read().bad
    }
  }
}
export type ShellCalls = ReturnType<typeof makeShell>['calls']
