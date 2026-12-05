import { ArrowDownIcon, ArrowUpIcon } from "@phosphor-icons/react";
import { HelpLabel } from "@/client/components/HelpLabel";
import { translateSourceCopy, useLocale } from "@/client/i18n/locale";

type SortableColumn = {
  getIsSorted: () => false | "asc" | "desc";
  getToggleSortingHandler: () => ((event: unknown) => void) | undefined;
};

export function SortableHeader({
  column,
  label,
  helpText,
  title,
  align,
  className,
}: {
  column: SortableColumn;
  label: string;
  helpText?: string;
  /** Native tooltip, for tables that don't use the floating help label. */
  title?: string;
  align?: "left" | "right";
  className?: string;
}) {
  useLocale();
  const displayLabel = translateSourceCopy(label);
  const displayHelp = helpText ? translateSourceCopy(helpText) : undefined;
  const displayTitle = title ? translateSourceCopy(title) : undefined;
  const sorted = column.getIsSorted();
  const content = (
    <button
      type="button"
      className={`inline-flex items-center gap-1 font-medium transition-colors hover:text-foreground ${className ?? ""}`}
      onClick={column.getToggleSortingHandler()}
      title={displayTitle}
      aria-label={`Sort by ${displayLabel}`}
      aria-pressed={!!sorted}
    >
      {displayHelp ? (
        <HelpLabel label={displayLabel} helpText={displayHelp} />
      ) : (
        displayLabel
      )}
      {sorted === "asc" ? (
        <ArrowUpIcon className="size-3 shrink-0" />
      ) : sorted === "desc" ? (
        <ArrowDownIcon className="size-3 shrink-0" />
      ) : null}
    </button>
  );

  if (align === "right") {
    return <span className="flex w-full justify-end">{content}</span>;
  }

  return content;
}
