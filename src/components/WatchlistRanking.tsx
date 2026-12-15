"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Crown,
  RotateCcw,
  SkipForward,
  Swords,
  Trophy,
} from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ShareListButton } from "@/components/ShareListButton";
import { toast } from "@/components/Toast";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import {
  getRanking,
  nextPair,
  positionOf,
  progressFor,
  rankedItems,
  RANKING_STORAGE_KEY,
  recordChoice,
  roundsRemaining,
  saveRanking,
  type Ranking,
} from "@/lib/ranking";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn, createSlug, mediaItemKey } from "@/lib/utils";
import { getWatchlist, type WatchlistItem } from "@/lib/watchlist";
import { mediaHref } from "@/lib/routes";
import { isProfileStoreEvent, withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";

// How many of the ranked list to show, and to offer as a share link.
const TOP_N = 10;

/**
 * Rank the watchlist by asking one question at a time.
 *
 * "Which of these two?" is a question people can always answer, unlike "rate this
 * out of ten", which produces a column of sevens. It is also the only feature
 * here with no finish line – there is always another pair – and an unfinished
 * thing is what people come back to.
 *
 * The payoff at the bottom is a ranked top ten that can be shared as a link,
 * which is the same URL-encoded list the rest of the app passes around.
 */
export function WatchlistRanking() {
  const { profileId, checkProfile } = useProfileGuard();
  return <ProfileWatchlistRanking key={profileId} profileId={profileId} checkProfile={checkProfile} />;
}

function ProfileWatchlistRanking({ profileId, checkProfile }: {
  profileId: string;
  checkProfile: (expectedId?: string) => boolean;
}) {
  const { watchlist, isLoading } = useWatchlist();
  const locale = useLocale();
  const t = useT();
  const [ranking, setRanking] = useState<Ranking>({});
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const mounted = useRef(true);
  // Bumped after each choice so a fresh pair is drawn. The pair is state rather
  // than a derivation because drawing it is random – deriving it during render
  // would reshuffle the two posters under the cursor on every re-render.
  const [round, setRound] = useState(0);
  const [pair, setPair] = useState<{
    items: [WatchlistItem, WatchlistItem];
    profileId: string;
  } | null>(null);
  // The effect of the last choice, shown back so a click has a visible result.
  const [lastMove, setLastMove] = useState<{
    title: string;
    from: number | null;
    to: number;
  } | null>(null);

  useEffect(() => {
    mounted.current = true;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from
       a browser-only store, as every stored record here does */
    setRanking(getRanking());
    setHasLoaded(true);

    const onStorage = (event: StorageEvent) => {
      if (!isProfileStoreEvent(event.key, RANKING_STORAGE_KEY)) return;
      setRanking(getRanking());
      setLastMove(null);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      mounted.current = false;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!hasLoaded) return;

    const items = withProfileStorage(profileId, () => nextPair(getWatchlist(), getRanking()));
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the draw is
       random, so it cannot happen during render */
    setPair(items ? { items, profileId } : null);
  }, [watchlist, hasLoaded, round, profileId]);

  async function mutate(ownerId: string, operation: () => boolean, failureMessage: string) {
    if (saving.current || !checkProfile(ownerId)) return false;
    saving.current = true;
    setIsSaving(true);
    try {
      const result = await withProfileRosterLock<boolean | null | undefined>(() => {
        if (!mounted.current || !checkProfile(ownerId)) return null;
        return withProfileStorage(ownerId, operation);
      }, undefined);
      if (result === undefined && mounted.current) toast.showToast(failureMessage, "error");
      return result === true;
    } finally {
      saving.current = false;
      if (mounted.current) setIsSaving(false);
    }
  }

  const choiceFailed = t(
    "Could not save your choice. Please try again.",
    "Vaši volbu se nepodařilo uložit. Zkuste to prosím znovu.",
  );
  const resetFailed = t(
    "Could not reset your ranking. Please try again.",
    "Pořadí se nepodařilo vynulovat. Zkuste to prosím znovu.",
  );

  async function choose(winner: WatchlistItem, loser: WatchlistItem, ownerId: string) {
    await mutate(ownerId, () => {
      const latestWatchlist = getWatchlist({ strict: true });
      if (![winner, loser].every((item) => latestWatchlist.some(
        (entry) => entry.id === item.id && entry.mediaType === item.mediaType,
      ))) {
        setRound((current) => current + 1);
        toast.showToast(
          t(
            "Your watchlist changed. Review the current pair and try again.",
            "Váš seznam se mezitím změnil. Zkontrolujte novou dvojici a zkuste to znovu.",
          ),
          "info",
        );
        return false;
      }
      const winnerKey = mediaItemKey(winner.id, winner.mediaType);
      // The storage event from another tab may still be queued when this click
      // arrives. Read the latest record rather than replacing it with our render.
      const current = getRanking({ strict: true });
      const before = positionOf(latestWatchlist, current, winnerKey);

      const updated = recordChoice(
        current,
        winnerKey,
        mediaItemKey(loser.id, loser.mediaType),
      );

      if (!saveRanking(updated)) {
        toast.showToast(choiceFailed, "error");
        return false;
      }
      setRanking(updated);

      // What that click just did. Without it a choice disappears into a bar that
      // creeps a few pixels, which is the whole reason this felt pointless.
      const after = positionOf(latestWatchlist, updated, winnerKey);
      if (after !== null) {
        setLastMove({ title: winner.title, from: before, to: after });
      }

      setRound((current) => current + 1);
      return true;
    }, choiceFailed);
  }

  const ranked = useMemo(
    () => rankedItems(watchlist, ranking),
    [watchlist, ranking],
  );

  const progress = progressFor(watchlist, ranking);
  const remaining = roundsRemaining(watchlist, ranking);
  const top = ranked.slice(0, TOP_N);

  if (isLoading || !hasLoaded) {
    return (
      <div>
        <LoadingSpinner className="sr-only" />
        <div aria-hidden="true">
          <div className="skeleton mb-6 h-8 w-72 max-w-full rounded-xl" />
          <DuelSkeleton />
        </div>
      </div>
    );
  }

  if (watchlist.length < 2) return <NotEnoughSaved />;

  return (
    <div className="space-y-12 sm:space-y-16">
      <section aria-labelledby="duel-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <h2 id="duel-heading" className="section-title flex items-center gap-3">
            <Swords className="size-6 shrink-0 text-accent" aria-hidden="true" />
            {t("Which would you rather watch?", "Co byste si pustili radši?")}
          </h2>
          <button
            // Native `disabled` would blur this button in browsers mid-save;
            // the guard below refuses the skip instead.
            aria-disabled={isSaving}
            onClick={() => {
              if (!saving.current) setRound((current) => current + 1);
            }}
            className="btn btn-ghost btn-sm -mr-2 aria-disabled:cursor-wait"
          >
            <SkipForward className="size-4" aria-hidden="true" />
            {t("Skip this pair", "Přeskočit tuto dvojici")}
          </button>
        </div>

        {pair ? (
          // Deliberately unkeyed: the next pair is drawn into the same two
          // buttons, so the one just pressed keeps keyboard focus and Enter
          // answers the next question without hunting for it again.
          <div className="relative mx-auto grid max-w-2xl grid-cols-2 gap-3 @container sm:gap-8">
            <ContenderButton
              item={pair.items[0]}
              isSaving={isSaving}
              onPick={() => choose(pair.items[0], pair.items[1], pair.profileId)}
            />
            <ContenderButton
              item={pair.items[1]}
              isSaving={isSaving}
              onPick={() => choose(pair.items[1], pair.items[0], pair.profileId)}
            />
            <VersusMark />
          </div>
        ) : (
          <div>
            <LoadingSpinner className="sr-only" />
            <DuelSkeleton />
          </div>
        )}

        <div className="mx-auto mt-6 flex max-w-2xl flex-wrap items-start justify-between gap-x-6 gap-y-3">
          {/* The result of the click that just happened. Reserved height, so the
              layout does not jump the first time one appears. */}
          <div className="min-h-6 min-w-0 flex-1" aria-live="polite">
            {lastMove && (
              <p className="flex animate-fade-in items-center gap-2 text-sm text-fg-muted">
                <ArrowUpRight
                  className="size-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span className="truncate">
                  <span className="font-semibold text-fg">{lastMove.title}</span>{" "}
                  {lastMove.from !== null && lastMove.from !== lastMove.to
                    ? t(
                        `moved from #${lastMove.from} to #${lastMove.to}`,
                        `postupuje z ${lastMove.from}. na ${lastMove.to}. místo`,
                      )
                    : t(
                        `holds #${lastMove.to}`,
                        `zůstává na ${lastMove.to}. místě`,
                      )}
                </span>
              </p>
            )}
          </div>

          {/* The two keys a duel takes, for whoever has a keyboard. */}
          <p
            className="hidden shrink-0 items-center gap-1.5 text-xs text-fg-subtle [@media(hover:hover)]:flex"
            aria-hidden="true"
          >
            <kbd className="kbd">Tab</kbd>
            {t("switch", "přepnout")}
            <span className="mx-1 text-fg-subtle/60">·</span>
            <kbd className="kbd">Enter</kbd>
            {t("pick", "vybrat")}
          </p>
        </div>

        <div className="panel mx-auto mt-6 max-w-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium text-fg">
              {t("How settled the order is", "Jak ustálené je pořadí")}
            </span>
            <span className="font-semibold tabular text-fg-muted">
              {t(
                `${Math.round(progress * 100)}%`,
                `${Math.round(progress * 100)} %`,
              )}
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]",
                progress >= 1 ? "bg-success" : "bg-accent",
              )}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
            {remaining > 0
              ? t(
                  `${remaining} more comparison${
                    remaining === 1 ? "" : "s"
                  } before the order below is worth trusting.`,
                  `Ještě ${formatCount(remaining, locale, {
                    en: ["comparison", "comparisons"],
                    cs: ["porovnání", "porovnání", "porovnání"],
                  })} a pořadí níže bude spolehlivé.`,
                )
              : t(
                  "Every title has been compared enough. Keep going only if you want to split hairs near the top.",
                  "Každý titul už má za sebou dost porovnání. Pokračujte, jen pokud chcete doladit pořadí úplně nahoře.",
                )}
          </p>
        </div>
      </section>

      {/* The payoff, said out loud. Reaching the end of the bar used to change
          nothing but a line of grey text, which read as "nothing happened". */}
      {progress >= 1 && (
        <div className="flex animate-fade-up flex-wrap items-center justify-between gap-4 rounded-[1.25rem] bg-success-soft p-5 ring-1 ring-inset ring-success/30 sm:p-6">
          <div className="flex min-w-0 items-start gap-4">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-success text-canvas">
              <Trophy className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-semibold text-fg">
                {t("Your order is settled", "Vaše pořadí je hotové")}
              </p>
              <p className="mt-0.5 text-sm text-fg-muted">
                {ranked[0]?.item.title
                  ? t(
                      `${ranked[0].item.title} came out on top. The full order is below.`,
                      `Na prvním místě je ${ranked[0].item.title}. Celé pořadí najdete níže.`,
                    )
                  : t("The full order is below.", "Celé pořadí najdete níže.")}
              </p>
            </div>
          </div>
          <ShareListButton
            items={top.map(({ item }) => ({
              id: item.id,
              mediaType: item.mediaType,
            }))}
            defaultTitle={t("My top films", "Můj žebříček")}
          />
        </div>
      )}

      <section aria-labelledby="ranked-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-6">
          <h2 id="ranked-heading" className="section-title flex items-center gap-3">
            <Crown className="size-6 shrink-0 text-accent" aria-hidden="true" />
            {t("Your top", "Vaše top")} {Math.min(TOP_N, ranked.length)}
          </h2>
          <div className="flex items-center gap-2">
            <ShareListButton
              items={top.map(({ item }) => ({
                id: item.id,
                mediaType: item.mediaType,
              }))}
              defaultTitle={t("My top films", "Můj žebříček")}
            />
            <ResetButton
              key={profileId}
              isSaving={isSaving}
              onReset={() => mutate(profileId, () => {
                if (!saveRanking({})) {
                  toast.showToast(resetFailed, "error");
                  return false;
                }
                setRanking({});
                setLastMove(null);
                setRound((current) => current + 1);
                return true;
              }, resetFailed)}
            />
          </div>
        </div>

        {remaining > 0 && (
          <p className="mb-5 max-w-2xl text-sm leading-relaxed text-fg-subtle">
            {t(
              "Provisional – anything you have not compared yet is sitting where it landed on your watchlist, not where it belongs.",
              "Zatím jen předběžně – co jste ještě neporovnávali, stojí tam, kde to skončilo na vašem seznamu, ne tam, kam to patří.",
            )}
          </p>
        )}

        <ol className="panel divide-y divide-line overflow-hidden">
          {top.map(({ item, entry }, index) => (
            <li key={mediaItemKey(item.id, item.mediaType)}>
              <Link
                href={mediaHref(item.mediaType, createSlug(item.title, item.id))}
                prefetch={false}
                className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.03] focus-visible:outline-offset-[-2px] sm:gap-5 sm:px-5"
              >
                <span
                  className={cn(
                    "w-9 shrink-0 text-center font-display text-[2.5rem] leading-none tabular sm:w-11 sm:text-5xl",
                    index === 0
                      ? "text-accent"
                      : index < 3
                        ? "text-fg"
                        : "text-fg-subtle",
                  )}
                >
                  {index + 1}
                </span>
                <div className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-md bg-surface-2 ring-1 ring-inset ring-white/[0.06] sm:w-12">
                  {item.posterPath && (
                    <Image
                      src={getImageUrl(item.posterPath, "w185")}
                      alt=""
                      fill
                      className="object-cover"
                    />
                  )}
                </div>
                <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-medium text-fg transition-colors group-hover:text-accent">
                  {item.title}
                </span>
                <span className="shrink-0 text-xs text-fg-subtle tabular">
                  {entry.matches === 0
                    ? t("not compared", "neporovnáno")
                    : `${Math.round(entry.rating)}`}
                </span>
              </Link>
            </li>
          ))}
        </ol>

        {ranked.length > TOP_N && (
          <Link
            href="/watchlist"
            prefetch={false}
            className="btn btn-ghost btn-sm -ml-3 mt-4"
          >
            {t("See the whole list", "Zobrazit celý seznam")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </section>
    </div>
  );
}

function ContenderButton({
  item,
  onPick,
  isSaving,
}: {
  item: WatchlistItem;
  onPick: () => void;
  isSaving: boolean;
}) {
  return (
    <button
      onClick={onPick}
      // Not native `disabled`: browsers blur a disabled button, so every pick
      // used to drop keyboard focus on the page body mid-duel. `mutate`
      // already refuses a second choice while one is being saved.
      aria-disabled={isSaving}
      aria-busy={isSaving}
      className="group block min-w-0 rounded-2xl text-left focus-visible:outline-offset-4 aria-disabled:cursor-wait"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06] transition-[translate,scale,box-shadow] duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1.5 group-hover:shadow-[0_0_0_2px_var(--color-accent),0_30px_60px_-24px_rgb(0_0_0/0.9)] group-active:scale-[0.98]">
        {item.posterPath && (
          <Image
            src={getImageUrl(item.posterPath, "w500")}
            alt={item.title}
            fill
            className="poster-zoom"
          />
        )}
        {/* "This one", on hover: the pick, before it is made. */}
        <span
          className="absolute right-3 top-3 grid size-9 scale-75 place-items-center rounded-full bg-accent text-accent-ink opacity-0 shadow-[var(--shadow-glow)] transition-[opacity,scale] duration-300 ease-[var(--ease-spring)] group-hover:scale-100 group-hover:opacity-100 sm:size-10"
          aria-hidden="true"
        >
          <Check className="size-5" strokeWidth={2.75} />
        </span>
      </div>
      <div className="mt-3 px-0.5 sm:mt-4">
        <p className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-fg transition-colors group-hover:text-accent sm:text-lg">
          {item.title}
        </p>
        <p className="mt-0.5 text-sm text-fg-subtle tabular">
          {item.releaseDate?.slice(0, 4) || "—"}
        </p>
      </div>
    </button>
  );
}

function ResetButton({ onReset, isSaving }: { onReset: () => Promise<boolean>; isSaving: boolean }) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const mounted = useRef(true);
  const resetRef = useRef<HTMLButtonElement>(null);
  const eraseRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Each step replaces the button that was pressed, which would leave focus on
  // the page body. Where it should land once the swap has rendered – only set
  // when the pressed button actually held focus, so a mouse click in Safari
  // (which does not focus buttons) is not answered with a jump.
  const focusAfterSwap = useRef<"reset" | "cancel" | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    const target = focusAfterSwap.current;
    focusAfterSwap.current = null;
    if (target === "reset") resetRef.current?.focus();
    // The safe answer, not the destructive one: a second Enter must not erase.
    else if (target === "cancel") cancelRef.current?.focus();
  }, [confirming]);

  function swap(next: boolean, pressed: HTMLElement | null) {
    if (pressed && document.activeElement === pressed) {
      focusAfterSwap.current = next ? "cancel" : "reset";
    }
    setConfirming(next);
  }

  // Not native `disabled` on any of these: it blurs the pressed button in
  // browsers. Each handler refuses to act while a save is pending instead.
  if (!confirming) {
    return (
      <button
        ref={resetRef}
        aria-disabled={isSaving}
        onClick={(event) => {
          if (!isSaving) swap(true, event.currentTarget);
        }}
        className="btn btn-ghost btn-sm aria-disabled:cursor-wait"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        {t("Reset", "Vynulovat")}
      </button>
    );
  }

  return (
    <span className="flex animate-fade-in items-center gap-1">
      <button
        ref={eraseRef}
        aria-disabled={isSaving}
        aria-busy={isSaving}
        onClick={async () => {
          if (await onReset() && mounted.current) swap(false, eraseRef.current);
        }}
        className="btn btn-danger btn-sm aria-disabled:cursor-wait"
      >
        {t("Erase the ranking", "Smazat pořadí")}
      </button>
      <button
        ref={cancelRef}
        aria-disabled={isSaving}
        onClick={(event) => {
          if (!isSaving) swap(false, event.currentTarget);
        }}
        className="btn btn-ghost btn-sm aria-disabled:cursor-wait"
      >
        {t("Cancel", "Zrušit")}
      </button>
    </span>
  );
}

function NotEnoughSaved() {
  const t = useT();
  return (
    <div className="panel flex flex-col items-center px-6 py-14 text-center sm:py-16">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <Swords className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-fg">
        {t("Save two titles first", "Nejdřív si uložte dva tituly")}
      </h2>
      <p className="mt-2 max-w-md leading-relaxed text-fg-muted">
        {t(
          "This ranks your watchlist by asking which of two you would rather watch. It needs at least a pair to ask about.",
          "Pořadí vašeho seznamu tu vzniká z otázek, který ze dvou titulů byste si pustili radši. K tomu je potřeba aspoň jedna dvojice.",
        )}
      </p>
      <Link href="/" prefetch={false} className="btn btn-primary mt-7">
        {t("Discover Content", "Procházet filmy a seriály")}
        <ArrowRight className="size-[18px]" aria-hidden="true" />
      </Link>
    </div>
  );
}

/**
 * The "vs" between the two posters, centred on them rather than on the cards:
 * the grid is a size container, so its width – and with it each poster's
 * height, half a column times one and a half – is known in `cqw`.
 */
function VersusMark() {
  const t = useT();
  return (
    <span
      className="pointer-events-none absolute left-1/2 top-[calc((100cqw_-_0.75rem)_*_0.375)] z-10 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-canvas shadow-[var(--shadow-pop)] ring-1 ring-line-strong sm:top-[calc((100cqw_-_2rem)_*_0.375)] sm:size-20"
      aria-hidden="true"
    >
      <span className="font-display text-2xl italic leading-none text-accent sm:text-4xl">
        {t("vs", "vs")}
      </span>
    </span>
  );
}

/** Two posters in outline, the shape of a duel. */
function DuelSkeleton() {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:gap-8" aria-hidden="true">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[2/3] rounded-2xl" />
          <div className="skeleton mt-4 h-4 w-3/4 rounded-full" />
          <div className="skeleton mt-2 h-3 w-1/4 rounded-full" />
        </div>
      ))}
    </div>
  );
}
