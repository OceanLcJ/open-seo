// 新手引导清单、范围选择器、表单校验与各子模块补充词条表

export const ZH_SOURCE_COPY_EXTENDED: Readonly<Record<string, string>> = {
  // 仪表盘新手引导清单 (Get started / Onboarding checklist)
  "Onboarding checklist": "快速上手清单",
  "Get started": "快速上手",
  "Research competitors and keywords, audit your site, and connect your tools.":
    "调研竞品与关键词、扫描站点健康度，并连接你的 AI 工具。",
  "Explore a competitor": "调研一个竞争对手",
  "Find topics and links worth learning from.":
    "发现值得借鉴的竞品流量选题与外链来源。",
  "Explore a competitor’s domain to discover the topics they rank for and the websites linking to them.":
    "输入任意竞品域名，查看对方获得排名的关键词主题及指向他们的外链网站。",
  "Competitor website": "竞品网站域名",
  "Explore competitor": "分析竞品",
  "Get keyword ideas": "挖掘拓展关键词",
  "Start from one keyword and see what people search for.":
    "从一个种子词出发，看看真实用户在搜什么。",
  "Start from one keyword that describes what you offer. You’ll get related searches with volume and difficulty.":
    "输入一个描述你产品或业务的种子词，获取相关搜索词、月搜索量与竞争指标。",
  "Seed keyword": "种子关键词",
  "e.g. running shoes": "例如：ai music generator",
  "Enter a keyword to start from": "请输入一个种子关键词",
  "Audit your site": "运行站点技术审计",
  "Crawl for broken links, missing tags, and indexability problems.":
    "抓取排查死链、缺失标签以及阻碍搜索引擎收录的问题。",
  "Crawl your site to find broken links, missing tags, and pages search engines can’t index. You can adjust the crawl size before it starts.":
    "抓取你的网站以发现死链、缺失标签与无法被索引的页面（启动前可自由调整抓取页数上限）。",
  "Site URL": "网站地址",
  "Set up audit": "前往配置审计",
  "Connect your AI agent": "接入你的 AI Agent",
  "Use OpenSEO inside Claude or your favorite agent.":
    "在 Claude Code、Codex、Cursor 等助手中直接调用 OpenSEO。",
  "Paste this prompt into your agent to automatically configure OpenSEO for you.":
    "将接入提示词粘贴到你的 AI Agent（Claude Code / Codex 等）中，即可全自动完成 OpenSEO 配置。",
  "Try OpenSEO skills": "体验 OpenSEO 技能包",
  "Give your agent repeatable SEO workflows.":
    "为你的 AI Agent 装配可复用的标准 SEO 分析工作流。",
  "Skills guide your agent through complete SEO workflows and save results as reports.":
    "技能包可引导你的 Agent 自动执行完整 SEO 分析流程，并将结果保存为可视化报告。",
  "Open a chat to check your skills setup and pick one to try.":
    "打开对话检查技能包配置并挑一个立即体验。",
  "Paste this prompt into your agent to check your skills setup and pick one to try.":
    "将下方提示词粘贴给你的 Agent，自动检查技能包安装状态并推荐首个实战任务。",
  "Browse skills": "浏览全部技能包",
  "Share the work, or keep things solo for now.":
    "邀请成员协作共享数据，或暂时保持个人独立使用。",
  "Bring a teammate into your workspace to share projects, research, and results.":
    "邀请团队成员加入工作区，共同查看项目、关键词研究与诊断报告。",
  "Working on multiple websites?": "同时运营多个网站？",
  "Create another project, or let your AI agent set up a list of sites.":
    "新建更多独立项目，或让你的 AI Agent 批量导入建好站点矩阵。",
  "I only need one project": "我目前只需管理一个项目",
  "Keep each website’s research, rankings, and connections in its own project. Use the project switcher in the sidebar → New project anytime.":
    "将每个站点的词研、排名与外部连接独立隔离在各自项目中；随时可通过左侧栏顶部的项目切换器新建项目。",
  "Create another project": "新建另一个项目",
  "Have a list of websites? Let your agent set them up.":
    "手头有一批站点清单？让 AI Agent 帮你一键批量建好。",
  ", then paste this prompt with your list of websites.":
    "，然后将下方提示词连同你的站点清单一起发给它。",
  "Copy project prompt": "复制批量建项提示词",
  "Project prompt copied": "批量建项提示词已复制",
  "Setup prompt copied": "接入提示词已复制",
  "Prompt copied": "提示词已复制",
  "MCP URL copied": "MCP 地址已复制",
  "Manual setup": "手动配置说明",
  "Skip for now": "暂时跳过",
  Skip: "跳过",
  Restore: "恢复此项",
  "Checking workspace permissions…": "正在检查工作区权限…",
  "Ask an organization owner or admin to help with this step.":
    "请联系团队所有者或管理员协助完成此步骤。",
  "Dismiss chatbot card": "关闭 AI 接入提示卡片",

  // 域名与范围校验文案 (Research Scope & Validation)
  "Enter a domain or URL": "请输入域名或 URL",
  "Enter a valid domain like example.com": "请输入有效域名，例如 example.com",
  "Enter a valid domain, like acme.com.": "请输入有效域名，例如 acme.com。",
  "URLs with embedded credentials are not supported":
    "不支持包含账号密码的 URL 地址",
  "Add a path to use Subfolder (e.g. example.com/blog)":
    "选择子目录范围时需包含具体路径（例如 example.com/blog）",
  "Remove the query string or fragment (? or #) to look up an exact page":
    "查询精确页面时请移除 ? 参数或 # 锚点",
  "Exact URL": "精确 URL",
  Subfolder: "子目录",
  Subdomains: "整站（含子域名）",
  "One page only": "仅限该单个页面",
  "The path and everything under it": "该路径及其下所有子页面",
  "The hostname, without subdomains": "仅当前主域名（不含子域名）",
  "The domain plus all its subdomains": "主域名及其全部子域名",

  // 其他页面高频补充词条
  "Keyword data for this country comes from Google Ads. Volume, CPC and trends are available. Difficulty and intent are not.":
    "当前通过 Google Ads 官方接口获取数据：提供真实月搜索量、CPC 出价与 12 个月趋势（不含第三方 KD 估算）。",
  "No monthly search data for this keyword.":
    "暂无该关键词的月度搜索趋势数据。",
  "No rows match these filters": "没有符合当前筛选条件的数据",
  "Change or clear the filters to see more rows.":
    "请调整或清除筛选条件以查看更多结果。",
  "Clear search and filters": "清除搜索与筛选",
  "No keywords yet": "暂无关键词数据",
  "Couldn't load keywords": "无法加载关键词",
  "Couldn't load pages": "无法加载页面列表",
  "Couldn't load rankings": "无法加载排名数据",
  "Waiting for the first check": "等待首次排名巡检",
  "In the top 3": "排名前 3",
  "In the top 10": "排名前 10",
  "Biggest moves": "最大排名变动",
  "No change": "排名无变化",
  "Time of day": "每日执行时间",
  "Match case": "区分大小写",
  "Time range": "时间范围",
  Latest: "最新结果",
  Both: "桌面与移动双端",
  "All countries": "全部国家/地区",
  "Tracked domains": "监控域名",
  "Keywords to track": "待监控关键词",
  "How to fix": "修复建议",
  "Every issue on this page": "该页面的全部问题",
  Response: "HTTP 响应",
  "Search type": "搜索类型",
  Period: "统计周期",
  "Topic name": "主题名称",
  "Prompts to track": "待追踪提示词",
  "Collecting answers": "正在采集 AI 回答…",
  "Compare with competitors": "与竞争对手对比",
  "Delete report": "删除报告",
  "The business": "业务与产品概述",
  "Key pages": "核心重点页面",
  "Custom sections": "自定义上下文模块",
  "Research log": "历史调研记录",
  Discard: "放弃",
  "Open link": "打开链接",
  Retry: "重试",
  "Loading properties…": "正在加载站点资源…",
  Project: "项目",
  "No website": "未绑定网站",
  Manage: "管理",
  Rankings: "排名概览",
  "Rank tracking": "排名追踪",
  Auto: "自动综合",
  "Keyword source": "拓词来源",
  "Keyword ideas to fetch": "单次拉取词数上限",
  "Apply to your next search": "将在下一次搜索时生效",
};
