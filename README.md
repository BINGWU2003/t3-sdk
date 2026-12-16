# t3-sdk

Unofficial, independent TypeScript SDK for [T3 Code](https://github.com/pingdotgg/t3code).
ES modules for Node.js 24 and browser bundlers. This package contains client
code and protocol definitions. Run a T3 Code server separately.

```sh
npm install t3-sdk
```

```ts
import { toWebSocketUrl } from 't3-sdk'
import { ThreadId, WsRpcGroup } from 't3-sdk/contracts'
import { formatBytes } from 't3-sdk/shared'
import { RpcSessionFactory } from 't3-sdk/client-runtime'

console.log(toWebSocketUrl('https://example.org/t3/ws').href)
console.log(formatBytes(1024))
```

| Import | Purpose |
| --- | --- |
| `t3-sdk` | parseServerUrl, toHttpUrl and toWebSocketUrl |
| `t3-sdk/contracts` | Effect schemas, IDs and RPC definitions |
| `t3-sdk/shared` | formatBytes |
| `t3-sdk/client-runtime` | RPC session factory, make and layer |
| `t3-sdk/client-runtime/rpc/http` | HTTP client helpers |
| `t3-sdk/client-runtime/connection/model` | Connection model |

Use the published package's `exports` map for individual subpaths. Some
utilities such as shell operations require Node.js. The browser test covers
the imports in the example. Supply endpoint paths and authentication yourself.
Bare addresses default to HTTP. Use HTTPS for remote servers. URL helpers
reject embedded credentials, retain queries and strip WebSocket fragments.

### Web client compatibility

SDK 0.1.17 targets T3 Code source revision `87fb78b5da4a987d06816b12e476f5ce1418cfbf` (after upstream v0.1.16).
The SDK patch version is independent of the desktop version. This build includes compiled ES modules and
declarations for the Web client's imports, including weekday labels, scheduled task send modes, the provider
client and secret provider definitions. Use `npm install t3-sdk@0.1.17` to pin this snapshot.

## Releases

Publishing is disabled by default. After configuring npm trusted publishing for
`BINGWU2003/t3-sdk` and `publish.yml`, set the GitHub Actions repository variable
`NPM_PUBLISH_ENABLED` to `true` to enable npm publishing and GitHub Releases.
Without this variable, the workflow only builds and verifies the package.

The workflow checks official stable releases at 02:00 UTC daily. Run
[Publish SDK](https://github.com/BINGWU2003/t3-sdk/actions/workflows/publish.yml)
on main with an optional exact upstream tag such as `v0.1.16`.
An older tag uses the npm `backfill` channel. Published versions are immutable.
The npm tarball includes `upstream.json` with the upstream commit and package list.
Release histories are on [GitHub](https://github.com/BINGWU2003/t3-sdk/releases).
The initial 0.0.1 release only includes URL helpers.

The build runs without publish credentials. A separate GitHub-hosted job uses
npm trusted publishing with OIDC to publish the tested tarball. The release
job checks npm SHA-512 integrity. Failures open a GitHub issue. Inspect the
failed step and adjust patches or dependencies before rerunning.

## Local verification

Use Node.js 24, npm 11, Git, and Chrome. Set CHROME_PATH for a custom executable.
From a clean clone run

```sh
git clone --depth 1 --branch v0.1.16 --filter=blob:none --sparse https://github.com/pingdotgg/t3code.git .upstream
git -C .upstream sparse-checkout set packages
npm ci --ignore-scripts
node scripts/prepare.mjs v0.1.16
npm install --prefix package --ignore-scripts
npm test
node scripts/compile.mjs
node scripts/verify.mjs
```

Only the generated package directory is packed. The private root manifest
describes build tooling. The build resolves internal imports to relative ESM
paths and preserves client subpaths. Most types are emitted as declarations.
For large Effect schemas that exceed TypeScript's serialization limit, the
declaration forwards to checked TypeScript source for inference. Use a modern
TypeScript compiler with ES2023 and DOM libraries.

## Compatibility and attribution

Patches retain Windows command escaping, forward-compatible scheduled tasks
and RPC parameter types. They also cover Node JSON imports, portable schema
types and the public Pierre Diffs entry point. Patches apply to generated
copies only. A conflict stops publication.

MIT. Includes [T3 Code](https://github.com/pingdotgg/t3code) sources (LICENSE.t3code
in the package). Dependency traversal and adapter patches adapted from
[T3 VSCode](https://github.com/busFred/t3-vscode) under LICENSE.vscode.
