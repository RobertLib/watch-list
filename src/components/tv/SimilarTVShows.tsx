import Image from "next/image";
import Link from "@/i18n/Link";
import { tmdbApi } from "@/lib/tmdb";
import { createSlug } from "@/lib/utils";
import { releaseYear } from "@/lib/dates";
import { likeHeading } from "@/lib/like-titles";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import type { TVShow } from "@/types/tmdb";
import { tvHref } from "@/lib/routes";

/** How many the section shows; the snapshot keeps the same (`SIMILAR_KEPT`). */
const SHOWN = 9;

interface SimilarTVShowsProps {
  /** The titles like this one, closest first – `likeResults`. */
  similar: TVShow[];
  /**
   * The title's "shows like this" page, where the build wrote one: the full
   * list, with what each has in common. Null for a title without one.
   */
  allHref?: string | null;
  /**
   * The title these are similar to. The heading names it – "Shows like
   * Interstellar" is the phrase people look this section up by, where "Similar
   * Shows" said nothing about which.
   */
  title: string;
}

function SimilarTVShowsContent({ similar, title, allHref }: SimilarTVShowsProps) {
  const locale = useLocale();
  const t = useT();
  if (similar.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">
        {likeHeading("tv", title, locale)}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {similar.slice(0, SHOWN).map((show, index) => {
          const slug = createSlug(show.name, show.id);
          return (
            <Link
              key={show.id}
              href={tvHref(slug)}
              prefetch={false}
              className="panel group flex gap-4 p-3 transition-colors duration-200 hover:border-line-strong hover:bg-surface-2"
            >
              <div className="relative aspect-2/3 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-white/[0.06]">
                {/* 64px wide, so w154 still covers a 2x screen. */}
                <Image
                  src={tmdbApi.getImageUrl(show.poster_path, "w154")}
                  alt={show.name}
                  fill
                  className="object-cover transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.05]"
                  loading={index < 3 ? "eager" : "lazy"}
                />
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <h3 className="line-clamp-2 text-[0.9375rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
                  {show.name}
                </h3>
                <p className="tabular mt-0.5 text-[0.8125rem] text-fg-subtle">
                  {releaseYear(show.first_air_date) ?? t("Unknown", "neuvedeno")}
                </p>
                {show.overview && (
                  <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-relaxed text-fg-muted">
                    {show.overview}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
      {allHref && (
        <Link
          href={allHref}
          prefetch={false}
          className="mt-6 inline-flex min-h-10 items-center rounded-full text-[0.9375rem] font-semibold text-accent transition-colors hover:text-accent-strong"
        >
          {t(`See all shows like ${title} →`, `Všechny seriály jako ${title} →`)}
        </Link>
      )}
    </section>
  );
}

export function SimilarTVShows({ similar, title, allHref }: SimilarTVShowsProps) {
  return <SimilarTVShowsContent similar={similar} title={title} allHref={allHref} />;
}
