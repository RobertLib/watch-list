import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/i18n/Link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { MediaSection } from "@/components/MediaSection";
import { StructuredData } from "@/components/StructuredData";
import { pageMetadata } from "@/lib/page-metadata";
import {
  absoluteLocalizedUrl,
  genreHref,
  moodHref,
  streamingHref,
} from "@/lib/routes";
import { t, type Locale } from "@/i18n/locale";
import { formatCount } from "@/i18n/format";
import {
  findStreamingPlatform,
  isIndexableLanding,
  landingPlatforms,
  onPlatform,
  type StreamingPlatform,
} from "@/lib/streaming-landing";
import {
  getGenreSnapshot,
  getMoodSnapshot,
  getPlatformHubSnapshot,
} from "@/lib/build-time-tmdb";
import { platformNews } from "@/lib/platform-news-server";
import {
  NEWS_LIMIT,
  arrivalsByDay,
  formatDay,
  formatNewsWindow,
  isCappedNews,
  isIndexableNews,
  type PlatformNews,
} from "@/lib/platform-news";
import { genreSlug, genreTitle, genresFor } from "@/lib/genre-catalog";
import { localizeMood, moodsWithPlatforms } from "@/lib/moods";
import type { MediaItem, MediaType } from "@/types/tmdb";

/**
 * The streaming services' own pages, in both trees:
 *
 * - `/streaming` – the services this tree has, each with what it added lately;
 * - `/streaming/netflix` – "what to watch on Netflix": what it added, its most
 *   popular films and series, and Netflix by genre and by mood – the hub the
 *   genre and mood landings for one service hang from;
 * - `/streaming/netflix/new` – everything it added over the last thirty days,
 *   by day ("new on Netflix"), which is what people ask for by name, month by
 *   month – or, for a service that added more, the latest hundred, and the
 *   page then says so. One address that always covers the latest thirty days,
 *   titled with the months they fall in, rather than an archive of months
 *   that would all have to stay up.
 *
 * Each tree counts in its own region, as the landings do: the US for English,
 * Czechia for Czech, and the services are that tree's (`landingPlatforms`). The
 * arrivals come from the prebuild (`scripts/catalog-news.mjs`); TMDB has no
 * "added on" date, so the build compares each day's catalogue with the last.
 */

const NEWS_ON_HUB = 10;

/** Where the tree's catalogues are counted: "in the US", „v Česku“. */
function inRegion(locale: Locale): string {
  return t(locale, "in the US", "v Česku");
}

function resolve(platformSlug: string, locale: Locale): StreamingPlatform {
  const platform = findStreamingPlatform(platformSlug, locale);
  if (!platform) notFound();
  return platform;
}

function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "cs" : "en";
}

export function streamingPlatformParams(locale: Locale = "en"): { platform: string }[] {
  return landingPlatforms(locale).map((platform) => ({ platform: platform.slug }));
}

function hubTitle(platform: StreamingPlatform, locale: Locale): string {
  return t(
    locale,
    `What to Watch on ${platform.name}`,
    `Co sledovat ${onPlatform(platform, "cs")}`,
  );
}

function newsHeading(platform: StreamingPlatform, locale: Locale): string {
  return t(locale, `New on ${platform.name}`, `Novinky ${onPlatform(platform, "cs")}`);
}

/** Today in UTC, for a build that tracked nothing and so has no date of its own. */
function buildDay(): string {
  return new Date().toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ index */

export function streamingIndexMetadata(locale: Locale = "en"): Metadata {
  return pageMetadata({
    title: t(locale, "Streaming Services: What's on Each", "Streamovací služby: co kde sledovat"),
    // "Lately" rather than "this month": the arrivals are a rolling thirty
    // days, which on the 2nd of a month are nearly all the month before's.
    description: t(
      locale,
      "Netflix, Disney+, Prime Video, HBO Max and more: what each one added lately and what is popular on it in the US right now.",
      "Netflix, Disney+, Prime Video, HBO Max, Oneplay a další: co na které službě v poslední době přibylo a co je na ní v Česku právě populární.",
    ),
    path: streamingHref(),
    locale,
  });
}

export function StreamingIndexPage({ locale = "en" }: { locale?: Locale }) {
  const platforms = landingPlatforms(locale);
  const title = t(locale, "Streaming services", "Streamovací služby");
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale={locale}
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            { name: title, url: absoluteLocalizedUrl(streamingHref(), locale) },
          ],
        }}
      />
      <div className="max-w-3xl">
        <p className="eyebrow mb-3">{title}</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-7xl">
          {t(locale, "What's on each service?", "Co kde běží?")}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            "What each service added over the last thirty days, checked every day, and what is popular on it in the US right now.",
            "Co na které službě za posledních třicet dní přibylo, kontrolované každý den, a co je na ní v Česku právě populární.",
          )}
        </p>
      </div>

      <ul className="mt-12 grid gap-3 sm:mt-16 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {platforms.map((platform) => {
          const news = platformNews(platform.slug, locale);
          return (
            <li key={platform.slug} className="panel flex h-full flex-col p-5 sm:p-6">
              <Link
                href={streamingHref(platform.slug)}
                prefetch={false}
                className="group flex items-start justify-between gap-3"
              >
                <h2 className="font-display text-[1.625rem] leading-[1.1] tracking-[-0.01em] text-fg transition-colors group-hover:text-accent">
                  {platform.name}
                </h2>
                <ArrowUpRight
                  className="mt-1 size-4 shrink-0 text-accent opacity-60 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
              <p className="mt-1.5 text-sm font-medium text-fg-muted">
                {hubTitle(platform, locale)}
              </p>
              <Link
                href={streamingHref(platform.slug, "new")}
                prefetch={false}
                className="mt-4 inline-flex items-center gap-1.5 self-start text-sm font-medium text-accent hover:underline"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {isCappedNews(news)
                  ? t(locale, `The latest ${NEWS_LIMIT} new titles`, `Posledních ${NEWS_LIMIT} novinek`)
                  : news && news.items.length > 0
                  ? t(
                      locale,
                      `${formatCount(news.items.length, locale, { en: ["new title", "new titles"], cs: ["novinka", "novinky", "novinek"] })} in 30 days`,
                      `${formatCount(news.items.length, locale, { en: ["new title", "new titles"], cs: ["novinka", "novinky", "novinek"] })} za 30 dní`,
                    )
                  : newsHeading(platform, locale)}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------- hub */

export async function streamingHubMetadata(
  platformSlug: string,
  locale: Locale = "en",
): Promise<Metadata> {
  const platform = resolve(platformSlug, locale);
  const other = otherLocale(locale);
  const [snapshot, otherSnapshot] = await Promise.all([
    getPlatformHubSnapshot(platform.slug, locale),
    // The other tree's hub for the same service, counted in its own region –
    // none at all for a service only one tree has.
    getPlatformHubSnapshot(platform.slug, other),
  ]);
  return pageMetadata({
    title: hubTitle(platform, locale),
    description: t(
      locale,
      `The most popular films and series on ${platform.name} in the US right now, what it added lately, and ${platform.name} by genre and by mood.`,
      `Nejpopulárnější filmy a seriály ${onPlatform(platform, "cs")} v Česku, co v poslední době přibylo a ${platform.name} podle žánru a nálady.`,
    ),
    path: streamingHref(platform.slug),
    locale,
    languages: isIndexableLanding(otherSnapshot?.totalResults) ? undefined : { [other]: null },
    noindex: !isIndexableLanding(snapshot?.totalResults),
  });
}

/** The genre landings for this service with enough titles to be indexed. */
async function indexableGenreLinks(platform: StreamingPlatform, locale: Locale) {
  const mediaTypes: MediaType[] = ["movie", "tv"];
  const links = await Promise.all(
    mediaTypes.flatMap((mediaType) =>
      genresFor(mediaType).map(async (genre) => {
        const snapshot = await getGenreSnapshot(mediaType, genre.id, platform.slug, locale);
        return isIndexableLanding(snapshot?.totalResults)
          ? {
              href: genreHref(mediaType, genreSlug(genre), { provider: platform.slug }),
              label: genreTitle(genre, mediaType, locale),
            }
          : null;
      }),
    ),
  );
  return links.filter((link) => link !== null);
}

/** The mood landings for this service with enough titles to be indexed. */
async function indexableMoodLinks(platform: StreamingPlatform, locale: Locale) {
  const links = await Promise.all(
    moodsWithPlatforms().map(async (mood) => {
      const snapshot = await getMoodSnapshot(mood.slug, platform.slug, locale);
      return isIndexableLanding(snapshot?.totalResults)
        ? {
            href: moodHref(mood.slug, 1, platform.slug),
            label: localizeMood(mood, locale).title,
          }
        : null;
    }),
  );
  return links.filter((link) => link !== null);
}

function titleLists(name: string, url: string, items: MediaItem[], locale: Locale) {
  const mediaTypes: MediaType[] = ["movie", "tv"];
  return mediaTypes.map((mediaType) => {
    const titles = items.filter((item) => item.media_type === mediaType);
    if (titles.length === 0) return null;
    return (
      <StructuredData
        key={mediaType}
        type="TitleList"
        locale={locale}
        data={{
          name,
          url,
          titles: titles.map((item) => ({ id: item.id, title: item.title, mediaType })),
        }}
      />
    );
  });
}

function ChipList({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} prefetch={false} className="chip h-10 px-4">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function OtherServices({
  platform,
  locale,
  page,
}: {
  platform: StreamingPlatform;
  locale: Locale;
  page?: "new";
}) {
  return (
    <section className="mt-12 sm:mt-14">
      <h2 className="section-title mb-5 sm:mb-6">
        {page
          ? t(locale, "New on other services", "Novinky na jiných službách")
          : t(locale, "Other services", "Další služby")}
      </h2>
      <ChipList
        links={landingPlatforms(locale)
          .filter((other) => other.slug !== platform.slug)
          .map((other) => ({ href: streamingHref(other.slug, page), label: other.name }))}
      />
    </section>
  );
}

export async function StreamingHubPage({
  platformSlug,
  locale = "en",
}: {
  platformSlug: string;
  locale?: Locale;
}) {
  const platform = resolve(platformSlug, locale);
  const [snapshot, genreLinks, moodLinks] = await Promise.all([
    getPlatformHubSnapshot(platform.slug, locale),
    indexableGenreLinks(platform, locale),
    indexableMoodLinks(platform, locale),
  ]);
  const news = platformNews(platform.slug, locale);
  const title = hubTitle(platform, locale);
  const url = absoluteLocalizedUrl(streamingHref(platform.slug), locale);
  const latest = news?.items.slice(0, NEWS_ON_HUB) ?? [];

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale={locale}
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            {
              name: t(locale, "Streaming services", "Streamovací služby"),
              url: absoluteLocalizedUrl(streamingHref(), locale),
            },
            { name: platform.name, url },
          ],
        }}
      />
      {snapshot && titleLists(title, url, [...snapshot.movies, ...snapshot.shows], locale)}

      <div className="max-w-3xl">
        <Link
          href={streamingHref()}
          prefetch={false}
          className="eyebrow mb-3 inline-flex items-center gap-1.5 hover:text-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {t(locale, "Streaming services", "Streamovací služby")}
        </Link>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            `What ${platform.name} added lately, its most popular films and series in the US right now, and ${platform.name} by genre and by mood.`,
            `Co ${onPlatform(platform, "cs")} v poslední době přibylo, nejpopulárnější filmy a seriály, které tam teď v Česku běží, a ${platform.name} podle žánru a nálady.`,
          )}
        </p>
      </div>

      <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-16">
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
            <h2 className="section-title">{newsHeading(platform, locale)}</h2>
            <Link
              href={streamingHref(platform.slug, "new")}
              prefetch={false}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              {isCappedNews(news)
                ? t(locale, `The latest ${NEWS_LIMIT}`, `Posledních ${NEWS_LIMIT}`)
                : news && news.items.length > latest.length
                ? t(
                    locale,
                    `All ${news.items.length} from the last 30 days`,
                    `Všech ${news.items.length} za posledních 30 dní`,
                  )
                : t(locale, "By day", "Po dnech")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {latest.length > 0 ? (
            <MediaSection title="" items={latest} />
          ) : (
            <NothingNewYet platform={platform} news={news} locale={locale} />
          )}
        </section>

        {snapshot && (
          <>
            <MediaSection
              title={t(
                locale,
                `Popular films on ${platform.name}`,
                `Populární filmy ${onPlatform(platform, "cs")}`,
              )}
              items={snapshot.movies}
              showViewToggle
            />
            <MediaSection
              title={t(
                locale,
                `Popular series on ${platform.name}`,
                `Populární seriály ${onPlatform(platform, "cs")}`,
              )}
              items={snapshot.shows}
            />
          </>
        )}
      </div>

      {genreLinks.length > 0 && (
        <section className="mt-16 border-t border-line pt-12 sm:mt-20 sm:pt-14">
          <h2 className="section-title mb-5 sm:mb-6">
            {t(locale, `${platform.name} by genre`, `${platform.name} podle žánru`)}
          </h2>
          <ChipList links={genreLinks} />
        </section>
      )}

      {moodLinks.length > 0 && (
        <section className="mt-12 sm:mt-14">
          <h2 className="section-title mb-5 sm:mb-6">
            {t(locale, `${platform.name} by mood`, `${platform.name} podle nálady`)}
          </h2>
          <ChipList links={moodLinks} />
        </section>
      )}

      <OtherServices platform={platform} locale={locale} />
    </div>
  );
}

/* ------------------------------------------------------------ new arrivals */

function NothingNewYet({
  platform,
  news,
  locale,
}: {
  platform: StreamingPlatform;
  news: PlatformNews | null;
  locale: Locale;
}) {
  const started = news && news.since === news.updated;
  return (
    <p className="panel p-5 leading-relaxed text-fg-muted sm:p-6">
      {!news
        ? t(
            locale,
            `What ${platform.name} adds shows up here once the site has checked its catalogue two days running.`,
            `Co ${onPlatform(platform, "cs")} přibude, tu uvidíte, jakmile web zkontroluje nabídku dva dny po sobě.`,
          )
        : started
          ? t(
              locale,
              `We started checking ${platform.name}'s catalogue on ${formatDay(news.since, locale, true)}. What it adds from now on shows up here from the next day.`,
              `Co je ${onPlatform(platform, "cs")}, kontrolujeme od ${formatDay(news.since, locale, true)}. Co od teď přibude, tu uvidíte hned další den.`,
            )
          : t(
              locale,
              `Nothing new on ${platform.name} ${inRegion(locale)} in the last 30 days.`,
              `${onPlatform(platform, "cs").replace(/^na/, "Na")} ${inRegion(locale)} za posledních 30 dní nic nového nepřibylo.`,
            )}
    </p>
  );
}

export function streamingNewsMetadata(
  platformSlug: string,
  locale: Locale = "en",
): Metadata {
  const platform = resolve(platformSlug, locale);
  const news = platformNews(platform.slug, locale);
  const other = otherLocale(locale);
  const otherNews = findStreamingPlatform(platform.slug, other)
    ? platformNews(platform.slug, other)
    : null;
  const period = formatNewsWindow(news, locale, buildDay());
  return pageMetadata({
    title: t(
      locale,
      `New on ${platform.name} – ${period}`,
      `Novinky ${onPlatform(platform, "cs")} – ${period}`,
    ),
    description: isCappedNews(news)
      ? t(
          locale,
          `The latest ${NEWS_LIMIT} films and series ${platform.name} added in the US, newest first and checked daily. Save any of them to a free watchlist.`,
          `Posledních ${NEWS_LIMIT} filmů a seriálů, které ${onPlatform(platform, "cs")} v Česku přibyly, od nejnovějších a kontrolované denně.`,
        )
      : t(
          locale,
          `Every film and series ${platform.name} added in the US over the last 30 days, newest first and checked daily. Save any of them to a free watchlist.`,
          `Všechny filmy a seriály, které ${onPlatform(platform, "cs")} v Česku přibyly za posledních 30 dní, od nejnovějších a kontrolované denně.`,
        ),
    path: streamingHref(platform.slug, "new"),
    locale,
    languages: isIndexableNews(otherNews) ? undefined : { [other]: null },
    // Empty the first days, and thin on a quiet service: indexed only once it
    // lists as many titles as a landing must.
    noindex: !isIndexableNews(news),
  });
}

export function StreamingNewsPage({
  platformSlug,
  locale = "en",
}: {
  platformSlug: string;
  locale?: Locale;
}) {
  const platform = resolve(platformSlug, locale);
  const news = platformNews(platform.slug, locale);
  const heading = newsHeading(platform, locale);
  const url = absoluteLocalizedUrl(streamingHref(platform.slug, "new"), locale);
  const days = arrivalsByDay(news?.items ?? []);
  // The same words as the title (`streamingNewsMetadata`).
  const period = formatNewsWindow(news, locale, buildDay());

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale={locale}
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            {
              name: t(locale, "Streaming services", "Streamovací služby"),
              url: absoluteLocalizedUrl(streamingHref(), locale),
            },
            {
              name: platform.name,
              url: absoluteLocalizedUrl(streamingHref(platform.slug), locale),
            },
            { name: heading, url },
          ],
        }}
      />
      {news && titleLists(`${heading} – ${period}`, url, news.items, locale)}

      <div className="max-w-3xl">
        <Link
          href={streamingHref(platform.slug)}
          prefetch={false}
          className="eyebrow mb-3 inline-flex items-center gap-1.5 hover:text-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {hubTitle(platform, locale)}
        </Link>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">{heading}</h1>
        <p className="mt-3 font-display text-2xl text-fg-muted first-letter:uppercase">{period}</p>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {isCappedNews(news)
            ? t(
                locale,
                `The latest ${NEWS_LIMIT} films and series ${platform.name} added ${inRegion(locale)}, newest first.`,
                `Posledních ${NEWS_LIMIT} filmů a seriálů, které ${onPlatform(platform, "cs")} ${inRegion(locale)} přibyly, od nejnovějších.`,
              )
            : t(
                locale,
                `Films and series ${platform.name} added ${inRegion(locale)} over the last 30 days, newest first.`,
                `Filmy a seriály, které ${onPlatform(platform, "cs")} ${inRegion(locale)} přibyly za posledních 30 dní, od nejnovějších.`,
              )}
          {news &&
            ` ${t(
              locale,
              `Checked every day, last on ${formatDay(news.updated, locale, true)}.`,
              `Kontrolujeme každý den, naposledy ${formatDay(news.updated, locale, true)}.`,
            )}`}
        </p>
      </div>

      <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-16">
        {days.length > 0 ? (
          days.map(({ day, items }, index) => (
            <MediaSection
              key={day}
              title={formatDay(day, locale)}
              items={items}
              showViewToggle={index === 0}
            />
          ))
        ) : (
          <NothingNewYet platform={platform} news={news} locale={locale} />
        )}
      </div>

      <p className="mt-12 max-w-2xl text-sm leading-relaxed text-fg-subtle">
        {t(
          locale,
          "From TMDB's streaming data, which comes from JustWatch. A title a service drops for a day or two and brings back is not counted as new.",
          "Podle údajů o streamování z TMDB, které pocházejí z JustWatch. Titul, který služba na den či dva stáhne a pak vrátí, za novinku nepočítáme.",
        )}
      </p>

      <OtherServices platform={platform} locale={locale} page="new" />
    </div>
  );
}
