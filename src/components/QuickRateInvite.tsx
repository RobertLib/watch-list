"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import Link from "@/i18n/Link";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useHydrated } from "@/hooks/useHydrated";
import { useRatings } from "@/hooks/useRatings";
import { useT } from "@/i18n/LocaleProvider";
import { QUICK_RATE_GOAL } from "@/lib/quick-rate";

/**
 * Where "Recommended for you" would be, for a visitor it has nothing to go on
 * for yet: nothing saved, nothing watched, nothing rated. The carousel renders
 * nothing then, and this says how to change that – `/rate`.
 */
export function QuickRateInvite() {
  const t = useT();
  const hydrated = useHydrated();
  const { watchlist, isLoading: watchlistLoading } = useWatchlist();
  const { watched, isLoading: watchedLoading } = useWatched();
  const { ratings } = useRatings();

  if (!hydrated || watchlistLoading || watchedLoading) return null;
  if (watchlist.length > 0 || watched.length > 0 || Object.keys(ratings).length > 0) return null;

  return (
    <section
      aria-labelledby="quick-rate-invite"
      className="panel flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Sparkles className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h2 id="quick-rate-invite" className="text-xl font-semibold text-fg sm:text-2xl">
            {t("Get recommendations in a minute", "Doporučení pro vás za minutu")}
          </h2>
          <p className="mt-1.5 max-w-xl leading-relaxed text-fg-muted">
            {t(
              `Say what you thought of ${QUICK_RATE_GOAL} movies and shows you have seen, and the picks here start fitting you.`,
              `Řekněte, jak se vám líbilo ${QUICK_RATE_GOAL} filmů a seriálů, které jste viděli, a tipy tady se začnou řídit vámi.`,
            )}
          </p>
        </div>
      </div>
      <Link href="/rate" prefetch={false} className="btn btn-primary shrink-0 self-start sm:self-auto">
        {t("Rate a few", "Ohodnotit pár titulů")}
        <ArrowRight className="size-[18px]" aria-hidden="true" />
      </Link>
    </section>
  );
}
