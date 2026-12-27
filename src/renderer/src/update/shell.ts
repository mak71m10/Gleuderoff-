// Оболочка приложения (окно Electron или Android) хранит скачанную программу и открывает её вместо встроенной.
import { b64, type Bytes } from './file'
import type { AppRelease } from './net'

/** номер оболочки: растёт, когда меняется часть, которую по сети не обновить (окно, система файлов, Android) */
export const SHELL = 1
export interface Shell {
  /** каких файлов версии ещё нет на устройстве */
  missing: (app: AppRelease) => Promise<AppRelease['files']>
  put: (build: number, path: string, data: Bytes) => Promise<void>
  /** новая программа откроется со следующего запуска */
  activate: (app: AppRelease) => Promise<void>
  /** программа запустилась: возвращаться к прежней не нужно */
  ok: () => Promise<void>
  /** версии, которые здесь не запустились */
  bad: () => Promise<number[]>
  /** открыть новую программу сейчас */
  restart: () => Promise<void>
}
interface Android {
  missing: (o: { build: number; files: string }) => Promise<{ files: string }>
  put: (o: { build: number; path: string; data: string }) => Promise<void>
  activate: (o: { build: number; files: string }) => Promise<void>
  ok: () => Promise<void>
  bad: () => Promise<{ list: string }>
  restart: () => Promise<void>
}
export function nativeShell(): Shell | undefined {
  const w = window as unknown as { shell?: Shell; Capacitor?: { Plugins?: { Obolochka?: Android } } }
  if (w.shell) return w.shell
  const a = w.Capacitor?.Plugins?.Obolochka
  return a && {
    missing: async (app) => JSON.parse((await a.missing({ build: app.build, files: JSON.stringify(app.files) })).files),
    put: (build, path, data) => a.put({ build, path, data: b64(data) }),
    activate: (app) => a.activate({ build: app.build, files: JSON.stringify(app.files) }),
    ok: () => a.ok(),
    bad: async () => JSON.parse((await a.bad()).list),
    restart: () => a.restart()
  }
}
