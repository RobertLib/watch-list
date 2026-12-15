"use client";

import { useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { useRatings } from "@/hooks/useRatings";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { toast } from "@/components/Toast";
import { MAX_RATING, MIN_RATING } from "@/lib/ratings";
import { storageRefusedMessage } from "@/lib/media-list";
import { clearTitleRating, rateTitleAndMarkWatched } from "@/lib/watched-actions";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";

const VALUES = Array.from(
  { length: MAX_RATING - MIN_RATING + 1 },
  (_, index) => MIN_RATING + index,
);

/**
 * "Your rating" – ten stars, out of ten to match every other score on the site.
 *
 * Scoring something also marks it watched: you cannot have an opinion on a film
 * you have not seen, and asking someone to press two buttons for one statement is
 * how a feature goes unused.
 *
 * Because a score is a write with side effects – the title is marked watched,
 * leaves the watchlist and a toast says so – moving through the stars must not
 * save anything. The stars used to be a radio group, whose contract is that the
 * arrow keys *select*: tabbing into an unrated title and pressing → to look
 * around rated it 2/10, marked it watched and dropped it from the watchlist, and
 * ← on the first star wrapped to a 10. They are now a toolbar of ordinary
 * buttons instead – the arrows (and Home/End) only move focus and preview the
 * score, exactly as hovering does for a mouse, and Enter or Space commits it.
 * The saved score is the button carrying `aria-current`, so a screen reader
 * still hears which one is in effect without the arrows claiming to change it.
 */
export function UserRating({
  item,
  className,
}: {
  item: MediaItem;
  className?: string;
}) {
  const { ratingFor, profileId } = useRatings();
  const { refreshWatched, profileId: watchedProfileId } = useWatched();
  const { refreshWatchlist, profileId: watchlistProfileId } = useWatchlist();
  const { checkProfile } = useProfileGuard();
  const locale = useLocale();
  const t = useT();
  const hintId = useId();
  // The score the stars preview instead of the saved one: the star under the
  // pointer, or the one keyboard focus is on.
  const [previewed, setPreviewed] = useState<number | null>(null);
  // The star holding focus, so the single Tab stop travels with the arrows and
  // returns to the saved score once focus leaves the row.
  const [focusedValue, setFocusedValue] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const ratingButtons = useRef<Array<HTMLButtonElement | null>>([]);
  // Set while focus is moved here by code rather than by the visitor, so that
  // focus alone does not light up a score nobody chose.
  const quietFocus = useRef(false);

  const current = ratingFor(item.id, item.media_type);
  // While the pointer or keyboard focus is on a star, the row previews that
  // score instead of the saved one – otherwise there is no way to tell what a
  // click, Enter or Space will do.
  const shown = previewed ?? current ?? 0;
  const tabStop = focusedValue ?? current ?? MIN_RATING;

  const storageRefused = storageRefusedMessage(locale);

  async function handleRate(value: number) {
    if (saving.current || !checkProfile(profileId)) return;
    if (watchedProfileId !== profileId || watchlistProfileId !== profileId) {
      toast.showToast(
        t(
          "Your active profile changed. Review the current title and try again.",
          "Aktivní profil se mezitím změnil. Zkontrolujte titul a zkuste to znovu.",
        ),
        "info",
      );
      return;
    }

    saving.current = true;
    setIsSaving(true);
    try {
      const result = await rateTitleAndMarkWatched(profileId, item, value);
      refreshWatched();
      refreshWatchlist();
      if (result.status === "profile-unavailable") {
        toast.showToast(
          t(
            "The profile for this action was deleted. Review the current title and try again.",
            "Profil, ke kterému akce patřila, byl smazán. Zkontrolujte titul a zkuste to znovu.",
          ),
          "info",
        );
      } else if (result.status === "failed" || result.status === "rating-failed") {
        toast.showToast(storageRefused, "error");
      } else if (result.status === "watched-failed") {
        toast.showToast(
          t(
            `Rated ${value}/10, but could not mark as watched. Check your browser's storage settings.`,
            `Ohodnoceno ${value}/10, ale titul se nepodařilo označit jako zhlédnutý. Zkontrolujte nastavení úložiště v prohlížeči.`,
          ),
          "error",
        );
      } else if (result.status === "watchlist-failed") {
        toast.showToast(
          t(
            `Rated ${value}/10${result.wasWatched ? "" : " and marked as watched"}, but your browser would not remove it from your watchlist`,
            `Ohodnoceno ${value}/10${result.wasWatched ? "" : " a označeno jako zhlédnuté"}, ale prohlížeč titul neodebral ze seznamu`,
          ),
          "error",
        );
      } else if (result.status === "ok") {
        toast.showToast(
          result.wasWatched
            ? t(
                `Rated ${value}/10${result.wasQueued ? " and removed from your watchlist" : ""}`,
                `Ohodnoceno ${value}/10${result.wasQueued ? " a odebráno ze seznamu" : ""}`,
              )
            : result.wasQueued
              ? t(
                  `Rated ${value}/10, marked as watched and removed from your watchlist`,
                  `Ohodnoceno ${value}/10, označeno jako zhlédnuté a odebráno ze seznamu`,
                )
              : t(
                  `Rated ${value}/10 and marked as watched`,
                  `Ohodnoceno ${value}/10 a označeno jako zhlédnuté`,
                ),
          "success",
        );
      }
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  async function handleClear(event: React.MouseEvent<HTMLButtonElement>) {
    if (saving.current || !checkProfile(profileId)) return;
    // Clearing removes this button, which would drop keyboard focus on the
    // page body. Hand it to the stars instead, where the next score is chosen.
    const hadFocus = document.activeElement === event.currentTarget;
    saving.current = true;
    setIsSaving(true);
    try {
      if (!(await clearTitleRating(profileId, item.id, item.media_type))) {
        toast.showToast(storageRefused, "error");
        return;
      }
      toast.showToast(t("Rating removed", "Hodnocení odebráno"), "info");
      if (hadFocus) {
        quietFocus.current = true;
        ratingButtons.current[0]?.focus();
        quietFocus.current = false;
      }
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  // The toolbar pattern: one Tab stop, arrows move between the stars. Moving
  // only previews; nothing is saved until a star is clicked or pressed with
  // Enter or Space, which a button does natively. A scale does not wrap – ←
  // on the first star stays there rather than jumping to a ten.
  function handleRatingKeyDown(event: React.KeyboardEvent, value: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = Math.min(value + 1, MAX_RATING);
        break;
      case "ArrowLeft":
        next = Math.max(value - 1, MIN_RATING);
        break;
      case "Home":
        next = MIN_RATING;
        break;
      case "End":
        next = MAX_RATING;
        break;
      default:
        return;
    }

    event.preventDefault();
    ratingButtons.current[next - MIN_RATING]?.focus();
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-baseline gap-2.5">
          <p className="text-sm font-semibold text-fg">
            {t("Your rating", "Vaše hodnocení")}
          </p>
          {/* The saved score – or, while a star is pointed at or focused,
              the one that pressing it would save, in a quieter colour. */}
          {(previewed ?? current) !== null && (
            <span
              className={cn(
                "tabular text-sm font-semibold transition-colors",
                previewed !== null && previewed !== current
                  ? "text-fg-muted"
                  : "text-accent",
              )}
            >
              <span className="text-xl">{previewed ?? current}</span>
              <span className="text-fg-subtle">/10</span>
            </span>
          )}
        </div>
        {current !== null && (
          <button
            type="button"
            onClick={handleClear}
            // Not native `disabled`: that blurs a focused button in browsers.
            // `handleClear` itself refuses to start a second save.
            aria-disabled={isSaving}
            className="btn btn-ghost btn-sm -mr-2 text-fg-subtle hover:text-fg aria-disabled:cursor-wait"
          >
            <X className="size-3.5" aria-hidden="true" />
            {t("Clear", "Smazat")}
          </button>
        )}
      </div>

      <div
        role="toolbar"
        aria-busy={isSaving}
        aria-label={t(
          `Rate ${item.title} out of ten`,
          `Ohodnotit ${item.title} na stupnici do deseti`,
        )}
        className="@container -mx-1 flex items-center"
        onMouseLeave={() => setPreviewed(null)}
      >
        {VALUES.map((value) => {
          const isFilled = value <= shown;

          return (
            <button
              key={value}
              ref={(button) => { ratingButtons.current[value - MIN_RATING] = button; }}
              type="button"
              // Native disabled blurs the focused star in browsers. Keep it
              // focusable while the action guards reject another pending save.
              aria-disabled={isSaving}
              // The saved score, announced as "current" – not `aria-pressed`,
              // which would promise that pressing it again takes the score away.
              aria-current={current === value ? "true" : undefined}
              // Unrated, every star says what saving a score also does.
              aria-describedby={current === null ? hintId : undefined}
              aria-label={t(`Rate ${value} out of 10`, `Ohodnotit na ${value} z 10`)}
              title={t(`Rate ${value} out of 10`, `Ohodnotit na ${value} z 10`)}
              tabIndex={value === tabStop ? 0 : -1}
              onMouseEnter={() => setPreviewed(value)}
              onFocus={() => {
                setFocusedValue(value);
                if (!quietFocus.current) setPreviewed(value);
              }}
              onBlur={() => {
                setFocusedValue(null);
                setPreviewed(null);
              }}
              onClick={() => handleRate(value)}
              onKeyDown={(event) => handleRatingKeyDown(event, value)}
              // Each star an equal share of the row and 40px tall, so ten of
              // them still make fair touch targets on a phone.
              className="group/star grid h-10 min-w-0 flex-1 cursor-pointer place-items-center rounded-lg -outline-offset-2 aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <StarIcon
                className={cn(
                  // Sized by the row rather than the screen: the same ten
                  // stars sit in a narrow sidebar and across a whole phone.
                  "size-5 transition-[color,scale] duration-200 ease-[var(--ease-out-expo)] group-hover/star:scale-115 group-active/star:scale-95 @[18rem]:size-6",
                  isFilled
                    ? "fill-current text-accent"
                    : // The saved score stays marked while a lower one is
                      // previewed, so the change is visible before it is made.
                      // An empty star is the control's outline, so it keeps
                      // the 3:1 of a graphic: 3.7:1 on the panel at /70,
                      // where /45 was 2.2:1.
                      current === value
                      ? "text-accent/70"
                      : "text-fg-subtle/70 group-hover/star:text-fg-subtle",
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {current === null && (
        <p id={hintId} className="text-xs leading-relaxed text-fg-subtle">
          {t(
            "Rating a title marks it watched and sharpens your recommendations.",
            "Ohodnocený titul se označí jako zhlédnutý a vaše doporučení budou přesnější.",
          )}
        </p>
      )}
    </div>
  );
}
