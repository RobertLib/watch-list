/**
 * The A–Z index (`/a-z`): every film, series and person with a page of its
 * own, by name.
 *
 * It exists for the links. A title's page was reachable only from wherever
 * the app happened to show it – a home row, a cast list, a "like this" shelf –
 * and in December 2026 Ahrefs found 30 of the sitemap's pages with no internal
 * link at all (Grease, The Breakfast Club, Sex and the City…) and 248 with a
 * single one. A crawler reads a page nothing links to as one nobody here
 * thinks matters. The index links every one of them, two clicks from the
 * footer of every page.
 *
 * Pure and client-safe: the pages read the lists themselves.
 */

import { INTL_LOCALE, type Locale } from "@/i18n/locale";

export interface AzEntry {
  id: number;
  name: string;
  href: string;
}

export interface AzGroup {
  /** As shown: `A`, `Č`, `Ch`, or `#` for everything else. */
  letter: string;
  /** The fragment the letter bar links to. */
  anchor: string;
  entries: AzEntry[];
}

/** Names that start with a digit, or a script other than Latin. */
const OTHER = "#";

/**
 * Czech letters of their own, in its alphabet: `Č` after `C`, `Ch` after `H`,
 * and so on. Every other accent files under its base letter, as Czech
 * dictionaries do – `Á` under `A`.
 */
const CZECH_LETTERS = new Set(["Č", "Ř", "Š", "Ž"]);

const stripAccents = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "");

/** The letter `name` files under. Leading quotes and punctuation are skipped. */
export function azLetter(name: string, locale: Locale): string {
  const start = name.search(/[\p{L}\p{N}]/u);
  if (start < 0) return OTHER;
  const rest = name.slice(start);
  const first = rest[0].toLocaleUpperCase(INTL_LOCALE[locale]);
  if (locale === "cs") {
    if (/^ch/i.test(rest)) return "Ch";
    if (CZECH_LETTERS.has(first)) return first;
  }
  const base = stripAccents(first);
  return /^[A-Z]$/.test(base) ? base : OTHER;
}

function anchorOf(letter: string): string {
  if (letter === OTHER) return "az-0-9";
  const base = stripAccents(letter).toLowerCase();
  return base === letter.toLowerCase() ? `az-${base}` : `az-${base}-hacek`;
}

/**
 * `entries` by letter, in the page's alphabet – Czech puts `Ch` after `H` –
 * with `#` last, and each letter's names in that language's order.
 */
export function azGroups(entries: AzEntry[], locale: Locale): AzGroup[] {
  const collator = new Intl.Collator(INTL_LOCALE[locale], { numeric: true });
  const byLetter = new Map<string, AzEntry[]>();
  for (const entry of entries) {
    const letter = azLetter(entry.name, locale);
    const group = byLetter.get(letter);
    if (group) group.push(entry);
    else byLetter.set(letter, [entry]);
  }
  return [...byLetter.keys()]
    .sort((a, b) =>
      a === OTHER ? 1 : b === OTHER ? -1 : collator.compare(a, b),
    )
    .map((letter) => ({
      letter,
      anchor: anchorOf(letter),
      entries: byLetter
        .get(letter)!
        .sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id),
    }));
}

/**
 * A name for an entry the build could not learn one for: its slug, without
 * the id, in words – `the-dark-knight-155` is "The dark knight". Only a bare
 * id is left as it is.
 */
export function nameFromSlug(slug: string, id: number): string {
  const words = slug
    .replace(new RegExp(`(?:^|-)${id}$`), "")
    .split("-")
    .filter(Boolean)
    .join(" ");
  return words ? words[0].toUpperCase() + words.slice(1) : String(id);
}
