import { afterEach, describe, expect, it } from "vitest";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  getLocale,
  resetLocaleForTests,
  setLocale,
  t,
  translateSourceCopy,
} from "./locale";
import {
  shouldTransformOpenSeoUiFile,
  transformOpenSeoUiSource,
} from "../../../vite-plugin-open-seo-i18n";

describe("OpenSEO 双语本地化与数据隔离保护", () => {
  afterEach(() => {
    resetLocaleForTests();
  });

  it("支持在中英文之间切换消息与错误码文案，同时保留原始未知错误", () => {
    expect(getLocale()).toBe("en");
    expect(t("nav.item.keywordResearch")).toBe("Keyword Research");

    setLocale("zh-CN");
    expect(getLocale()).toBe("zh-CN");
    expect(t("nav.item.keywordResearch")).toBe("关键词研究");
    expect(t("table.pageOf", { page: 2, total: 10 })).toBe("第 2 / 10 页");
    expect(getStandardErrorMessage(new Error("PAYMENT_REQUIRED"))).toBe(
      "需要有效订阅后方可使用此托管服务。",
    );
    expect(getStandardErrorMessage(new Error("Custom raw failure"))).toBe(
      "Custom raw failure",
    );

    setLocale("en");
    expect(translateSourceCopy("Keyword Research")).toBe("Keyword Research");
  });

  it("仅转换作者编写的 UI 字面量，绝不误翻关键词、域名或爬取标题等动态数据", () => {
    const samplePath = "/repo/src/client/features/sample/KeywordView.tsx";
    expect(shouldTransformOpenSeoUiFile(samplePath)).toBe(true);
    expect(
      shouldTransformOpenSeoUiFile("/repo/src/client/widgets/WidgetView.tsx"),
    ).toBe(false);

    const source = `
import { useMemo } from "react";
import { toast } from "sonner";

export function SampleKeywordView({ rows }: { rows: { keyword: string; domain: string; title: string }[] }) {
  const safeColumns = useMemo(() => [
    { id: "kw", header: "Keyword", help: "Average monthly searches" },
    { header: "Settings" },
  ], []);

  return (
    <section aria-label="Keyword Research">
      <input placeholder="Enter a domain or URL" />
      <button type="button" onClick={() => toast.success("Copied")}>Search</button>
      <code>Overview</code>
      {rows.map((row) => (
        <div key={row.keyword} title={row.domain}>
          <span>{row.keyword}</span>
          <span>{row.title}</span>
        </div>
      ))}
      <div>{safeColumns.length}</div>
    </section>
  );
}
`;

    const transformed = transformOpenSeoUiSource(source, samplePath);
    expect(transformed).not.toBeNull();
    // 1. 静态 UI 标签、占位符、带稳定 id 的表头与 toast 字面量已安全包裹 __t(...)
    expect(transformed).toContain('aria-label={__t("Keyword Research")}');
    expect(transformed).toContain('placeholder={__t("Enter a domain or URL")}');
    expect(transformed).toContain('{__t("Search")}');
    expect(transformed).toContain('header: __t("Keyword")');
    expect(transformed).toContain('toast.success(__t("Copied"))');
    // 2. useMemo 依赖数组已自动注入 __locale 以支持无损即时重绘
    expect(transformed).toContain("[__locale]");
    // 3. 缺少稳定 id/accessorKey 的列定义 header 原封不动，防止破坏 TanStack 默认列 ID
    expect(transformed).toContain('{ header: "Settings" }');
    // 4. <code> 代码块以及真实业务数据表达式（row.keyword / row.domain / row.title）100% 不受触碰
    expect(transformed).toContain("<code>Overview</code>");
    expect(transformed).toContain("title={row.domain}");
    expect(transformed).toContain("<span>{row.keyword}</span>");
    expect(transformed).toContain("<span>{row.title}</span>");
  });
});
