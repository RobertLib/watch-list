"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NotebookPen, X } from "lucide-react";
import { toast } from "@/components/Toast";
import { useWatched } from "@/contexts/WatchedContext";
import { useHydrated } from "@/hooks/useHydrated";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useTitleJournal } from "@/hooks/useTitleJournal";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatTmdbDate, todayLocal } from "@/lib/dates";
import { storageRefusedMessage } from "@/lib/media-list";
import {
  MAX_NOTE_LENGTH,
  MAX_RECOMMENDED_BY_LENGTH,
  journalEntryFor,
  type JournalChange,
} from "@/lib/title-journal";
import type { MediaType } from "@/types/tmdb";

/** How long typing pauses before a note is saved without leaving the field. */
const SAVE_DELAY_MS = 800;

const DAY_FORMAT: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric", year: "numeric" };

interface TitleJournalProps {
  id: number;
  mediaType: MediaType;
  title: string;
}

/**
 * "My diary" on a title page: a note, who recommended it, the days it was
 * watched again and – for a series – whether it is on hold. Nothing here is
 * shared or sent anywhere; it is this profile's, in this browser.
 */
export function TitleJournal({ id, mediaType, title }: TitleJournalProps) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const headingId = useId();
  const { journal, profileId, update } = useTitleJournal();
  const { checkProfile } = useProfileGuard();
  const { watched } = useWatched();
  const entry = journalEntryFor(journal, id, mediaType);
  const watchedItem = watched.find((item) => item.id === id && item.mediaType === mediaType);
  // An entry imported or restored without a date is still watched; it just
  // has no first day to show.
  const firstDay = watchedItem && !Number.isNaN(Date.parse(watchedItem.watchedAt))
    ? todayLocal(new Date(watchedItem.watchedAt))
    : null;

  const save = async (change: JournalChange): Promise<boolean> => {
    if (!checkProfile(profileId)) return false;
    const stored = await update(id, mediaType, change);
    if (!stored) toast.showToast(storageRefusedMessage(locale), "error");
    return stored;
  };

  const formatDay = (day: string) => formatTmdbDate(day, DAY_FORMAT, locale) ?? day;

  return (
    <section aria-labelledby={headingId} className="panel space-y-5 p-5">
      <div>
        <h2 id={headingId} className="flex items-center gap-2 text-sm font-semibold text-fg">
          <NotebookPen className="size-4 text-accent" aria-hidden="true" />
          {t("My diary", "Můj deník")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-fg-subtle">
          {t("Only you see this. It stays in this browser.", "Vidíte to jen vy a zůstává to v tomto prohlížeči.")}
        </p>
      </div>

      {/* Until the browser has read storage there is nothing true to show,
          and fields filled in a moment later would jump under the cursor. */}
      {hydrated ? (
        <>
          <DraftField
            key={`note-${profileId}`}
            label={t("Note", "Poznámka")}
            placeholder={t(
              "What you liked, what to remember, who you watched it with…",
              "Co se vám líbilo, na co nezapomenout, s kým se dívat…",
            )}
            stored={entry.note}
            maxLength={MAX_NOTE_LENGTH}
            multiline
            onSave={(note) => save({ note })}
          />
          <DraftField
            key={`by-${profileId}`}
            label={t("Recommended by", "Doporučení od")}
            placeholder={t("A name, a podcast, an article…", "Jméno, podcast, článek…")}
            stored={entry.recommendedBy}
            maxLength={MAX_RECOMMENDED_BY_LENGTH}
            onSave={(recommendedBy) => save({ recommendedBy })}
          />

          {watchedItem && (
            <Viewings
              title={title}
              firstDay={firstDay}
              rewatches={entry.rewatches}
              formatDay={formatDay}
              onChange={(rewatches) => save({ rewatches })}
            />
          )}

          {mediaType === "tv" && (
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={entry.onHold}
                onChange={(event) => save({ onHold: event.currentTarget.checked })}
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-fg">{t("On hold", "Odloženo")}</span>
                <span className="block text-xs leading-relaxed text-fg-subtle">
                  {t(
                    "Leaves Continue Watching until you pick it up again.",
                    "Zmizí z řady Pokračovat ve sledování, dokud odložení nezrušíte.",
                  )}
                </span>
              </span>
            </label>
          )}
        </>
      ) : (
        <div className="space-y-3" aria-hidden="true">
          <div className="skeleton h-16 rounded-lg" />
          <div className="skeleton h-9 rounded-lg" />
        </div>
      )}
    </section>
  );
}

/**
 * A text field that edits a draft and saves it – after a pause in typing, and
 * when the field is left. While it is not being edited it shows what is
 * stored, so a note written in another tab arrives here too.
 */
function DraftField({
  label,
  placeholder,
  stored,
  maxLength,
  multiline = false,
  onSave,
}: {
  label: string;
  placeholder: string;
  stored: string;
  maxLength: number;
  multiline?: boolean;
  onSave: (value: string) => Promise<boolean>;
}) {
  const t = useT();
  const fieldId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saved">("idle");
  const lastSaved = useRef(stored);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Typed but not yet saved, for the save the page owes on its way out.
  const pending = useRef<string | null>(null);
  const latestOnSave = useRef(onSave);
  useEffect(() => {
    latestOnSave.current = onSave;
  });

  const flush = async (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    if (value.trim() === lastSaved.current.trim()) return;
    const previous = lastSaved.current;
    lastSaved.current = value;
    if (await latestOnSave.current(value)) setStatus("saved");
    else lastSaved.current = previous;
  };

  const latestFlush = useRef(flush);
  useEffect(() => {
    latestFlush.current = flush;
  });

  // A note typed a moment before the page moves on is still saved.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (pending.current !== null && pending.current.trim() !== lastSaved.current.trim()) {
      void latestOnSave.current(pending.current);
    }
  }, []);

  // And one typed a moment before the tab is closed, reloaded or put away,
  // where nothing unmounts and the field is not left: a page going hidden is
  // the last moment it can be counted on to run anything, and `pagehide`
  // catches a reload that skips it. The save still waits for the storage
  // lock, which a closing tab may not give it – but it is asked for now, not
  // in the 800 ms the pause in typing would have taken.
  useEffect(() => {
    const flushPending = () => {
      if (pending.current !== null) void latestFlush.current(pending.current);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    window.addEventListener("pagehide", flushPending);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushPending);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const props = {
    id: fieldId,
    value: draft ?? stored,
    placeholder,
    maxLength,
    onFocus: () => {
      lastSaved.current = stored;
      setDraft(stored);
    },
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.currentTarget.value;
      setDraft(value);
      setStatus("idle");
      pending.current = value;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(value), SAVE_DELAY_MS);
    },
    onBlur: () => {
      const value = draft;
      setDraft(null);
      if (value !== null) void flush(value);
    },
  };

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={fieldId} className="text-xs font-medium text-fg-muted">
          {label}
        </label>
        <span className="text-xs text-fg-subtle" role="status">
          {status === "saved" ? t("Saved", "Uloženo") : ""}
        </span>
      </div>
      {multiline ? (
        <textarea {...props} rows={3} className="field min-h-20 w-full resize-y py-2 text-sm leading-relaxed" />
      ) : (
        <input
          {...props}
          type="text"
          className="field w-full text-sm"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      )}
    </div>
  );
}

function Viewings({
  title,
  firstDay,
  rewatches,
  formatDay,
  onChange,
}: {
  title: string;
  firstDay: string | null;
  rewatches: string[];
  formatDay: (day: string) => string;
  onChange: (rewatches: string[]) => Promise<boolean>;
}) {
  const t = useT();
  const dateId = useId();
  const today = todayLocal();
  const [day, setDay] = useState(today);
  const count = rewatches.length + 1;

  return (
    <div>
      <p className="text-xs font-medium text-fg-muted">
        {t(`Watched ${count === 1 ? "once" : `${count} times`}`, `Zhlédnuto ${count === 1 ? "jednou" : `${count}×`}`)}
      </p>
      <ul className="mt-1.5 space-y-1 text-sm text-fg">
        {rewatches.map((rewatch) => (
          <li key={rewatch} className="flex items-center justify-between gap-2">
            <span>
              <span className="text-fg-subtle">{t("Again", "Znovu")}</span> {formatDay(rewatch)}
            </span>
            <button
              type="button"
              onClick={() => onChange(rewatches.filter((other) => other !== rewatch))}
              className="grid size-7 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-white/[0.06] hover:text-fg"
              aria-label={t(`Remove the viewing on ${formatDay(rewatch)}`, `Smazat zhlédnutí ${formatDay(rewatch)}`)}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
        {firstDay && (
          <li>
            <span className="text-fg-subtle">{t("First", "Poprvé")}</span> {formatDay(firstDay)}
          </li>
        )}
      </ul>
      {/* Wraps under the date in a narrow sidebar rather than squeezing it. */}
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          // Not in the future, not before the first time, not twice the same day.
          if (!day || day > today || (firstDay && day < firstDay) || rewatches.includes(day)) return;
          await onChange([day, ...rewatches]);
        }}
      >
        <label htmlFor={dateId} className="sr-only">
          {t(`Day of another viewing: ${title}`, `Den dalšího zhlédnutí: ${title}`)}
        </label>
        <input
          id={dateId}
          type="date"
          value={day}
          min={firstDay ?? undefined}
          max={today}
          onChange={(event) => setDay(event.currentTarget.value)}
          className="field h-9 min-w-36 flex-1 text-sm"
        />
        <button type="submit" className="btn btn-secondary btn-sm shrink-0">
          {t("Watched again", "Zhlédnuto znovu")}
        </button>
      </form>
    </div>
  );
}
