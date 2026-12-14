const protocols = new Set(['http:', 'https:', 'ws:', 'wss:'])

/** Parse a T3 Code server address without mutating the input. */
export function parseServerUrl(address) {
  if (typeof address !== 'string' && !(address instanceof URL)) {
    throw new TypeError('Expected a server address or URL')
  }
  const raw = String(address).trim()
  const explicit = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
  if (!raw || /[\\\s]/.test(raw) || /^(?:https?|wss?):(?!\/\/)/i.test(raw) ||
      /^[/?#]/.test(raw) || /^[a-z][a-z0-9+.-]*:\/\/\//i.test(raw)) {
    throw new TypeError('Invalid server address')
  }
  let url
  try {
    url = new URL(explicit ? raw : 'http://' + raw)
  } catch {
    throw new TypeError('Invalid server address')
  }
  if (!url || !protocols.has(url.protocol) || url.username || url.password) {
    throw new TypeError('Expected an HTTP(S) or WS(S) server without credentials')
  }
  return url
}

export function toHttpUrl(address) {
  const url = parseServerUrl(address)
  url.protocol = url.protocol.replace(/^ws/, 'http')
  return url
}

export function toWebSocketUrl(address) {
  const url = parseServerUrl(address)
  url.protocol = url.protocol.replace(/^http/, 'ws')
  url.hash = ''
  return url
}
