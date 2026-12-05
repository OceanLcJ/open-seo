import { z } from "zod";
import type { AdsKeywordItem } from "@/server/lib/dataforseo/google-ads";
import type { DataforseoApiResponse } from "@/server/lib/dataforseo/envelope";
import { AppError } from "@/server/lib/errors";
import {
  CURRENCY_TO_USD_RATE,
  LANGUAGE_CRITERION_IDS,
  MONTH_NAME_TO_NUMBER,
} from "@/server/lib/googleAdsConstants";
import * as runtimeEnv from "@/server/lib/runtime-env";

async function safeGetEnv(name: string): Promise<string | undefined> {
  if (typeof runtimeEnv.getOptionalEnvValue !== "function") {
    return undefined;
  }
  return runtimeEnv.getOptionalEnvValue(name);
}

type GoogleAdsConfig = {
  developerToken: string;
  loginCustomerId: string;
  customerId: string;
  clientEmail: string;
  privateKey: string;
  privateKeyId: string;
  apiVersion: string;
  currencyCode: string;
};

const oauthTokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().optional(),
});

const googleMetricSchema = z.object({
  avgMonthlySearches: z.union([z.string(), z.number()]).optional(),
  competition: z.string().optional(),
  competitionIndex: z.union([z.string(), z.number()]).optional(),
  lowTopOfPageBidMicros: z.union([z.string(), z.number()]).optional(),
  highTopOfPageBidMicros: z.union([z.string(), z.number()]).optional(),
  monthlySearchVolumes: z
    .array(
      z.object({
        year: z.union([z.string(), z.number()]).optional(),
        month: z.string().optional(),
        monthlySearches: z.union([z.string(), z.number()]).optional(),
      }),
    )
    .optional(),
});

const historicalResponseSchema = z.object({
  results: z
    .array(
      z.object({
        text: z.string().optional(),
        closeVariants: z.array(z.string()).optional(),
        keywordMetrics: googleMetricSchema.optional(),
      }),
    )
    .optional(),
});

const ideasResponseSchema = z.object({
  results: z
    .array(
      z.object({
        text: z.string().optional(),
        keywordIdeaMetrics: googleMetricSchema.optional(),
      }),
    )
    .optional(),
  nextPageToken: z.string().optional(),
});

let cachedToken: { token: string; expiresAt: number; cacheKey: string } | null =
  null;
const textEncoder = new TextEncoder();

async function loadGoogleAdsConfig(): Promise<GoogleAdsConfig | null> {
  const [
    developerToken,
    loginCustomerId,
    customerId,
    clientEmail,
    privateKey,
    privateKeyId,
    rawApiVersion,
    rawCurrency,
  ] = await Promise.all([
    safeGetEnv("GOOGLE_ADS_DEVELOPER_TOKEN"),
    safeGetEnv("GOOGLE_ADS_LOGIN_CUSTOMER_ID"),
    safeGetEnv("GOOGLE_ADS_CUSTOMER_ID"),
    safeGetEnv("GOOGLE_ADS_CLIENT_EMAIL"),
    safeGetEnv("GOOGLE_ADS_PRIVATE_KEY"),
    safeGetEnv("GOOGLE_ADS_PRIVATE_KEY_ID"),
    safeGetEnv("GOOGLE_ADS_API_VERSION"),
    safeGetEnv("GOOGLE_ADS_CURRENCY_CODE"),
  ]);

  if (
    !developerToken ||
    !loginCustomerId ||
    !customerId ||
    !clientEmail ||
    !privateKey ||
    !privateKeyId
  ) {
    return null;
  }

  return {
    developerToken,
    loginCustomerId,
    customerId,
    clientEmail,
    privateKey,
    privateKeyId,
    apiVersion:
      rawApiVersion && /^v\d+$/.test(rawApiVersion) ? rawApiVersion : "v25",
    currencyCode: (rawCurrency ?? "HKD").toUpperCase(),
  };
}

/** 是否已配置完整的免费 Google Ads 官方服务账号凭据。 */
export async function hasDirectGoogleAdsAccess(): Promise<boolean> {
  return (await loadGoogleAdsConfig()) !== null;
}

/**
 * 是否优先使用免费的 Google Ads 官方通道处理关键词研究与指标刷新：
 * 默认只要配置了 GOOGLE_ADS_* 凭据即启用（可通过 PREFER_FREE_GOOGLE_ADS=false 显式切回付费 Labs）。
 */
export async function shouldUseDirectGoogleAds(): Promise<boolean> {
  const preferFlag = await safeGetEnv("PREFER_FREE_GOOGLE_ADS");
  if (preferFlag === "false") {
    return false;
  }
  return hasDirectGoogleAdsAccess();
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
  return bytesToBase64Url(textEncoder.encode(value));
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!body) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      "Invalid Google Ads private key",
    );
  }
  const binary = atob(body);
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0)).buffer;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getGoogleAdsAccessToken(
  config: GoogleAdsConfig,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const cacheKey = `${config.clientEmail}:${config.privateKeyId}`;
  if (
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    cachedToken.expiresAt - 300 > now
  ) {
    return cachedToken.token;
  }

  const header = textToBase64Url(
    JSON.stringify({ alg: "RS256", typ: "JWT", kid: config.privateKeyId }),
  );
  const claims = textToBase64Url(
    JSON.stringify({
      iss: config.clientEmail,
      scope: "https://www.googleapis.com/auth/adwords",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claims}`;
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToPkcs8(config.privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    textEncoder.encode(unsigned),
  );
  const assertion = `${unsigned}.${bytesToBase64Url(new Uint8Array(sig))}`;

  const response = await fetchWithTimeout(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    },
    15_000,
  );

  const json: unknown = await response.json().catch(() => null);
  const parsed = oauthTokenSchema.safeParse(json);
  if (!response.ok || !parsed.success) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Google Ads OAuth failed with HTTP ${response.status}`,
    );
  }

  cachedToken = {
    token: parsed.data.access_token,
    expiresAt: now + (parsed.data.expires_in ?? 3600),
    cacheKey,
  };
  return cachedToken.token;
}

function buildTargeting(locationCode: number, languageCode: string) {
  const criterionId = LANGUAGE_CRITERION_IDS[languageCode] ?? "1000";
  return {
    language: `languageConstants/${criterionId}`,
    geoTargetConstants:
      locationCode > 0 ? [`geoTargetConstants/${locationCode}`] : [],
    keywordPlanNetwork: "GOOGLE_SEARCH",
  };
}

function toFiniteNumber(value: string | number | undefined): number | null {
  if (value == null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function convertMicrosToUsd(
  lowMicros: string | number | undefined,
  highMicros: string | number | undefined,
  currencyCode: string,
): number | null {
  const low = toFiniteNumber(lowMicros);
  const high = toFiniteNumber(highMicros);
  const micros =
    low != null && high != null ? (low + high) / 2 : (high ?? low ?? null);
  if (micros == null) return null;
  const usdRate = CURRENCY_TO_USD_RATE[currencyCode] ?? 1;
  return Number(((micros / 1_000_000) * usdRate).toFixed(2));
}

function toAdsKeywordItem(
  keyword: string,
  metrics: z.infer<typeof googleMetricSchema> | undefined,
  currencyCode: string,
): AdsKeywordItem {
  const monthlySearches = (metrics?.monthlySearchVolumes ?? [])
    .map((entry) => {
      const year = toFiniteNumber(entry.year) ?? 0;
      const month = entry.month ? (MONTH_NAME_TO_NUMBER[entry.month] ?? 0) : 0;
      const searchVolume = toFiniteNumber(entry.monthlySearches) ?? 0;
      return { year, month, search_volume: searchVolume };
    })
    .filter((entry) => entry.year > 0 && entry.month > 0);

  return {
    keyword,
    search_volume: toFiniteNumber(metrics?.avgMonthlySearches),
    cpc: convertMicrosToUsd(
      metrics?.lowTopOfPageBidMicros,
      metrics?.highTopOfPageBidMicros,
      currencyCode,
    ),
    competition: metrics?.competition ?? null,
    competition_index: toFiniteNumber(metrics?.competitionIndex),
    monthly_searches: monthlySearches,
  };
}

async function callGoogleAdsEndpoint(
  method: "generateKeywordHistoricalMetrics" | "generateKeywordIdeas",
  body: Record<string, unknown>,
): Promise<{ json: unknown; currencyCode: string }> {
  const config = await loadGoogleAdsConfig();
  if (!config) {
    throw new AppError("UPSTREAM_UNAVAILABLE", "Google Ads is not configured");
  }
  const token = await getGoogleAdsAccessToken(config);
  const customerId = config.customerId.replace(/-/g, "");
  const response = await fetchWithTimeout(
    `https://googleads.googleapis.com/${config.apiVersion}/customers/${customerId}:${method}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "developer-token": config.developerToken,
        "login-customer-id": config.loginCustomerId.replace(/-/g, ""),
      },
      body: JSON.stringify({ customerId, ...body }),
    },
    30_000,
  );

  const json: unknown = await response.json().catch(() => null);
  if (response.status === 429) {
    throw new AppError("RATE_LIMITED");
  }
  if (!response.ok || !json) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Google Ads ${method} failed with HTTP ${response.status}`,
    );
  }
  return { json, currencyCode: config.currencyCode };
}

/** 免费直连 Google Ads Keyword Planner 批量查询搜索量、CPC 与月度趋势。 */
export async function fetchDirectAdsSearchVolume(input: {
  keywords: string[];
  locationCode: number;
  languageCode: string;
}): Promise<DataforseoApiResponse<AdsKeywordItem[]>> {
  const { json, currencyCode } = await callGoogleAdsEndpoint(
    "generateKeywordHistoricalMetrics",
    {
      keywords: input.keywords,
      ...buildTargeting(input.locationCode, input.languageCode),
    },
  );
  const parsed = historicalResponseSchema.safeParse(json);
  const byLower = new Map<string, AdsKeywordItem>();

  for (const row of parsed.success ? (parsed.data.results ?? []) : []) {
    const text = row.text?.trim();
    if (!text || !row.keywordMetrics) continue;
    const item = toAdsKeywordItem(text, row.keywordMetrics, currencyCode);
    byLower.set(text.toLowerCase(), item);
    for (const variant of row.closeVariants ?? []) {
      byLower.set(variant.trim().toLowerCase(), item);
    }
  }

  const data: AdsKeywordItem[] = [];
  for (const kw of input.keywords) {
    const matched = byLower.get(kw.toLowerCase());
    if (matched) {
      data.push({ ...matched, keyword: kw });
    }
  }

  return {
    data,
    billing: {
      path: ["google-ads-direct", "historical-metrics"],
      costUsd: 0,
    },
  };
}

/** 免费直连 Google Ads Keyword Planner 挖掘拓展词并按月均搜索量降序返回。 */
export async function fetchDirectAdsKeywordIdeas(input: {
  keyword: string;
  locationCode: number;
  languageCode: string;
  limit: number;
}): Promise<DataforseoApiResponse<AdsKeywordItem[]>> {
  const collected: AdsKeywordItem[] = [];
  let pageToken: string | undefined;
  const fetchCap = Math.min(1000, Math.max(input.limit, 100));

  do {
    const { json, currencyCode } = await callGoogleAdsEndpoint(
      "generateKeywordIdeas",
      {
        ...buildTargeting(input.locationCode, input.languageCode),
        keywordSeed: { keywords: [input.keyword] },
        includeAdultKeywords: false,
        pageSize: Math.min(1000, fetchCap - collected.length),
        ...(pageToken ? { pageToken } : {}),
      },
    );
    const parsed = ideasResponseSchema.safeParse(json);
    if (!parsed.success) break;

    for (const row of parsed.data.results ?? []) {
      const text = row.text?.trim();
      if (!text) continue;
      collected.push(
        toAdsKeywordItem(text, row.keywordIdeaMetrics, currencyCode),
      );
      if (collected.length >= fetchCap) break;
    }
    pageToken = parsed.data.nextPageToken;
  } while (pageToken && collected.length < fetchCap);

  collected.sort((a, b) => (b.search_volume ?? -1) - (a.search_volume ?? -1));

  return {
    data: collected.slice(0, input.limit),
    billing: {
      path: ["google-ads-direct", "keyword-ideas"],
      costUsd: 0,
    },
  };
}
