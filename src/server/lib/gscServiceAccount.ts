import { z } from "zod";
import { GscTokenError } from "@/server/lib/gscErrors";
import * as runtimeEnv from "@/server/lib/runtime-env";

export const SERVICE_ACCOUNT_GSC_ID = "service-account";

const GSC_READONLY_SCOPE =
  "https://www.googleapis.com/auth/webmasters.readonly";
const GA4_READONLY_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().optional(),
});

type GscServiceAccountConfig = {
  clientEmail: string;
  privateKey: string;
  privateKeyId?: string;
};

const cachedServiceTokens = new Map<
  string,
  { token: string; expiresAt: number }
>();

const encoder = new TextEncoder();

async function safeGetEnv(name: string): Promise<string | undefined> {
  if (typeof runtimeEnv.getOptionalEnvValue !== "function") {
    return undefined;
  }
  return runtimeEnv.getOptionalEnvValue(name);
}

export async function loadGscServiceAccountConfig(): Promise<GscServiceAccountConfig | null> {
  const [clientEmail, privateKey, privateKeyId] = await Promise.all([
    safeGetEnv("GSC_SERVICE_ACCOUNT_EMAIL"),
    safeGetEnv("GSC_SERVICE_ACCOUNT_PRIVATE_KEY"),
    safeGetEnv("GSC_SERVICE_ACCOUNT_PRIVATE_KEY_ID"),
  ]);
  if (!clientEmail || !privateKey) {
    return null;
  }
  return { clientEmail, privateKey, privateKeyId };
}

/** 是否已配置免 OAuth 登录的 Google 服务账号凭据（支持 GSC 与 GA4）。 */
export async function hasGscServiceAccount(): Promise<boolean> {
  return (await loadGscServiceAccountConfig()) !== null;
}

export async function getGscServiceAccountEmail(): Promise<string | null> {
  const config = await loadGscServiceAccountConfig();
  return config?.clientEmail ?? null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function textToBase64Url(value: string): string {
  return bytesToBase64Url(encoder.encode(value));
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!body) {
    throw new GscTokenError("Google service account private key is empty.");
  }
  const binary = atob(body);
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0)).buffer;
}

async function mintGoogleServiceAccountToken(scope: string): Promise<string> {
  const config = await loadGscServiceAccountConfig();
  if (!config) {
    throw new GscTokenError("Google service account is not configured.");
  }

  const now = Math.floor(Date.now() / 1000);
  const cacheKey = `${config.clientEmail}:${config.privateKeyId ?? ""}:${scope}`;
  const cached = cachedServiceTokens.get(cacheKey);
  if (cached && cached.expiresAt - 180 > now) {
    return cached.token;
  }

  const headerObj: Record<string, string> = { alg: "RS256", typ: "JWT" };
  if (config.privateKeyId) {
    headerObj.kid = config.privateKeyId;
  }
  const header = textToBase64Url(JSON.stringify(headerObj));
  const claims = textToBase64Url(
    JSON.stringify({
      iss: config.clientEmail,
      scope,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claims}`;

  let assertion: string;
  try {
    const key = await crypto.subtle.importKey(
      "pkcs8",
      pemToPkcs8(config.privateKey),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      key,
      encoder.encode(unsigned),
    );
    assertion = `${unsigned}.${bytesToBase64Url(new Uint8Array(sig))}`;
  } catch (error) {
    throw new GscTokenError(
      "Failed to sign Google service account JWT assertion.",
      error,
    );
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const json: unknown = await response.json().catch(() => null);
  const parsed = tokenResponseSchema.safeParse(json);
  if (!response.ok || !parsed.success) {
    throw new GscTokenError(
      `Failed to obtain Google service account token (HTTP ${response.status}).`,
    );
  }

  cachedServiceTokens.set(cacheKey, {
    token: parsed.data.access_token,
    expiresAt: now + (parsed.data.expires_in ?? 3600),
  });
  return parsed.data.access_token;
}

/** 使用服务账号私钥签发 Search Console 只读访问令牌并缓存。 */
export function mintGscServiceAccountToken(): Promise<string> {
  return mintGoogleServiceAccountToken(GSC_READONLY_SCOPE);
}

/** 使用服务账号私钥签发 Google Analytics 4 只读访问令牌并缓存。 */
export function mintGa4ServiceAccountToken(): Promise<string> {
  return mintGoogleServiceAccountToken(GA4_READONLY_SCOPE);
}
