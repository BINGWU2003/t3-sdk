import { readFileSync, writeFileSync } from 'node:fs'

export const repository = 'pingdotgg/t3code'
export const lock = '.t3code-release.json'

export function validate(release) {
  if (!/^v\d+\.\d+\.\d+$/.test(release.tag) || !/^[a-f0-9]{40}$/.test(release.commit)
    || !Number.isFinite(Date.parse(release.releasedAt))) {
    throw Error('Invalid stable release in ' + lock)
  }
  return release
}

export function readRelease() {
  return validate(JSON.parse(readFileSync(lock, 'utf8')))
}

export function badge({ tag }) {
  return `[![T3 Code ${tag} Stable](https://img.shields.io/badge/T3_Code-${tag}_Stable-27864a)](https://github.com/${repository}/releases/tag/${tag})`
}

export function refreshBadge(release) {
  const text = readFileSync('README.md', 'utf8')
  const next = text.replace(/^\[!\[T3 Code .*$/m, () => badge(release))
  if (!next.includes(badge(release))) throw Error('Missing README release badge')
  if (next !== text) writeFileSync('README.md', next)
}
