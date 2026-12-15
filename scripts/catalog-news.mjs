/**
 * What each streaming service added lately – the "New on Netflix" pages.
 *
 * TMDB says what a service has today (from JustWatch), and nothing about since
 * when. So the prebuild takes each service's whole catalogue every day and
 * compares it with the one the live site published the day before, at
 * `/data/catalog-<region>.json` – the same way `published-titles.mjs` reads
 * the live sitemap to keep what is already published. A title that was not
 * there yesterday arrived today. The state is the site's own output, so it
 * needs no server and no database: each deploy reads the last one's and
 * publishes its own.
 *
 * One region per tree, the same ones the landings count in: the United States
 * for English, Czechia for Czech (`CATALOG_REGIONS`), and per tree the
 * services it has landings for (`CATALOG_SERVICES`, which a test holds to
 * `landingPlatforms`).
 *
 * TMDB's availability data is not steady, and the rules below are what keep
 * its noise off the pages:
 *
 * - A title missing for a day or two and back again did not arrive: it keeps
 *   the day it was first seen, unless it was gone for over `RETURN_AFTER_DAYS`.
 * - A catalogue that came back much smaller than the day before
 *   (`MIN_SHARE_PRESENT`) is a bad answer rather than a purge: that service
 *   keeps yesterday's state, and its page says nothing new that day. Only for
 *   `MAX_HELD_DAYS` days, though: a catalogue still that small after them is
 *   what the service has now – TMDB moved it to another provider id, or it
 *   really lost the titles – and is taken as it is, with nothing counted as
 *   new. Held for ever, the service would never record an arrival again.
 * - A day that "added" a large part of a catalogue (`MAX_NEW_SHARE`) is TMDB
 *   mapping titles it already had – a service's first day here, a provider id
 *   it merged – rather than a release schedule: those are recorded as having
 *   always been there, and are not news.
 *
 * Days are whole UTC days, counted from 1970 (`dayNumber`), so several builds
 * on one day agree with each other. Day 0 marks a title that was there before
 * tracking began.
 */

/** The region each tree's catalogues are counted in, as the landings count. */
export const CATALOG_REGIONS = { en: "US", cs: "CZ" };

/** The language each tree's titles are named in. */
export const CATALOG_LANGUAGES = { en: "en-US", cs: "cs-CZ" };

/**
 * Per tree, the services with a "new on" page: slug and TMDB provider ids as
 * `with_watch_providers` takes them. A copy of what `landingPlatforms` and
 * `streamingPlatformProviderFilter` give in `src/lib/streaming-landing.ts`,
 * which a script cannot import; `src/lib/platform-news.test.ts` keeps the two
 * equal.
 */
export const CATALOG_SERVICES = {
  en: [
    { slug: "netflix", providers: "8" },
    { slug: "disney-plus", providers: "337" },
    { slug: "prime-video", providers: "9|119" },
    { slug: "hbo-max", providers: "1899" },
    { slug: "apple-tv-plus", providers: "350" },
    { slug: "hulu", providers: "15" },
    { slug: "paramount-plus", providers: "531|2303|2616|2304" },
  ],
  cs: [
    { slug: "netflix", providers: "8" },
    { slug: "disney-plus", providers: "337" },
    { slug: "prime-video", providers: "9|119" },
    { slug: "hbo-max", providers: "1899" },
    { slug: "apple-tv-plus", providers: "350" },
    { slug: "oneplay", providers: "2536" },
    { slug: "prima-plus", providers: "1928" },
  ],
};

const KINDS = ["movie", "tv"];

/** How many days an arrival stays on its service's "new on" page. */
export const NEWS_DAYS = 30;

/** The most titles one service's page lists, newest first. */
export const NEWS_LIMIT = 100;

/** An absence longer than this makes a title's return an arrival. */
export const RETURN_AFTER_DAYS = 30;

/** A title absent this long is dropped from the state altogether. */
export const FORGET_AFTER_DAYS = 60;

/** Below this share of yesterday's catalogue, today's answer is not believed. */
export const MIN_SHARE_PRESENT = 0.85;

/**
 * How many days running a smaller answer is held off; the next day takes it.
 * Days rather than builds, so a second build on a held day does not bring the
 * end nearer – a few hours of TMDB trouble and a couple of pushes would
 * otherwise reset a service's catalogue.
 */
export const MAX_HELD_DAYS = 3;

/**
 * Above this share of yesterday's catalogue – and above `MAX_NEW_FLOOR`
 * titles – a day's arrivals are a remapping, not news.
 */
export const MAX_NEW_SHARE = 0.2;
export const MAX_NEW_FLOOR = 100;

/** TMDB's discover goes 500 pages of 20 deep and no further. */
const MAX_DISCOVER_RESULTS = 10_000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole UTC days since 1970-01-01. */
export function dayNumber(date = new Date()) {
  return Math.floor(date.getTime() / DAY_MS);
}

/** `YYYY-MM-DD` for a day number. */
export function dayString(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/**
 * One service's state moved on to `today`, given the ids TMDB lists today.
 *
 * `previous` is `{ since, movie: [[id, first, last], …], tv: […] }` or absent;
 * while a smaller answer is being held off it also has `held`, the days held
 * so far, and `heldOn`, the last of them (a state from before these existed
 * has neither, and counts as never held). `today` maps each kind to a `Set`
 * of ids. Answers the new state, a note for the build log when the day was out
 * of the ordinary, and `warning` when the note is one somebody should see – a
 * held or a newly taken smaller catalogue, which the build log flags.
 */
export function advanceService(previous, todayIds, today) {
  if (!previous) {
    return {
      state: {
        since: today,
        ...Object.fromEntries(
          KINDS.map((kind) => [kind, [...todayIds[kind]].map((id) => [id, 0, today])]),
        ),
      },
      note: "tracking starts today",
    };
  }

  const before = Object.fromEntries(
    KINDS.map((kind) => [kind, new Map((previous[kind] ?? []).map(([id, first, last]) => [id, [first, last]]))]),
  );
  const lastDay = lastReadingOf(previous);
  const presentBefore = KINDS.reduce(
    (sum, kind) => sum + [...before[kind].values()].filter(([, last]) => last === lastDay).length,
    0,
  );
  const presentNow = KINDS.reduce((sum, kind) => sum + todayIds[kind].size, 0);

  let held = 0;
  if (presentNow < presentBefore * MIN_SHARE_PRESENT) {
    const heldBefore = Number.isInteger(previous.held) && previous.held > 0 ? previous.held : 0;
    // A second build on a day already held is the same day held, not another.
    held = previous.heldOn === today && heldBefore > 0 ? heldBefore : heldBefore + 1;
    if (held <= MAX_HELD_DAYS) {
      return {
        state: { ...previous, held, heldOn: today },
        note:
          `TMDB listed ${presentNow} titles against ${presentBefore} before; keeping the previous state ` +
          `(day ${held} of ${MAX_HELD_DAYS}, then the smaller catalogue is taken as it is)`,
        warning: true,
      };
    }
  }
  // Still that small after the days held: what the service has now. Whatever
  // it lists that the state lacks is no more an arrival than a remapping's.
  const taken = held > MAX_HELD_DAYS;

  const arrivals = KINDS.reduce(
    (sum, kind) =>
      sum +
      [...todayIds[kind]].filter((id) => {
        const seen = before[kind].get(id);
        return !seen || today - seen[1] > RETURN_AFTER_DAYS;
      }).length,
    0,
  );
  const remapped = !taken && arrivals > Math.max(MAX_NEW_FLOOR, presentBefore * MAX_NEW_SHARE);

  // Without `held`: a day believed ends any run of held days.
  const state = { since: previous.since };
  for (const kind of KINDS) {
    const entries = [];
    for (const id of todayIds[kind]) {
      const seen = before[kind].get(id);
      const returning = seen && today - seen[1] <= RETURN_AFTER_DAYS;
      entries.push([id, returning ? seen[0] : remapped || taken ? 0 : today, today]);
    }
    for (const [id, [first, last]] of before[kind]) {
      if (!todayIds[kind].has(id) && today - last <= FORGET_AFTER_DAYS) {
        entries.push([id, first, last]);
      }
    }
    state[kind] = entries;
  }
  if (taken) {
    return {
      state,
      note:
        `TMDB has listed ${presentNow} titles against ${presentBefore} for ${held} days; ` +
        "taking that as the catalogue now, with nothing in it counted as new",
      warning: true,
    };
  }
  return {
    state,
    note: remapped ? `${arrivals} arrivals in a day read as a remapping, not news` : undefined,
  };
}

/**
 * The arrivals of one service worth listing: still there at the state's last
 * reading, first seen within `NEWS_DAYS` of today, newest first and the
 * better-known first within a day, as cards from today's listing. `listed`
 * maps `kind:id` to the title as TMDB gave it.
 *
 * "The state's last reading" rather than today, so a day whose answer was not
 * believed (see `advanceService`) still lists what the day before did.
 */
export function arrivalsOf(state, listed, today) {
  const lastReading = lastReadingOf(state);
  const arrivals = [];
  for (const kind of KINDS) {
    for (const [id, first, last] of state[kind] ?? []) {
      if (first === 0 || last !== lastReading || today - first >= NEWS_DAYS) continue;
      const item = listed.get(`${kind}:${id}`);
      if (item) arrivals.push({ day: first, kind, item });
    }
  }
  arrivals.sort((a, b) => b.day - a.day || b.item.vote_count - a.item.vote_count);
  return arrivals.slice(0, NEWS_LIMIT).map(({ day, kind, item }) => ({
    day: dayString(day),
    ...card(kind, item),
  }));
}

/**
 * Every title on a service that arrived over the last `NEWS_DAYS` and is still
 * there, as `[id, day]` pairs: what the browser checks a watchlist against
 * ("newly streaming from your list", `src/lib/newly-available.ts`). Uncapped,
 * unlike `arrivalsOf` – a title someone saved is news to them whether or not
 * it made the service's page – and ids alone, so a month of arrivals across
 * a region's services stays a few kilobytes.
 */
export function recentArrivalIds(state, today) {
  const lastReading = lastReadingOf(state);
  const recent = { movie: [], tv: [] };
  for (const kind of KINDS) {
    for (const [id, first, last] of state[kind] ?? []) {
      if (first === 0 || last !== lastReading || today - first >= NEWS_DAYS) continue;
      recent[kind].push([id, first]);
    }
  }
  return recent;
}

/** Where the live site publishes a region's recent arrivals. */
export function arrivalsPath(region) {
  return `/data/arrivals-${region.toLowerCase()}.json`;
}

/** The last day a service's state was read on: its latest "last seen". */
function lastReadingOf(state) {
  let latest = 0;
  for (const kind of KINDS) {
    for (const [, , last] of state[kind] ?? []) if (last > latest) latest = last;
  }
  return latest;
}

/** A TMDB discover result as the site's cards take it (`MediaItem`). */
function card(kind, item) {
  return {
    id: item.id,
    title: (kind === "movie" ? item.title : item.name) ?? "",
    overview: item.overview ?? "",
    poster_path: item.poster_path ?? null,
    backdrop_path: item.backdrop_path ?? null,
    release_date: (kind === "movie" ? item.release_date : item.first_air_date) ?? "",
    vote_average: item.vote_average ?? 0,
    vote_count: item.vote_count ?? 0,
    genre_ids: item.genre_ids ?? [],
    media_type: kind,
  };
}

/**
 * Every title one service lists in one region, as `kind:id` → TMDB's result.
 *
 * Sorted by original title, which does not move while the pages are read the
 * way popularity does. A catalogue past what discover can page through (Prime
 * Video in the US has twenty thousand films) is read in spans of release
 * years, halved until each fits; the few titles with no date at all are left
 * out of such a catalogue.
 */
export async function readCatalogue({ tmdb, mapLimit, inFlight }, service, region, language) {
  const listed = new Map();
  for (const kind of KINDS) {
    const base = {
      with_watch_providers: service.providers,
      watch_region: region,
      language,
      include_adult: "false",
      sort_by: kind === "movie" ? "original_title.asc" : "original_name.asc",
    };
    const spans = await spansThatFit(tmdb, kind, base, null);
    for (const { params, first } of spans) {
      const pages = Math.min(first.total_pages ?? 1, 500);
      const rest = await mapLimit(
        Array.from({ length: Math.max(0, pages - 1) }, (_, i) => i + 2),
        inFlight,
        (page) => tmdb(`/discover/${kind}`, { ...params, page: String(page) }),
      );
      for (const response of [first, ...rest]) {
        for (const item of response.results ?? []) {
          if (!item.adult) listed.set(`${kind}:${item.id}`, item);
        }
      }
    }
  }
  return listed;
}

async function spansThatFit(tmdb, kind, base, span) {
  const params = { ...base, ...spanParams(kind, span) };
  const first = await tmdb(`/discover/${kind}`, { ...params, page: "1" });
  if ((first.total_results ?? 0) <= MAX_DISCOVER_RESULTS) return [{ params, first }];
  const [from, to] = span ?? [1870, new Date().getUTCFullYear() + 5];
  if (from >= to) return [{ params, first }];
  const middle = Math.floor((from + to) / 2);
  return [
    ...(await spansThatFit(tmdb, kind, base, [from, middle])),
    ...(await spansThatFit(tmdb, kind, base, [middle + 1, to])),
  ];
}

function spanParams(kind, span) {
  if (!span) return {};
  const field = kind === "movie" ? "primary_release_date" : "first_air_date";
  return { [`${field}.gte`]: `${span[0]}-01-01`, [`${field}.lte`]: `${span[1]}-12-31` };
}

/** One region's state as published: every service, under its slug. */
export function emptyRegionState(region) {
  return { v: 1, region, services: {} };
}

/**
 * Whether a published state is one this script can read. Anything else – a
 * different shape, another region's file – is treated as no state at all.
 */
export function isRegionState(value, region) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.v === 1 &&
    value.region === region &&
    value.services !== null &&
    typeof value.services === "object"
  );
}

/** The file a region's state is published as, under the site's root. */
export function statePath(region) {
  return `/data/catalog-${region.toLowerCase()}.json`;
}
