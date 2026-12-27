// Метка сборки: по ней приложение узнаёт, новее ли программа в сети. Берётся время последнего коммита, поэтому одинаковый код даёт одну метку.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
export function buildMark() {
  const build = Number(process.env.GLEUD_BUILD) || Number(execSync('git log -1 --format=%ct', { encoding: 'utf8' })) * 1000
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')), test = process.env.VITE_UPDATE_URL
  return {
    name: 'gleuderoff-build-mark',
    config: () => ({ define: { __BUILD__: String(build) } }),
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify({ build, version }) }) },
    // проверка с местным сервером раздачи
    ...(test ? { transformIndexHtml: (h) => h.replace("connect-src 'self'", `connect-src 'self' ${test}`) } : {})
  }
}
