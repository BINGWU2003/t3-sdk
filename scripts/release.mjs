import { appendFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const gh = (path) => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))
const requested = process.env.INPUT_TAG || ''
const stable = /^v\d+\.\d+\.\d+$/
if (requested && !stable.test(requested)) throw Error('Use vX.Y.Z')
const repo = 'repos/pingdotgg/t3code'
const latest = gh(repo + '/releases/latest')
const release = requested ? gh(repo + '/releases/tags/' + requested) : latest
const tag = release.tag_name
if (!stable.test(tag) || release.draft || release.prerelease) throw Error('Stable releases only')
const sha = gh(repo + '/commits/' + tag).sha
if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Bad commit')
const res = await fetch('https://registry.npmjs.org/t3-sdk')
if (!res.ok) throw Error('Registry HTTP ' + res.status)
const registry = await res.json()
const version = tag.slice(1)
const published = !!registry.versions[version]
const response = await fetch('https://api.github.com/repos/BINGWU2003/t3-sdk/releases/tags/' + tag, {
  headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN },
})
if (!response.ok && response.status !== 404) throw Error('Release lookup HTTP ' + response.status)
const channel = tag === latest.tag_name ? 'latest' : 'backfill'
const build = !published || !response.ok || !!requested
for (const [k, v] of Object.entries({ tag, sha, version, channel, build, published })) {
  console.log(k, v)
  appendFileSync(process.env.GITHUB_OUTPUT, k + '=' + v + '\n')
}
