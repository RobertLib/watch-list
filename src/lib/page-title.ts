/**
 * How long a page's `<title>` may be, and how a long one is made to fit.
 *
 * Bing Webmaster Tools reports a title past about 70 characters as too long:
 * its site scan flagged "Captain America: The Winter Soldier (2014) – Where to
 * Watch | WatchList" (71) and passed "Fullmetal Alchemist: Brotherhood (2009) –
 * Where to Watch | WatchList" (68). A results page cuts a title off near there
 * too, wherever the word happens to end. 65 stays clear of both.
 *
 * Shared by the build's metadata and the browser's `useDocumentTitle`, so the
 * title a crawler reads and the one the tab shows are the same string.
 */

/** The longest `<title>` the site writes, where it has any say in it. */
export const MAX_TITLE_LENGTH = 65;

/** The site's name, which the root layouts' template puts after a page's title. */
export const SITE_NAME = "WatchList";

/** What the template (`%s | WatchList`) adds. */
const SITE_NAME_SUFFIX = ` | ${SITE_NAME}`;

/**
 * Whether `title` still fits with the site's name after it. The name is the
 * first thing to go when it does not: a result shows the site's name beside
 * the title anyway, and the page's own words are what the search matched.
 */
export function fitsWithSiteName(title: string): boolean {
  return title.length + SITE_NAME_SUFFIX.length <= MAX_TITLE_LENGTH;
}

/** The whole `<title>`: the page's, and the site's name after it where it fits. */
export function documentTitle(title: string): string {
  if (title === SITE_NAME || !fitsWithSiteName(title)) return title;
  return `${title}${SITE_NAME_SUFFIX}`;
}

/**
 * `title` cut at a word boundary to fit, with an ellipsis – for the last
 * resort of a page whose title is a phrase around a name ("Movies Like …"),
 * where the phrase still says what the page is once the name's tail is gone.
 */
export function shortenTitle(title: string): string {
  if (title.length <= MAX_TITLE_LENGTH) return title;
  const cut = title.slice(0, MAX_TITLE_LENGTH - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(" "), MAX_TITLE_LENGTH / 2));
  return `${atWord.replace(/[\s,;:.–(-]+$/, "")}…`;
}

/**
 * The first of `candidates` that fits, most informative first. When none does,
 * the last – the shortest form there is – rather than one cut mid-name: a few
 * characters over is better than a title that no longer says what it is.
 */
export function fitTitle(...candidates: [string, ...string[]]): string {
  return (
    candidates.find((candidate) => candidate.length <= MAX_TITLE_LENGTH) ??
    candidates[candidates.length - 1]
  );
}
