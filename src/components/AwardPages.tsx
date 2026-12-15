import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "@/i18n/Link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { AwardNominees, AwardWinners } from "@/components/AwardList";
import { pageMetadata } from "@/lib/page-metadata";
import { fitTitle } from "@/lib/page-title";
import { absoluteLocalizedUrl, awardHref } from "@/lib/routes";
import { t, type Locale } from "@/i18n/locale";
import { formatCount, type PluralForms } from "@/i18n/format";
import { AWARDS, awardsFor, findAward, type Award } from "@/lib/awards";
import { getAwardSnapshot } from "@/lib/build-time-tmdb";
import { streamingShare, titleKey, type AwardPageData } from "@/lib/award-page";
import { getImageUrl, getImageUrlOrNull } from "@/lib/tmdb-image";
import type { MediaType } from "@/types/tmdb";

/**
 * The awards, in both trees:
 *
 * - `/awards` – the five, each with its latest winner;
 * - `/awards/oscar-best-picture` – every winner of one, newest first, and the
 *   latest year's nominees, each with where it streams in the tree's region:
 *   "which Best Picture winners are on Netflix" is the question these answer.
 *
 * The lists are `awards.ts`; the titles, and where they stream, are read at
 * build time (`getAwardSnapshot`), so a winner that moves to another service
 * moves on the page with the next daily build.
 */

const WINNERS: PluralForms = {
  en: ["winner", "winners"],
  cs: ["vítěz", "vítězové", "vítězů"],
};

function resolve(slug: string): Award {
  const award = findAward(slug);
  if (!award) notFound();
  return award;
}

export function awardParams(): { slug: string }[] {
  return AWARDS.map((award) => ({ slug: award.slug }));
}

function firstYear(award: Award): number {
  return Math.min(...award.winners.map((winner) => winner.year));
}

function inRegion(locale: Locale): string {
  return t(locale, "in the US", "v Česku");
}

/* ------------------------------------------------------------------ index */

const INDEX_TITLE = {
  en: "Award-Winning Movies & TV Shows",
  cs: "Oceněné filmy a seriály",
};

export function awardsIndexMetadata(locale: Locale = "en"): Metadata {
  return pageMetadata({
    title: t(locale, "Award Winners: Oscars, Emmys & Czech Lions", "Oscary, Emmy a Český lev: oceněné filmy a seriály"),
    description: t(
      locale,
      "Every winner of the Oscars for Best Picture and Best International Feature, the Emmys for the best drama and comedy series, and the Czech Lion – and where each streams in the US.",
      "Všichni vítězové Oscara za nejlepší film i za mezinárodní film, Českého lva a cen Emmy za nejlepší seriály – a kde je dnes v Česku streamovat.",
    ),
    path: awardHref(),
    locale,
  });
}

export async function AwardsIndexPage({ locale = "en" }: { locale?: Locale }) {
  const awards = awardsFor(locale);
  const pages = await Promise.all(awards.map((award) => getAwardSnapshot(award.slug, locale)));
  const title = t(locale, INDEX_TITLE.en, INDEX_TITLE.cs);

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale={locale}
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            { name: title, url: absoluteLocalizedUrl(awardHref(), locale) },
          ],
        }}
      />
      <div className="max-w-3xl">
        <p className="eyebrow mb-3">{t(locale, "Awards", "Ocenění")}</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-7xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            "Every winner of the awards people ask about by name, year by year, the latest nominees with them – and where each one streams in the US today.",
            "Všichni vítězové cen, na které se lidé ptají jménem, rok po roku, k tomu poslední nominace – a kde je dnes v Česku streamovat.",
          )}
        </p>
      </div>

      <ul className="mt-12 grid gap-3 sm:mt-16 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {awards.map((award, index) => {
          const page = pages[index];
          const latest = page?.winners[0];
          return (
            <li key={award.slug}>
              <Link
                href={awardHref(award.slug)}
                prefetch={false}
                className="panel group flex h-full gap-4 p-5 sm:p-6"
              >
                {latest?.title.posterPath && (
                  <span className="relative aspect-2/3 w-16 shrink-0 self-start overflow-hidden rounded-lg bg-surface-2 shadow-[var(--shadow-card)]">
                    <Image
                      src={getImageUrl(latest.title.posterPath, "w154")}
                      alt={`${t(locale, "Poster for", "Plakát:")} ${latest.title.title}`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-[1.5rem] leading-[1.1] tracking-[-0.01em] text-fg transition-colors group-hover:text-accent">
                      {award.name[locale]}
                    </h2>
                    <ArrowUpRight
                      className="mt-1 size-4 shrink-0 text-accent opacity-60 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                  {latest && (
                    <p className="mt-2 text-sm text-fg-muted">
                      {latest.year}: <span className="font-medium text-fg">{latest.title.title}</span>
                    </p>
                  )}
                  <p className="mt-1 text-sm text-fg-subtle">
                    {t(
                      locale,
                      `${formatCount(award.winners.length, locale, WINNERS)} since ${firstYear(award)}`,
                      `${formatCount(award.winners.length, locale, WINNERS)} od roku ${firstYear(award)}`,
                    )}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ award */

function pageTitle(award: Award, locale: Locale): string {
  const heading = award.title[locale];
  return fitTitle(
    t(locale, `${heading} & Where to Stream Them`, `${heading} a kde je sledovat`),
    t(locale, `${heading} & Where to Stream`, `${heading}: kde sledovat`),
    heading,
  );
}

function description(award: Award, page: AwardPageData | null, locale: Locale): string {
  const latest = page?.winners[0];
  const first = firstYear(award);
  const last = latest?.year ?? first;
  const latestName = latest ? latest.title.title : null;
  return t(
    locale,
    `Every winner of the ${award.name.en} from ${first} to ${last}${latestName ? `, ${latestName} the latest,` : ""} and where each one streams in the US today.`,
    `${award.name.cs}: všichni vítězové od roku ${first} do roku ${last}${latestName ? ` (naposledy ${latestName})` : ""} a kde je dnes v Česku sledovat.`,
  );
}

export async function awardPageMetadata(slug: string, locale: Locale = "en"): Promise<Metadata> {
  const award = resolve(slug);
  const page = await getAwardSnapshot(slug, locale);
  const poster = getImageUrlOrNull(page?.winners[0]?.title.posterPath ?? null, "w500");
  return pageMetadata({
    title: pageTitle(award, locale),
    description: description(award, page, locale),
    path: awardHref(slug),
    locale,
    // A build without TMDB access has no list to show.
    noindex: !page || page.winners.length === 0,
    image: poster
      ? { url: poster, width: 500, height: 750, alt: page?.winners[0]?.title.title ?? award.name[locale] }
      : undefined,
  });
}

/** Each kind's titles once, for the list's structured data. */
function titleLists(award: Award, page: AwardPageData, url: string, locale: Locale) {
  const mediaTypes: MediaType[] = ["movie", "tv"];
  return mediaTypes.map((mediaType) => {
    const seen = new Set<string>();
    const titles = page.winners
      .map((row) => row.title)
      .filter((title) => title.mediaType === mediaType)
      .filter((title) => {
        const key = titleKey(title.mediaType, title.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    if (titles.length === 0) return null;
    return (
      <StructuredData
        key={mediaType}
        type="TitleList"
        locale={locale}
        data={{
          name: award.title[locale],
          url,
          titles: titles.map((title) => ({ id: title.id, title: title.title, mediaType })),
        }}
      />
    );
  });
}

export async function AwardPage({ slug, locale = "en" }: { slug: string; locale?: Locale }) {
  const award = resolve(slug);
  const page = await getAwardSnapshot(slug, locale);
  const url = absoluteLocalizedUrl(awardHref(slug), locale);
  const indexTitle = t(locale, INDEX_TITLE.en, INDEX_TITLE.cs);
  const share = page ? streamingShare(page) : null;
  const first = firstYear(award);
  const last = page?.winners[0]?.year ?? first;

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale={locale}
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            { name: indexTitle, url: absoluteLocalizedUrl(awardHref(), locale) },
            { name: award.name[locale], url },
          ],
        }}
      />
      {page && titleLists(award, page, url, locale)}

      <div className="max-w-3xl">
        <Link
          href={awardHref()}
          prefetch={false}
          className="eyebrow mb-3 inline-flex items-center gap-1.5 hover:text-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {t(locale, "Awards", "Ocenění")}
        </Link>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">{award.title[locale]}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            `Every winner of the ${award.name.en}, ${first} to ${last}, newest first – and where each one streams ${inRegion(locale)} today.`,
            `${award.name.cs}: všichni vítězové od roku ${first} do roku ${last}, od nejnovějšího, a kde je dnes ${inRegion(locale)} sledovat.`,
          )}
          {share && share.total > 0 && (
            <>
              {" "}
              {t(
                locale,
                `${share.streaming} of the ${share.total} stream on a subscription service.`,
                `Na streamovacích službách je jich teď ${share.streaming} z ${share.total}.`,
              )}
            </>
          )}
        </p>
      </div>

      {!page ? (
        <p className="mt-12 max-w-2xl text-fg-muted">
          {t(
            locale,
            "This list is written when the site is built, and this build could not reach TMDB.",
            "Tento seznam vzniká při sestavení webu a toto sestavení se k TMDB nepřipojilo.",
          )}
        </p>
      ) : (
        <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-16">
          {page.nominees.length > 1 && (
            <section>
              <h2 className="section-title mb-2">
                {t(locale, `The ${page.nomineeYear} nominees`, `Nominace ${page.nomineeYear}`)}
              </h2>
              <AwardNominees rows={page.nominees} />
            </section>
          )}
          <section>
            <h2 className="section-title mb-5">{t(locale, "All winners", "Všichni vítězové")}</h2>
            <AwardWinners rows={page.winners} />
            <p className="mt-6 max-w-2xl text-sm leading-relaxed text-fg-subtle">
              {award.yearNote[locale]}
            </p>
          </section>
        </div>
      )}

      <section className="mt-16 border-t border-line pt-12 sm:mt-20 sm:pt-14">
        <h2 className="section-title mb-5 sm:mb-6">{t(locale, "Other awards", "Další ocenění")}</h2>
        <ul className="flex flex-wrap gap-2">
          {awardsFor(locale)
            .filter((other) => other.slug !== award.slug)
            .map((other) => (
              <li key={other.slug}>
                <Link href={awardHref(other.slug)} prefetch={false} className="chip h-10 px-4">
                  {other.name[locale]}
                </Link>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
