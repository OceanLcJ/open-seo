import { waitUntil } from "cloudflare:workers";
import { z } from "zod";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";

type ReadThroughSwrOptions<T> = {
  namespace: string;
  params: Record<string, unknown>;
  schema: z.ZodType<T>;
  /** 软过期时间（毫秒）：超过此时间先秒回旧缓存，同时后台静默刷新。 */
  softTtlMs: number;
  /** R2 硬保留时间（秒）：默认 7 天。 */
  hardTtlSec?: number;
  shouldCache?: (value: T) => boolean;
  load: () => Promise<T>;
};

const DEFAULT_HARD_TTL_SEC = 7 * 86_400;

/**
 * 面向 GSC / GA4 报表的 R2 持久化缓存（Stale-While-Revalidate）：
 * - 热命中：直接返回（~20–80ms），不触发外部 Google API；
 * - 软过期：先返回已有快照保证零等待，再通过 waitUntil 后台静默更新；
 * - 冷未命中：实时拉取并在满足 shouldCache 时写入 R2。
 */
export async function readThroughSwr<T>(
  opts: ReadThroughSwrOptions<T>,
): Promise<T> {
  const key = await buildCacheKey(opts.namespace, opts.params);
  const hardTtlSec = opts.hardTtlSec ?? DEFAULT_HARD_TTL_SEC;
  const envelopeSchema = z.object({
    value: opts.schema,
    fetchedAt: z.string(),
  });

  const parsed = envelopeSchema.safeParse(await getCached(key));
  const cached = parsed.success ? parsed.data : null;
  if (cached) {
    const ageMs = Date.now() - Date.parse(cached.fetchedAt);
    if (ageMs < opts.softTtlMs) {
      return cached.value;
    }
    // 已有可用旧快照：立即返回给前端，后台静默刷新 R2 缓存。
    waitUntil(
      opts
        .load()
        .then(async (fresh) => {
          if (opts.shouldCache?.(fresh) ?? true) {
            await setCached(
              key,
              { value: fresh, fetchedAt: new Date().toISOString() },
              hardTtlSec,
            );
          }
        })
        .catch(() => {
          // 后台刷新失败不影响已返回给用户的快照。
        }),
    );
    return cached.value;
  }

  const fresh = opts.schema.parse(await opts.load());
  if (opts.shouldCache?.(fresh) ?? true) {
    await setCached(
      key,
      { value: fresh, fetchedAt: new Date().toISOString() },
      hardTtlSec,
    ).catch((error) => {
      console.error("report-cache.write failed:", error);
    });
  }
  return fresh;
}
