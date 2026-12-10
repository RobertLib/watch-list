"use client";

import Image from "next/image";
import Link from "@/i18n/Link";
import { User } from "lucide-react";
import { cn, createSlug } from "@/lib/utils";
import { isPlainPrimaryClick } from "@/lib/plain-click";
import { getImageUrl, type ImageSize } from "@/lib/tmdb-image";
import type { Person } from "@/types/tmdb";
import { personHref } from "@/lib/routes";
import { useLocale } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/locale";

/**
 * TMDB's `known_for_department`, which it sends in English whatever language
 * was asked for. Its own fixed list; anything else is shown as it came.
 */
const CZECH_DEPARTMENTS: Record<string, string> = {
  Acting: "Herectví",
  Directing: "Režie",
  Writing: "Scénář",
  Production: "Produkce",
  Sound: "Zvuk",
  Camera: "Kamera",
  Editing: "Střih",
  Art: "Výprava",
  Crew: "Štáb",
  "Visual Effects": "Vizuální efekty",
  "Costume & Make-Up": "Kostýmy a masky",
  Lighting: "Osvětlení",
  Creator: "Tvorba",
};

/** A person's department in the page's language: "Acting", „Herectví“. */
export function departmentName(department: string, locale: Locale): string {
  return locale === "cs"
    ? (CZECH_DEPARTMENTS[department] ?? department)
    : department;
}

/** "Tom Hanks" → "TH": the first letter of the first and the last name. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words.length > 0 ? Array.from(words[0])[0] : "";
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return `${first}${last}`.toLocaleUpperCase();
}

/**
 * What stands in for a portrait TMDB does not have: the person's initials in
 * the display serif on a raised surface. Fills its (positioned) parent and
 * scales the letters to its width, so one placeholder serves a 7rem search
 * result and an 18rem profile alike. Decoration only – the name is always
 * written out beside it.
 */
export function PersonPlaceholder({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const letters = initials(name);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "@container absolute inset-0 grid place-items-center bg-surface-2 bg-linear-to-b from-white/[0.05] to-white/0",
        className,
      )}
    >
      {letters ? (
        <span className="font-display text-[34cqw] leading-none tracking-[-0.02em] text-fg-subtle/80 select-none">
          {letters}
        </span>
      ) : (
        <User className="size-1/3 text-fg-subtle/70" />
      )}
    </div>
  );
}

/**
 * One person as a portrait card: the 2:3 photo, lifted on hover like a poster,
 * with the name and department underneath. Shared by `PersonGrid` and the
 * `/people` listing so the two cannot drift apart on slugs or looks.
 */
export function PersonCard({
  person,
  imageSize = "w185",
  loading,
  details,
  onSelect,
}: {
  person: Person;
  /** The profile size to download – see `tmdb-image.ts` for how to pick it. */
  imageSize?: ImageSize;
  loading?: "eager" | "lazy";
  /** An extra caption line, e.g. the titles the person is known for. */
  details?: string;
  /** Lets the overlay close itself when a result is chosen. */
  onSelect?: () => void;
}) {
  const locale = useLocale();

  return (
    <Link
      href={personHref(createSlug(person.name, person.id))}
      prefetch={false}
      // Only the click that leaves this page: a person opened in a new tab
      // must not close the search overlay the grid sits in.
      onClick={
        onSelect
          ? (event) => {
              if (isPlainPrimaryClick(event)) onSelect();
            }
          : undefined
      }
      className="group block min-w-0 rounded-xl focus-visible:outline-none"
    >
      <div
        className={cn(
          "relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06]",
          "transition-[transform,box-shadow] duration-500 ease-[var(--ease-out-expo)]",
          "group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.9)]",
          "group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent",
        )}
      >
        {person.profile_path ? (
          <Image
            src={getImageUrl(person.profile_path, imageSize)}
            alt={person.name}
            fill
            className="poster-zoom"
            loading={loading}
          />
        ) : (
          <PersonPlaceholder name={person.name} />
        )}
      </div>

      <div className="mt-3 px-0.5">
        <p className="line-clamp-2 text-sm font-medium leading-snug text-fg transition-colors group-hover:text-accent sm:text-[0.9375rem]">
          {person.name}
        </p>
        {person.known_for_department && (
          <p className="mt-0.5 text-[0.8125rem] text-fg-subtle">
            {departmentName(person.known_for_department, locale)}
          </p>
        )}
        {details && (
          <p className="mt-1 line-clamp-2 text-xs leading-snug text-fg-subtle">
            {details}
          </p>
        )}
      </div>
    </Link>
  );
}

/**
 * A grid of people, shared by the search page and the search overlay so the two
 * cannot drift apart on slugs or layout.
 */
export function PersonGrid({
  people,
  onSelect,
}: {
  people: Person[];
  /** Lets the overlay close itself when a result is chosen. */
  onSelect?: () => void;
}) {
  if (people.length === 0) return null;

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,6.75rem),1fr))] gap-x-3 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] sm:gap-x-4 sm:gap-y-8 lg:grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] lg:gap-x-5">
      {people.map((person) => (
        <PersonCard key={person.id} person={person} onSelect={onSelect} />
      ))}
    </div>
  );
}
