import {
  BookmarkSimpleIcon,
  TerminalWindowIcon,
  BrainIcon,
  ChartLineIcon,
  ClipboardTextIcon,
  FileTextIcon,
  GlobeIcon,
  SquaresFourIcon,
  LinkIcon,
  MapPinIcon,
  ChatCenteredIcon,
  MagnifyingGlassIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { linkOptions } from "@tanstack/react-router";
import { GoogleGlyphMuted } from "@/client/features/gsc/GoogleGlyph";
import { t, type MessageId } from "@/client/i18n/locale";

const projectNavItems = [
  {
    to: "/p/$projectId" as const,
    labelId: "nav.item.dashboard" as MessageId,
    icon: SquaresFourIcon,
    // Without exact matching, the index path is a prefix of every project
    // route and the Dashboard item would render active everywhere.
    activeOptions: { exact: true, includeSearch: false },
  },
  {
    to: "/p/$projectId/keywords" as const,
    labelId: "nav.item.keywordResearch" as MessageId,
    icon: MagnifyingGlassIcon,
  },
  {
    to: "/p/$projectId/saved" as const,
    labelId: "nav.item.savedKeywords" as MessageId,
    icon: BookmarkSimpleIcon,
  },
  {
    to: "/p/$projectId/rank-tracking" as const,
    labelId: "nav.item.rankTracking" as MessageId,
    icon: TrendUpIcon,
  },
  {
    to: "/p/$projectId/local-seo" as const,
    labelId: "nav.item.localSeo" as MessageId,
    icon: MapPinIcon,
  },
  {
    to: "/p/$projectId/search-performance" as const,
    labelId: "nav.item.gscInsights" as MessageId,
    icon: GoogleGlyphMuted,
  },
  {
    to: "/p/$projectId/domain" as const,
    labelId: "nav.item.domainOverview" as MessageId,
    icon: GlobeIcon,
  },
  {
    to: "/p/$projectId/backlinks" as const,
    labelId: "nav.item.backlinks" as MessageId,
    icon: LinkIcon,
  },
  {
    to: "/p/$projectId/audit" as const,
    labelId: "nav.item.siteAudit" as MessageId,
    icon: ClipboardTextIcon,
  },
  {
    to: "/p/$projectId/ai-visibility" as const,
    labelId: "nav.item.promptTracking" as MessageId,
    icon: ChartLineIcon,
    activeOptions: { exact: true, includeSearch: false },
  },
  {
    to: "/p/$projectId/ai-visibility/research" as const,
    labelId: "nav.item.promptResearch" as MessageId,
    icon: MagnifyingGlassIcon,
  },
  {
    to: "/p/$projectId/prompt-explorer" as const,
    labelId: "nav.item.promptExplorer" as MessageId,
    icon: ChatCenteredIcon,
  },
  {
    to: "/p/$projectId/reports" as const,
    labelId: "nav.item.reports" as MessageId,
    icon: FileTextIcon,
  },
  {
    to: "/p/$projectId/context" as const,
    labelId: "nav.item.context" as MessageId,
    icon: BrainIcon,
  },
] as const;

// Project-independent. Rendered inside the project "AI Tools" group when a project
// is selected, and on its own (connectNavGroup) when none is.
function getAiNavItem() {
  return linkOptions({
    to: "/ai" as const,
    label: t("nav.item.agentSetup"),
    icon: TerminalWindowIcon,
  });
}

// Shown only when no project is selected; with a project, Agent setup lives in
// the "AI Tools" group below.
export function getConnectNavGroup() {
  return {
    id: "ai-tools",
    label: t("nav.group.aiTools"),
    items: [getAiNavItem()],
  };
}

function getProjectNavItems(projectId: string) {
  return linkOptions(
    projectNavItems.map(({ labelId, ...item }) => ({
      ...item,
      label: t(labelId),
      params: { projectId },
      search: {},
    })),
  );
}

// Grouped by scope: "My Site" is the project's own domain (tracked data),
// "Research" is point-at-anything lookup tools.
export function getProjectNavGroups(projectId: string) {
  const all = getProjectNavItems(projectId);
  const byPath = (path: (typeof projectNavItems)[number]["to"]) =>
    all.find((i) => i.to === path)!;

  return [
    {
      id: "overview",
      label: t("nav.group.overview"),
      items: [byPath("/p/$projectId")],
    },
    {
      id: "research",
      label: t("nav.group.research"),
      items: [
        byPath("/p/$projectId/keywords"),
        byPath("/p/$projectId/domain"),
        byPath("/p/$projectId/backlinks"),
      ],
    },
    {
      id: "ai-visibility",
      label: t("nav.group.aiVisibility"),
      items: [
        byPath("/p/$projectId/ai-visibility/research"),
        byPath("/p/$projectId/prompt-explorer"),
        byPath("/p/$projectId/ai-visibility"),
      ],
    },
    {
      id: "my-site",
      label: t("nav.group.mySite"),
      items: [
        byPath("/p/$projectId/search-performance"),
        byPath("/p/$projectId/rank-tracking"),
        byPath("/p/$projectId/local-seo"),
        byPath("/p/$projectId/saved"),
        byPath("/p/$projectId/audit"),
      ],
    },
    {
      id: "ai-tools",
      label: t("nav.group.aiTools"),
      items: [
        byPath("/p/$projectId/reports"),
        byPath("/p/$projectId/context"),
        getAiNavItem(),
      ],
    },
  ];
}

export const dataforseoHelpLinkOptions = linkOptions({
  to: "/help/dataforseo-api-key",
});
