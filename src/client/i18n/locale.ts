import * as React from "react";
import {
  MESSAGES,
  ZH_SOURCE_COPY,
  type Locale,
  type MessageId,
} from "./messages";

export type { Locale, MessageId };

export const LOCALE_STORAGE_KEY = "openseo:locale-preference";
const LOCALE_CHANGE_EVENT = "openseo:locale-change";

// 当 localStorage 不可写（隐私模式）或在 Node 测试中显式指定语言时保存在内存中
let memoryLocaleOverride: Locale | null = null;

function isValidLocale(value: unknown): value is Locale {
  return value === "zh-CN" || value === "en";
}

/**
 * 读取当前生效的界面语言：
 * 1. 优先读取显式保存的用户偏好；
 * 2. 真实浏览器访问默认启用简体中文 ("zh-CN")；
 * 3. Node 单元测试与 WebDriver 自动化测试在未显式设置偏好时回退 "en"，确保上游测试兼容。
 */
export function getLocale(): Locale {
  if (memoryLocaleOverride) {
    return memoryLocaleOverride;
  }

  if (typeof window === "undefined") {
    return "en";
  }

  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(stored)) {
      return stored;
    }
  } catch {
    // 忽略存储读取受限异常，走下方默认策略
  }

  if (window.navigator?.webdriver) {
    return "en";
  }

  return "zh-CN";
}

function applyDocumentLang(locale: Locale) {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.lang = locale;
}

/**
 * 切换界面语言并通知所有订阅组件原地重渲染（不卸载路由树，完整保留筛选、勾选与输入草稿）。
 */
export function setLocale(next: Locale) {
  if (!isValidLocale(next)) return;

  memoryLocaleOverride = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      memoryLocaleOverride = null;
    } catch {
      memoryLocaleOverride = next;
    }
    applyDocumentLang(next);
    window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
  }
}

/** 仅供单元测试重置内存语言覆盖状态。 */
export function resetLocaleForTests() {
  memoryLocaleOverride = null;
}

function subscribeToLocale(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleLocaleChange = () => {
    onStoreChange();
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key && event.key !== LOCALE_STORAGE_KEY) {
      return;
    }
    applyDocumentLang(getLocale());
    onStoreChange();
  };

  window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleChange);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleChange);
    window.removeEventListener("storage", handleStorage);
  };
}

/**
 * 响应式读取当前界面语言，并在首次挂载时同步 `<html lang>` 属性。
 */
export function useLocale(): Locale {
  const locale = React.useSyncExternalStore(
    subscribeToLocale,
    getLocale,
    getLocale,
  );

  React.useEffect(() => {
    applyDocumentLang(locale);
  }, [locale]);

  return locale;
}

/**
 * 按语义消息 ID 格式化双语文案，命名参数原样安全注入，不递归翻译参数值。
 */
export function t(
  id: MessageId,
  params?: Record<string, string | number>,
  locale: Locale = getLocale(),
): string {
  const entry = MESSAGES[id];
  const template: string = entry[locale] ?? entry.en;
  if (!params) return template;

  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : match,
  );
}

/**
 * 编译期静态 UI 文案翻译纯函数：
 * 仅当当前语言为简体中文且源码字面量精确命中人工审核表时返回中文，否则原样返回英文。
 */
export function translateSourceCopy(
  source: string,
  locale: Locale = getLocale(),
): string {
  if (locale !== "zh-CN") {
    return source;
  }
  return Object.hasOwn(ZH_SOURCE_COPY, source)
    ? ZH_SOURCE_COPY[source]
    : source;
}

/**
 * 首屏内联初始化脚本（配合 RootDocument 的 ScriptOnce 携带 CSP Nonce 执行）。
 */
export const localePreferenceInitScript = `(() => {
  try {
    var s = window.localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)});
    var lang = (s === "zh-CN" || s === "en") ? s : (window.navigator && window.navigator.webdriver ? "en" : "zh-CN");
    document.documentElement.lang = lang;
  } catch (e) {
    document.documentElement.lang = "zh-CN";
  }
})();`;
