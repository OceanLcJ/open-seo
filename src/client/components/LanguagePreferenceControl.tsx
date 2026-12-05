import { GlobeIcon } from "@phosphor-icons/react";
import { Seg } from "@/client/components/optic";
import { SegmentedToggle } from "@/client/components/SegmentedToggle";
import {
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/client/components/ui/sidebar";
import { setLocale, t, useLocale, type Locale } from "@/client/i18n/locale";

const LOCALE_ITEMS: {
  value: Locale;
  label: string;
}[] = [
  { value: "zh-CN", label: "中文" },
  { value: "en", label: "English" },
];

/** 账号下拉菜单内的语言分段切换器（与主题切换器同宽对齐）。 */
export function LanguagePreferenceRadio() {
  const locale = useLocale();

  return (
    <SegmentedToggle
      showLabels
      value={locale}
      onChange={setLocale}
      items={LOCALE_ITEMS.map((item) => ({
        value: item.value,
        label: item.label,
        icon: null,
      }))}
    />
  );
}

/** 侧边栏底部快捷语言切换行，方便免登录本地开发模式下随时一键切换中英文。 */
export function SidebarLanguageQuickToggle({
  className,
}: {
  className?: string;
}) {
  const locale = useLocale();
  const nextLocale: Locale = locale === "zh-CN" ? "en" : "zh-CN";

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        className={className}
        aria-label={
          locale === "zh-CN" ? t("lang.switchToEn") : t("lang.switchToZh")
        }
        title={locale === "zh-CN" ? t("lang.switchToEn") : t("lang.switchToZh")}
        onClick={() => setLocale(nextLocale)}
      >
        <GlobeIcon className="size-4" />
        <span>{t("lang.label", undefined, locale)}</span>
        <span className="ml-auto rounded bg-sidebar-accent px-1.5 py-0.5 text-[11px] font-medium text-sidebar-foreground/80">
          {locale === "zh-CN" ? "中文 / EN" : "EN / 中文"}
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** 系统设置 → 外观面板中的语言分段选择器。 */
export function LanguageSettingsSeg() {
  const locale = useLocale();

  return (
    <Seg
      label={t("lang.label", undefined, locale)}
      value={locale}
      onChange={setLocale}
      options={LOCALE_ITEMS.map(({ value, label }) => ({
        value,
        label: <span className="o-ws-seg-opt">{label}</span>,
      }))}
    />
  );
}
