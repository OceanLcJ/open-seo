import { afterEach, describe, expect, it, vi } from "vitest";

const envMap = new Map<string, string>();

vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: vi.fn(async (name: string) => envMap.get(name)),
  getRequiredEnvValue: vi.fn(async (name: string) => {
    const val = envMap.get(name);
    if (!val) throw new Error(`Missing ${name}`);
    return val;
  }),
}));

import {
  fetchDirectAdsKeywordIdeas,
  fetchDirectAdsSearchVolume,
  hasDirectGoogleAdsAccess,
  shouldUseDirectGoogleAds,
} from "@/server/lib/googleAdsDirect";
import {
  fetchDirectPageSpeedLighthouse,
  parsePageSpeedLighthousePayload,
  shouldUseDirectPageSpeed,
} from "@/server/lib/pagespeedDirect";
import {
  getGscServiceAccountEmail,
  hasGscServiceAccount,
  loadGscServiceAccountConfig,
  mintGa4ServiceAccountToken,
  mintGscServiceAccountToken,
  SERVICE_ACCOUNT_GSC_ID,
} from "@/server/lib/gscServiceAccount";

async function generateTestPkcs8Pem(): Promise<string> {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const exported = await crypto.subtle.exportKey("pkcs8", pair.privateKey);
  const b64 = Buffer.from(exported).toString("base64");
  return `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;
}

describe("免费数据源直连驱动 (Google Ads & PageSpeed Insights)", () => {
  afterEach(() => {
    envMap.clear();
    vi.unstubAllGlobals();
  });

  it("配置 GOOGLE_ADS_* 后可免费查询拓展词、搜索量、折算 USD CPC 与月度趋势", async () => {
    expect(await hasDirectGoogleAdsAccess()).toBe(false);

    const pem = await generateTestPkcs8Pem();
    envMap.set("GOOGLE_ADS_DEVELOPER_TOKEN", "dev-token");
    envMap.set("GOOGLE_ADS_LOGIN_CUSTOMER_ID", "123-456-7890");
    envMap.set("GOOGLE_ADS_CUSTOMER_ID", "987-654-3210");
    envMap.set("GOOGLE_ADS_CLIENT_EMAIL", "svc@test.iam.gserviceaccount.com");
    envMap.set("GOOGLE_ADS_PRIVATE_KEY", pem);
    envMap.set("GOOGLE_ADS_PRIVATE_KEY_ID", "kid-1");
    envMap.set("GOOGLE_ADS_CURRENCY_CODE", "HKD");

    expect(await shouldUseDirectGoogleAds()).toBe(true);

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async (input) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        if (url.includes("oauth2.googleapis.com/token")) {
          return Response.json({ access_token: "ya29.mock", expires_in: 3600 });
        }
        if (url.includes(":generateKeywordIdeas")) {
          return Response.json({
            results: [
              {
                text: "ai music generator",
                keywordIdeaMetrics: {
                  avgMonthlySearches: "40500",
                  competition: "MEDIUM",
                  competitionIndex: "52",
                  lowTopOfPageBidMicros: "7800000",
                  highTopOfPageBidMicros: "15600000",
                  monthlySearchVolumes: [
                    {
                      year: "2026",
                      month: "OCTOBER",
                      monthlySearches: "45000",
                    },
                  ],
                },
              },
            ],
          });
        }
        return Response.json({
          results: [
            {
              text: "ai song maker",
              keywordMetrics: {
                avgMonthlySearches: "12100",
                competition: "LOW",
                competitionIndex: "25",
                lowTopOfPageBidMicros: "7800000",
                highTopOfPageBidMicros: "7800000",
                monthlySearchVolumes: [
                  { year: "2026", month: "NOVEMBER", monthlySearches: "12100" },
                ],
              },
            },
          ],
        });
      });
    vi.stubGlobal("fetch", fetchMock);

    const ideas = await fetchDirectAdsKeywordIdeas({
      keyword: "ai music",
      locationCode: 2840,
      languageCode: "en",
      limit: 10,
    });
    expect(ideas.billing.costUsd).toBe(0);
    expect(ideas.data).toHaveLength(1);
    expect(ideas.data[0]).toMatchObject({
      keyword: "ai music generator",
      search_volume: 40500,
      cpc: 1.5,
      competition: "MEDIUM",
      competition_index: 52,
      monthly_searches: [{ year: 2026, month: 10, search_volume: 45000 }],
    });

    const volumes = await fetchDirectAdsSearchVolume({
      keywords: ["AI Song Maker"],
      locationCode: 2840,
      languageCode: "en",
    });
    expect(volumes.billing.costUsd).toBe(0);
    expect(volumes.data[0]).toMatchObject({
      keyword: "AI Song Maker",
      search_volume: 12100,
      cpc: 1,
    });
  });

  it("启用 LIGHTHOUSE_PROVIDER=pagespeed 后可免费拉取并校验 PageSpeed 审计评分", async () => {
    expect(await shouldUseDirectPageSpeed()).toBe(false);
    envMap.set("LIGHTHOUSE_PROVIDER", "pagespeed");
    expect(await shouldUseDirectPageSpeed()).toBe(true);

    const samplePayload = {
      id: "https://example.com/",
      lighthouseResult: {
        requestedUrl: "https://example.com/",
        finalUrl: "https://example.com/",
        lighthouseVersion: "12.4.0",
        categories: {
          performance: { score: 0.94, auditRefs: [] },
          accessibility: { score: 0.98, auditRefs: [] },
          "best-practices": { score: 1, auditRefs: [] },
          seo: { score: 0.92, auditRefs: [] },
        },
        audits: {
          "largest-contentful-paint": {
            score: 0.95,
            displayValue: "1.2 s",
            numericValue: 1200,
          },
          "cumulative-layout-shift": {
            score: 1,
            displayValue: "0.01",
            numericValue: 0.01,
          },
        },
      },
    };

    const parsed = parsePageSpeedLighthousePayload(samplePayload, {
      url: "https://example.com/",
      strategy: "mobile",
    });
    expect(parsed.source).toBe("google-pagespeed");
    expect(parsed.scores).toEqual({
      performance: 94,
      accessibility: 98,
      "best-practices": 100,
      seo: 92,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(Response.json(samplePayload)),
    );
    const live = await fetchDirectPageSpeedLighthouse(
      { url: "https://example.com/", strategy: "mobile" },
      (fn) => fn(),
    );
    expect(live.billing.costUsd).toBe(0);
    expect(live.data.scores.performance).toBe(94);
  });

  it("配置 GSC_SERVICE_ACCOUNT_* 后可免 OAuth 签发 Search Console 只读令牌", async () => {
    expect(SERVICE_ACCOUNT_GSC_ID).toBe("service-account");
    expect(await hasGscServiceAccount()).toBe(false);
    expect(await loadGscServiceAccountConfig()).toBeNull();

    const pem = await generateTestPkcs8Pem();
    envMap.set("GSC_SERVICE_ACCOUNT_EMAIL", "gsc@test.iam.gserviceaccount.com");
    envMap.set("GSC_SERVICE_ACCOUNT_PRIVATE_KEY", pem);
    envMap.set("GSC_SERVICE_ACCOUNT_PRIVATE_KEY_ID", "gsc-kid-1");

    expect(await hasGscServiceAccount()).toBe(true);
    expect(await getGscServiceAccountEmail()).toBe(
      "gsc@test.iam.gserviceaccount.com",
    );

    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockImplementation(async () =>
          Response.json({ access_token: "ya29.gsc-sa", expires_in: 3600 }),
        ),
    );
    expect(await mintGscServiceAccountToken()).toBe("ya29.gsc-sa");
    expect(await mintGa4ServiceAccountToken()).toBe("ya29.gsc-sa");
  });
});
