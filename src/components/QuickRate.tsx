"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Bookmark, Check, Undo2 } from "lucide-react";
import Link from "@/i18n/Link";
import { RecommendedForYou } from "@/components/RecommendedForYou";
import { toast } from "@/components/Toast";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useHydrated } from "@/hooks/useHydrated";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useRatings } from "@/hooks/useRatings";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber } from "@/i18n/format";
import { storageRefusedMessage } from "@/lib/media-list";
import {
  QUICK_RATE_GOAL,
  QUICK_RATE_SCORES,
  quickRateKey,
  starterMediaItem,
  type QuickRateTitle,
} from "@/lib/quick-rate";
import { getImageUrl } from "@/lib/tmdb-image";
import { clearTitleRating, rateTitleAndMarkWatched, setTitleWatched } from "@/lib/watched-actions";
import { cn } from "@/lib/utils";

/**
 * The cards of `/rate`, one at a time: four answers for a title someone has
 * seen, "haven't seen it", "want to watch", and a way back. A score is saved
 * the way the title's own page saves one – rated, marked watched – so the
 * answers are the visitor's real lists, not a quiz's: they show on the
 * watchlist, under "What I rated", and in the recommendations, which appear
 * under the cards once there are enough of them.
 *
 * Titles already on a list or rated are never dealt. "Haven't seen it" is kept
 * for the tab's session only: it is not an opinion worth storing, and tomorrow
 * the visitor may have seen it.
 */

type Answer =
  | { kind: "rated"; title: QuickRateTitle; value: number }
  | { kind: "queued"; title: QuickRateTitle }
  | { kind: "skipped"; title: QuickRateTitle };

const SKIPPED_KEY = "quick-rate-skipped";

function readSkipped(profileId: string): Set<string> {
  try {
    const stored = JSON.parse(sessionStorage.getItem(`${SKIPPED_KEY}:${profileId}`) ?? "[]");
    return new Set(Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : []);
  } catch {
    return new Set();
  }
}

function writeSkipped(profileId: string, skipped: Set<string>) {
  try {
    sessionStorage.setItem(`${SKIPPED_KEY}:${profileId}`, JSON.stringify([...skipped]));
  } catch {
    // A tab that refuses session storage deals the same cards again next time.
  }
}

export function QuickRate({ pool }: { pool: QuickRateTitle[] }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { watchlist, isLoading: watchlistLoading, addItem, removeItem, profileId: watchlistOwner, refreshWatchlist } =
    useWatchlist();
  const { watched, isLoading: watchedLoading, profileId: watchedOwner, refreshWatched } = useWatched();
  const { ratings, profileId } = useRatings();
  const { checkProfile } = useProfileGuard();
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [skipped, setSkipped] = useState<{ owner: string; keys: Set<string> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const busyRef = useRef(false);

  const ready =
    hydrated && !watchlistLoading && !watchedLoading && watchlistOwner === profileId && watchedOwner === profileId;

  // Session storage is the browser's: read once the page is hydrated, per profile.
  useEffect(() => {
    if (!hydrated) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading a browser store after hydration
    setSkipped((current) => (current?.owner === profileId ? current : { owner: profileId, keys: readSkipped(profileId) }));
  }, [hydrated, profileId]);

  const skippedKeys = useMemo(
    () => (skipped?.owner === profileId ? skipped.keys : new Set<string>()),
    [skipped, profileId],
  );

  const known = useMemo(() => {
    const keys = new Set<string>(Object.keys(ratings));
    for (const item of watchlist) keys.add(quickRateKey(item));
    for (const item of watched) keys.add(quickRateKey(item));
    return keys;
  }, [ratings, watchlist, watched]);

  // Before the lists are read, the deck is the server's: the same first card
  // the HTML has, with its buttons waiting.
  const deck = useMemo(
    () =>
      ready
        ? pool.filter((title) => !known.has(quickRateKey(title)) && !skippedKeys.has(quickRateKey(title)))
        : pool,
    [ready, pool, known, skippedKeys],
  );
  const current = deck[0] ?? null;
  const upcoming = deck.slice(1, 3);
  const said = answers.filter((answer) => answer.kind !== "skipped").length;
  const done = said >= QUICK_RATE_GOAL;

  const run = useCallback(
    async (action: () => Promise<boolean>) => {
      if (busyRef.current || !ready || !checkProfile(profileId)) return;
      busyRef.current = true;
      setBusy(true);
      try {
        if (!(await action())) toast.showToast(storageRefusedMessage(locale), "error");
      } finally {
        refreshWatched();
        refreshWatchlist();
        busyRef.current = false;
        setBusy(false);
      }
    },
    [ready, checkProfile, profileId, locale, refreshWatched, refreshWatchlist],
  );

  const rate = useCallback(
    (value: number, label: string) => {
      if (!current) return;
      const title = current;
      void run(async () => {
        const result = await rateTitleAndMarkWatched(profileId, starterMediaItem(title), value);
        if (result.status !== "ok" && result.status !== "watchlist-failed") return false;
        setAnswers((list) => [...list, { kind: "rated", title, value }]);
        setAnnouncement(`${title.title}: ${label}`);
        return true;
      });
    },
    [current, run, profileId],
  );

  const queue = useCallback(() => {
    if (!current) return;
    const title = current;
    void run(async () => {
      const result = await addItem(starterMediaItem(title));
      if (result === "failed") return false;
      setAnswers((list) => [...list, { kind: "queued", title }]);
      setAnnouncement(t(`${title.title}: added to your watchlist`, `${title.title}: přidáno do seznamu`));
      return true;
    });
  }, [current, run, addItem, t]);

  const skip = useCallback(() => {
    if (!current || !ready || busyRef.current) return;
    const title = current;
    const keys = new Set(skippedKeys).add(quickRateKey(title));
    writeSkipped(profileId, keys);
    setSkipped({ owner: profileId, keys });
    setAnswers((list) => [...list, { kind: "skipped", title }]);
    setAnnouncement(t(`${title.title}: skipped`, `${title.title}: přeskočeno`));
  }, [current, ready, skippedKeys, profileId, t]);

  const undo = useCallback(() => {
    const last = answers.at(-1);
    if (!last) return;
    const drop = () => setAnswers((list) => list.slice(0, -1));
    const back = t(`Back to ${last.title.title}`, `Zpět: ${last.title.title}`);
    if (last.kind === "skipped") {
      if (!ready || busyRef.current) return;
      const keys = new Set(skippedKeys);
      keys.delete(quickRateKey(last.title));
      writeSkipped(profileId, keys);
      setSkipped({ owner: profileId, keys });
      drop();
      setAnnouncement(back);
      return;
    }
    void run(async () => {
      const item = starterMediaItem(last.title);
      const undone =
        last.kind === "queued"
          ? (await removeItem(item.id, item.media_type)) !== "failed"
          : (await clearTitleRating(profileId, item.id, item.media_type)) &&
            (await setTitleWatched(profileId, item, true)).status !== "failed";
      if (!undone) return false;
      drop();
      setAnnouncement(back);
      return true;
    });
  }, [answers, ready, skippedKeys, profileId, run, removeItem, t]);

  // 1–4 answer, → has not seen it, ← takes the last answer back. Not while
  // typing in the search box, and not with a modifier: those are the browser's.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return;
      const index = Number(event.key) - 1;
      if (index >= 0 && index < QUICK_RATE_SCORES.length) {
        const score = QUICK_RATE_SCORES[index];
        rate(score.value, score.label[locale]);
      } else if (event.key === "ArrowRight") skip();
      else if (event.key === "ArrowLeft") undo();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rate, skip, undo, locale]);

  const disabled = !ready || busy;

  return (
    <div className="space-y-12">
      <Progress said={said} />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {current ? (
        <article
          key={quickRateKey(current)}
          aria-labelledby="quick-rate-title"
          className="panel mx-auto flex max-w-3xl animate-fade-up flex-col items-center gap-6 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-stretch sm:gap-8 sm:p-7"
        >
          <div className="relative aspect-2/3 w-40 shrink-0 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] sm:w-52">
            {current.posterPath && (
              <Image
                src={getImageUrl(current.posterPath, "w342")}
                alt={t(`Poster for ${current.title}`, `Plakát: ${current.title}`)}
                fill
                priority
                sizes="(min-width: 640px) 208px, 160px"
                className="object-cover"
              />
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <p className="eyebrow">
              {current.mediaType === "movie" ? t("Movie", "Film") : t("TV series", "Seriál")}
              {current.releaseDate && ` · ${current.releaseDate.slice(0, 4)}`}
            </p>
            <h2 id="quick-rate-title" className="heading-display mt-2 text-3xl text-fg sm:text-4xl">
              {current.title}
            </h2>
            <p className="mt-2 text-fg-muted">{t("Seen it? What did you think?", "Viděli jste to? Jak se vám to líbilo?")}</p>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t("Your answer", "Vaše odpověď")}>
              {QUICK_RATE_SCORES.map((score, index) => (
                <button
                  key={score.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => rate(score.value, score.label[locale])}
                  className={cn(
                    "btn h-auto flex-col gap-0.5 px-2 py-2.5 text-sm",
                    index === QUICK_RATE_SCORES.length - 1 ? "btn-primary" : "btn-secondary",
                  )}
                >
                  <span className="font-semibold">{score.label[locale]}</span>
                  <span className="tabular text-xs opacity-70">
                    {score.value}/10
                    <span className="sr-only">
                      {t(", key ", ", klávesa ")}
                      {index + 1}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" disabled={disabled} onClick={skip} className="btn btn-ghost btn-sm">
                {t("Haven't seen it", "Neznám to")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
              <button type="button" disabled={disabled} onClick={queue} className="btn btn-ghost btn-sm">
                <Bookmark className="size-4" aria-hidden="true" />
                {t("Want to watch", "Chci vidět")}
              </button>
            </div>

            <div className="mt-auto flex items-center justify-between gap-4 pt-5 text-sm text-fg-subtle">
              <button
                type="button"
                onClick={undo}
                disabled={disabled || answers.length === 0}
                className="btn btn-ghost btn-sm -ml-3"
              >
                <Undo2 className="size-4" aria-hidden="true" />
                {t("Back", "Zpět")}
              </button>
              <p className="hidden sm:block" aria-hidden="true">
                {t("Keys 1–4, → skip, ← back", "Klávesy 1–4, → neznám, ← zpět")}
              </p>
            </div>
          </div>

          {/* The next posters, fetched while this one is answered. */}
          <div className="hidden" aria-hidden="true">
            {upcoming.map(
              (title) =>
                title.posterPath && (
                  <Image key={quickRateKey(title)} src={getImageUrl(title.posterPath, "w342")} alt="" width={1} height={1} loading="eager" />
                ),
            )}
          </div>
        </article>
      ) : (
        <div className="panel mx-auto max-w-3xl p-8 text-center">
          <h2 className="text-xl font-semibold text-fg">
            {t("That was every card", "To byly všechny karty")}
          </h2>
          <p className="mt-2 text-fg-muted">
            {t(
              "Rate anything else from its own page – every score moves your recommendations.",
              "Další tituly můžete hodnotit na jejich stránkách – každé hodnocení posune vaše doporučení.",
            )}
          </p>
          {answers.length > 0 && (
            <button type="button" onClick={undo} disabled={disabled} className="btn btn-ghost btn-sm mt-4">
              <Undo2 className="size-4" aria-hidden="true" />
              {t("Back", "Zpět")}
            </button>
          )}
        </div>
      )}

      {done && (
        <section aria-label={t("Your picks", "Vaše tipy")} className="space-y-4">
          <RecommendedForYou />
          <div className="flex justify-center">
            <Link href="/" prefetch={false} className="btn btn-secondary">
              {t("Go to the home page", "Přejít na úvodní stránku")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

function Progress({ said }: { said: number }) {
  const t = useT();
  const locale = useLocale();
  const shown = Math.min(said, QUICK_RATE_GOAL);
  const done = said >= QUICK_RATE_GOAL;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <p className={cn("font-medium", done ? "text-success" : "text-fg")}>
          {done ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4" aria-hidden="true" />
              {t("Done – your picks are below", "Hotovo – tipy pro vás jsou níž")}
            </span>
          ) : (
            t(
              `${formatNumber(shown, locale)} of ${QUICK_RATE_GOAL} answered`,
              `${formatNumber(shown, locale)} z ${QUICK_RATE_GOAL} odpovědí`,
            )
          )}
        </p>
        {done && (
          <p className="text-fg-subtle">
            {t("Keep going: every answer sharpens them", "Pokračujte: každá odpověď je zpřesní")}
          </p>
        )}
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={t("Answers", "Odpovědi")}
        aria-valuemin={0}
        aria-valuemax={QUICK_RATE_GOAL}
        aria-valuenow={shown}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-[var(--ease-out-expo)]"
          style={{ width: `${(shown / QUICK_RATE_GOAL) * 100}%` }}
        />
      </div>
    </div>
  );
}
