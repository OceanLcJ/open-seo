import { z } from "zod";
import type { DataforseoApiResponse } from "@/server/lib/dataforseo/envelope";
import type { LighthouseStrategy } from "@/server/lib/dataforseoLighthousePayload";
import { AppError } from "@/server/lib/errors";
import {
  buildStoredLighthouseIssues,
  buildStoredLighthouseMetrics,
  type RawLighthouseAudit,
  type RawLighthouseCategory,
  scoreToPercent,
  type StoredLighthousePayload,
  storedLighthousePayloadSchema,
} from "@/server/lib/lighthouseStoredPayload";
import * as runtimeEnv from "@/server/lib/runtime-env";

const PAGESPEED_ENDPOINT =
  "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const PAGESPEED_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
] as const;
const PAGESPEED_TIMEOUT_MS = 60_000;

const pagespeedResponseSchema = z.object({
  id: z.string().optional(),
  lighthouseResult: z
    .object({
      requestedUrl: z.string().optional(),
      finalUrl: z.string().optional(),
      lighthouseVersion: z.string().optional(),
      categories: z
        .record(z.string(), z.custom<RawLighthouseCategory>())
        .optional(),
      audits: z.record(z.string(), z.custom<RawLighthouseAudit>()).optional(),
    })
    .optional(),
  error: z
    .object({
      code: z.number().optional(),
      message: z.string().optional(),
    })
    .optional(),
});

async function safeGetEnv(name: string): Promise<string | undefined> {
  if (typeof runtimeEnv.getOptionalEnvValue !== "function") {
    return undefined;
  }
  return runtimeEnv.getOptionalEnvValue(name);
}

/**
 * 是否启用免费的 Google PageSpeed Insights 官方 API 执行 Lighthouse 检测：
 * 当设置 LIGHTHOUSE_PROVIDER=pagespeed 或配置了 GOOGLE_PAGESPEED_API_KEY 时启用。
 */
export async function shouldUseDirectPageSpeed(): Promise<boolean> {
  const provider = await safeGetEnv("LIGHTHOUSE_PROVIDER");
  if (provider === "dataforseo") return false;
  if (provider === "pagespeed") return true;
  return Boolean(await safeGetEnv("GOOGLE_PAGESPEED_API_KEY"));
}

/**
 * 解析 Google PageSpeed Insights API 响应为标准 StoredLighthousePayload 结构。
 */
export function parsePageSpeedLighthousePayload(
  payload: unknown,
  input: { url: string; strategy: LighthouseStrategy },
): StoredLighthousePayload {
  const parsed = pagespeedResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("PageSpeed Insights returned an invalid JSON payload");
  }
  if (parsed.data.error) {
    throw new Error(
      parsed.data.error.message ?? "PageSpeed Insights request failed",
    );
  }

  const result = parsed.data.lighthouseResult;
  if (!result) {
    throw new Error("PageSpeed Insights response missing lighthouseResult");
  }

  const categories = result.categories ?? {};
  const audits = result.audits ?? {};
  const issueReport = buildStoredLighthouseIssues({ audits, categories });
  const metrics = buildStoredLighthouseMetrics({ audits });

  const storedPayload: StoredLighthousePayload = {
    version: 2,
    source: "google-pagespeed",
    hasIssueDetails: issueReport.hasIssueDetails,
    metadata: {
      requestedUrl: result.requestedUrl ?? input.url,
      finalUrl: result.finalUrl ?? input.url,
      strategy: input.strategy,
      fetchedAt: new Date().toISOString(),
      lighthouseVersion: result.lighthouseVersion ?? null,
      taskId: parsed.data.id ?? null,
      cost: 0,
    },
    scores: {
      performance: scoreToPercent(categories.performance?.score),
      accessibility: scoreToPercent(categories.accessibility?.score),
      "best-practices": scoreToPercent(categories["best-practices"]?.score),
      seo: scoreToPercent(categories.seo?.score),
    },
    metrics,
    issues: issueReport.issues,
  };

  const allScoresMissing = Object.values(storedPayload.scores).every(
    (score) => score == null,
  );
  if (allScoresMissing) {
    throw new Error(
      `PageSpeed Insights returned no category scores for ${storedPayload.metadata.finalUrl}`,
    );
  }

  const validated = storedLighthousePayloadSchema.safeParse(storedPayload);
  if (!validated.success) {
    throw new Error("PageSpeed Insights report failed schema validation");
  }
  return validated.data;
}

/**
 * 免费直连 Google 官方 PageSpeed Insights v5 接口获取四项核心评分与 Core Web Vitals 指标。
 */
export async function fetchDirectPageSpeedLighthouse(
  input: { url: string; strategy: LighthouseStrategy },
  withParseLock: <T>(fn: () => Promise<T>) => Promise<T>,
): Promise<DataforseoApiResponse<StoredLighthousePayload>> {
  const apiKey = await safeGetEnv("GOOGLE_PAGESPEED_API_KEY");
  const query = new URLSearchParams();
  query.set("url", input.url);
  query.set("strategy", input.strategy);
  for (const cat of PAGESPEED_CATEGORIES) {
    query.append("category", cat);
  }
  if (apiKey) {
    query.set("key", apiKey);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PAGESPEED_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${PAGESPEED_ENDPOINT}?${query.toString()}`, {
      method: "GET",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 429) {
    throw new AppError("RATE_LIMITED");
  }
  if (!response.ok) {
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `PageSpeed Insights failed with HTTP ${response.status}`,
    );
  }

  return withParseLock(async () => {
    const json: unknown = await response.json();
    const data = parsePageSpeedLighthousePayload(json, input);
    return {
      data,
      billing: {
        path: ["google-pagespeed", "v5", "runPagespeed"],
        costUsd: 0,
      },
    };
  });
}
