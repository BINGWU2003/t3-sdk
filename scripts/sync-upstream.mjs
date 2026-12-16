import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync('upstream.config.json', 'utf8'))
const repo = config.repository
const ref = process.argv[2] || process.env.UPSTREAM_REF || config.ref
if (!repo || !ref) throw Error('Missing repository or ref in upstream.config.json')

const git = (...args) => execFileSync('git', args, { stdio: 'inherit' })
const url = `https://github.com/${repo}.git`

if (!existsSync('.upstream/.git')) {
  git('clone', '--depth', '1', '--filter=blob:none', '--sparse', '--no-checkout', url, '.upstream')
}

git('-C', '.upstream', 'sparse-checkout', 'set', 'packages', 'apps/web')
git('-C', '.upstream', 'fetch', '--depth', '1', 'origin', ref)
git('-C', '.upstream', 'checkout', '--detach', 'FETCH_HEAD')
git('-C', '.upstream', 'clean', '-fd')
