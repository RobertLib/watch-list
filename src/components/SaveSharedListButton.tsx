"use client";

import { useMemo, useRef, useState } from "react";
import Link from "@/i18n/Link";
import { ArrowRight, Bookmark, Check } from "lucide-react";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import type { MediaItem } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, type PluralForms } from "@/i18n/format";

const TITLES: PluralForms = {
  en: ["title", "titles"],
  cs: ["titul", "tituly", "titulů"],
};

/**
 * "Save all to my watchlist" for a shared list.
 *
 * The point of a share link is that the recipient can act on it in one click –
 * bookmarking nineteen posters one at a time is what makes a shared list get closed
 * instead of used.
 */
export function SaveSharedListButton({ items }: { items: MediaItem[] }) {
  const { addItems, isInWatchlist, isLoading, profileId } = useWatchlist();
  const { checkProfile } = useProfileGuard("list");
  const locale = useLocale();
  const t = useT();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const missing = useMemo(
    () => items.filter((item) => !isInWatchlist(item.id, item.media_type)),
    [items, isInWatchlist],
  );

  if (items.length === 0) return null;

  // Rendered only once storage has been read, so it cannot briefly claim that
  // titles the visitor already has are missing.
  if (isLoading) {
    return <div className="skeleton h-[3.25rem] w-64 max-w-full rounded-full" />;
  }

  async function saveAll() {
    // `missing` belongs to the loaded list, even if another tab has already
    // switched the live stores before this tab receives its storage event.
    if (saving.current || !checkProfile(profileId)) return;

    saving.current = true;
    setIsSaving(true);
    try {
      // The batch rechecks membership under one lock. A clear or restore queued
      // before this click may remove titles that were present in this render.
      const results = await addItems(items);
      const added = results.filter((result) => result === "ok").length;
      const refused = results.filter((result) => result === "failed").length;

      if (refused > 0) {
        toast.showToast(
          added === 0
            ? storageRefusedMessage(locale)
            : t(
                `Added ${added} title${added === 1 ? "" : "s"} to your watchlist, but could not save ${refused} title${refused === 1 ? "" : "s"}. Check your browser's storage settings.`,
                `Přidáno na seznam: ${formatCount(added, locale, TITLES)}. Uložit se nepodařilo: ${formatCount(refused, locale, TITLES)}. Zkontrolujte nastavení úložiště v prohlížeči.`,
              ),
          "error",
        );
        return;
      }

      toast.showToast(
        added > 0
          ? t(
              `Added ${added} title${added === 1 ? "" : "s"} to your watchlist`,
              `Přidáno na seznam: ${formatCount(added, locale, TITLES)}`,
            )
          : t("Those are already on your watchlist", "Všechny už na seznamu máte"),
        added > 0 ? "success" : "info",
      );
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  const alreadyHaveAll = missing.length === 0;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <button
        onClick={saveAll}
        disabled={alreadyHaveAll || isSaving}
        aria-busy={isSaving}
        className={
          alreadyHaveAll
            ? // Done, not unavailable: said in green, at full strength.
              "btn btn-lg bg-success-soft text-success ring-1 ring-inset ring-success/30 disabled:cursor-default disabled:opacity-100"
            : "btn btn-primary btn-lg aria-busy:cursor-wait"
        }
      >
        {alreadyHaveAll ? (
          <Check className="size-[18px]" strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Bookmark className="size-[18px]" aria-hidden="true" />
        )}
        {alreadyHaveAll
          ? t("All on your watchlist", "Vše už máte na seznamu")
          : t(
              `Save ${missing.length} to my watchlist`,
              `Přidat na můj seznam (${missing.length})`,
            )}
      </button>

      <Link
        href="/watchlist"
        prefetch={false}
        className="group inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-current"
      >
        {t("View my watchlist", "Zobrazit můj seznam")}
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
