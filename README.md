# t3-sdk

[![T3 Code v0.1.16 Stable](https://img.shields.io/badge/T3_Code-v0.1.16_Stable-27864a)](https://github.com/pingdotgg/t3code/releases/tag/v0.1.16)

Unofficial, independent TypeScript SDK for [T3 Code](https://github.com/pingdotgg/t3code).
ES modules for Node.js 24 and browser bundlers. This package contains compiled client
modules, protocol contracts, shared utilities, and the bundled `@pierre/words` markdown
WASM core used by T3 Code's web client. Run a T3 Code server separately.

```sh
npm install t3-sdk
```

```ts
import { toWebSocketUrl } from 't3-sdk'
import { ThreadId, WsRpcGroup } from 't3-sdk/contracts'
import { formatBytes } from 't3-sdk/shared'
import { RpcSessionFactory } from 't3-sdk/client-runtime'
import { init as initWords, renderToHtml } from 't3-sdk/pierre-words/core'
import wordsWasm from 't3-sdk/pierre-words/wasm'

console.log(toWebSocketUrl('https://example.org/t3/ws').href)
console.log(formatBytes(1024))
initWords(await WebAssembly.compile(wordsWasm))
console.log(new TextDecoder().decode(renderToHtml('**hello**')))
```

| Import | Purpose |
| --- | --- |
| `t3-sdk` | `parseServerUrl`, `toHttpUrl` and `toWebSocketUrl` |
| `t3-sdk/contracts` | Effect schemas, IDs and RPC definitions |
| `t3-sdk/shared` | Shared utilities |
| `t3-sdk/client-runtime` | RPC session factory, make and layer |
| `t3-sdk/client-runtime/rpc/http` | HTTP client helpers |
| `t3-sdk/client-runtime/connection/model` | Connection model |
| `t3-sdk/pierre-words/core` | T3 fork of `@pierre/words` markdown renderer core |
| `t3-sdk/pierre-words/wasm` | Inlined WebAssembly bytes (`Uint8Array`) for `init()` |

Use the published package's `exports` map for individual subpaths. Some utilities such as
shell operations require Node.js. Supply endpoint paths and authentication yourself.
Bare addresses default to HTTP. Use HTTPS for remote servers. URL helpers reject embedded
credentials, retain queries and strip WebSocket fragments.

## Check the installed SDK

```sh
node -p "require('./node_modules/t3-sdk/upstream.json')"
```

## Versioning & manual sync

`t3-sdk` uses its own independent semantic version in `package.json` and is no longer tied
to upstream T3 Code release tags or scheduled syncs.

To sync to a stable upstream release, use its exact tag.

1. Run `npm run sync:upstream -- v0.1.16` with the desired stable tag. Commit the updated `.t3code-release.json` and README badge alongside the SDK version bump.
2. Verify locally:
   ```sh
   npm ci --ignore-scripts
   npm run sync:upstream
   npm test
   npm run build
   npm run check:web
   npm run verify
   ```
3. Push to `main` and manually trigger the [Publish SDK](https://github.com/BINGWU2003/t3-sdk/actions/workflows/publish.yml) workflow (`workflow_dispatch`).

Publishing requires the GitHub Actions repository variable `NPM_PUBLISH_ENABLED=true` and
npm trusted publishing (OIDC). When enabled, the workflow publishes `sdk.tgz` to npm
(`latest`), verifies registry SHA-512 integrity, and creates the matching GitHub Release
`v<version>`. Each published tarball includes `upstream.json` recording the SDK version, stable channel, upstream tag, publication time, commit, package list, and `@pierre/words` fork revision.

## Local verification

Requires Node.js 24, npm 11, Git, `tar`, and Chrome (set `CHROME_PATH` for a custom executable).
Only the generated `package/` directory is packed into `sdk.tgz`. Internal `@t3tools/*`
imports are resolved to relative ESM paths, and for large Effect schemas that exceed
TypeScript's declaration serialization limit, `scripts/compile.mjs` preserves inference via
`.inference.ts` facades.

## Compatibility and attribution

Patches retain Windows command escaping, explicit RPC parameter types for `tsc`, Node JSON
import attributes, portable schema types and the public `@pierre/diffs` entry point.
Patches apply to generated copies only.

- MIT (`LICENSE`).
- Includes [T3 Code](https://github.com/pingdotgg/t3code) sources (`LICENSE.t3code`).
- Dependency traversal and adapter patches adapted from [T3 VSCode](https://github.com/busFred/t3-vscode) (`LICENSE.vscode`).
- Includes compiled core and WASM assets from T3's fork of [`@pierre/words`](https://github.com/pingdotgg/pierre/tree/fork/t3-words) under Apache-2.0 (`LICENSE.pierre-words`, with third-party data attributions preserved in `NOTICE.pierre-words`).
