import assert from 'node:assert/strict'
import fs from 'node:fs'
import { imports } from './closure.mjs'

const base = process.argv[2] + '/apps/web/src'
const out = process.argv[3] || 'package'
const read = (file) => fs.readFileSync(file, 'utf8')
const pkg = JSON.parse(read(out + '/package.json'))
const used = new Set()
for (const name of fs.readdirSync(base, { recursive: true })) {
  if (!/\.tsx?$/.test(name) || /\.(test|bench|stories)\./.test(name)) continue
  const source = read(base + '/' + name)
  for (const match of source.matchAll(/(?:from\s*|import\s*(?:\(\s*)?)["']@t3tools\/([\w/-]+)["']/g))
    used.add('./' + match[1])
}
for (const required of ['./pierre-words/core', './pierre-words/wasm']) used.add(required)
const missing = [...used].filter((name) => !pkg.exports[name])
console.log(pkg.version, used.size, 'Web imports, missing:', missing)
assert(used.size >= 300)
assert.deepEqual(missing, [])
for (const [key, target] of Object.entries(pkg.exports)) {
  const file = typeof target === 'string' ? target : target.import
  assert(file.startsWith('./') && !file.includes('..') && fs.existsSync(out + '/' + file), key)
}
const tree = fs.existsSync(out + '/dist') ? out + '/dist' : out
for (const name of fs.readdirSync(tree, { recursive: true })) {
  if (!name.endsWith('.ts')) continue
  assert(!/\.test\.|managedPolicyFile|envTrampoline|nodeSqliteClient|[/\\]server[/\\]/.test(name), name)
  for (const spec of imports(read(tree + '/' + name))) {
    assert(!spec.startsWith('@t3tools/'), spec)
    if (spec.startsWith('t3-sdk/')) assert(pkg.exports['.' + spec.slice(6)], spec)
  }
}
