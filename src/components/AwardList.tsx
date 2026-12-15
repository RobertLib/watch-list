"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { StarIcon } from "@/components/icons";
import { WatchlistButton } from "@/components/WatchlistButton";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatRating } from "@/i18n/format";
import { mediaHref } from "@/lib/routes";
import { getImageUrl } from "@/lib/tmdb-image";
import { landingPlatforms } from "@/lib/streaming-landing";
import { titleKey, type AwardRow } from "@/lib/award-page";
import { cn } from "@/lib/utils";

/**
 * An award's rows: the year, the title, where it streams in the page's region,
 * and the button that saves it. A Client Component for the same reason as
 * `LikeTitlesList` – its payload is the rows as data rather than as a rendered
 * tree – and for the one thing on it that is interactive: the services above
 * the winners, which narrow them to what one service has.
 */

/** Names past this many are "+2": the row is one line on a phone. */
const SHOWN_SERVICES = 3;

function Availability({ row }: { row: AwardRow }) {
  const t = useT();
  const { streaming, paid } = row.title;
  if (streaming.length > 0) {
    const shown = streaming.slice(0, SHOWN_SERVICES).join(", ");
    const more = streaming.length > SHOWN_SERVICES ? ` +${streaming.length - SHOWN_SERVICES}` : "";
    return (
      <span className="text-fg">
        {t("Streaming on ", "Ke streamování: ")}
        {shown}
        {more}
      </span>
    );
  }
  return (
    <span>
      {paid
        ? t("Rent or buy only", "Jen k půjčení nebo koupi")
        : t("Not available in the US right now", "Teď v Česku není k dispozici")}
    </span>
  );
}

function Row({
  row,
  year,
  marked,
  eager,
}: {
  row: AwardRow;
  /** "show" in the winners' list; "repeat" for a year's second winner; absent among nominees. */
  year?: "show" | "repeat";
  /** Whether to say "Winner" – among the nominees. */
  marked: boolean;
  eager: boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const { title } = row;
  const href = mediaHref(title.mediaType, title.slug);

  return (
    <li className="flex items-start gap-3 py-4 sm:gap-5">
      {year && (
        <span
          aria-hidden={year === "repeat" || undefined}
          className={cn(
            "tabular w-11 shrink-0 pt-0.5 font-display text-xl leading-none text-fg-subtle sm:w-16 sm:text-3xl",
            year === "repeat" && "invisible",
          )}
        >
          {row.year}
        </span>
      )}
      <Link
        href={href}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="group/poster relative aspect-2/3 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-2 shadow-[var(--shadow-card)] sm:w-16"
      >
        {title.posterPath && (
          <Image
            src={getImageUrl(title.posterPath, "w154")}
            alt={`${t("Poster for", "Plakát:")} ${title.title}`}
            fill
            sizes="64px"
            className="object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover/poster:scale-[1.04]"
            loading={eager ? "eager" : "lazy"}
          />
        )}
        <span className="absolute inset-0 rounded-lg ring-1 ring-inset ring-white/[0.06]" />
      </Link>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold leading-snug text-fg sm:text-lg">
          <Link href={href} prefetch={false} className="rounded transition-colors hover:text-accent">
            {title.title}
          </Link>
          {title.year && (
            <>
              {" "}
              <span className="tabular font-normal text-fg-subtle">({title.year})</span>
            </>
          )}
          {marked && row.winner && (
            <>
              {" "}
              <span className="ml-1 inline-block -translate-y-px rounded-full bg-accent px-2 py-0.5 align-middle text-[0.6875rem] font-semibold uppercase tracking-wide text-accent-ink">
                {t("Winner", "Vítěz")}
              </span>
            </>
          )}
        </h3>
        <p className="mt-1 text-sm text-fg-muted">
          {title.voteAverage > 0 && (
            <>
              <span className="font-semibold text-fg">
                <StarIcon
                  className="mr-1 inline-block size-3.5 -translate-y-px fill-accent align-middle text-accent"
                  aria-hidden="true"
                />
                <span className="tabular">{formatRating(title.voteAverage, locale)}</span>
                <span className="sr-only">{t(" out of 10", " z 10")}</span>
              </span>
              {" · "}
            </>
          )}
          <Availability row={row} />
        </p>
      </div>
      <WatchlistButton
        variant="compact"
        className="size-9! shrink-0"
        item={{
          id: title.id,
          title: title.title,
          poster_path: title.posterPath,
          backdrop_path: null,
          overview: "",
          release_date: title.releaseDate,
          vote_average: title.voteAverage,
          vote_count: 0,
          genre_ids: [],
          media_type: title.mediaType,
        }}
      />
    </li>
  );
}

function Rows({ rows, marked = false }: { rows: AwardRow[]; marked?: boolean }) {
  return (
    <ol className="divide-y divide-line">
      {rows.map((row, index) => (
        <Row
          key={`${row.year}-${titleKey(row.title.mediaType, row.title.id)}`}
          row={row}
          year={marked ? undefined : index > 0 && rows[index - 1].year === row.year ? "repeat" : "show"}
          marked={marked}
          eager={index < 4}
        />
      ))}
    </ol>
  );
}

/** The latest year's field, its winner marked. */
export function AwardNominees({ rows }: { rows: AwardRow[] }) {
  return <Rows rows={rows} marked />;
}

/** Every winner, newest first, with the tree's services to narrow them by. */
export function AwardWinners({ rows }: { rows: AwardRow[] }) {
  const locale = useLocale();
  const t = useT();
  const [platform, setPlatform] = useState<string | null>(null);

  // Each title once: a series that won five times is one series on Netflix.
  const counts = new Map<string, Set<string>>();
  for (const row of rows) {
    for (const slug of row.title.platforms) {
      const titles = counts.get(slug) ?? new Set<string>();
      titles.add(titleKey(row.title.mediaType, row.title.id));
      counts.set(slug, titles);
    }
  }
  const platforms = landingPlatforms(locale).filter((candidate) => counts.has(candidate.slug));
  const shown = platform ? rows.filter((row) => row.title.platforms.includes(platform)) : rows;

  return (
    <>
      {platforms.length > 0 && (
        <div
          role="group"
          aria-label={t("Show only what streams on", "Zobrazit jen to, co je na službě")}
          className="mb-4 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={platform === null}
            onClick={() => setPlatform(null)}
            className={cn("chip h-9 px-3.5", platform === null && "chip-active")}
          >
            {t("All", "Vše")}
          </button>
          {platforms.map((candidate) => (
            <button
              key={candidate.slug}
              type="button"
              aria-pressed={platform === candidate.slug}
              onClick={() => setPlatform(platform === candidate.slug ? null : candidate.slug)}
              className={cn("chip h-9 px-3.5", platform === candidate.slug && "chip-active")}
            >
              {candidate.name}
              <span className="tabular ml-1.5 text-fg-subtle">{counts.get(candidate.slug)?.size}</span>
            </button>
          ))}
        </div>
      )}
      <Rows rows={shown} />
    </>
  );
}
