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
 * link from elsewhere to a page that does not exist. A title or person TMDB
 * removes is still dropped (`prebuild.mjs`).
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
 * How many pages `published` holds, in both trees.
 *
 * @param {Published} published
 */
export function countPublished(published) {
  return KINDS.reduce(
    (count, kind) => count + published[kind].length + published.cs[kind].length,
    0,
  );
}

/**
 * The variable that tells a deploy build there is no live site to remember yet:
 * `FIRST_DEPLOY=1`.
 *
 * A build keeps what the live site publishes – its title pages, read from its
 * sitemap, and each service's catalogue state, from `/data/` – and a deploy
 * build that cannot read them fails rather than start over. A sitemap that
 * answers 404, or lists no title pages, used to count as "never deployed",
 * and was taken at its word. But that is also what a site that is down looks
 * like: GitHub Pages answers 404 for the whole domain when the custom domain
 * comes loose, as it did for days in September 2026. A scheduled build then
 * would have rebuilt the lists from scratch, dropped every page today's
 * choice left out, and – the live sitemap being the only record – forgotten
 * them for good.
 *
 * So only a person can say there is nothing to remember: set this for the
 * first deploy to a new address, or for the first build that tracks a new
 * region's catalogues (`workflow_dispatch` of the deploy workflow offers it).
 */
export const FIRST_DEPLOY_ENV = "FIRST_DEPLOY";

/**
 * Whether a build may go on as if the live site published nothing: a local
 * one (no `CI`), which only warns so a laptop without a network still builds,
 * or one told this is the first deploy (`FIRST_DEPLOY_ENV`).
 *
 * @param {Record<string, string | undefined>} env
 */
export function mayStartAfresh(env) {
  if (!env.CI) return true;
  return ["1", "true", "yes"].includes((env[FIRST_DEPLOY_ENV] ?? "").trim().toLowerCase());
}

/**
 * Go on without the live site's record – only where it may really be missing
 * (`mayStartAfresh`). Otherwise stop the build: a failed build leaves the live
 * site as it is, and the next scheduled run tries again.
 *
 * @param {string} problem What went wrong, as the log should say it.
 * @param {string} instead What going on would mean.
 * @param {string} risk What going on would cost, were the site only down.
 * @param {Record<string, string | undefined>} env
 */
export function startAfresh(problem, instead, risk, env) {
  if (!mayStartAfresh(env)) {
    throw new Error(
      `prebuild: ${problem}. A deploy build that went on would be ${instead}, and ${risk}. ` +
        `Not building. If this really is the first deploy to this address, run it with ${FIRST_DEPLOY_ENV}=1.`,
    );
  }
  console.warn(`prebuild: ${problem} – ${instead}.`);
}

/**
 * The titles the live site publishes, from what its sitemap answered: its
 * text (`body`), a 404 (`status`), or the problem that remained after every
 * retry. A sitemap that lists no title pages counts as missing – an HTML page
 * answering 200 in its place lists none either – and anything missing goes
 * through `startAfresh`.
 *
 * @param {{ body: string } | { status: 404 } | { problem: string }} answer
 * @param {string} url
 * @param {string} origin `https://www.watch-list.me`
 * @param {Record<string, string | undefined>} env
 * @returns {Published}
 */
export function publishedFromSitemap(answer, url, origin, env) {
  const instead = "building as if nothing were published";
  const risk = "every published page today's lists leave out would be dropped for good";
  if ("body" in answer) {
    const published = publishedTitles(answer.body, origin);
    if (countPublished(published) > 0) return published;
    startAfresh(`${url} lists no title, series or person pages`, instead, risk, env);
    return published;
  }
  startAfresh(
    "status" in answer ? `${url} answered 404` : `could not read ${url} (${answer.problem})`,
    instead,
    risk,
    env,
  );
  return emptyPublished();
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
 * `gone` is the one way a published entry leaves: the ids TMDB answers 404 for,
 * whose pages would have nothing to show – a `noindex` page the sitemap would
 * list for ever. Their places go to the next fresh entries.
 *
 * @param {PublishedEntry[]} published
 * @param {(FreshEntry | PublishedEntry)[]} fresh
 * @param {number} limit
 * @param {ReadonlySet<number>} [gone]
 * @returns {(PublishedEntry | FreshEntry)[]}
 */
export function keepPublished(published, fresh, limit, gone = new Set()) {
  /** @type {(PublishedEntry | FreshEntry)[]} */
  const kept = [];
  const ids = new Set(gone);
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
