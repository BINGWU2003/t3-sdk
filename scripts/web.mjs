// Build a Vite-consumable source SDK from the same snapshot as apps/web.
import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { wholePackages, clientEntries, vendorClosure, imports, exportTarget } from './closure.mjs'
const upstream = path.resolve(process.argv[2])
const root = upstream + '/packages'
const read = (f) => fs.readFileSync(f, 'utf8')
const manifest = (n) => JSON.parse(read(root + '/' + n + '/package.json'))
const { catalog } = parse(read(upstream + '/pnpm-workspace.yaml'))
const entries = new Set([
  ...clientEntries.filter((x) => fs.existsSync(root + '/' + x.split('/')[1])),
  '@t3tools/secret-provider-onepassword/shared/definition',
])
const packages = new Map()
const dependencies = {}
for (const name of wholePackages) {
  const files = fs
    .readdirSync(root + '/' + name + '/src', { recursive: true })
    .map((f) => 'src/' + f.replaceAll('\\', '/'))
    .filter(
      (f) =>
        /\.(ts|json)$/.test(f) &&
        !/(\.(test|bench)\.ts$|\/testing\/|\/(managedPolicyFile|nodeSqliteClient|envTrampoline)\.ts$)/.test(
          f,
        ),
    )
  packages.set(name, files)
  for (const f of files)
    for (const s of imports(read(root + '/' + name + '/' + f))) if (s.startsWith('@t3tools/')) entries.add(s)
  for (const [k, v] of Object.entries(manifest(name).dependencies))
    if (!k.startsWith('@t3tools/') && k !== 'ffi-rs') dependencies[k] = v === 'catalog:' ? catalog[k] : v
}
for (const [name, files] of vendorClosure(root, entries).byPackage) packages.set(name, files)
const out = '.build/web'
fs.rmSync(out, { recursive: true, force: true })
const exports = { '.': { types: './index.d.ts', import: './index.js' } }
for (const [name, files] of packages) {
  for (const file of files) {
    const target = out + '/' + name + '/' + file
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(
      target,
      read(root + '/' + name + '/' + file).replaceAll(/(["'])@t3tools\//g, '$1t3-sdk/'),
    )
  }
  for (const [key, v] of Object.entries(manifest(name).exports)) {
    const src = exportTarget(v)?.replace(/^\.\//, '')
    if (files.includes(src)) exports['./' + name + key.slice(1)] = './' + name + '/' + src
  }
}
for (const [key, file] of Object.entries({
  'rpc/session': 'rpc/session',
  'rpc/http': 'rpc/http',
  'connection/model': 'connection/model',
  'state/server-config-projection': 'state/serverConfigProjection',
  'state/thread-tag-filter': 'state/threadTagFilter',
})) exports['./client-runtime/' + key] = './client-runtime/src/' + file + '.ts'
exports['./client-runtime'] = exports['./client-runtime/rpc/session']
exports['./shared'] = exports['./shared/formatBytes']
for (const name of ['index.js', 'index.d.ts', 'LICENSE', 'LICENSE.vscode'])
  fs.copyFileSync(name, out + '/' + name)
fs.copyFileSync(upstream + '/LICENSE', out + '/LICENSE.t3code')
fs.copyFileSync('WEB.md', out + '/README.md')
if (process.env.WEB_SHA)
  fs.writeFileSync(out + '/upstream.json', JSON.stringify({ commit: process.env.WEB_SHA }))
fs.writeFileSync(
  out + '/package.json',
  JSON.stringify(
    {
      name: 't3-sdk',
      version: JSON.parse(read(upstream + '/apps/web/package.json')).version + '-web.1',
      description: 'Unofficial T3 Code Web SDK for TypeScript-aware bundlers',
      license: 'MIT',
      repository: JSON.parse(read('package.json')).repository,
      publishConfig: { access: 'public', tag: 'web' },
      type: 'module',
      exports,
      dependencies,
    },
    null,
    2,
  ),
)
console.log(Object.keys(exports).length, 'exports')

