// 仪表盘四宫格（GSC、GA4、站点健康度、外链动态）及第三方集成卡片词条表

export const ZH_SOURCE_COPY_DASHBOARD: Readonly<Record<string, string>> = {
  // Google Search Console & OAuth 集成卡片
  "Setup required": "待配置",
  "Google Search": "Google 搜索表现",
  "Google OAuth client not configured.": "尚未配置 Google OAuth 客户端。",
  "How to add a provider": "如何添加服务商",
  "Date range": "时间范围",
  "3 months": "近 3 个月",
  "Click-through rate": "点击率 (CTR)",
  "No earlier data": "无前期对比数据",
  "No search data for this period yet.": "该时间段暂无搜索数据。",
  "Couldn't load Search Console data": "无法加载 Search Console 数据",
  "Couldn't load new keywords": "无法加载本周新词",
  "No new keywords this week": "本周暂无新出现的搜索词",
  "About new keywords": "关于本周新词",
  "Searches where your website recently appeared on Google.":
    "你的网站近期新获得 Google 搜索曝光的查询词。",
  "We saw these in the latest week of Search Console data, but not in the previous four weeks.":
    "这些词出现在最近一周的 Search Console 数据中，而在前四周内未曾出现。",
  "Impr.": "展示",
  "View all new keywords": "查看全部新搜索词",
  "Daily clicks and impressions from Google Search":
    "Google 搜索每日点击与展示趋势",

  // GA4 自然流量卡片与集成选择器
  "Add your Google client ID and secret to this OpenSEO deployment before connecting":
    "请先在此部署环境中配置 Google Client ID 与密钥，或使用服务账号直连",
  "Do you use Google Analytics 4?": "是否使用 Google Analytics 4？",
  "Bring your organic traffic and conversions into your dashboard.":
    "接入 GA4，在仪表盘同步查看自然搜索会话与转化数据。",
  "Yes, connect GA4": "接入 GA4",
  "Use another analytics provider?": "使用其他统计工具？",
  "Connect its MCP server to your AI agent to work with your analytics data.":
    "你可以将该统计工具的 MCP 服务连接到 AI Agent 协同分析流量。",
  Sessions: "自然会话数",
  "Active users": "活跃用户数",
  "Engagement rate": "互动率",
  "Key events": "关键转化事件",
  "last 28 days": "近 28 天",
  "vs the previous 28 days": "对比前 28 天",
  "Daily organic sessions": "每日自然搜索会话数",
  "No organic search traffic recorded in the last 28 days yet.":
    "近 28 天暂未记录到自然搜索流量数据。",
  "Couldn't load Google Analytics data": "无法加载 Google Analytics 数据",
  "Save property": "保存绑定资源",
  "Disconnect project": "解除项目绑定",
  "Change property or account": "更换绑定资源",
  "Manage Google accounts": "管理 Google 账号",

  // 站点健康度 (Site Health)
  "Find what's holding your website back":
    "全面诊断影响网站收录与排名的技术隐患",
  "Scan up to 50 pages for broken links, missing titles and pages Google can't index.":
    "自动抓取最多 50 个页面，排查死链、缺失标题及阻止 Google 收录的索引问题。",
  "Scan my website": "立即扫描我的网站",
  "Starting scan": "正在启动扫描…",
  "Add your website": "添加你的网站",
  "Couldn't load site health": "无法加载站点健康度",
  "Could not start your scan.": "无法启动站点扫描。",
  "View progress": "查看抓取进度",
  "Running Lighthouse checks": "正在运行 Lighthouse 性能评分…",
  "Preparing your results": "正在汇总诊断报告…",
  "Finding pages to scan": "正在发现待抓取页面…",
  "Scanning your website": "正在抓取并检测网站页面…",
  "Pages crawled": "已抓取页面数",
  "Review issues": "查看问题详情",
  "No issues found. Your site looks healthy.": "未发现问题，站点健康状况良好！",
  "Run the audit again to see issues.": "重新运行审计以查看问题详情。",
  "Top issues": "高频问题项",
  "Pages affected": "影响页面数",
  Critical: "严重",
  Warning: "警告",
  Info: "提示",
  "Your site refused our crawler, so the latest scan couldn't reach any pages.":
    "目标站点拦截了爬虫请求，本次扫描未能访问到页面。",
  "The latest scan didn't finish. Review the results or try again.":
    "最近一次扫描未能完成，请查看详情或重试。",

  // 外链动态卡片 (New Backlinks)
  "About new links": "关于新增外链",
  "We show new linking sites first.": "优先展示本周新发现的引荐域名。",
  "A link may be older than the date it was found.":
    "外链实际发布时间可能早于首次发现日期。",
  "Couldn't load new links": "无法加载新增外链",
  "Couldn't load backlinks": "无法加载外链数据",
  "You're out of credits": "账户额度不足",
  "New backlinks are checked once a day, using a few credits.":
    "新增外链每天自动巡检一次。",
  "No new links this week": "本周暂无新增外链",
  "Explore the sites already linking to you.": "查看当前已指向本站的全部外链。",
  "View backlinks": "查看外链详情",

  // 站点审计问题类型标准标题
  "Crawler was blocked": "爬虫访问被目标站点拦截",
  "Content may require JavaScript": "页面内容可能依赖 JavaScript 渲染",
  "Rate limited (429)": "请求触发频率限制 (429)",
  "Crawl stopped early: rate limit": "抓取提前停止：触发频率限制",
  "Crawl stopped early: time limit": "抓取提前停止：达到耗时上限",
  "Crawl stopped early: cost limit reached": "抓取提前停止：达到成本上限",
  "Crawl stopped early: page limit": "抓取停止：已达最大页面数上限",
  "Server error (5xx)": "服务端错误 (5xx)",
  "Broken internal link": "站内死链",
  "Missing title tag": "缺失 Title 标题标签",
  "Page returns an error (4xx)": "页面返回客户端错误 (4xx)",
  "Duplicate title": "重复的 Title 标题",
  "Duplicate meta description": "重复的 Meta 描述",
  "Duplicate page content": "重复的页面正文内容",
  "Missing meta description": "缺失 Meta Description 描述",
  "Missing H1 heading": "缺失 H1 主标题",
  "Multiple H1 headings": "存在多个 H1 主标题",
  "Redirect chain": "多重重定向链",
  "Redirect loop": "重定向死循环",
  "Conflicting canonical signals": "Canonical 规范链接信号冲突",
  "Thin content": "页面内容单薄 (字数过少)",
  "Images missing alt text": "图片缺失 Alt 替代文本",
  "Orphan page": "孤岛页面 (无站内内链指向)",
  "Page has no outgoing links": "页面无导出内链",
  "Title too long": "Title 标题过长",
  "Title too short": "Title 标题过短",
  "Meta description too long": "Meta 描述过长",
  "Meta description too short": "Meta 描述过短",
  "Heading levels skip": "H 标签层级跳跃",
  "Slow server response": "服务器响应过慢 (TTFB)",
  "Page is noindex": "页面标记为 noindex (禁止收录)",
  "Canonicalized to another URL": "Canonical 指向其他 URL",
  "Page is deep in the site structure": "页面目录层级过深",
};
