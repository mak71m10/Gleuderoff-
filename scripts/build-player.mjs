import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build as vite } from 'vite'
import react from '@vitejs/plugin-react'
import builder from 'electron-builder'
import { build as esbuild } from 'esbuild'
import { assets } from './player/assets.mjs'

// --full: упаковать полную версию (out-player из build-player-full.mjs) вместо лёгкой
const full = process.argv.includes('--full')
const stage = resolve(full ? 'release/player-full-stage' : 'release/player-stage')
const www = join(stage, 'content/public')
const output = resolve(full ? 'release/player-full' : 'release/player')
const read = p => readFileSync(p, 'utf8')
const write = (p, obj) => writeFileSync(p, JSON.stringify(obj))
const { version, author } = JSON.parse(read('package.json'))
const description = 'Gleuderoff — атлас игрока'
const productName = 'Gleuderoff Player'
const appId = 'ru.gleuderoff.player'
const target = process.argv[2] ?? 'all'
if (!['all', 'pc', 'android', 'web'].includes(target)) throw Error('Нужна цель pc, android, web или all')
mkdirSync(output, { recursive: true })

if (full) {
  if (!existsSync('out-player/default-world/directory.json')) throw Error('Сначала: npm run player:full -- <коды.json>')
  rmSync(www, { recursive: true, force: true })
  cpSync('out-player', www, { recursive: true })
} else {
// Никакой publicDir редактора. Каждая сборка начинается с пустой папки.
await vite({
  configFile: false, root: 'src/player', base: './', publicDir: false, plugins: [react()],
  build: {
    outDir: www, emptyOutDir: true, target: 'es2022',
    // Используем только рисунки щита и солдата, без инициализации хранилища редактора.
    rollupOptions: { treeshake: { moduleSideEffects: id => !id.endsWith('/store.ts') } }
  }
})
await assets(www, process.env.PLAYER_WORLD ?? 'resources/default-world/world.json',
  process.env.PLAYER_CODES, process.env.PLAYER_ORIGINALS)
}

if (target === 'android' || target === 'all') android()
if (target === 'pc' || target === 'all') await pc()

async function pc() {
  const pkg = { name: 'gleuderoff-player', productName, description, version, author, main: 'main.cjs' }
  write(join(stage, 'package.json'), pkg)
  cpSync('scripts/player/main.cjs', join(stage, pkg.main))
  cpSync('scripts/player/preload.cjs', join(stage, 'preload.cjs'))
  await esbuild({ entryPoints: ['src/main/shell.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: join(stage, 'shell.cjs'), logLevel: 'warning' })
  await builder.build({
    projectDir: stage, targets: builder.Platform.WINDOWS.createTarget('nsis'),
    config: {
      appId, productName, electronVersion: read('node_modules/electron/dist/version').trim(),
      electronDist: resolve('node_modules/electron/dist'), electronLanguages: ['ru', 'en-US'],
      directories: { output, buildResources: resolve('build') },
      files: ['content/public/**/*', 'main.cjs', 'preload.cjs', 'shell.cjs', 'package.json'], npmRebuild: false,
      win: { icon: resolve('build/icon.png') },
      nsis: { oneClick: false, allowToChangeInstallationDirectory: true,
        artifactName: 'Gleuderoff-Player-Setup-' + version + '.exe' }
    }
  })
}

function android() {
  const tools = process.env.ANDROID_TOOLS ?? 'E:\\Android'
  const jdk = join(tools, readdirSync(tools).find(s => s.startsWith('jdk-17')))
  const dir = join(stage, 'android')
  const env = {
    ...process.env, JAVA_HOME: jdk, ANDROID_HOME: join(tools, 'sdk'), ANDROID_SDK_ROOT: join(tools, 'sdk'),
    GRADLE_USER_HOME: process.env.GRADLE_USER_HOME ?? join(tools, 'gradle-home'),
    PATH: join(jdk, 'bin') + ';' + process.env.PATH
  }
  // Изолированный проект Capacitor. Не затрагиваем assets, идентификатор или подпись редактора.
  cpSync('android', dir, { recursive: true, filter: path =>
    !/(^|[\\/])(build|\.gradle|assets|capacitor-cordova-android-plugins|local\.properties)$/.test(path) })
  const replace = (file, before, after) => {
    const path = join(dir, file)
    writeFileSync(path, read(path).replace(before, after))
  }
  replace('app/build.gradle', 'applicationId "ru.gleuderoff.app"', 'applicationId "' + appId + '"')
  replace('app/src/main/res/values/strings.xml', />Gleuderoff</g, '>' + productName + '<')
  replace('app/src/main/res/values/strings.xml', /ru\.gleuderoff\.app/g, appId)
  replace('app/src/main/AndroidManifest.xml', 'allowBackup="true"', 'allowBackup="false"')
  replace('app/src/main/AndroidManifest.xml', 'sensorLandscape', 'fullSensor')
  // В плеере нет плагинов Cordova. Подключаем только ядро Capacitor и готовый public.
  replace('settings.gradle', /^.*capacitor-cordova-android-plugins.*$/gm, '')
  replace('capacitor.settings.gradle', '../node_modules', '../../../node_modules')
  replace('build.gradle', /$/, "\nproject(':capacitor-android').buildDir = file('build/capacitor')\n")
  replace('app/build.gradle', /^.*implementation project.*capacitor-cordova-android-plugins.*$/gm, '')
  replace('app/build.gradle', /^.*dirs .*capacitor-cordova-android-plugins.*$/gm, "        dirs 'libs'")
  replace('app/capacitor.build.gradle', /^.*cordova.variables.gradle.*$/gm,
    "android.sourceSets.main.assets.srcDirs = ['../../content']")
  write(join(stage, 'content/capacitor.config.json'), { appId, appName: productName, webDir: 'public' })
  write(join(stage, 'content/capacitor.plugins.json'), [])
  const [a, b, c] = version.split('.').map(Number)
  const flags = process.env.PLAYER_OFFLINE ? '--offline --no-daemon' : ''
  execSync('".\\gradlew.bat" assembleDebug ' + flags + ' -Pandroid.overridePathCheck=true -PappVersionName=' +
    version + ' -PappVersionCode=' + (a * 100000 + b * 100 + c), { cwd: dir, env, stdio: 'inherit' })
  cpSync(join(dir, 'app/build/outputs/apk/debug/app-debug.apk'), join(output, 'Gleuderoff-Player-' + version + '.apk'))
}
