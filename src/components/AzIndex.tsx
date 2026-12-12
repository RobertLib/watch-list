import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import Link from "@/i18n/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StructuredData } from "@/components/StructuredData";
import { azGroups, nameFromSlug } from "@/lib/a-z";
import { pageMetadata } from "@/lib/page-metadata";
import { prerenderedTitles } from "@/lib/prerendered-titles-server";
import type { PrerenderedKind } from "@/lib/prerendered-titles";
import {
  AZ_KINDS,
  absoluteLocalizedUrl,
  azHref,
  prefixLocale,
} from "@/lib/routes";
import { formatCount, type PluralForms } from "@/i18n/format";
import { t, type Locale } from "@/i18n/locale";

/**
 * The A–Z index's pages (`@/lib/a-z` says why they exist). Server-only: each
 * reads the build's own list of prerendered pages, so it links exactly the
 * pages the build wrote, each at the path it wrote it under.
 */

const NOUNS: Record<PrerenderedKind, PluralForms> = {
  movie: { en: ["movie", "movies"], cs: ["film", "filmy", "filmů"] },
  tv: { en: ["TV show", "TV shows"], cs: ["seriál", "seriály", "seriálů"] },
  person: { en: ["person", "people"], cs: ["osobnost", "osobnosti", "osobností"] },
};

function listTitle(kind: PrerenderedKind, locale: Locale): string {
  switch (kind) {
    case "movie":
      return t(locale, "Movies A–Z", "Filmy od A do Z");
    case "tv":
      return t(locale, "TV Shows A–Z", "Seriály od A do Z");
    case "person":
      return t(locale, "People A–Z", "Osobnosti od A do Z");
  }
}

function listDescription(kind: PrerenderedKind, locale: Locale): string {
  switch (kind) {
    case "movie":
      return t(
        locale,
        "Every movie on WatchList, by title: where to stream it, who is in it and what to watch next.",
        "Všechny filmy na WatchListu podle názvu: kde je streamovat, kdo v nich hraje a co pustit potom.",
      );
    case "tv":
      return t(
        locale,
        "Every TV show on WatchList, by title: where to stream it, its seasons, its cast and what to watch next.",
        "Všechny seriály na WatchListu podle názvu: kde je streamovat, jejich řady, kdo v nich hraje a co pustit potom.",
      );
    case "person":
      return t(
        locale,
        "Every actor, director and writer on WatchList, by name, with what they are known for.",
        "Všichni herci, režiséři a scenáristé na WatchListu podle jména a čím jsou známí.",
      );
  }
}

const INDEX_TITLE = (locale: Locale) => t(locale, "A–Z Index", "Rejstřík od A do Z");

/** The kinds this tree lists, with what each lists. */
function kindsOf(locale: Locale) {
  return AZ_KINDS[locale].map((kind) => ({
    kind,
    titles: prerenderedTitles(kind, locale),
  }));
}

/**
 * Whether the page has anything to list – a build without TMDB access has
 * none, and an empty list is `noindex` – and whether the other tree has the
 * same page to name as its translation.
 */
function indexState(
  kinds: readonly PrerenderedKind[],
  locale: Locale,
): Pick<Parameters<typeof pageMetadata>[0], "noindex" | "languages"> {
  const other: Locale = locale === "en" ? "cs" : "en";
  const lists = (tree: Locale) =>
    kinds.some(
      (kind) =>
        AZ_KINDS[tree].includes(kind) && prerenderedTitles(kind, tree).length > 0,
    );
  return {
    ...(lists(locale) ? {} : { noindex: true }),
    ...(lists(other) ? {} : { languages: false }),
  };
}

export function azIndexMetadata(locale: Locale): Metadata {
  return pageMetadata({
    title: INDEX_TITLE(locale),
    description: t(
      locale,
      "Every movie, TV show and person on WatchList, listed by name.",
      "Všechny filmy a seriály na WatchListu, seřazené podle názvu.",
    ),
    path: azHref(),
    locale,
    ...indexState(AZ_KINDS[locale], locale),
  });
}

export function azListMetadata(kind: PrerenderedKind, locale: Locale): Metadata {
  return pageMetadata({
    title: listTitle(kind, locale),
    description: listDescription(kind, locale),
    path: azHref(kind),
    locale,
    ...indexState([kind], locale),
  });
}

function Breadcrumb({ items, locale }: { items: { name: string; path: string }[]; locale: Locale }) {
  return (
    <>
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: t(locale, "Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            ...items.map(({ name, path }) => ({
              name,
              url: absoluteLocalizedUrl(path, locale),
            })),
          ],
        }}
        locale={locale}
      />
      <Breadcrumbs items={items.map(({ name, path }) => ({ label: name, href: path }))} />
    </>
  );
}

/** `/a-z`: one card per list, each with how many it holds. */
export function AzIndexPage({ locale }: { locale: Locale }) {
  const kinds = kindsOf(locale).filter(({ titles }) => titles.length > 0);
  return (
    <div className="page-container pb-8 pt-8 sm:pt-10">
      <Breadcrumb items={[{ name: INDEX_TITLE(locale), path: azHref() }]} locale={locale} />

      <div className="mt-8 max-w-3xl">
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          {INDEX_TITLE(locale)}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            "Everything on WatchList with a page of its own, by name – for when you know what you are looking for, or want to see it all.",
            "Všechno, co má na WatchListu vlastní stránku, podle názvu – když víte, co hledáte, nebo to chcete vidět celé.",
          )}
        </p>
      </div>

      {kinds.length > 0 ? (
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {kinds.map(({ kind, titles }) => (
            <li key={kind}>
              <Link
                href={azHref(kind)}
                prefetch={false}
                className="group panel relative flex h-full flex-col p-5 transition-[translate,border-color,background-color] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-line-strong hover:bg-surface-2 sm:p-6"
              >
                <ArrowUpRight
                  className="absolute right-5 top-5 size-4 text-accent opacity-0 transition-opacity group-hover:opacity-100 sm:right-6 sm:top-6"
                  aria-hidden="true"
                />
                <h2 className="font-display text-[1.625rem] leading-[1.1] tracking-[-0.01em] text-fg">
                  {listTitle(kind, locale)}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-fg-muted transition-colors group-hover:text-accent">
                  {formatCount(titles.length, locale, NOUNS[kind])}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-fg-subtle">
                  {listDescription(kind, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty locale={locale} />
      )}
    </div>
  );
}

/**
 * `/a-z/movies` and its siblings: every entry, under a bar of the letters.
 *
 * The entries carry no classes of their own (`.az-list` styles them): there
 * are hundreds, and every byte of one is paid for hundreds of times, in the
 * HTML and again in the payload the client router reads.
 */
export function AzListPage({ kind, locale }: { kind: PrerenderedKind; locale: Locale }) {
  const groups = azGroups(
    prerenderedTitles(kind, locale).map(({ id, slug, name }) => ({
      id,
      name: name ?? nameFromSlug(slug, id),
      // Already in the tree, so the link leaves it as it is (`localizeHref`).
      href: prefixLocale(`/${kind}/${slug}`, locale),
    })),
    locale,
  );
  const count = groups.reduce((sum, group) => sum + group.entries.length, 0);

  return (
    <div className="page-container pb-8 pt-8 sm:pt-10">
      <Breadcrumb
        items={[
          { name: INDEX_TITLE(locale), path: azHref() },
          { name: listTitle(kind, locale), path: azHref(kind) },
        ]}
        locale={locale}
      />

      <div className="mt-8 max-w-3xl">
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          {listTitle(kind, locale)}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          {listDescription(kind, locale)}
          {count > 0 && (
            <>
              {" "}
              <span className="text-fg-subtle">
                ({formatCount(count, locale, NOUNS[kind])})
              </span>
            </>
          )}
        </p>
      </div>

      {groups.length > 0 ? (
        <>
          <nav
            aria-label={t(locale, "Letters", "Písmena")}
            className="mt-8 flex flex-wrap gap-1.5"
          >
            {groups.map(({ letter, anchor }) => (
              <a
                key={anchor}
                href={`#${anchor}`}
                className="grid h-9 min-w-9 place-items-center rounded-lg bg-white/[0.06] px-2 text-sm font-medium text-fg-muted ring-1 ring-line transition-colors ring-inset hover:bg-white/10 hover:text-fg"
              >
                {letter}
              </a>
            ))}
          </nav>

          <div className="mt-10 space-y-10">
            {groups.map(({ letter, anchor, entries }) => (
              <section key={anchor} aria-labelledby={anchor}>
                <h2 id={anchor} className="section-title mb-4 scroll-mt-28">
                  {letter}
                </h2>
                <ul className="az-list">
                  {entries.map(({ id, name, href }) => (
                    <li key={id}>
                      <Link href={href} prefetch={false}>
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      ) : (
        <Empty locale={locale} />
      )}
    </div>
  );
}

function Empty({ locale }: { locale: Locale }) {
  return (
    <p className="mt-10 text-fg-muted">
      {t(locale, "Nothing to list yet.", "Zatím tu nic není.")}
    </p>
  );
}
