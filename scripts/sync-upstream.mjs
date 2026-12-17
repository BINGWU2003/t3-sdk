import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { lock, readRelease, refreshBadge, repository, validate } from './release.mjs'

const ref = process.argv[2] || process.env.UPSTREAM_REF
const git = (...args) => execFileSync('git', ['-C', '.upstream', ...args], { encoding: 'utf8' }).trim()
const url = `https://github.com/${repository}.git`
if (!existsSync('.upstream/.git')) {
  execFileSync('git', ['clone', '--depth', '1', '--filter=blob:none', '--sparse', '--no-checkout', url, '.upstream'], { stdio: 'inherit' })
}
git('sparse-checkout', 'set', 'packages', 'apps/web')
let release = readRelease()
if (ref) {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/tags/${encodeURIComponent(ref)}`, {
    headers, signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error('GitHub release lookup failed ' + response.status)
  const data = await response.json()
  if (data.draft !== false || data.prerelease !== false || data.tag_name !== ref)
    throw Error('Expected a stable T3 Code release')
  release = validate({ tag: ref, commit: data.target_commitish, releasedAt: data.published_at })
}
git('fetch', '--depth', '1', '--no-tags', 'origin', 'refs/tags/' + release.tag)
if (git('rev-parse', 'FETCH_HEAD^{commit}') !== release.commit)
  throw Error('Tag and release commit differ')
git('checkout', '--detach', release.commit)
refreshBadge(release)
if (ref) writeFileSync(lock, JSON.stringify(release, null, 2) + '\n')
console.log('T3 Code', release.tag, release.commit)
