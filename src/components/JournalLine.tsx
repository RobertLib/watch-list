"use client";

import { NotebookPen } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";
import type { JournalEntry } from "@/lib/title-journal";
import { cn } from "@/lib/utils";

/**
 * A title's diary at a glance, under its card on the watchlist: who
 * recommended it, that it has a note (the note itself on hover), and how many
 * times it was watched. Nothing at all for a title with no diary.
 */
export function JournalLine({
  entry,
  showViewings,
  className,
}: {
  entry: JournalEntry;
  /** The watched tab counts viewings; the to-watch tab has none to count. */
  showViewings: boolean;
  className?: string;
}) {
  const t = useT();
  const viewings = showViewings && entry.rewatches.length > 0 ? entry.rewatches.length + 1 : 0;

  if (!entry.note && !entry.recommendedBy && !viewings && !entry.onHold) return null;

  return (
    // Wraps rather than truncating everything on a narrow card.
    <p className={cn("flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-fg-subtle", className)}>
      {entry.note && (
        <span className="shrink-0" title={entry.note}>
          <NotebookPen className="size-3.5 text-accent" aria-hidden="true" />
          <span className="sr-only">{t(`Your note: ${entry.note}`, `Vaše poznámka: ${entry.note}`)}</span>
        </span>
      )}
      {entry.recommendedBy && (
        <span className="min-w-0 max-w-full truncate" title={entry.recommendedBy}>
          {t(`From ${entry.recommendedBy}`, `Tip od: ${entry.recommendedBy}`)}
        </span>
      )}
      {viewings > 0 && (
        <span className="shrink-0 tabular">{t(`Watched ${viewings}×`, `Zhlédnuto ${viewings}×`)}</span>
      )}
      {entry.onHold && <span className="shrink-0">{t("On hold", "Odloženo")}</span>}
    </p>
  );
}
