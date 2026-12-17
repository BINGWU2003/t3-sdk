import { readRelease, validate, badge } from './scripts/release.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseServerUrl, toHttpUrl, toWebSocketUrl } from 't3-sdk'

test('bare server addresses and IPv6', () => {
  assert.equal(parseServerUrl(' localhost:3773 ').href, 'http://localhost:3773/')
  assert.equal(toWebSocketUrl('[::1]:3773').href, 'ws://[::1]:3773/')
})

test('preserve proxy paths, queries and transport security', () => {
  const input = new URL('https://example.org/proxy/t3%20code?x=1#local')
  const socket = toWebSocketUrl(input)
  assert.equal(socket.href, 'wss://example.org/proxy/t3%20code?x=1')
  assert.equal(input.hash, '#local')
  assert.equal(toHttpUrl(socket).href, 'https://example.org/proxy/t3%20code?x=1')
  assert.equal(toHttpUrl('ws://localhost/ws').href, 'http://localhost/ws')
  assert.equal(toWebSocketUrl(socket).href, socket.href)
})

test('reject malformed addresses, credentials and other protocols', () => {
  for (const bad of ['', null, '/path', 'https:///host', 'http:/host', 'a b',
    'localhost:65536', 'ftp://example.org', 'https://user:pass@host', 'file:///tmp']) {
    assert.throws(() => parseServerUrl(bad), TypeError)
  }
})

test('release metadata accepts only stable tags, exact commits and publication dates', () => {
  const release = readRelease()
  assert.ok(badge(release).includes('/releases/tag/' + release.tag))
  for (const invalid of [{ tag: 'v1.0.0-nightly' }, { commit: 'main' }, { releasedAt: 'invalid' }]) {
    assert.throws(() => validate({ ...release, ...invalid }))
  }
})
