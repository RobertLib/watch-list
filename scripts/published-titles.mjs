/**
 * The title, series and person pages the live site already publishes – read
 * from its sitemap – so that a build never takes one of them away again.
 *
 * Why it matters: the prebuild used to choose its titles afresh every day, and
 * part of the choice was "popular right now". Each daily deploy therefore
 * dropped a few dozen pages that had been in the sitemap the day before, and
 * every one of them became a 404 – Search Console and Bing listed them, one
 * by one, as pages that had gone. A site whose URLs vanish after a week is a
 * site a search engine stops spending its crawl on, and that is what both did.
 *
 * So a page, once published, stays. The sitemap is the record of what was
 * published, because it is exactly the set of URLs this site has asked search
 * engines to index – nothing more is needed to remember it between builds.
 * Each entry keeps the slug it was published under, too: a title TMDB has
 * renamed since keeps its old address rather than moving to a new one and
 * leaving a 404 behind.
 *
 * Kept apart from `prebuild.mjs` so it can be tested: that script deletes a
 * cache and calls TMDB the moment it is imported.
 */

/** @typedef {"movie" | "tv" | "person"} Kind */
/** @typedef {{ id: number, slug: string }} PublishedEntry */
/** @typedef {{ id: number, name: string }} FreshEntry */
/**
 * @typedef {Record<Kind, PublishedEntry[]> & { cs: Record<Kind, PublishedEntry[]> }} Published
 */

const KINDS = /** @type {const} */ (["movie", "tv", "person"]);

/** A slug as `createSlug` makes them: `fight-club-550`, or a bare `550`. */
const SLUG = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*-)?([1-9][0-9]*)$/;

/**
 * Pages other sites link to, kept whatever the lists choose.
 *
 * A page another site links to is worth more than any the build picks: these
 * are the only links to this site that nobody here asked for. Ahrefs found
 * each of them pointing at a 404 (December 2026), because the title or person
 * was never one the lists chose. Each is kept under the slug the link uses,
 * like a published page, so it never falls out again.
 *
 * Add one when Ahrefs (Site Explorer → Best by links) or Search Console shows a
 * link from elsewhere to a page that does not exist. A title TMDB removes is
 * still dropped (`prebuild.mjs`).
 *
 * @type {Record<Kind, PublishedEntry[]>}
 */
export const LINKED_FROM_ELSEWHERE = {
  movie: [],
  tv: [
    // archytele.com
    { id: 228667, slug: "a-taste-gathering-228667" },
    { id: 16656, slug: "fuse-16656" },
  ],
  person: [
    // johannesbecht.com, his own site
    { id: 4584966, slug: "johannes-becht-4584966" },
  ],
};

/** No titles at all – a first deploy, or a site whose sitemap lists none. */
export function emptyPublished() {
  return {
    movie: [],
    tv: [],
    person: [],
    cs: { movie: [], tv: [], person: [] },
  };
}

/**
 * The titles a sitemap lists, per tree and kind, in the order it lists them –
 * which is the order the build that wrote it kept them in (`sitemap.ts` walks
 * the prerendered lists front to back). The order matters: the "like this"
 * pages go to the first titles of each list, and keeping it keeps those too.
 *
 * Only paths of this origin count, and only a slug that carries a numeric id.
 *
 * @param {string} xml
 * @param {string} origin `https://www.watch-list.me`
 * @returns {Published}
 */
export function publishedTitles(xml, origin) {
  const published = emptyPublished();
  const seen = new Set();

  for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    let url;
    try {
      url = new URL(match[1].replace(/&amp;/g, "&"));
    } catch {
      continue;
    }
    if (url.origin !== origin || url.search || url.hash) continue;

    const parts = url.pathname.split("/").filter(Boolean);
    const czech = parts[0] === "cs";
    if (czech) parts.shift();
    if (parts.length !== 2) continue;

    const [kind, slug] = parts;
    if (!KINDS.includes(/** @type {Kind} */ (kind))) continue;
    const id = SLUG.exec(slug)?.[1];
    if (!id || !Number.isSafeInteger(Number(id))) continue;

    const key = `${czech ? "cs" : "en"}:${kind}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const tree = czech ? published.cs : published;
    tree[/** @type {Kind} */ (kind)].push({ id: Number(id), slug });
  }

  return published;
}

/**
 * The list a build prerenders: every published entry, in its published order
 * and under its published slug, then this build's new choices after them –
 * as many as fit under `limit`.
 *
 * The published entries are never cut, not even past `limit`: lowering a limit
 * stops new pages being added, it does not take any away. Once a list is full
 * it simply stops growing, and the site keeps the pages it has.
 *
 * A fresh entry is usually a name (`{ id, name }`, slugged by the build), but
 * may already be a slug – the Czech tree takes its people from the English
 * list, which by then holds published entries too.
 *
 * @param {PublishedEntry[]} published
 * @param {(FreshEntry | PublishedEntry)[]} fresh
 * @param {number} limit
 * @returns {(PublishedEntry | FreshEntry)[]}
 */
export function keepPublished(published, fresh, limit) {
  /** @type {(PublishedEntry | FreshEntry)[]} */
  const kept = [];
  const ids = new Set();
  for (const entry of published) {
    if (ids.has(entry.id)) continue;
    ids.add(entry.id);
    kept.push(published_(entry));
  }
  for (const entry of fresh) {
    if (kept.length >= limit) break;
    if (ids.has(entry.id)) continue;
    ids.add(entry.id);
    kept.push("slug" in entry ? published_(entry) : { id: entry.id, name: entry.name });
  }
  return kept;
}

/**
 * A published entry as a list holds it: its slug, and its name when it has
 * one to show (`withNames`).
 *
 * @param {PublishedEntry & { name?: string }} entry
 */
function published_(entry) {
  return typeof entry.name === "string"
    ? { id: entry.id, slug: entry.slug, name: entry.name }
    : { id: entry.id, slug: entry.slug };
}

/** How many of `list` came from `published` – for the build's log line. */
export function countKept(list) {
  return list.filter((entry) => "slug" in entry).length;
}

/**
 * `list` with each entry's display name filled in from `names` where it has
 * none – a published entry carries only its slug, and the A–Z pages need the
 * name. An entry keeps a name it already has; one `names` does not know stays
 * without, and its page falls back to the slug.
 *
 * @template {{ id: number, name?: string }} T
 * @param {T[]} list
 * @param {Map<number, string>} names
 * @returns {T[]}
 */
export function withNames(list, names) {
  return list.map((entry) => {
    if (typeof entry.name === "string") return entry;
    const name = names.get(entry.id);
    return typeof name === "string" ? { ...entry, name } : entry;
  });
}
