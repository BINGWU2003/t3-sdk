import { execFileSync } from 'node:child_process'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
  existsSync,
  rmSync,
} from 'node:fs'
import { dirname, posix } from 'node:path'
import { parse } from 'yaml'
import ts from 'typescript'
import {
  wholePackages,
  clientEntries,
  vendorClosure,
  exportTarget,
  packageName,
  imports,
} from './closure.mjs'

const read = (file) => readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const git = (...args) => execFileSync('git', ['-C', '.upstream', ...args], { encoding: 'utf8' }).trim()
const commit = git('rev-parse', 'HEAD')
const snapshot = process.argv[2] === 'sdk-0.1.17'
if (snapshot && commit !== '87fb78b5da4a987d06816b12e476f5ce1418cfbf') throw Error('Wrong Web snapshot')
const tag = snapshot ? 'v0.1.17' : git('describe', '--tags', '--exact-match', '--match', process.argv[2] || 'v*')
if (
  !/^v\d+\.\d+\.\d+$/.test(tag) ||
  (process.env.UPSTREAM_SHA && commit !== process.env.UPSTREAM_SHA) ||
  git('status', '--porcelain', '--untracked-files=all')
)
  throw Error('Expected clean, pinned official release')
const root = '.upstream/packages'
const { catalog } = parse(read('.upstream/pnpm-workspace.yaml'))
const manifest = (name) => json(root + '/' + name + '/package.json')
const entries = new Set(clientEntries.filter((s) => existsSync(root + '/' + packageName(s).slice(9))))
const all = new Map()
for (const name of wholePackages) {
  const src = root + '/' + name + '/src'
  const files = readdirSync(src, { recursive: true })
    .map((f) => 'src/' + f.replaceAll('\\', '/'))
    .filter(
      (f) =>
        f.endsWith('.ts') &&
        !/(\.(test|bench)\.ts$|\/testing\/|\/(managedPolicyFile|nodeSqliteClient|envTrampoline)\.ts$)/.test(
          f,
        ),
    )
  all.set(name, files)
  for (const file of files)
    for (const spec of imports(read(root + '/' + name + '/' + file))) {
      if (spec.startsWith('@t3tools/')) entries.add(spec)
    }
}
for (const [name, files] of vendorClosure(root, entries).byPackage) all.set(name, files)
const out = 'package'
for (const dir of ['src', 'dist']) rmSync(out + '/' + dir, { recursive: true, force: true })
const paths = new Map(),
  deps = {},
  exports = json('package.json').exports
for (const [name, files] of all) {
  const pkg = manifest(name)
  for (const f of files) {
    const file = name + '/' + f
    if (!/^[\w./-]+$/.test(file) || file.includes('..') || /\/server\/|managedPolicyFile/.test(file))
      throw Error(file)
    const dest = out + '/src/' + file
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, read(root + '/' + file).replaceAll('\r\n', '\n'))
  }
  for (const [key, entry] of Object.entries(pkg.exports)) {
    const file = exportTarget(entry)?.replace(/^\.\//, '')
    if (files.includes(file)) paths.set(name + key.slice(1), name + '/' + file)
  }
  for (const [dep, range] of Object.entries(pkg.dependencies ?? {})) {
    if (dep.startsWith('@t3tools/') || dep === 'ffi-rs' || !wholePackages.has(name)) continue
    const version = range === 'catalog:' ? catalog[dep] : range
    if (!version || !/^[~^]?\d+\.\d+\.\d+/.test(version)) throw Error(dep + ' ' + version)
    deps[dep] = version
  }
}
for (const f of readdirSync('patches')
  .filter((f) => f.endsWith('.patch'))
  .sort()) {
  execFileSync('git', ['apply', '--unidiff-zero', '--directory=package/src',
    ...(snapshot ? ['--exclude=package/src/contracts/src/scheduledTask.ts'] : []), 'patches/' + f], {
    stdio: 'inherit',
  })
}
for (const [alias, file] of Object.entries({
  'rpc/session': 'rpc/session',
  'rpc/http': 'rpc/http',
  'connection/model': 'connection/model',
  'state/server-config-projection': 'state/serverConfigProjection',
  'state/thread-tag-filter': 'state/threadTagFilter',
})) {
  paths.set('client-runtime/' + alias, 'client-runtime/src/' + file + '.ts')
}
for (const [key, file] of paths) {
  if (!wholePackages.has(key.split('/')[0]) && ![
    'provider-core/client', 'secret-provider-definitions/registry', 'secret-provider-onepassword/shared/definition',
  ].includes(key)) continue
  const base = './dist/' + file.slice(0, -3)
  exports['./' + key] = { types: base + '.d.ts', import: base + '.js' }
}
// Resolve both runtime and type imports before emitting declarations.
for (const [name, files] of all)
  for (const f of files) {
    const file = name + '/' + f,
      dest = out + '/src/' + file
    let src = read(dest)
    const ast = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true)
    const edits = []
    function visit(node) {
      if (
        ts.isStringLiteral(node) &&
        (node.parent.moduleSpecifier === node ||
          (ts.isCallExpression(node.parent) && node.parent.expression.kind === ts.SyntaxKind.ImportKeyword) ||
          (ts.isLiteralTypeNode(node.parent) && ts.isImportTypeNode(node.parent.parent)))
      ) {
        const spec = node.text
        if (spec.startsWith('.') && spec.endsWith('.json')) {
          const asset = posix.join(posix.dirname(file), spec)
          if (!asset.startsWith(name + '/src/')) throw Error(asset)
          copyFileSync(root + '/' + asset, out + '/src/' + asset)
          if (!node.parent.attributes) edits.push([node.end, node.end, ' with { type: "json" }'])
          return
        }
        let target
        if (spec.startsWith('@t3tools/')) {
          target = paths.get(spec.slice(9))
          if (!target) throw Error('Unknown ' + spec + ' in ' + file)
        } else if (spec.startsWith('.')) {
          const base = posix.join(posix.dirname(file), spec.replace(/\.[jt]s$/, ''))
          target = [base + '.ts', base + '/index.ts'].find((x) => existsSync(out + '/src/' + x))
          if (!target) throw Error(file + ' ' + spec)
        }
        if (target) {
          const path = posix.relative(posix.dirname(file), target).replace(/\.ts$/, '.js')
          edits.push([node.getStart(), node.end, JSON.stringify(path.startsWith('.') ? path : './' + path)])
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(ast)
    for (const [start, end, value] of edits.reverse()) src = src.slice(0, start) + value + src.slice(end)
    writeFileSync(dest, src)
  }
for (const [name, entry] of [
  ['shared', 'formatBytes'],
  ['client-runtime', 'rpc/session'],
]) {
  const base = './dist/' + name + '/index'
  const target = exports['./' + name + '/' + entry].import.slice(('./dist/' + name + '/').length)
  writeFileSync(out + '/src/' + name + '/index.ts', 'export * from "./' + target + '";\n')
  exports['./' + name] = { types: base + '.d.ts', import: base + '.js' }
}
for (const file of ['index.js', 'index.d.ts', 'README.md', 'LICENSE', 'LICENSE.vscode'])
  copyFileSync(file, out + '/' + file)
copyFileSync('.upstream/LICENSE', out + '/LICENSE.t3code')
const { repository, license, main, types, devDependencies } = json('package.json')
for (const name of ['@types/hast', '@types/mdast', '@types/three']) deps[name] = devDependencies[name]
if (snapshot) deps.koffi = manifest('shared').devDependencies.koffi
save(out + '/package.json', {
  name: 't3-sdk',
  version: tag.slice(1),
  type: 'module',
  license,
  repository,
  main,
  types,
  exports,
  description: 'Unofficial T3 Code client runtime, protocol contracts and shared utilities',
  files: ['dist', 'index.js', 'index.d.ts', 'LICENSE.t3code', 'LICENSE.vscode', 'upstream.json'],
  dependencies: deps,
})
save(out + '/upstream.json', { tag: snapshot ? null : tag, commit, packages: [...all.keys()].sort() })
save(out + '/tsconfig.json', {
  compilerOptions: {
    target: 'ES2023',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    strict: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    resolveJsonModule: true,
    declaration: true,
    noEmitOnError: false,
    rootDir: 'src',
    outDir: 'dist',
    lib: ['ESNext', 'DOM', 'DOM.Iterable'],
  },
  include: ['src'],
})
console.log(tag, commit, all.size, 'packages', Object.keys(exports).length, 'exports')
