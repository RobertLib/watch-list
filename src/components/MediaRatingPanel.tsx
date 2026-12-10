import type { ReviewsResponse } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, type PluralForms, formatRating } from "@/i18n/format";
import { t as translate, type Locale } from "@/i18n/locale";

const VOTES: PluralForms = {
  en: ["vote", "votes"],
  cs: ["hlas", "hlasy", "hlasů"],
};
const REVIEWS: PluralForms = {
  en: ["review", "reviews"],
  cs: ["recenze", "recenze", "recenzí"],
};

interface MediaRatingPanelProps {
  voteAverage: number;
  voteCount: number;
  reviews?: ReviewsResponse;
}

function scoreLabel(
  score: number,
  locale: Locale,
): { label: string; color: string } {
  const label = (en: string, cs: string) => translate(locale, en, cs);
  if (score >= 8.5)
    return {
      label: label("Masterpiece", "Mistrovské dílo"),
      color: "bg-accent-soft text-accent",
    };
  if (score >= 7.5)
    return { label: label("Great", "Výborné"), color: "bg-success-soft text-success" };
  if (score >= 6.5)
    return { label: label("Good", "Dobré"), color: "bg-success-soft text-success" };
  if (score >= 5.5)
    return { label: label("Average", "Průměrné"), color: "bg-white/[0.08] text-fg-muted" };
  if (score >= 4.0)
    return { label: label("Mixed", "Rozporuplné"), color: "bg-warning-soft text-warning" };
  return { label: label("Poor", "Slabé"), color: "bg-danger-soft text-danger" };
}

// Build rating distribution buckets (1-10) from review ratings
function buildDistribution(
  reviews: ReviewsResponse | undefined,
): { score: number; count: number; pct: number }[] {
  const buckets: number[] = Array(10).fill(0);

  reviews?.results?.forEach((r) => {
    if (r.author_details.rating != null) {
      const idx = Math.min(Math.round(r.author_details.rating) - 1, 9);
      if (idx >= 0) buckets[idx]++;
    }
  });

  const max = Math.max(...buckets, 1);
  return buckets.map((count, i) => ({
    score: i + 1,
    count,
    pct: Math.round((count / max) * 100),
  }));
}

export function MediaRatingPanel({
  voteAverage,
  voteCount,
  reviews,
}: MediaRatingPanelProps) {
  const locale = useLocale();
  const t = useT();
  const score = Number(voteAverage.toFixed(1));
  const hasVotes = voteCount > 0;
  const { label, color } = hasVotes
    ? scoreLabel(score, locale)
    : { label: t("Not rated", "Bez hodnocení"), color: "bg-white/[0.08] text-fg-subtle" };

  const distribution = buildDistribution(reviews);
  const hasDistribution = distribution.some((d) => d.count > 0);

  const reviewsWithRating =
    reviews?.results?.filter((r) => r.author_details.rating != null) ?? [];
  const avgReviewRating =
    reviewsWithRating.length > 0
      ? reviewsWithRating.reduce(
          (sum, r) => sum + (r.author_details.rating ?? 0),
          0,
        ) / reviewsWithRating.length
      : null;

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-fg">
          {t("Rating", "Hodnocení")}
        </h3>
        <span className={`tag h-6 px-2.5 text-xs ${color}`}>{label}</span>
      </div>

      {/* The score, large, with a ten-pip meter under it: a pip a point, the
          last one filled as far as the decimal goes. */}
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1.5 leading-none">
          <span className="tabular font-display text-6xl tracking-tight text-fg">
            {formatRating(score, locale)}
          </span>
          <span className="text-base text-fg-subtle">/10</span>
        </p>
        <p className="tabular mb-1 text-right text-sm text-fg-subtle">
          {locale === "cs"
            ? formatCount(voteCount, locale, VOTES)
            : `${formatNumber(voteCount, locale)} votes`}
        </p>
      </div>
      <div className="mt-4 flex gap-1" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
          >
            <span
              className="block h-full rounded-full bg-accent"
              style={{
                width: `${hasVotes ? Math.min(Math.max(score - i, 0), 1) * 100 : 0}%`,
              }}
            />
          </span>
        ))}
      </div>

      {avgReviewRating !== null && (
        <p className="mt-5 border-t border-line pt-4 text-sm text-fg-muted">
          {t("User review avg.", "Průměr recenzí")}{" "}
          <span className="tabular font-semibold text-fg">
            {formatRating(avgReviewRating, locale)}
          </span>
          <span className="text-xs text-fg-subtle">
            {" "}
            (
            {locale === "cs"
              ? formatCount(reviewsWithRating.length, locale, REVIEWS)
              : `${reviewsWithRating.length} reviews`}
            )
          </span>
        </p>
      )}

      {/* Review rating distribution */}
      {hasDistribution && (
        <div
          className={
            avgReviewRating !== null ? "mt-4" : "mt-5 border-t border-line pt-4"
          }
        >
          <p className="mb-3 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
            {t("Review score distribution", "Rozložení hodnocení v recenzích")}
          </p>
          <div className="flex items-end gap-1">
            {distribution.map((d) => (
              <div
                key={d.score}
                className="flex flex-1 flex-col items-center gap-1.5"
                title={
                  locale === "cs"
                    ? `Hodnocení ${d.score}: ${formatCount(d.count, locale, REVIEWS)}`
                    : `Score ${d.score}: ${d.count} review${d.count !== 1 ? "s" : ""}`
                }
              >
                <div className="flex h-10 w-full items-end overflow-hidden rounded-[3px] bg-white/[0.04]">
                  <div
                    className="w-full rounded-[3px] bg-accent"
                    style={{
                      height: d.count > 0 ? `${Math.max(d.pct, 8)}%` : "0%",
                      opacity: d.count === 0 ? 0 : 0.4 + d.pct / 166,
                    }}
                  />
                </div>
                <span className="tabular text-[0.625rem] leading-none text-fg-subtle">
                  {d.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
