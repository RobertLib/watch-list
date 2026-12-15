/**
 * Run by npm before every `npm run build` (the `prebuild` script).
 *
 * Two jobs, both about what the build reads from TMDB.
 *
 * 1. Drop Next's fetch cache. During a static export Next keeps every `fetch`
 *    a Server Component made in `.next/cache/fetch-cache`, with a year's
 *    lifetime – and a later build reads those answers back instead of asking
 *    TMDB. That is exactly wrong for the snapshots `src/lib/build-time-tmdb.ts`
 *    takes: the scheduled deploy rebuilds daily so they are current, and a
 *    cache surviving between builds (a local checkout; a CI that caches
 *    `.next/cache`, as Next's own docs suggest) would quietly republish the
 *    first build's TMDB forever. Within one build the cache still does its job
 *    – the sitemap and the landing pages share their requests – it just starts
 *    empty.
 *
 * 2. Decide which titles get a prerendered page of their own – `/movie/<slug>`,
 *    `/tv/<slug>`, `/person/<slug>` – and write the list to
 *    `.next/cache/prerendered-titles.json`. It has to be settled before Next
 *    compiles anything, because the browser needs it too: a link to a title
 *    points at its path only when that page exists, and the server and the
 *    browser must agree on that or hydration finds different hrefs.
 *    `next.config.ts` reads the file and inlines the ids into the bundle;
 *    `src/lib/prerendered-titles-server.ts` reads the titles for
 *    `generateStaticParams` and the sitemap. One list per build, read by both.
 *
 * Which titles: first, every one the live site already publishes – read from
 * its sitemap (`published-titles.mjs`), in the same order and under the same
 * slug – because a page that disappears is a 404 in Search Console and a
 * reason for a search engine to crawl the site less. Then, while there is room
 * under `LIMITS`, new ones: the ones people search for by name. Most-voted is
 * the closest TMDB has to "well known"; the currently popular add this month's
 * releases, with a vote floor so a burst of regional traffic on something
 * obscure does not buy it a page. Once a list is full it stops growing rather
 * than swapping pages out. The counts are bounded by GitHub Pages' size limit –
 * see `LIMITS`.
 *
 * Which people: the ones those titles credit most often – their top-billed
 * cast, directors, writers and creators (`prerender-people.mjs`). That costs a
 * request per chosen title, here, before the build makes the same request
 * again for the page; a minute of the build, for person pages the title pages
 * actually link to.
 *
 * Without a TMDB token – CI, a fresh checkout – the list is empty and the build
 * prerenders no titles; every title link stays on its query-string page. With a
 * token, a request that keeps failing fails the build: a deploy that silently
 * dropped every title page would otherwise go live.
 */

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import {
  CATALOG_LANGUAGES,
  CATALOG_REGIONS,
  CATALOG_SERVICES,
  advanceService,
  arrivalsOf,
  arrivalsPath,
  dayNumber,
  dayString,
  emptyRegionState,
  isRegionState,
  readCatalogue,
  recentArrivalIds,
  statePath,
} from "./catalog-news.mjs";
import { creditedPeople, rankPeople } from "./prerender-people.mjs";
import {
  LINKED_FROM_ELSEWHERE,
  countKept,
  keepPublished,
  publishedFromSitemap,
  startAfresh,
  withNames,
} from "./published-titles.mjs";

const CACHE_DIR = new URL("../.next/cache/", import.meta.url);
const OUTPUT = new URL("prerendered-titles.json", CACHE_DIR);
/** What the "new on" pages list (`src/lib/platform-news-server.ts`). */
const NEWS_OUTPUT = new URL("catalog-news.json", CACHE_DIR);
/**
 * Today's catalogue state, one file per region, which `postbuild.mjs` copies
 * into `out/data/` for the next build to read back (`catalog-news.mjs`).
 */
const STATE_DIR = new URL("catalog-state/", CACHE_DIR);

/** Pages of twenty, per list. Raising these grows `out/` – see above. */
const LISTS = {
  movie: [
    { path: "/discover/movie", params: { sort_by: "vote_count.desc" }, pages: 30 },
    {
      path: "/discover/movie",
      params: { sort_by: "popularity.desc", "vote_count.gte": "150" },
      pages: 15,
    },
  ],
  tv: [
    { path: "/discover/tv", params: { sort_by: "vote_count.desc" }, pages: 15 },
    {
      path: "/discover/tv",
      params: { sort_by: "popularity.desc", "vote_count.gte": "100" },
      pages: 8,
    },
  ],
};

/**
 * The most of each kind to keep: titles in list order, people most-credited
 * first.
 *
 * Sized against GitHub Pages' 1 GB. Measured on a build (December 2026): a
 * prerendered film is about 225 KB on disk, a series about 200 KB and a person
 * about 180 KB (the HTML and the payload a Link navigation fetches – most of
 * that the page's shell, the rest the snapshot that `src/lib/title-details.ts`
 * cuts down), a "movies like this" page about 155 KB (`LIKE_PAGE_LIMITS`), and
 * everything else – genres, moods, their platform landings, the app – about
 * 80 MB. With these limits the whole site was roughly 665 MB when they were
 * set; the Czech tree and the redesign took it to about 872 MB, close to the
 * 900 MB `scripts/postbuild.mjs` allows, and deleting the files Next writes for
 * a prefetcher the app never runs (also `postbuild.mjs`) brought it back to
 * about 606 MB. The deploy builds about 11 MB more than a local build. The
 * lists are full, and since published pages are kept (see above), a full list
 * no longer takes new titles at all: raising these spends the room under the
 * guard for good, at the sizes above. Making more of it means making pages
 * smaller, or a host without the 1 GB limit.
 *
 * The people are the ones worth raising first. Six hundred of them are who
 * the prerendered titles credit on four or more of their pages; a title page
 * links to about a dozen people prominently and, at this limit, a third of
 * those links reach a prerendered page rather than the `noindex` shell. At 250
 * it was one in six.
 */
const LIMITS = { movie: 650, tv: 325, person: 600 };

const KINDS = ["movie", "tv", "person"];

/**
 * How many of those the Czech tree (`/cs/…`) prerenders too: the first of each
 * list, so the best-known titles, under slugs made from their Czech names.
 *
 * Far fewer, because the Czech tree also doubles everything else – genres,
 * moods and their platform landings, about 70 MB – and the two trees share
 * the one gigabyte: about 490 MB for English, 70 MB for the rest of the Czech
 * tree, and these at about 225 KB a page (December 2026). A person's page is
 * left out (TMDB rarely has a Czech biography, so the page would mostly repeat
 * the English one) and links to them reach the `/cs/person?id=` page instead.
 * Raise these only with `scripts/postbuild.mjs`'s total in view.
 */
const CS_LIMITS = { movie: 150, tv: 75, person: 0 };


const MAX_IN_FLIGHT = 6;
const RETRIES = 4;
/**
 * The longest `Retry-After` honoured. TMDB's rate limit clears in seconds; a
 * value of minutes or hours (a misbehaving proxy, a date in the far future)
 * would otherwise hold the whole build – and the deploy behind it – for that
 * long, where waiting the cap and retrying fails it in good time instead.
 */
const MAX_RETRY_AFTER_MS = 60_000;

rmSync(new URL("fetch-cache", CACHE_DIR), { recursive: true, force: true });
// A state left by an earlier build is not today's, and postbuild would publish it.
rmSync(STATE_DIR, { recursive: true, force: true });
mkdirSync(CACHE_DIR, { recursive: true });

// npm does not load `.env` for a script; Next's own loader reads the same files
// in the same order `next build` will, and the environment itself (CI's secret)
// still wins over all of them.
// `fileURLToPath`, not `.pathname`: the latter stays percent-encoded – a
// checkout under "My Projects" became `My%20Projects`, a directory with no
// `.env` in it, and the build quietly prerendered no titles.
nextEnv.loadEnvConfig(fileURLToPath(new URL("..", import.meta.url)), false);
const token = process.env.NEXT_PUBLIC_TMDB_API_TOKEN;

if (!token) {
  writeFileSync(
    OUTPUT,
    JSON.stringify({ movie: [], tv: [], person: [], cs: { movie: [], tv: [], person: [] } }),
  );
  writeFileSync(NEWS_OUTPUT, JSON.stringify({}));
  console.log("prebuild: no TMDB token – no title pages will be prerendered, and no service's arrivals tracked.");
} else {
  const origin = (process.env.NEXT_PUBLIC_BASE_URL || "https://www.watch-list.me").replace(/\/+$/, "");
  const published = await loadPublished(origin);

  const result = {};
  for (const [kind, lists] of Object.entries(LISTS)) {
    const requests = lists.flatMap(({ path, params, pages }) =>
      Array.from({ length: pages }, (_, i) => ({ path, params: { ...params, page: String(i + 1) } })),
    );
    const responses = await mapLimit(requests, MAX_IN_FLIGHT, ({ path, params }) =>
      tmdb(path, params),
    );

    // First occurrence wins, so the order is most-voted first, then popular.
    const seen = new Map();
    for (const response of responses) {
      for (const item of response.results ?? []) {
        const name = item.title ?? item.name;
        if (!seen.has(item.id) && typeof name === "string" && !item.adult) {
          seen.set(item.id, { id: item.id, name });
        }
      }
    }
    result[kind] = keepPublished(
      [...published[kind], ...LINKED_FROM_ELSEWHERE[kind]],
      [...seen.values()],
      LIMITS[kind],
    );
  }

  // The people, from the credits of the titles just chosen. A title TMDB
  // answers 404 for credits nobody; any other failure fails the build like
  // the lists above.
  //
  // It is also dropped. That is the one way a published page goes: TMDB has
  // removed the title, so there is nothing for the page to show, and a 404
  // says so truthfully – where keeping it would be an empty `noindex` page in
  // the sitemap for ever.
  //
  // The details come with the credits, in the same request, for the name: a
  // published title is listed by its slug, and the A–Z pages show its name.
  const gone = { movie: new Set(), tv: new Set() };
  const names = { movie: new Map(), tv: new Map(), person: new Map() };
  const credited = await mapLimit(
    [
      ...result.movie.map(({ id }) => ({ kind: "movie", id })),
      ...result.tv.map(({ id }) => ({ kind: "tv", id })),
    ],
    MAX_IN_FLIGHT,
    async ({ kind, id }) => {
      const answer = await tmdb(
        `/${kind}/${id}`,
        { append_to_response: "credits" },
        { missingIsNull: true },
      );
      if (!answer) {
        gone[kind].add(id);
        return {};
      }
      const name = answer.title ?? answer.name;
      if (typeof name === "string") names[kind].set(id, name);
      return kind === "tv"
        ? { ...(answer.credits ?? {}), createdBy: answer.created_by }
        : (answer.credits ?? {});
    },
  );
  for (const kind of ["movie", "tv"]) {
    if (gone[kind].size === 0) continue;
    console.warn(`prebuild: TMDB no longer has ${kind} ${[...gone[kind]].join(", ")}; dropping their pages.`);
    result[kind] = result[kind].filter(({ id }) => !gone[kind].has(id));
    published.cs[kind] = published.cs[kind].filter(({ id }) => !gone[kind].has(id));
  }
  result.movie = withNames(result.movie, names.movie);
  result.tv = withNames(result.tv, names.tv);

  const publishedPeople = [...published.person, ...LINKED_FROM_ELSEWHERE.person];
  const rankedPeople = rankPeople(credited, LIMITS.person);
  result.person = keepPublished(publishedPeople, rankedPeople, LIMITS.person);
  // A person's name from the credits just read – nearly every published one
  // is credited there, since that is how they were chosen – and TMDB asked
  // for the few that are not.
  //
  // One TMDB answers 404 for is gone, as a title is: it has removed the person
  // – usually merged into a duplicate – and the page would be built without a
  // snapshot, a `noindex` page the sitemap listed for ever. A credited person
  // is never one: the credits just read name them. Nor is anything else but a
  // 404, which fails the build like the lists above.
  for (const title of credited) {
    for (const { id, name } of creditedPeople(title)) names.person.set(id, name);
  }
  const unnamed = result.person.filter(
    (entry) => typeof entry.name !== "string" && !names.person.has(entry.id),
  );
  const gonePeople = new Set();
  await mapLimit(unnamed, MAX_IN_FLIGHT, async ({ id }) => {
    const answer = await tmdb(`/person/${id}`, {}, { missingIsNull: true });
    if (answer === null) gonePeople.add(id);
    else if (typeof answer.name === "string") names.person.set(id, answer.name);
  });
  if (gonePeople.size > 0) {
    console.warn(`prebuild: TMDB no longer has person ${[...gonePeople].join(", ")}; dropping their pages.`);
    result.person = keepPublished(publishedPeople, rankedPeople, LIMITS.person, gonePeople);
    published.cs.person = published.cs.person.filter(({ id }) => !gonePeople.has(id));
  }
  result.person = withNames(result.person, names.person);

  // The Czech tree's titles, each under its Czech name – the name the Czech
  // pages show, and so the slug their links are built from. TMDB answers a
  // title with no Czech translation with its original name, which is what the
  // browser will see too. A title gone since it was listed is simply skipped.
  // The ones the Czech tree publishes already keep the slug they were
  // published under, and are asked for too, for the name its A–Z pages show.
  const czechIds = {
    movie: new Set(published.cs.movie.map(({ id }) => id)),
    tv: new Set(published.cs.tv.map(({ id }) => id)),
  };
  const czechCandidates = (kind) => [
    ...new Set([
      ...published.cs[kind].map(({ id }) => id),
      ...result[kind].slice(0, CS_LIMITS[kind]).map(({ id }) => id),
    ]),
  ].map((id) => ({ kind, id }));
  const czech = await mapLimit(
    [...czechCandidates("movie"), ...czechCandidates("tv")],
    MAX_IN_FLIGHT,
    async ({ kind, id }) => {
      const answer = await tmdb(`/${kind}/${id}`, { language: "cs-CZ" }, { missingIsNull: true });
      const name = answer?.title ?? answer?.name;
      return typeof name === "string" ? { kind, id, name } : null;
    },
  );
  const czechNames = (kind) =>
    new Map(czech.filter((entry) => entry?.kind === kind).map(({ id, name }) => [id, name]));
  const freshCzech = (kind) =>
    czech
      .filter((entry) => entry?.kind === kind && !czechIds[kind].has(entry.id))
      .map(({ id, name }) => ({ id, name }));
  result.cs = {
    movie: withNames(
      keepPublished(published.cs.movie, freshCzech("movie"), CS_LIMITS.movie),
      czechNames("movie"),
    ),
    tv: withNames(
      keepPublished(published.cs.tv, freshCzech("tv"), CS_LIMITS.tv),
      czechNames("tv"),
    ),
    // A person's name is the same in both languages.
    person: keepPublished(
      published.cs.person,
      result.person.slice(0, CS_LIMITS.person),
      CS_LIMITS.person,
    ),
  };

  writeFileSync(OUTPUT, JSON.stringify(result));
  const unnamedCount = [...KINDS.map((kind) => result[kind]), ...KINDS.map((kind) => result.cs[kind])]
    .flat()
    .filter((entry) => typeof entry.name !== "string").length;
  if (unnamedCount > 0) {
    console.warn(`prebuild: ${unnamedCount} prerendered entries have no name; the A–Z pages show their slug.`);
  }
  const counts = (lists) =>
    KINDS.map((kind) => `${lists[kind].length} ${kind} (${countKept(lists[kind])} already published)`).join(", ");
  console.log(`prebuild: prerendering ${counts(result)}; in Czech: ${counts(result.cs)}.`);

  await trackCatalogues(origin);
}

/**
 * Each service's catalogue today against the one the live site published, for
 * the "new on" pages (`catalog-news.mjs` says how, and why so). About four
 * thousand requests: a minute or two of the build.
 */
async function trackCatalogues(origin) {
  const today = dayNumber();
  const news = {};
  mkdirSync(STATE_DIR, { recursive: true });
  for (const [locale, region] of Object.entries(CATALOG_REGIONS)) {
    const previous = await loadCatalogState(origin, region);
    const state = emptyRegionState(region);
    const services = {};
    const recent = {};
    for (const service of CATALOG_SERVICES[locale]) {
      const listed = await readCatalogue(
        { tmdb, mapLimit, inFlight: MAX_IN_FLIGHT },
        service,
        region,
        CATALOG_LANGUAGES[locale],
      );
      const todayIds = { movie: new Set(), tv: new Set() };
      for (const key of listed.keys()) {
        const [kind, id] = key.split(":");
        todayIds[kind].add(Number(id));
      }
      const advanced = advanceService(previous.services[service.slug], todayIds, today);
      // `::warning::` makes it an annotation on the Actions run, not one log line among thousands.
      if (advanced.note) console.log(`${advanced.warning ? "::warning::" : ""}prebuild: ${service.slug} in ${region}: ${advanced.note}.`);
      state.services[service.slug] = advanced.state;
      recent[service.slug] = recentArrivalIds(advanced.state, today);
      services[service.slug] = {
        since: dayString(advanced.state.since),
        items: arrivalsOf(advanced.state, listed, today),
      };
    }
    writeFileSync(new URL(statePath(region).split("/").pop(), STATE_DIR), JSON.stringify(state));
    writeFileSync(
      new URL(arrivalsPath(region).split("/").pop(), STATE_DIR),
      JSON.stringify({ v: 1, region, updated: dayString(today), services: recent }),
    );
    news[locale] = { updated: dayString(today), region, services };
    const summary = Object.entries(services)
      .map(([slug, { items }]) => `${slug} ${items.length}`)
      .join(", ");
    console.log(`prebuild: new in ${region} over the last days – ${summary}.`);
  }
  writeFileSync(NEWS_OUTPUT, JSON.stringify(news));
}

/**
 * The catalogue state the live site published for one region.
 *
 * Any failure stops a deploy build, as `loadPublished` does: building without
 * it would start over and forget every arrival so far. That includes a 404,
 * which is what a region never tracked before answers – and also what the
 * whole site answers while it is down – so only `FIRST_DEPLOY` starts a
 * region from today (`startAfresh`). A local build only warns.
 */
async function loadCatalogState(origin, region) {
  const url = `${origin}${statePath(region)}`;
  // An HTML page answering 200 fails to parse here, and is retried like a
  // failed request: it is not a state, and not a reason to start over.
  const answer = await fetchLive(url, (response) => response.json());
  if ("body" in answer) {
    if (isRegionState(answer.body, region)) return answer.body;
    console.warn(`prebuild: ${url} is not a catalogue state this build can read; starting over.`);
    return emptyRegionState(region);
  }
  startAfresh(
    "status" in answer ? `${url} answered 404` : `could not read ${url} (${answer.problem})`,
    `tracking ${region}'s catalogues from today`,
    "every arrival so far would be forgotten",
    process.env,
  );
  return emptyRegionState(region);
}

/**
 * The titles the live site publishes now, from its sitemap.
 *
 * Any failure stops a deploy build: building without knowing what is
 * published would drop pages, which is the very thing this exists to prevent,
 * and a failed build leaves the live site as it is. A sitemap that answers 404
 * or lists no title pages is a failure too, unless `FIRST_DEPLOY` says there is
 * nothing to keep yet: it is what a site never deployed looks like, but also
 * what a site that is down looks like (`startAfresh`). A local build only
 * warns, so a laptop without a network still builds.
 */
async function loadPublished(origin) {
  const url = `${origin}/sitemap.xml`;
  return publishedFromSitemap(
    await fetchLive(url, (response) => response.text()),
    url,
    new URL(origin).origin,
    process.env,
  );
}

/**
 * One file of the live site, read with `read`: its body; a 404, at once; or,
 * after every retry, what kept going wrong.
 */
async function fetchLive(url, read) {
  let problem;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt > 0) await sleep(1000 * 2 ** attempt);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (response.status === 404) return { status: 404 };
      if (response.ok) return { body: await read(response) };
      problem = `answered ${response.status}`;
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
  }
  return { problem };
}

async function tmdb(path, params, { missingIsNull = false } = {}) {
  const url = `https://api.themoviedb.org/3${path}?${new URLSearchParams(params)}`;
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      if (attempt >= RETRIES) throw new Error(`prebuild: ${url} failed`, { cause: error });
      await sleep(500 * 2 ** attempt);
      continue;
    }
    if (response.ok) return response.json();
    if (response.status === 404 && missingIsNull) return null;
    if (attempt >= RETRIES || ![429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error(`prebuild: ${url} answered ${response.status}`);
    }
    const retryAfter = Number(response.headers.get("retry-after"));
    await sleep(
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
        : 500 * 2 ** attempt,
    );
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
