// Отправка обновления всем приложениям: ветка obnovleniya репозитория на GitHub (бесплатно, без своего сервера).
// Файлы лежат под именем своего SHA-256, latest.json подписан ключом автора. Прошлая раздача остаётся рядом, пока её не сменит следующая.
import { execFile } from 'child_process'
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'crypto'
import { existsSync, promises as fs } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { openUpdate, type Bytes, type Meta } from '../renderer/src/update/file'

const run = promisify(execFile)
export const REPO = 'https://github.com/mak71m10/Gleuderoff-.git', BRANCH = 'obnovleniya'
interface Release { build: number; shell: number; version: string; note: string; files: { p: string; size: number; sha: string }[] }
interface Latest { format: 1; world?: Meta; player?: Release; master?: Release }
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')

/** ключ подписи лежит вне репозитория; открытая половина — в приложениях (update/key.ts) */
export async function makeKey(path: string): Promise<string> {
  if (!existsSync(path)) await fs.writeFile(path, generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }) as string, { mode: 0o600, flag: 'wx' })
  return createPublicKey(await fs.readFile(path)).export({ type: 'spki', format: 'der' }).toString('base64')
}
/** состав программы: только файлы сборки, без мира */
export async function appRelease(dir: string, shell: number, note: string): Promise<{ release: Release; files: Map<string, Bytes> }> {
  const { build, version } = JSON.parse(await fs.readFile(join(dir, 'build.json'), 'utf8'))
  const files = new Map<string, Bytes>(), list: Release['files'] = []
  for (const p of ['index.html', 'build.json', ...(await fs.readdir(join(dir, 'assets'))).map((f) => 'assets/' + f)]) {
    const b = new Uint8Array(await fs.readFile(join(dir, p)))
    list.push({ p, size: b.length, sha: sha(b) }); files.set(sha(b), b)
  }
  return { release: { build, shell, version, note, files: list }, files }
}
const names = (l: Latest | null): Set<string> => new Set([...(l?.world?.parts ?? []), ...(l?.player?.files ?? []), ...(l?.master?.files ?? [])].map((x) => x.sha))

export async function pushUpdate(o: { key: string; expect: string; repo?: string; world?: Bytes; player?: Awaited<ReturnType<typeof appRelease>>; master?: Awaited<ReturnType<typeof appRelease>> }): Promise<{ meta?: Meta; files: number; size: number }> {
  const key = createPrivateKey(await fs.readFile(o.key))
  if (await makeKey(o.key) !== o.expect) throw Error('Ключ подписи не тот, что вшит в приложения: они не примут такое обновление.')
  const repo = o.repo ?? REPO, dir = await fs.mkdtemp(join(tmpdir(), 'gl-upd-'))
  const git = async (...a: string[]): Promise<string> => (await run('git', ['-c', 'core.autocrlf=false', '-c', 'http.postBuffer=1048576000', ...a], { cwd: dir, maxBuffer: 1 << 28, windowsHide: true })).stdout.trim()
  try {
    const there = (await git('ls-remote', '--heads', repo, BRANCH)).split(/\s/)[0]
    if (there) await git('clone', '-q', '--depth', '1', '-b', BRANCH, repo, '.')
    else { await git('init', '-q'); await git('remote', 'add', 'origin', repo) }
    let old: Latest | null = null
    try { old = JSON.parse(JSON.parse(await fs.readFile(join(dir, 'latest.json'), 'utf8')).body) } catch { /* первая раздача */ }
    const next: Latest = { format: 1, world: old?.world, player: o.player?.release ?? old?.player, master: o.master?.release ?? old?.master }
    const fresh = new Map<string, Bytes>([...(o.player?.files ?? []), ...(o.master?.files ?? [])])
    if (o.world) {
      const u = await openUpdate(new Blob([o.world]))
      next.world = u.meta
      for (const p of u.meta.parts) fresh.set(p.sha, await u.part(p.name))
    }
    if (old?.world && next.world!.built < old.world.built) throw Error('В раздаче уже лежит мир новее этого.')
    const keep = new Set([...names(old), ...names(next)]), f = join(dir, 'f')
    await fs.mkdir(f, { recursive: true })
    for (const x of await fs.readdir(f)) if (!keep.has(x)) await fs.rm(join(f, x))
    let files = 0, size = 0
    for (const [h, b] of fresh) if (!existsSync(join(f, h))) { await fs.writeFile(join(f, h), b); files++; size += b.length }
    for (const h of names(next)) if (!existsSync(join(f, h))) throw Error('В раздаче не хватает файла ' + h)
    const body = JSON.stringify(next)
    await fs.writeFile(join(dir, 'latest.json'), JSON.stringify({ body, sig: sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64') }))
    await fs.writeFile(join(dir, '.gitattributes'), '* -text\n')
    await git('add', '-A')
    // без истории: в ветке всегда один снимок, репозиторий не растёт
    const c = await git('-c', 'user.name=Gleuderoff', '-c', 'user.email=gleuderoff@users.noreply.github.com', 'commit-tree', await git('write-tree'), '-m', 'Обновление')
    await git('push', '-q', `--force-with-lease=refs/heads/${BRANCH}:${there ?? ''}`, 'origin', `${c}:refs/heads/${BRANCH}`)
    return { meta: next.world, files, size }
  } finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}) }
}
