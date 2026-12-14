/** Returns a new URL. A bare host or host:port defaults to HTTP. */
export declare function parseServerUrl(address: string | URL): URL
/** Convert WS(S) to HTTP(S), preserving the path, query and fragment. */
export declare function toHttpUrl(address: string | URL): URL
/** Convert HTTP(S) to WS(S), removing any fragment. */
export declare function toWebSocketUrl(address: string | URL): URL
