# t3-sdk

Unofficial utilities for [T3 Code](https://github.com/pingdotgg/t3code).
This independent project is not affiliated with T3 Tools. Version 0.0.1
covers server URL handling only. It does not authenticate or open connections.

## Install

```sh
npm install t3-sdk
```

## Use with Node.js or a browser bundler

```js
import { parseServerUrl, toHttpUrl, toWebSocketUrl } from 't3-sdk'

const local = parseServerUrl('localhost:3773')
console.log(local.href) // http://localhost:3773/
console.log(toWebSocketUrl('https://example.org/t3/ws').href) // wss://example.org/t3/ws
console.log(toHttpUrl('ws://localhost:3773').origin) // http://localhost:3773
```

All three functions accept a string or URL and return a fresh URL.
Bare hosts default to HTTP. Specify HTTPS explicitly for secure remote servers.
Paths and query parameters are preserved. Supply the endpoint path yourself.
WebSocket conversion drops fragments. Invalid addresses, embedded credentials
and protocols outside HTTP(S) and WS(S) throw TypeError.

ES modules with TypeScript declarations. No runtime dependencies.
Run `npm test` to test locally.

## License

MIT
