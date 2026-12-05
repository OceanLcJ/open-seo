// 双语语义消息表与源码词条汇总入口
import { ZH_SOURCE_COPY_CORE } from "./source-copy-core.ts";
import { ZH_SOURCE_COPY_DASHBOARD } from "./source-copy-dashboard.ts";
import { ZH_SOURCE_COPY_EXTENDED } from "./source-copy-extended.ts";
import { ZH_SOURCE_COPY_FEATURES } from "./source-copy-features.ts";

export type Locale = "zh-CN" | "en";

export const MESSAGES = {
  "lang.label": { "zh-CN": "界面语言", en: "Language" },
  "lang.zhCN": { "zh-CN": "简体中文", en: "中文" },
  "lang.en": { "zh-CN": "English", en: "English" },
  "lang.switchToZh": {
    "zh-CN": "切换为简体中文",
    en: "Switch to Simplified Chinese",
  },
  "lang.switchToEn": {
    "zh-CN": "切换为英文界面",
    en: "Switch to English",
  },
  "toaster.ariaLabel": { "zh-CN": "系统通知", en: "Notifications" },

  // 侧边栏导航分组与菜单项
  "nav.group.overview": { "zh-CN": "总览", en: "Overview" },
  "nav.group.research": { "zh-CN": "竞品与词研", en: "Research" },
  "nav.group.aiVisibility": { "zh-CN": "AI 搜索可见度", en: "AI Visibility" },
  "nav.group.mySite": { "zh-CN": "我的站点", en: "My Site" },
  "nav.group.aiTools": { "zh-CN": "AI 工具", en: "AI Tools" },
  "nav.item.dashboard": { "zh-CN": "仪表盘", en: "Dashboard" },
  "nav.item.keywordResearch": {
    "zh-CN": "关键词研究",
    en: "Keyword Research",
  },
  "nav.item.savedKeywords": { "zh-CN": "收藏词库", en: "Saved Keywords" },
  "nav.item.rankTracking": { "zh-CN": "排名追踪", en: "Rank Tracking" },
  "nav.item.localSeo": { "zh-CN": "本地 SEO", en: "Local SEO" },
  "nav.item.gscInsights": { "zh-CN": "GSC 搜索表现", en: "GSC Insights" },
  "nav.item.domainOverview": { "zh-CN": "域名概览", en: "Domain Overview" },
  "nav.item.backlinks": { "zh-CN": "外链分析", en: "Backlinks" },
  "nav.item.siteAudit": { "zh-CN": "站点审计", en: "Site Audit" },
  "nav.item.promptTracking": { "zh-CN": "提示词追踪", en: "Prompt Tracking" },
  "nav.item.promptResearch": { "zh-CN": "提示词研究", en: "Prompt Research" },
  "nav.item.promptExplorer": { "zh-CN": "提示词探索", en: "Prompt Explorer" },
  "nav.item.reports": { "zh-CN": "分析报告", en: "Reports" },
  "nav.item.context": { "zh-CN": "项目上下文", en: "Context" },
  "nav.item.agentSetup": { "zh-CN": "Agent 接入", en: "Agent setup" },

  // SEO 指标与意图标签
  "seo.difficulty.easy": { "zh-CN": "容易", en: "Easy" },
  "seo.difficulty.medium": { "zh-CN": "中等", en: "Medium" },
  "seo.difficulty.hard": { "zh-CN": "困难", en: "Hard" },
  "seo.difficulty.veryHard": { "zh-CN": "极难", en: "Very hard" },
  "seo.difficulty.toRank": {
    "zh-CN": "排名难度：{band}",
    en: "{band} to rank",
  },
  "seo.competition.low": { "zh-CN": "低", en: "Low" },
  "seo.competition.medium": { "zh-CN": "中", en: "Medium" },
  "seo.competition.high": { "zh-CN": "高", en: "High" },
  "seo.intent.informational": { "zh-CN": "信息型", en: "Informational" },
  "seo.intent.commercial": { "zh-CN": "商业调研", en: "Commercial" },
  "seo.intent.transactional": { "zh-CN": "交易转化", en: "Transactional" },
  "seo.intent.navigational": { "zh-CN": "导航型", en: "Navigational" },
  "seo.intent.unknown": { "zh-CN": "未知", en: "Unknown" },

  // 表格与选择栏动态模板
  "table.rowsPerPage": { "zh-CN": "每页行数", en: "Rows per page" },
  "table.pageOf": {
    "zh-CN": "第 {page} / {total} 页",
    en: "Page {page} of {total}",
  },
  "table.pageOnly": { "zh-CN": "第 {page} 页", en: "Page {page}" },
  "table.rangeOfTotal": {
    "zh-CN": "第 {start}–{end} 条，共 {total} 条",
    en: "{start}–{end} of {total}",
  },
  "table.rangeOnly": { "zh-CN": "第 {start}–{end} 条", en: "{start}–{end}" },
  "table.zeroRows": { "zh-CN": "共 0 条", en: "0 rows" },
  "selection.selectedDefault": { "zh-CN": "已选", en: "selected" },
  "selection.selectAllCount": {
    "zh-CN": "全选 {total} 项",
    en: "Select all {total}",
  },
  "onboarding.progress": {
    "zh-CN": "已完成 {done} / {total}",
    en: "{done} of {total} done",
  },
  "onboarding.savedForLater": {
    "zh-CN": "已暂存 {count} 项稍后处理",
    en: "{count} saved for later",
  },
  "onboarding.completed": {
    "zh-CN": "已完成 {count} 项",
    en: "{count} completed",
  },

  // 标准错误码文案
  "error.unexpectedHosted": {
    "zh-CN": "服务端发生异常，请稍后重试；若问题持续，请联系技术支持。",
    en: "Something went wrong on our end. Please try again, and contact support if it keeps happening.",
  },
  "error.unexpectedSelfHost": {
    "zh-CN": "发生未知错误，请重试或检查服务端日志了解详情。",
    en: "Something went wrong. Please try again, or check the server logs for details.",
  },
  "error.UNAUTHENTICATED": {
    "zh-CN": "请先登录后再试。",
    en: "Please sign in and try again.",
  },
  "error.AUTH_CONFIG_MISSING.everyapp": {
    "zh-CN":
      "OpenSEO 暂时无法连接 Every App 网关。管理员可运行 pnpm everyapp status 检查配置。",
    en: "OpenSEO can't reach your Every App gateway for this right now. An owner or admin can check its setup with pnpm everyapp status.",
  },
  "error.AUTH_CONFIG_MISSING.default": {
    "zh-CN":
      "尚未配置身份认证，请参照 README 完成 Cloudflare Access 或本地免登录配置。",
    en: "OpenSEO auth is not configured. Follow the README setup steps for Cloudflare Access.",
  },
  "error.PAYMENT_REQUIRED": {
    "zh-CN": "需要有效订阅后方可使用此托管服务。",
    en: "An active hosted subscription is required before you can use OpenSEO.",
  },
  "error.INSUFFICIENT_CREDITS": {
    "zh-CN": "当前额度不足，请升级套餐或充值额度后继续。",
    en: "You don't have enough credits for this. Upgrade your plan or buy more credits to keep going.",
  },
  "error.PAYMENT_METHOD_REQUIRED": {
    "zh-CN": "无法扣款，请在账单中心添加或更新银行卡后重试。",
    en: "We couldn't charge a card on file. Add or update your card in the billing portal, then try again.",
  },
  "error.PAYMENT_ACTION_REQUIRED": {
    "zh-CN":
      "发卡行需要额外确认本次扣款。请稍候查看余额，或手动充值后再开启自动续费。",
    en: "Your bank needs more time or a confirmation for this charge. Check your balance in a minute; if nothing arrived, buy your first top-up with the Buy credits button, then turn on auto-reload.",
  },
  "error.AUDIT_RENDERING_UNAVAILABLE.default": {
    "zh-CN": "当前部署未配置 JavaScript 浏览器渲染器，请联系管理员开启。",
    en: "JavaScript rendering is not configured on this deployment. Ask your administrator to enable a renderer.",
  },
  "error.FORBIDDEN": {
    "zh-CN": "你没有权限访问该资源。",
    en: "You do not have access to this resource.",
  },
  "error.NOT_FOUND": {
    "zh-CN": "未找到请求的资源。",
    en: "The requested resource was not found.",
  },
  "error.AUDIT_CAPACITY_REACHED": {
    "zh-CN": "已达账号审计数量上限，请先删除旧的站点审计记录后再发起新审计。",
    en: "You've reached audit capacity for your account. Delete old audits from your projects to start a new one.",
  },
  "error.AUDIT_PAGE_LIMIT_EXCEEDED": {
    "zh-CN": "免费版单次最多抓取 {limit} 个页面，升级后可抓取更多页面。",
    en: "Free plan audits are limited to {limit} pages. Upgrade to run larger audits.",
  },
  "error.AUDIT_ALREADY_RUNNING": {
    "zh-CN": "同时运行的站点审计已达上限，请等待当前任务完成或删除后再试。",
    en: "You've reached the limit of audits running at once. Wait for one to finish or delete it before starting another.",
  },
  "error.VALIDATION_ERROR": {
    "zh-CN": "输入格式有误，请检查后重试。",
    en: "Please check your input and try again.",
  },
  "error.UNKNOWN_LOCATION": {
    "zh-CN": "未找到该城市或地区，请从下拉列表选择，或留空以查询全国范围。",
    en: "We couldn't find that city, county, or region. Pick a location from the list, or clear the field to search the whole country.",
  },
  "error.CRAWL_TARGET_BLOCKED": {
    "zh-CN": "目标地址受安全策略限制，无法抓取。",
    en: "This crawl target is blocked by security policy.",
  },
  "error.BACKLINKS_BILLING_ISSUE": {
    "zh-CN": "所连接的 DataForSEO 账户存在账单或余额问题，请检查账户余额。",
    en: "The connected DataForSEO account has a billing or balance issue.",
  },
  "error.AI_VISIBILITY_ERROR": {
    "zh-CN": "AI 可见度查询未能完成，请检查追踪配置后重试。",
    en: "The AI visibility request could not be completed. Review the tracking settings and try again.",
  },
  "error.DATAFORSEO_AUTH_FAILED.everyapp": {
    "zh-CN":
      "Every App 网关尚未配置有效的 DataForSEO 密钥。管理员可通过 pnpm everyapp secret set DATAFORSEO_API_KEY 或 TREG_API_TOKEN 完成设置。",
    en: "DataForSEO isn't set up on your Every App gateway yet, or rejected the key it holds. An owner or admin sets it with pnpm everyapp secret set DATAFORSEO_API_KEY, or TREG_API_TOKEN to use treg instead.",
  },
  "error.DATAFORSEO_AUTH_FAILED.default": {
    "zh-CN":
      "DataForSEO 拒绝了当前凭据。请确认 DATAFORSEO_API_KEY 为 login:password 的 Base64 编码且账户已开通 API；若使用 TREG_API_TOKEN，请在 treg.to 检查令牌与余额。",
    en: "DataForSEO rejected the credentials. Check that DATAFORSEO_API_KEY is the base64 of your DataForSEO login:password, and that the DataForSEO account is verified and has API access. If you use TREG_API_TOKEN instead, check the token and its balance at treg.to.",
  },
  "error.RATE_LIMITED": {
    "zh-CN": "请求过于频繁，请稍候再试。",
    en: "Too many requests. Please wait and try again.",
  },
  "error.UPSTREAM_UNAVAILABLE": {
    "zh-CN": "上游数据服务暂时不可用，请稍后重试。",
    en: "The data provider is temporarily unavailable. Please retry in a moment.",
  },
  "error.SUBREQUEST_LIMIT": {
    "zh-CN": "已触发 Cloudflare 单次执行子请求上限。",
    en: "Cloudflare stopped this at its limit on requests per run. On Workers Paid, redeploy OpenSEO to raise it.",
  },
  "error.CONFLICT": {
    "zh-CN": "当前操作与已有数据冲突。",
    en: "This request conflicts with existing data.",
  },
} as const;

export type MessageId = keyof typeof MESSAGES;

export const ZH_SOURCE_COPY: Readonly<Record<string, string>> = {
  ...ZH_SOURCE_COPY_CORE,
  ...ZH_SOURCE_COPY_DASHBOARD,
  ...ZH_SOURCE_COPY_EXTENDED,
  ...ZH_SOURCE_COPY_FEATURES,
};
