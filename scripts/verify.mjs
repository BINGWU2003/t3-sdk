import { readRelease } from './release.mjs'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, renameSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const npm = (args, cwd) =>
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
    cwd,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 8e6,
  })
const [packed] = JSON.parse(npm(['pack', '--json', '--ignore-scripts'], 'package'))
const sdk = JSON.parse(readFileSync('package/package.json'))
assert.equal(packed.name, 't3-sdk')
assert.match(packed.version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/)
for (const { path } of packed.files) {
  assert(
    !/node_modules|\.npmrc|\.test\.|managedPolicyFile|envTrampoline|nodeSqliteClient|\/server\//.test(path),
    path,
  )
  if (path.endsWith('.js') || path.endsWith('.ts')) {
    const source = readFileSync('package/' + path, 'utf8')
    assert(!/(?:from\s*|import\s*\(?\s*)['"](?:@t3tools\/|ffi-rs|node:sqlite)/.test(source), path)
  }
}
for (const path of [
  'LICENSE.t3code',
  'LICENSE.vscode',
  'LICENSE.pierre-words',
  'NOTICE.pierre-words',
  'upstream.json',
])
  assert(packed.files.some((f) => f.path === path), `Missing ${path} in tarball`)
const dir = mkdtempSync(join(tmpdir(), 't3-sdk-check-'))
const node = (args) => execFileSync(process.execPath, args, { cwd: dir, stdio: 'inherit' })
try {
  writeFileSync(join(dir, 'package.json'), '{"name":"consumer","private":true,"type":"module"}')
  const { copyFileSync } = await import('node:fs')
  copyFileSync('package/' + packed.filename, join(dir, 'sdk.tgz'))
  npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', './sdk.tgz'], dir)
  const metadata = JSON.parse(readFileSync(join(dir, 'node_modules/t3-sdk/upstream.json')))
  const expected = { ...readRelease(), sdkVersion: packed.version, channel: 'stable' }
  for (const [key, value] of Object.entries(expected)) assert.equal(metadata[key], value, key)
  for (const entry of Object.values(sdk.exports)) {
    for (const path of Object.values(entry)) assert(existsSync(join(dir, 'node_modules/t3-sdk', path)), path)
  }
  const smoke = `import {toWebSocketUrl} from 't3-sdk'
import {ThreadId, WsRpcGroup} from 't3-sdk/contracts'
import {formatBytes} from 't3-sdk/shared'
import {RpcSessionFactory} from 't3-sdk/client-runtime'
import {EnvironmentRpcRequestObserver} from 't3-sdk/client-runtime/rpc'
import {filterSharedServerPatch, splitSharedServerPatch} from 't3-sdk/client-runtime/state/shared-settings'
import {getQuestionAnswerPreview, hasQuestionAnswer} from 't3-sdk/client-runtime/work-log/user-input'
if (!EnvironmentRpcRequestObserver || ![filterSharedServerPatch, splitSharedServerPatch,
    getQuestionAnswerPreview, hasQuestionAnswer].every(fn => typeof fn === 'function'))
  throw Error('Missing T3 Code v0.1.16 Web runtime exports')
import {init as initWords, renderToHtml as renderWords} from 't3-sdk/pierre-words/core'
import wordsWasm from 't3-sdk/pierre-words/wasm'
if (!ThreadId || !WsRpcGroup || !RpcSessionFactory || formatBytes(1024)!=='1.0 KB' ||
    toWebSocketUrl('https://example.org/ws').protocol!=='wss:') throw Error('SDK smoke failed')
initWords(await WebAssembly.compile(wordsWasm))
if (!new TextDecoder().decode(renderWords('**ok**')).includes('<strong>ok</strong>'))
  throw Error('Words smoke failed')`
  writeFileSync(join(dir, 'smoke.mts'), smoke)
  writeFileSync(join(dir, 'smoke.mjs'), smoke)
  node(['smoke.mjs'])
  writeFileSync(
    join(dir, 'exports.mjs'),
    Object.keys(sdk.exports)
      .map((key) => 'await import(' + JSON.stringify('t3-sdk' + key.slice(1)) + ')')
      .join('\n'),
  )
  node(['exports.mjs'])
  node([
    '--max-old-space-size=4096',
    resolve('node_modules/typescript/bin/tsc'),
    '--noEmit',
    '--strict',
    '--skipLibCheck',
    '--module',
    'nodenext',
    '--target',
    'es2023',
    'smoke.mts',
  ])
  await build({
    absWorkingDir: dir,
    entryPoints: ['smoke.mjs'],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    outfile: 'browser.mjs',
  })
  const browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH,
    headless: true,
  })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.addScriptTag({
      type: 'module',
      content: readFileSync(join(dir, 'browser.mjs'), 'utf8') + '\nwindow.sdkPassed=true',
    })
    await page.waitForFunction(() => window.sdkPassed === true, undefined, { timeout: 10000 })
    assert.deepEqual(errors, [])
    assert(await page.evaluate(() => window.sdkPassed))
  } finally {
    await browser.close()
  }
  renameSync('package/' + packed.filename, 'sdk.tgz')
  console.log('Verified', packed.id, packed.integrity, packed.files.length, 'files')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
