# t3-sdk · Web preview

Unofficial TypeScript source distribution for Vite-based T3 Code clients.
Install with `npm install t3-sdk@web`. Use `t3-sdk@latest` for the compiled Node.js SDK.
This preview targets T3 Code commit 87fb78b5da4a987d06816b12e476f5ce1418cfbf.
It includes client modules and RPC contracts. Supply a running compatible server and your own authentication.
Some shared utilities are platform-specific. Import only the subpaths needed by your client.

```ts
import { weekdayShortLabel } from 't3-sdk/client-runtime/weekday-label'
import { SCHEDULED_TASK_SEND_MODES } from 't3-sdk/client-runtime/scheduled-task-send-mode'
```

See LICENSE, LICENSE.t3code and LICENSE.vscode for the included source licenses.
