import Image from "next/image";
import Link from "@/i18n/Link";
import { tmdbApi } from "@/lib/tmdb";
import { createSlug } from "@/lib/utils";
import type { Credits } from "@/types/tmdb";
import { personHref } from "@/lib/routes";
import { mergeCastByPerson } from "@/lib/media-converters";
import { useT } from "@/i18n/LocaleProvider";

interface MovieCastProps {
  credits: Credits;
}

function MovieCastContent({ credits }: MovieCastProps) {
  const t = useT();
  // Merged before the cut, so twelve billings for three roles of one actor
  // still show twelve people – and each person is one card, keyed by their id.
  const mainCast = mergeCastByPerson(credits.cast).slice(0, 12);

  if (mainCast.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">
        {t("Main Cast", "Hlavní obsazení")}
      </h2>
      {/* A snap-scrolling row on phones and tablets, bleeding to the page's
          edge like the title rows; a grid beside the side column on a desktop,
          where a mouse has no easy way to scroll a row sideways. */}
      <div className="-mx-4 -my-2 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-2 scrollbar-hide sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:mx-0 lg:my-0 lg:grid lg:grid-cols-4 lg:gap-x-4 lg:gap-y-7 lg:overflow-visible lg:p-0 xl:grid-cols-6">
        {mainCast.map((actor, index) => (
          <Link
            key={actor.id}
            href={personHref(createSlug(actor.name, actor.id))}
            prefetch={false}
            className="group block w-[7.25rem] shrink-0 snap-start rounded-xl sm:w-36 lg:w-auto"
          >
            {/* About 116–150px wide wherever it is, so w300 at 2x. */}
            <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-white/[0.06] transition-[translate,box-shadow] duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.9)]">
              <Image
                src={tmdbApi.getImageUrl(actor.profile_path, "w300")}
                alt={actor.name}
                fill
                className="poster-zoom"
                loading={index < 4 ? "eager" : "lazy"}
              />
            </div>
            <h3 className="mt-3 line-clamp-2 px-0.5 text-sm font-medium leading-snug text-fg transition-colors group-hover:text-accent">
              {actor.name}
            </h3>
            <p className="mt-0.5 line-clamp-2 px-0.5 text-[0.8125rem] leading-snug text-fg-subtle">
              {actor.character}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function MovieCast({ credits }: MovieCastProps) {
  return <MovieCastContent credits={credits} />;
}
