"use client";

import { useState } from "react";
import { UserX } from "lucide-react";
import type { Person } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { pick, type Localized } from "@/i18n/locale";
import { formatCount } from "@/i18n/format";
import { PersonCard } from "@/components/PersonGrid";

interface PeopleContentProps {
  people: Person[];
}

type FilterKey = "all" | "movies" | "tv" | "both";

const FILTERS: { key: FilterKey; label: Localized }[] = [
  { key: "all", label: { en: "All", cs: "Vše" } },
  { key: "movies", label: { en: "Movies", cs: "Filmy" } },
  { key: "tv", label: { en: "TV Shows", cs: "Seriály" } },
  { key: "both", label: { en: "Movies & TV", cs: "Filmy i seriály" } },
];

function getMediaMix(person: Person): FilterKey {
  const hasMovie = person.known_for.some(
    (item) => "media_type" in item && item.media_type === "movie",
  );
  const hasTV = person.known_for.some(
    (item) => "media_type" in item && item.media_type === "tv",
  );
  if (hasMovie && hasTV) return "both";
  if (hasMovie) return "movies";
  if (hasTV) return "tv";
  return "movies"; // fallback
}

export function PeopleContent({ people }: PeopleContentProps) {
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const locale = useLocale();
  const t = useT();

  const filtered =
    activeFilter === "all"
      ? people
      : activeFilter === "both"
        ? people.filter((p) => getMediaMix(p) === "both")
        : people.filter(
            (p) => getMediaMix(p) === activeFilter || getMediaMix(p) === "both",
          );

  return (
    <>
      {/* These filter one grid rather than switching between tab panels. */}
      <div
        className="mb-8 flex flex-wrap items-center gap-2 sm:mb-10"
        role="group"
        aria-label={t("Filter by media type", "Filtrovat podle typu")}
      >
        {FILTERS.map((f) => {
          const count =
            f.key === "all"
              ? people.length
              : f.key === "both"
                ? people.filter((p) => getMediaMix(p) === "both").length
                : people.filter(
                    (p) =>
                      getMediaMix(p) === f.key || getMediaMix(p) === "both",
                  ).length;
          if (f.key !== "all" && count === 0) return null;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={activeFilter === f.key}
              onClick={() => setActiveFilter(f.key)}
              className="chip h-10 px-4"
            >
              {pick(locale, f.label)}{" "}
              <span className="tabular text-xs opacity-60">{count}</span>
            </button>
          );
        })}
        <span
          className="tabular ml-auto self-center text-sm text-fg-subtle"
          aria-live="polite"
        >
          {formatCount(filtered.length, locale, {
            en: ["person", "people"],
            cs: ["osobnost", "osobnosti", "osobností"],
          })}
        </span>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {filtered.map((person, index) => {
          const knownForTitles = person.known_for
            .map((item) =>
              "title" in item
                ? (item as { title: string }).title
                : "name" in item
                  ? (item as { name: string }).name
                  : "",
            )
            .filter(Boolean)
            .slice(0, 2);

          return (
            <PersonCard
              key={person.id}
              person={person}
              // A card is roughly 140–235px wide across the breakpoints,
              // so a 2x screen wants up to ~470px: h632 (421×632) is the
              // profile size that comes closest, short of the full-size
              // original. The w500 asked for before is 40% more pixels per
              // card, and the first twelve cards load eagerly.
              imageSize="h632"
              loading={index < 12 ? "eager" : "lazy"}
              details={
                knownForTitles.length > 0
                  ? knownForTitles.join(" · ")
                  : undefined
              }
            />
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="flex flex-col items-center py-20 text-center">
          <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
            <UserX className="size-6" aria-hidden="true" />
          </div>
          <p className="max-w-sm text-fg-muted">
            {t("No results for this category.", "V této kategorii nikdo není.")}
          </p>
        </div>
      )}
    </>
  );
}
