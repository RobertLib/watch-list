import Image from "next/image";
import Link from "@/i18n/Link";
import { ChevronRight } from "lucide-react";
import { tmdbApi } from "@/lib/tmdb";
import { createSlug } from "@/lib/utils";
import type { MovieCollection as MovieCollectionType } from "@/types/tmdb";
import { collectionHref } from "@/lib/routes";
import { useT } from "@/i18n/LocaleProvider";

interface MovieCollectionProps {
  collection: MovieCollectionType;
}

export function MovieCollection({ collection }: MovieCollectionProps) {
  const t = useT();
  const href = collectionHref(createSlug(collection.name, collection.id));

  return (
    <div>
      <h2 className="section-title mb-5 sm:mb-6">
        {t("Part of a Collection", "Součást kolekce")}
      </h2>
      <Link
        href={href}
        prefetch={false}
        className="group relative block overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)] transition-colors duration-200 hover:border-line-strong"
      >
        {collection.backdrop_path ? (
          <div className="grain relative h-44 w-full sm:h-56">
            <Image
              src={tmdbApi.getImageUrl(collection.backdrop_path, "w1280")}
              alt={collection.name}
              fill
              className="object-cover object-[center_30%] transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/75 to-canvas/10" />
          </div>
        ) : (
          <div className="h-44 w-full bg-surface-2 sm:h-56" />
        )}
        <div className="absolute inset-0 flex items-center gap-5 px-5 sm:gap-6 sm:px-7">
          {collection.poster_path && (
            <div className="relative hidden aspect-2/3 w-16 shrink-0 overflow-hidden rounded-lg shadow-[0_16px_32px_-12px_rgb(0_0_0/0.9)] ring-1 ring-white/10 sm:block">
              {/* 64px wide, so w154 still covers a 2x screen. */}
              <Image
                src={tmdbApi.getImageUrl(collection.poster_path, "w154")}
                alt={collection.name}
                fill
                className="object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="eyebrow mb-2">{t("Collection", "Kolekce")}</p>
            <h3 className="heading-display line-clamp-2 text-3xl text-fg sm:text-4xl">
              {collection.name}
            </h3>
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-fg-muted transition-colors group-hover:text-accent">
              {t("View all films", "Zobrazit všechny filmy")}
              <ChevronRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </p>
          </div>
        </div>
      </Link>
    </div>
  );
}
