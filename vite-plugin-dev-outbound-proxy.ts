import crypto from "node:crypto";
import http from "node:http";
import type { Plugin } from "vite";
import {
  collectStream,
  forwardRequest,
  PROXY_REDIRECT_HEADER,
  PROXY_TARGET_HEADER,
  PROXY_TOKEN_HEADER,
} from "./vite-plugin-dev-outbound-proxy-http.ts";

const WORKER_ENTRY_SUFFIXES = ["/src/server.ts", "/src/audit-worker.ts"];

/** 启动仅监听本机回环地址的代理桥接服务，返回端口与关闭函数。 */
function startLocalProxyBridge(
  token: string,
): Promise<{ port: number; close: () => void }> {
  const server = http.createServer((req, res) => {
    void handleBridgeRequest(req, res, token);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Failed to bind local outbound proxy bridge."));
        return;
      }
      resolve({
        port: address.port,
        close: () => {
          server.close();
        },
      });
    });
  });
}

async function handleBridgeRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  token: string,
): Promise<void> {
  if (req.headers[PROXY_TOKEN_HEADER] !== token) {
    res.writeHead(403, { "content-type": "text/plain" });
    res.end("Forbidden");
    return;
  }
  const rawTarget = req.headers[PROXY_TARGET_HEADER];
  if (typeof rawTarget !== "string") {
    res.writeHead(400, { "content-type": "text/plain" });
    res.end("Missing target URL");
    return;
  }

  let target: URL;
  try {
    target = new URL(rawTarget);
  } catch {
    res.writeHead(400, { "content-type": "text/plain" });
    res.end("Invalid target URL");
    return;
  }

  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const body = await collectStream(req);
    const redirectHeader = req.headers[PROXY_REDIRECT_HEADER];
    const upstream = await forwardRequest({
      target,
      method: req.method ?? "GET",
      headers: req.headers,
      body,
      redirectMode:
        typeof redirectHeader === "string" ? redirectHeader : "follow",
      signal: controller.signal,
    });

    const outHeaders: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(upstream.headers)) {
      const lower = key.toLowerCase();
      if (
        value === undefined ||
        lower === "transfer-encoding" ||
        lower === "connection" ||
        lower === "keep-alive" ||
        lower === "content-length"
      ) {
        continue;
      }
      outHeaders[key] = value;
    }
    if (upstream.status === 204 || upstream.status === 304) {
      res.writeHead(upstream.status, outHeaders);
      res.end();
      return;
    }
    outHeaders["content-length"] = String(upstream.body.length);
    res.writeHead(upstream.status, outHeaders);
    res.end(upstream.body);
  } catch (error) {
    if (res.writableEnded) return;
    const message =
      error instanceof Error ? error.message : "Outbound proxy request failed";
    res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    res.end(message);
  }
}

/** 生成注入到 workerd 开发入口的全局 fetch 代理补丁代码。 */
function buildWorkerFetchPatch(bridgeUrl: string, token: string): string {
  return `
;(function __installOpenSeoDevOutboundProxy() {
  const g = globalThis;
  if (g.__openSeoDevOutboundProxyInstalled || typeof g.fetch !== "function") return;
  g.__openSeoDevOutboundProxyInstalled = true;
  const origFetch = g.fetch.bind(g);
  const bridgeUrl = ${JSON.stringify(bridgeUrl)};
  const proxyToken = ${JSON.stringify(token)};
  g.fetch = function devProxiedFetch(input, init) {
    let rawUrl;
    if (typeof input === "string") rawUrl = input;
    else if (input instanceof URL) rawUrl = input.toString();
    else if (input && typeof input === "object" && "url" in input) rawUrl = input.url;
    if (!rawUrl) return origFetch(input, init);
    let parsed;
    try { parsed = new URL(rawUrl); } catch { return origFetch(input, init); }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return origFetch(input, init);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]" || host.endsWith(".local")) {
      return origFetch(input, init);
    }
    const req = new Request(input, init);
    const headers = new Headers(req.headers);
    headers.set(${JSON.stringify(PROXY_TOKEN_HEADER)}, proxyToken);
    headers.set(${JSON.stringify(PROXY_TARGET_HEADER)}, req.url);
    headers.set(${JSON.stringify(PROXY_REDIRECT_HEADER)}, req.redirect || "follow");
    const method = req.method;
    const forwardInit = {
      method,
      headers,
      redirect: "manual",
      signal: init && typeof init === "object" ? init.signal : req.signal,
    };
    if (method !== "GET" && method !== "HEAD" && req.body !== null) {
      forwardInit.body = req.body;
    }
    return origFetch(bridgeUrl, forwardInit);
  };
})();
`;
}

/**
 * 本地开发/预览期出站代理插件：
 * - `vite dev` 下检测到 HTTP_PROXY / HTTPS_PROXY 时自动启动本机回环桥接器；
 * - `vite build` 仅在显式设置 LOCAL_OUTBOUND_PROXY_URL + LOCAL_OUTBOUND_PROXY_TOKEN
 *   时注入外部桥接器（用于本机 `vite preview` 常驻加速），默认生产构建零产物侵入。
 */
export function devOutboundProxy(): Plugin {
  const externalBridgeUrl = process.env.LOCAL_OUTBOUND_PROXY_URL?.trim() || "";
  const externalBridgeToken =
    process.env.LOCAL_OUTBOUND_PROXY_TOKEN?.trim() || "";
  const hasExternalBridge = Boolean(externalBridgeUrl && externalBridgeToken);
  const hasProxyEnv = Boolean(
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy,
  );
  const token = crypto.randomBytes(24).toString("hex");
  let isServe = false;
  let bridgePromise: Promise<{ port: number; close: () => void }> | null = null;
  let bridgePort: number | null = null;

  async function ensureBridge(): Promise<number | null> {
    if (!isServe || !hasProxyEnv) return null;
    if (bridgePort !== null) return bridgePort;
    bridgePromise ??= startLocalProxyBridge(token);
    const started = await bridgePromise;
    bridgePort = started.port;
    return bridgePort;
  }

  return {
    name: "open-seo-dev-outbound-proxy",
    enforce: "pre",
    configResolved(config) {
      isServe = config.command === "serve";
    },
    async configureServer(server) {
      if (!isServe || !hasProxyEnv || hasExternalBridge) return;
      const port = await ensureBridge();
      if (port !== null) {
        server.httpServer?.once("close", () => {
          void bridgePromise?.then((b) => b.close());
        });
      }
    },
    async transform(code, id) {
      const cleanId = id.split("?")[0] ?? id;
      if (!WORKER_ENTRY_SUFFIXES.some((suffix) => cleanId.endsWith(suffix))) {
        return null;
      }
      if (hasExternalBridge) {
        return {
          code: `${buildWorkerFetchPatch(externalBridgeUrl, externalBridgeToken)}\n${code}`,
          map: null,
        };
      }
      if (!isServe || !hasProxyEnv) return null;
      const port = await ensureBridge();
      if (port === null) return null;
      return {
        code: `${buildWorkerFetchPatch(`http://127.0.0.1:${port}/proxy`, token)}\n${code}`,
        map: null,
      };
    },
  };
}
