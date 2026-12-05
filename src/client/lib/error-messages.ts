import { FREE_MAX_AUDIT_PAGES } from "@/shared/audit-limits";
import { GATEWAY_RENDERING_NOT_SET_UP_MESSAGE } from "@/shared/audit-rendering";
import { isErrorCode, type ErrorCode } from "@/shared/error-codes";
import {
  isEveryAppClientAuthMode,
  isHostedClientAuthMode,
} from "@/lib/auth-mode";
import { getLocale, t } from "@/client/i18n/locale";

function getUnexpectedErrorMessage(): string {
  return isHostedClientAuthMode()
    ? t("error.unexpectedHosted")
    : t("error.unexpectedSelfHost");
}

/**
 * Copy for an error we did not expect. Hosted users cannot read our logs, so
 * they get support; a self-hoster runs the server and can.
 */
export const UNEXPECTED_ERROR_MESSAGE = getUnexpectedErrorMessage();

function resolveStandardErrorCode(code: ErrorCode): string {
  const everyApp = isEveryAppClientAuthMode();
  switch (code) {
    case "UNAUTHENTICATED":
      return t("error.UNAUTHENTICATED");
    case "AUTH_CONFIG_MISSING":
      return everyApp
        ? t("error.AUTH_CONFIG_MISSING.everyapp")
        : t("error.AUTH_CONFIG_MISSING.default");
    case "PAYMENT_REQUIRED":
      return t("error.PAYMENT_REQUIRED");
    case "INSUFFICIENT_CREDITS":
      return t("error.INSUFFICIENT_CREDITS");
    case "PAYMENT_METHOD_REQUIRED":
      return t("error.PAYMENT_METHOD_REQUIRED");
    case "PAYMENT_ACTION_REQUIRED":
      return t("error.PAYMENT_ACTION_REQUIRED");
    case "AUDIT_RENDERING_UNAVAILABLE":
      return everyApp && getLocale() === "en"
        ? GATEWAY_RENDERING_NOT_SET_UP_MESSAGE
        : t("error.AUDIT_RENDERING_UNAVAILABLE.default");
    case "FORBIDDEN":
      return t("error.FORBIDDEN");
    case "NOT_FOUND":
      return t("error.NOT_FOUND");
    case "AUDIT_CAPACITY_REACHED":
      return t("error.AUDIT_CAPACITY_REACHED");
    case "AUDIT_PAGE_LIMIT_EXCEEDED":
      return t("error.AUDIT_PAGE_LIMIT_EXCEEDED", {
        limit: FREE_MAX_AUDIT_PAGES,
      });
    case "AUDIT_ALREADY_RUNNING":
      return t("error.AUDIT_ALREADY_RUNNING");
    case "VALIDATION_ERROR":
      return t("error.VALIDATION_ERROR");
    case "UNKNOWN_LOCATION":
      return t("error.UNKNOWN_LOCATION");
    case "CRAWL_TARGET_BLOCKED":
      return t("error.CRAWL_TARGET_BLOCKED");
    case "BACKLINKS_BILLING_ISSUE":
    case "AI_SEARCH_BILLING_ISSUE":
      return t("error.BACKLINKS_BILLING_ISSUE");
    case "AI_VISIBILITY_ERROR":
      return t("error.AI_VISIBILITY_ERROR");
    case "DATAFORSEO_AUTH_FAILED":
      return everyApp
        ? t("error.DATAFORSEO_AUTH_FAILED.everyapp")
        : t("error.DATAFORSEO_AUTH_FAILED.default");
    case "RATE_LIMITED":
      return t("error.RATE_LIMITED");
    case "UPSTREAM_UNAVAILABLE":
      return t("error.UPSTREAM_UNAVAILABLE");
    case "SUBREQUEST_LIMIT":
      return t("error.SUBREQUEST_LIMIT");
    case "CONFLICT":
      return t("error.CONFLICT");
    case "INTERNAL_ERROR":
      return getUnexpectedErrorMessage();
  }
}

export function getStandardErrorMessage(
  error: unknown,
  fallback?: string,
): string {
  const resolvedFallback = fallback ?? getUnexpectedErrorMessage();
  if (!(error instanceof Error)) return resolvedFallback;
  if (isErrorCode(error.message)) {
    return resolveStandardErrorCode(error.message);
  }
  if (error.message) return error.message;
  return resolvedFallback;
}

export function getErrorCode(error: unknown): ErrorCode | null {
  if (!(error instanceof Error)) return null;
  return isErrorCode(error.message) ? error.message : null;
}
