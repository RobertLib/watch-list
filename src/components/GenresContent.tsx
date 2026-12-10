import Link from "@/i18n/Link";
import {
  ArrowUpRight,
  Camera,
  Compass,
  Crosshair,
  Drama,
  Fingerprint,
  Film,
  Ghost,
  Heart,
  Landmark,
  Laugh,
  MessageCircleHeart,
  Mic,
  Music,
  Newspaper,
  Palette,
  Rocket,
  Scroll,
  Search,
  Sunset,
  Swords,
  ToyBrick,
  Tv,
  Users,
  Video,
  WandSparkles,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Genre, MediaType } from "@/types/tmdb";
import { genreHref } from "@/lib/routes";
import {
  MOVIE_GENRES,
  TV_GENRES,
  genreName,
  genreSlug,
} from "@/lib/genre-catalog";
import { t, type Locale } from "@/i18n/locale";

/**
 * A pictogram per TMDB genre id, so a grid of nineteen names has something
 * for the eye to find before it reads. Films and series share the ids they
 * have in common; anything TMDB adds later falls back to a film strip.
 */
const GENRE_ICONS: Record<number, LucideIcon> = {
  28: Zap, // Action
  12: Compass, // Adventure
  16: Palette, // Animation
  35: Laugh, // Comedy
  80: Fingerprint, // Crime
  99: Camera, // Documentary
  18: Drama, // Drama
  10751: Users, // Family
  14: WandSparkles, // Fantasy
  36: Scroll, // History
  27: Ghost, // Horror
  10402: Music, // Music
  9648: Search, // Mystery
  10749: Heart, // Romance
  878: Rocket, // Science Fiction
  10770: Tv, // TV Movie
  53: Crosshair, // Thriller
  10752: Swords, // War
  37: Sunset, // Western
  10759: Zap, // Action & Adventure
  10762: ToyBrick, // Kids
  10763: Newspaper, // News
  10764: Video, // Reality
  10765: Rocket, // Sci-Fi & Fantasy
  10766: MessageCircleHeart, // Soap
  10767: Mic, // Talk
  10768: Landmark, // War & Politics
};

/** A genre's pictogram – decoration beside its name, hidden from the tree. */
export function GenreIcon({
  genreId,
  className,
}: {
  genreId: number;
  className?: string;
}) {
  const Icon = GENRE_ICONS[genreId] ?? Film;
  return <Icon className={className} aria-hidden="true" />;
}

function GenreCard({
  genre,
  type,
  locale,
}: {
  genre: Genre;
  type: MediaType;
  locale: Locale;
}) {
  return (
    <Link
      href={genreHref(type, genreSlug(genre))}
      prefetch={false}
      className="group panel relative flex h-full min-h-36 flex-col overflow-hidden p-4 transition-[translate,border-color,background-color,box-shadow] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-line-strong hover:bg-surface-2 hover:shadow-[var(--shadow-card)] sm:min-h-40 sm:p-5"
    >
      {/* A faint marigold light from the corner, on hover only. */}
      <span
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_100%_0%,var(--color-accent-soft),transparent_65%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        aria-hidden="true"
      />
      <span
        className="relative grid size-10 place-items-center rounded-xl bg-white/[0.06] text-fg-muted ring-1 ring-inset ring-line transition-colors duration-300 group-hover:bg-accent-soft group-hover:text-accent group-hover:ring-accent/30"
        aria-hidden="true"
      >
        <GenreIcon genreId={genre.id} className="size-5" />
      </span>
      <ArrowUpRight
        className="absolute right-4 top-4 size-4 -translate-x-1 translate-y-1 text-accent opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 sm:right-5 sm:top-5"
        aria-hidden="true"
      />

      <div className="relative mt-auto pt-6">
        <h3 className="hyphens-auto break-words font-display text-[1.375rem] leading-[1.1] tracking-[-0.01em] text-fg sm:text-2xl">
          {genreName(genre, locale)}
        </h3>
        <p className="mt-1.5 text-xs font-medium text-fg-subtle">
          {type === "movie"
            ? t(locale, "Movies", "Filmy")
            : t(locale, "TV Shows", "Seriály")}
        </p>
      </div>
    </Link>
  );
}

function GenresSection({
  title,
  genres,
  type,
  locale,
}: {
  title: string;
  genres: readonly Genre[];
  type: MediaType;
  locale: Locale;
}) {
  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {genres.map((genre) => (
          <GenreCard
            key={`${type}-${genre.id}`}
            genre={genre}
            type={type}
            locale={locale}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * Every genre TMDB knows, in two grids.
 *
 * From `genre-catalog.ts` rather than from TMDB: every genre page is a path the
 * build emits from that same list, so it is exactly the set of links that
 * resolve – and being in the code is what puts all of them in the prerendered
 * HTML of `/genres`, the page a crawler finds them through.
 *
 * A Server Component, so the page says which language it is in: `locale`.
 */
export function GenresContent({ locale = "en" }: { locale?: Locale }) {
  return (
    <div className="space-y-16 sm:space-y-20">
      <GenresSection
        title={t(locale, "Movie Genres", "Filmové žánry")}
        genres={MOVIE_GENRES}
        type="movie"
        locale={locale}
      />
      <GenresSection
        title={t(locale, "TV Show Genres", "Seriálové žánry")}
        genres={TV_GENRES}
        type="tv"
        locale={locale}
      />
    </div>
  );
}
