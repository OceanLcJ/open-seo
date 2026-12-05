import http from "node:http";
import https from "node:https";
import { PassThrough, type Duplex } from "node:stream";
import tls from "node:tls";

export const PROXY_TOKEN_HEADER = "x-dev-proxy-token";
export const PROXY_TARGET_HEADER = "x-dev-proxy-target";
export const PROXY_REDIRECT_HEADER = "x-dev-proxy-redirect";

const MAX_REDIRECTS = 10;
const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  PROXY_TOKEN_HEADER,
  PROXY_TARGET_HEADER,
  PROXY_REDIRECT_HEADER,
]);

export type ProxyResponse = {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
};

export type ForwardOptions = {
  target: URL;
  method: string;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  redirectMode: string;
  signal: AbortSignal;
};

/** 读取当前进程的代理环境变量，若未配置则返回 null。 */
function getConfiguredProxyUrl(protocol: string): URL | null {
  const raw =
    protocol === "https:"
      ? (process.env.HTTPS_PROXY ??
        process.env.https_proxy ??
        process.env.HTTP_PROXY ??
        process.env.http_proxy)
      : (process.env.HTTP_PROXY ?? process.env.http_proxy);
  if (!raw?.trim()) return null;
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

/** 判断目标主机是否命中 NO_PROXY 或本机回环地址。 */
function shouldBypassProxy(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local")
  ) {
    return true;
  }
  const rawNoProxy = process.env.NO_PROXY ?? process.env.no_proxy ?? "";
  for (const entry of rawNoProxy.split(",")) {
    const pattern = entry.trim().toLowerCase();
    if (!pattern) continue;
    if (pattern === "*") return true;
    const stripped = pattern.startsWith(".") ? pattern.slice(1) : pattern;
    if (host === stripped || host.endsWith(`.${stripped}`)) {
      return true;
    }
  }
  return false;
}

/** 构造 HTTP 代理认证头（如果代理 URL 含用户名或密码）。 */
function buildProxyAuthHeader(proxyUrl: URL): string | undefined {
  if (!proxyUrl.username && !proxyUrl.password) return undefined;
  const credentials = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
  return `Basic ${Buffer.from(credentials).toString("base64")}`;
}

/** 过滤逐跳请求头，构造发往上游目标的请求头集合。 */
function buildForwardHeaders(
  incoming: http.IncomingHttpHeaders,
  targetHost: string,
  bodyLength: number,
  hasBody: boolean,
): Record<string, string | string[]> {
  const headers: Record<string, string | string[]> = { host: targetHost };
  for (const [key, value] of Object.entries(incoming)) {
    const lower = key.toLowerCase();
    if (
      value === undefined ||
      HOP_BY_HOP_HEADERS.has(lower) ||
      lower === "content-length"
    ) {
      continue;
    }
    headers[lower] = value;
  }
  if (hasBody) {
    headers["content-length"] = String(bodyLength);
  }
  return headers;
}

/** 通过本机 HTTP 代理的 CONNECT 隧道承载 HTTPS 请求的标准 Agent。 */
class HttpProxyHttpsAgent extends https.Agent {
  private readonly proxyUrl: URL;

  constructor(proxyUrl: URL) {
    super({ keepAlive: false });
    this.proxyUrl = proxyUrl;
  }

  override createConnection(
    options: https.RequestOptions,
    callback?: (err: Error | null, stream: Duplex) => void,
  ): Duplex | null | undefined {
    const host = String(options.host ?? options.hostname ?? "");
    const port = Number(options.port) || 443;
    const authority = `${host}:${port}`;
    const auth = buildProxyAuthHeader(this.proxyUrl);
    const connectReq = http.request({
      host: this.proxyUrl.hostname,
      port: Number(this.proxyUrl.port) || 80,
      method: "CONNECT",
      path: authority,
      headers: {
        host: authority,
        ...(auth ? { "proxy-authorization": auth } : {}),
      },
    });
    connectReq.on("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        callback?.(
          new Error(
            `HTTP proxy CONNECT failed (${res.statusCode ?? "unknown"})`,
          ),
          socket,
        );
        return;
      }
      callback?.(null, tls.connect({ socket, servername: host }));
    });
    connectReq.on("error", (err) => {
      callback?.(err, new PassThrough());
    });
    connectReq.end();
    return undefined;
  }
}

/** 读取 IncomingMessage 完整字节流。 */
export function collectStream(stream: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    });
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

/** 发送单跳代理或直连请求（不自动处理重定向）。 */
function sendSingleHop(opts: ForwardOptions): Promise<ProxyResponse> {
  const { target, method, body, signal } = opts;
  const hasBody = method !== "GET" && method !== "HEAD" && body.length > 0;
  const headers = buildForwardHeaders(
    opts.headers,
    target.host,
    body.length,
    hasBody,
  );
  const proxyUrl = shouldBypassProxy(target.hostname)
    ? null
    : getConfiguredProxyUrl(target.protocol);

  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Upstream request aborted."));
      return;
    }

    const onResponse = (res: http.IncomingMessage) => {
      void collectStream(res)
        .then((resBody) => {
          resolve({
            status: res.statusCode ?? 502,
            headers: res.headers,
            body: resBody,
          });
        })
        .catch(reject);
    };

    const proxyAuth = proxyUrl ? buildProxyAuthHeader(proxyUrl) : undefined;
    const httpsOptions: https.RequestOptions = {
      hostname: target.hostname,
      port: Number(target.port) || 443,
      path: `${target.pathname}${target.search}`,
      method,
      headers,
      agent: proxyUrl ? new HttpProxyHttpsAgent(proxyUrl) : false,
    };
    const req =
      target.protocol === "https:"
        ? https.request(httpsOptions, onResponse)
        : http.request(
            proxyUrl
              ? {
                  hostname: proxyUrl.hostname,
                  port: Number(proxyUrl.port) || 80,
                  path: target.toString(),
                  method,
                  headers: {
                    ...headers,
                    ...(proxyAuth ? { "proxy-authorization": proxyAuth } : {}),
                  },
                }
              : {
                  hostname: target.hostname,
                  port: Number(target.port) || 80,
                  path: `${target.pathname}${target.search}`,
                  method,
                  headers,
                },
            onResponse,
          );

    const onAbort = () => req.destroy(new Error("Upstream request aborted."));
    signal.addEventListener("abort", onAbort, { once: true });
    req.on("error", (err) => {
      signal.removeEventListener("abort", onAbort);
      reject(err);
    });
    req.on("close", () => {
      signal.removeEventListener("abort", onAbort);
    });
    if (hasBody) req.write(body);
    req.end();
  });
}

/** 按 Fetch 规范处理重定向转发，返回最终响应。 */
export async function forwardRequest(
  opts: ForwardOptions,
): Promise<ProxyResponse> {
  let current: ForwardOptions = { ...opts, headers: { ...opts.headers } };

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const res = await sendSingleHop(current);
    const location = res.headers.location;
    const isRedirect =
      res.status >= 300 && res.status < 400 && typeof location === "string";

    if (!isRedirect || current.redirectMode === "manual") {
      return res;
    }
    if (current.redirectMode === "error") {
      throw new Error("Redirect is disallowed by redirect='error'.");
    }

    const nextTarget = new URL(location, current.target);
    let nextHeaders = current.headers;
    if (nextTarget.origin !== current.target.origin) {
      nextHeaders = Object.fromEntries(
        Object.entries(current.headers).filter(
          ([k]) => k.toLowerCase() !== "authorization",
        ),
      );
    }
    const resetToGet =
      res.status === 303 ||
      ((res.status === 301 || res.status === 302) && current.method === "POST");
    current = {
      ...current,
      target: nextTarget,
      headers: nextHeaders,
      method: resetToGet ? "GET" : current.method,
      body: resetToGet ? Buffer.alloc(0) : current.body,
    };
  }

  throw new Error("Too many redirects while forwarding request.");
}
