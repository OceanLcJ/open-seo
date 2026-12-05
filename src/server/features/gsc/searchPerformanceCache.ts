import { z } from "zod";
import { GscService } from "@/server/features/gsc/services/GscService";
import {
  type GscDimension,
  type GscPerformanceFilter,
} from "@/server/features/gsc/searchAnalytics";
import {
  buildDailyTrend,
  buildStrikingDistanceRows,
  sumSearchTotals,
  toDimensionRows,
} from "@/server/features/gsc/searchPerformanceReport";
import { readThroughSwr } from "@/server/lib/report-cache";
import type { SearchPerformanceType } from "@/types/schemas/search-performance";

const STRIKING_DISTANCE_FETCH_LIMIT = 1000;
const DAILY_ROW_LIMIT = 200;
const COUNTRY_ROW_LIMIT = 25;
const GSC_REPORT_SOFT_TTL_MS = 2 * 60 * 60_000;

const searchTotalsSchema = z.object({
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
});

const dailyTrendPointSchema = z.object({
  date: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number().nullable(),
});

const strikingDistanceRowSchema = z.object({
  query: z.string(),
  page: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  position: z.number(),
});

const dimensionRowSchema = z.object({
  key: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
});

const connectedReportSchema = z.object({
  connected: z.literal(true),
  range: z.object({
    startDate: z.string(),
    endDate: z.string(),
    prevStartDate: z.string(),
    prevEndDate: z.string(),
  }),
  totals: searchTotalsSchema,
  prevTotals: searchTotalsSchema,
  trend: z.array(dailyTrendPointSchema),
  prevTrend: z.array(dailyTrendPointSchema),
  strikingDistance: z.array(strikingDistanceRowSchema),
  countries: z.array(dimensionRowSchema),
  brandClassified: z.boolean().nullable(),
});

export type CachedSearchPerformanceReport =
  | z.infer<typeof connectedReportSchema>
  | { connected: false };

/**
 * 带 R2 持久化缓存（SWR）和单客户端批量查询的 GSC 概览报表加载器：
 * - 热缓存：~20–80ms 秒回；
 * - 软过期：先秒回旧快照，后台 waitUntil 静默刷新；
 * - 冷请求：只查 1 次连接、只签 1 次 token 并发执行全部子查询。
 */
export async function loadSearchPerformanceReportCached(opts: {
  projectId: string;
  organizationId: string;
  startDate: string;
  endDate: string;
  prevStartDate: string;
  prevEndDate: string;
  searchType: SearchPerformanceType;
  filters: GscPerformanceFilter[];
  countryFilters: GscPerformanceFilter[];
  brandFilters: GscPerformanceFilter[];
  hasQueryFilter: boolean;
}): Promise<CachedSearchPerformanceReport> {
  const connection = await GscService.getConnection(opts.projectId);
  if (!connection) {
    return { connected: false };
  }

  const queries: Array<{
    startDate: string;
    endDate: string;
    type: SearchPerformanceType;
    dimensions: GscDimension[];
    filters: GscPerformanceFilter[];
    rowLimit?: number;
  }> = [
    {
      startDate: opts.startDate,
      endDate: opts.endDate,
      type: opts.searchType,
      dimensions: ["date"],
      filters: opts.filters,
      rowLimit: DAILY_ROW_LIMIT,
    },
    {
      startDate: opts.prevStartDate,
      endDate: opts.prevEndDate,
      type: opts.searchType,
      dimensions: ["date"],
      filters: opts.filters,
      rowLimit: DAILY_ROW_LIMIT,
    },
    {
      startDate: opts.startDate,
      endDate: opts.endDate,
      type: opts.searchType,
      dimensions: ["country"],
      filters: opts.countryFilters,
      rowLimit: COUNTRY_ROW_LIMIT,
    },
  ];

  const hasStriking = opts.searchType === "web";
  const hasBrand = opts.searchType === "web" && !opts.hasQueryFilter;
  if (hasStriking) {
    queries.push({
      startDate: opts.startDate,
      endDate: opts.endDate,
      type: opts.searchType,
      dimensions: ["query", "page"],
      filters: opts.filters,
      rowLimit: STRIKING_DISTANCE_FETCH_LIMIT,
    });
  }
  if (hasBrand) {
    queries.push({
      startDate: opts.startDate,
      endDate: opts.endDate,
      type: opts.searchType,
      dimensions: ["brandedClassification"],
      filters: opts.brandFilters,
    });
  }

  return readThroughSwr({
    namespace: `dashboard:gsc:${opts.projectId}:performance-report`,
    params: {
      organizationId: opts.organizationId,
      projectId: opts.projectId,
      siteUrl: connection.siteUrl,
      accountId: connection.gscAccountId,
      updatedAt: connection.updatedAt,
      startDate: opts.startDate,
      endDate: opts.endDate,
      searchType: opts.searchType,
      filters: opts.filters,
      hasQueryFilter: opts.hasQueryFilter,
    },
    schema: connectedReportSchema,
    softTtlMs: GSC_REPORT_SOFT_TTL_MS,
    load: async () => {
      const results = await GscService.getPerformanceBatch(
        opts.projectId,
        queries,
      );
      const current = results[0];
      const previous = results[1];
      const countries = results[2];
      let nextIndex = 3;
      const queryPages = hasStriking ? results[nextIndex++] : null;
      const brands = hasBrand ? results[nextIndex++] : null;

      return {
        connected: true as const,
        range: {
          startDate: opts.startDate,
          endDate: opts.endDate,
          prevStartDate: opts.prevStartDate,
          prevEndDate: opts.prevEndDate,
        },
        totals: sumSearchTotals(current.rows),
        prevTotals: sumSearchTotals(previous.rows),
        trend: buildDailyTrend(current.rows, opts.startDate, opts.endDate),
        prevTrend: buildDailyTrend(
          previous.rows,
          opts.prevStartDate,
          opts.prevEndDate,
        ),
        strikingDistance: queryPages
          ? buildStrikingDistanceRows(queryPages.rows)
          : [],
        countries: toDimensionRows(countries.rows),
        brandClassified: brands ? brands.rows.length > 0 : null,
      };
    },
  });
}
