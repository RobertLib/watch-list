/**
 * The questions people type about a film or a series, answered in a sentence
 * from what its page already loaded: where it streams, when it came out, how
 * long it is, how many seasons there are, whether another is coming, and how
 * long it takes to watch the lot.
 *
 * Each answer is about the page's own region – the US on an English page,
 * Czechia on a Czech one – not the visitor's region setting. That is the region
 * the build's snapshot carries, so the prerendered text and the page hydrating
 * it say the same thing, and the answer names its country, so a visitor whose
 * setting differs reads it as what it is. The "Where to Watch" section beside
 * it is the one that follows the setting.
 *
 * Nothing here depends on today's date except whether a film's release is
 * still to come, which is read against the snapshot's day when there is one.
 * The sentences avoid what Czech would decline: a title stands in the
 * nominative after "film"/"seriál", and a service's name after "služby".
 */

import type { MovieDetails, SeriesRuntime, TVShowDetails, WatchProvider } from "@/types/tmdb";
import type { Locale } from "@/i18n/locale";
import { DEFAULT_REGION_FOR } from "@/i18n/locale";
import { formatCount, formatList, formatNumber, pluralForm, type PluralForms } from "@/i18n/format";
import { formatTmdbDate } from "./dates";
import { movieRelease } from "./movie-release-date";
import { resolveRegionProviders } from "./media-converters";
import { titleAwards, type AwardFamily, type TitleAward } from "./awards";
import { awardHref } from "./routes";

export interface TitleAnswer {
  question: string;
  answer: string;
  /** Where the answer goes on: an award's list of winners. */
  link?: { href: string; label: string };
}

/** Where an English page's answers are about; a Czech one's say "v Česku". */
const IN_US = "in the US";

/** Names past this many are "and others": a list of ten services is noise. */
const MAX_SERVICES = 6;

const HOURS_ACCUSATIVE: PluralForms = {
  en: ["hour", "hours"],
  cs: ["hodinu", "hodiny", "hodin"],
};
const MINUTES_ACCUSATIVE: PluralForms = {
  en: ["minute", "minutes"],
  cs: ["minutu", "minuty", "minut"],
};
/** After "po": "62 epizod po 47 minutách". */
const MINUTES_LOCATIVE: PluralForms = {
  en: ["minute", "minutes"],
  cs: ["minutě", "minutách", "minutách"],
};
const SEASONS_ACCUSATIVE: PluralForms = {
  en: ["season", "seasons"],
  cs: ["řadu", "řady", "řad"],
};
const EPISODES_ACCUSATIVE: PluralForms = {
  en: ["episode", "episodes"],
  cs: ["epizodu", "epizody", "epizod"],
};
const EPISODES: PluralForms = {
  en: ["episode", "episodes"],
  cs: ["epizoda", "epizody", "epizod"],
};
/** The Czech verb after a count of episodes: "vyšla 1", "vyšly 3", "vyšlo 14". */
const AIRED: PluralForms = {
  en: ["aired", "aired"],
  cs: ["vyšla", "vyšly", "vyšlo"],
};

function date(value: string | null | undefined, locale: Locale): string | null {
  return formatTmdbDate(value, undefined, locale);
}

/**
 * Service names for a sentence: each once, and a service's ad tier folded into
 * the service ("Netflix Standard with Ads" is Netflix), at most `MAX_SERVICES`.
 */
export function serviceNames(providers: WatchProvider[], locale: Locale): string {
  const names = foldedServiceNames(providers);
  if (names.length <= MAX_SERVICES) return formatList(names, locale);
  const others = locale === "cs" ? "další" : "others";
  return formatList([...names.slice(0, MAX_SERVICES), others], locale);
}

/** A store selling another service's subscription: "Sky Showtime Amazon Channel" is SkyShowtime. */
const RESOLD = /\s+(?:Amazon|Apple TV|Roku Premium) Channel$/i;

/** A name as compared: "Sky Showtime" and "SkyShowtime" are one service. */
const sameService = (a: string, b: string) =>
  a.toLowerCase().replace(/[\s-]/g, "") === b.toLowerCase().replace(/[\s-]/g, "");

/**
 * Each service once – its ad tier and its resold channels folded into it – in
 * TMDB's order.
 */
export function foldedServiceNames(providers: WatchProvider[]): string[] {
  const names: string[] = [];
  for (const { provider_name: name } of providers) {
    const trimmed = name.trim().replace(RESOLD, "");
    if (
      !trimmed ||
      names.some((kept) => sameService(trimmed, kept) || trimmed.startsWith(`${kept} `))
    ) {
      continue;
    }
    // A tier listed before its service: keep the service's own name.
    const tier = names.findIndex((kept) => kept.startsWith(`${trimmed} `));
    if (tier !== -1) names.splice(tier, 1);
    names.push(trimmed);
  }
  return names;
}

function whereToWatch(
  kind: "movie" | "tv",
  title: string,
  providers: MovieDetails["watch/providers"],
  locale: Locale,
): TitleAnswer | null {
  // Without the region in the payload the honest answer is "unknown", which
  // is no answer: say nothing rather than "not available".
  const own = providers?.results?.[DEFAULT_REGION_FOR[locale]];
  if (!providers || !own) return null;
  const { streaming, rent, buy } = resolveRegionProviders(providers, DEFAULT_REGION_FOR[locale]);

  // A service that rents a title nearly always sells it too: one list, and
  // the verb says which of the two there is.
  const rentIds = new Set(rent.map((provider) => provider.provider_id));
  const paid = [...rent, ...buy.filter((provider) => !rentIds.has(provider.provider_id))];
  const verb = rent.length > 0 && buy.length > 0 ? "rent or buy" : rent.length > 0 ? "rent" : "buy";

  if (locale === "cs") {
    const noun = kind === "movie" ? "film" : "seriál";
    const Noun = kind === "movie" ? "Film" : "Seriál";
    const question = `Kde sledovat ${noun} ${title}?`;
    const paidVerb = { buy: "Koupit", rent: "Půjčit", "rent or buy": "Půjčit nebo koupit" }[verb];
    const on = (count: number) => (count === 1 ? "na službě" : "na službách");
    const paidSentence =
      paid.length > 0 ? `${paidVerb} si ho můžete ${on(paid.length)} ${serviceNames(paid, locale)}.` : null;
    if (streaming.length > 0) {
      const first = `V Česku se dá ${noun} ${title} streamovat ${on(streaming.length)} ${serviceNames(streaming, locale)}.`;
      return { question, answer: paidSentence ? `${first} ${paidSentence}` : first };
    }
    return {
      question,
      answer: paidSentence
        ? `${Noun} ${title} teď v Česku nejde streamovat. ${paidSentence}`
        : `${Noun} ${title} teď v Česku nejde streamovat, půjčit ani koupit.`,
    };
  }

  const question = `Where can I watch ${title}?`;
  const paidNames = serviceNames(paid, locale);
  if (streaming.length > 0) {
    const first = `${title} is streaming ${IN_US} on ${serviceNames(streaming, locale)}.`;
    return {
      question,
      answer: paid.length > 0 ? `${first} You can also ${verb} it on ${paidNames}.` : first,
    };
  }
  return {
    question,
    answer:
      paid.length > 0
        ? `${title} isn't streaming anywhere ${IN_US} right now, but you can ${verb} it on ${paidNames}.`
        : `${title} isn't available to stream, rent or buy ${IN_US} right now.`,
  };
}

/** "2 hours and 28 minutes" / "2 hodiny 28 minut", as a span of time. */
function duration(minutes: number, locale: Locale): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [
    ...(hours > 0 ? [formatCount(hours, locale, HOURS_ACCUSATIVE)] : []),
    ...(rest > 0 || hours === 0 ? [formatCount(rest, locale, MINUTES_ACCUSATIVE)] : []),
  ];
  return parts.join(locale === "cs" ? " " : " and ");
}

function movieLength(details: MovieDetails, locale: Locale): TitleAnswer | null {
  const runtime = details.runtime;
  if (!runtime || runtime <= 0) return null;
  const total = runtime >= 60 ? ` (${formatCount(runtime, locale, MINUTES_ACCUSATIVE)})` : "";
  return locale === "cs"
    ? {
        question: `Jak dlouhý je film ${details.title}?`,
        answer: `Film ${details.title} trvá ${duration(runtime, locale)}${total}.`,
      }
    : {
        question: `How long is ${details.title}?`,
        answer: `${details.title} is ${duration(runtime, locale)} long${total}.`,
      };
}

function movieReleaseAnswer(
  details: MovieDetails,
  locale: Locale,
  asOf: string,
): TitleAnswer | null {
  const release = movieRelease(details, DEFAULT_REGION_FOR[locale]);
  const when = release && date(release.date, locale);
  if (!release || !when) return null;
  // An empty `asOf` (a page the browser loaded itself, before it knows its
  // day) reads as "already out": nearly every title it could be is.
  const upcoming = asOf !== "" && release.date > asOf;
  const title = details.title;

  if (release.source === "regional-theatrical") {
    return locale === "cs"
      ? {
          question: upcoming
            ? `Kdy bude mít film ${title} premiéru v českých kinech?`
            : `Kdy měl film ${title} premiéru v českých kinech?`,
          answer: upcoming
            ? `Do českých kin film ${title} vstoupí ${when}.`
            : `Do českých kin film ${title} vstoupil ${when}.`,
        }
      : {
          question: upcoming ? `When does ${title} come out?` : `When did ${title} come out?`,
          answer: upcoming
            ? `${title} opens in US theaters on ${when}.`
            : `${title} opened in US theaters on ${when}.`,
        };
  }
  // TMDB's primary date: perhaps a festival or a streaming premiere, so it is
  // named a premiere and not a cinema release.
  return locale === "cs"
    ? {
        question: upcoming ? `Kdy bude mít film ${title} premiéru?` : `Kdy měl film ${title} premiéru?`,
        answer: upcoming
          ? `Film ${title} bude mít premiéru ${when}.`
          : `Film ${title} měl premiéru ${when}.`,
      }
    : {
        question: upcoming ? `When does ${title} come out?` : `When did ${title} come out?`,
        answer: upcoming ? `${title} premieres on ${when}.` : `${title} premiered on ${when}.`,
      };
}

/** "2013 and 2014" after the family's own word for a year: the Czech Lion counts by its ročník. */
function years(list: readonly number[], family: AwardFamily, locale: Locale): string {
  const joined = formatList(list.map(String), locale);
  if (locale === "cs") {
    if (family === "czech-lion") return `${list.length === 1 ? "za rok" : "za roky"} ${joined}`;
    return `${list.length === 1 ? "v roce" : "v letech"} ${joined}`;
  }
  return `${family === "czech-lion" ? "for" : "in"} ${joined}`;
}

const FAMILY_NAME: Record<AwardFamily, { en: string; enArticle: string; cs: string }> = {
  oscar: { en: "Oscar", enArticle: "an", cs: "Oscara" },
  emmy: { en: "Emmy", enArticle: "an", cs: "cenu Emmy" },
  "czech-lion": { en: "Czech Lion", enArticle: "a", cs: "Českého lva" },
};

/**
 * "Did it win an Oscar?" – asked only where the answer is yes, or where it was
 * up for one in the latest year: the lists hold every winner but only the
 * latest nominees (`awards.ts`), so a no would be a guess.
 */
function awardAnswers(kind: "movie" | "tv", id: number, title: string, locale: Locale): TitleAnswer[] {
  const byFamily = new Map<AwardFamily, TitleAward[]>();
  for (const found of titleAwards(kind, id)) {
    byFamily.set(found.award.family, [...(byFamily.get(found.award.family) ?? []), found]);
  }
  return [...byFamily].map(([family, found]) => {
    const names = FAMILY_NAME[family];
    const wins = found.filter((entry) => entry.won.length > 0);
    const nominations = found.filter((entry) => entry.won.length === 0 && entry.nominated !== null);
    const target = (wins[0] ?? found[0]).award;
    const link = {
      href: awardHref(target.slug),
      label: locale === "cs" ? `Všichni vítězové: ${target.name.cs}` : `Every winner of the ${target.name.en}`,
    };

    // Parasite's two Oscars came the same night: the year is said once.
    const oneYear =
      wins.length > 1 && wins.every((entry) => entry.won.length === 1 && entry.won[0] === wins[0].won[0])
        ? wins[0].won[0]
        : null;
    const wonList = (name: (entry: TitleAward) => string) =>
      oneYear !== null
        ? `${formatList(wins.map(name), locale)} ${years([oneYear], family, locale)}`
        : formatList(wins.map((entry) => `${name(entry)} ${years(entry.won, family, locale)}`), locale);

    if (locale === "cs") {
      const noun = kind === "movie" ? "film" : "seriál";
      const Noun = kind === "movie" ? "Film" : "Seriál";
      const won = wonList((entry) => entry.award.nameCsAccusative);
      const up = nominations.map((entry) => entry.award.nameCsAccusative);
      const upYear = nominations[0] ? years([nominations[0].nominated!], family, locale) : "";
      if (wins.length > 0) {
        const also = up.length > 0 ? ` ${upYear.charAt(0).toUpperCase()}${upYear.slice(1)} byl nominován také na ${formatList(up, locale)}.` : "";
        return {
          question: `Získal ${noun} ${title} ${names.cs}?`,
          answer: `Ano. ${Noun} ${title} získal ${won}.${also}`,
          link,
        };
      }
      return {
        question: `Byl ${noun} ${title} nominován na ${names.cs}?`,
        answer: `Ano. ${Noun} ${title} byl ${upYear} nominován na ${formatList(up, locale)}.`,
        link,
      };
    }

    const won = wonList((entry) => `the ${entry.award.name.en}`);
    const up = formatList(nominations.map((entry) => `the ${entry.award.name.en}`), locale);
    const upYear = nominations[0] ? years([nominations[0].nominated!], family, locale) : "";
    if (wins.length > 0) {
      return {
        question: `Did ${title} win ${names.enArticle} ${names.en}?`,
        answer: `Yes. ${title} won ${won}.${nominations.length > 0 ? ` It was also nominated for ${up} ${upYear}.` : ""}`,
        link,
      };
    }
    return {
      question: `Was ${title} nominated for ${names.enArticle} ${names.en}?`,
      answer: `Yes. ${title} was nominated for ${up} ${upYear}.`,
      link,
    };
  });
}

export function movieAnswers(
  details: MovieDetails,
  locale: Locale,
  asOf: string,
): TitleAnswer[] {
  return [
    whereToWatch("movie", details.title, details["watch/providers"], locale),
    movieReleaseAnswer(details, locale, asOf),
    movieLength(details, locale),
    ...awardAnswers("movie", details.id, details.title, locale),
  ].filter((answer): answer is TitleAnswer => answer !== null);
}

/**
 * How many of a series' episodes have aired, where that is fewer than TMDB's
 * count: `number_of_episodes` includes the ones announced, the build's sum
 * (`snapshot_runtime`) only the aired ones, and both appear in the answers.
 */
function airedSoFar(details: TVShowDetails, runtime: SeriesRuntime | undefined): number | null {
  const total = details.number_of_episodes;
  return runtime && total > 0 && runtime.episodes < total ? runtime.episodes : null;
}

function seasonCount(
  details: TVShowDetails,
  locale: Locale,
  runtime: SeriesRuntime | undefined,
): TitleAnswer | null {
  const seasons = details.number_of_seasons;
  const episodes = details.number_of_episodes;
  if (!seasons || seasons <= 0 || !episodes || episodes <= 0) return null;
  const aired = airedSoFar(details, runtime);
  // "zatím vyšla 1 / vyšly 3 / vyšlo 14": the verb agrees with the count.
  const so = aired === null
    ? ""
    : locale === "cs"
      ? `, zatím ${pluralForm(aired, locale, AIRED)} ${formatNumber(aired, locale)}`
      : `, ${formatNumber(aired, locale)} aired so far`;
  return locale === "cs"
    ? {
        question: `Kolik řad má seriál ${details.name}?`,
        answer: `Seriál ${details.name} má ${formatCount(seasons, locale, SEASONS_ACCUSATIVE)} a ${formatCount(episodes, locale, EPISODES_ACCUSATIVE)}${so}.`,
      }
    : {
        question: `How many seasons does ${details.name} have?`,
        answer: `${details.name} has ${formatCount(seasons, locale, SEASONS_ACCUSATIVE)} and ${formatCount(episodes, locale, EPISODES_ACCUSATIVE)}${so}.`,
      };
}

/** "3." / "3": a season's ordinal as each language writes it. */
function ordinal(n: number, locale: Locale): string {
  return locale === "cs" ? `${n}.` : String(n);
}

/**
 * The last regular season to have aired, 0 for none. TMDB's last-aired marker
 * can be a special (season 0) shown after a finale – Doctor Who's Christmas
 * episodes – and then says nothing about the run (`continue-watching-data.ts`
 * meets the same): the latest season that had premiered by the special's day
 * stands in. Read off TMDB's own dates rather than today's, like the rest here.
 */
function lastRegularSeason(details: TVShowDetails): number {
  const last = details.last_episode_to_air;
  if (!last) return 0;
  if (last.season_number > 0) return last.season_number;
  const by = last.air_date || details.last_air_date;
  if (!by) return 0;
  return Math.max(
    0,
    ...(details.seasons ?? [])
      .filter((season) => season.season_number > 0 && season.air_date && season.air_date <= by)
      .map((season) => season.season_number),
  );
}

/** Whether another season is coming, or when the next episode is. */
function whatsNext(details: TVShowDetails, locale: Locale): TitleAnswer | null {
  const name = details.name;
  const cs = locale === "cs";
  const lastAired = lastRegularSeason(details);
  const scheduled = details.next_episode_to_air;
  // A special next is named as one, never "season 0"; one without a date says
  // nothing worth an answer, and the regular run's answer stands instead.
  const next = scheduled && scheduled.season_number > 0 ? scheduled : null;
  const lastDate = date(details.last_air_date, locale);

  if (details.status === "Ended" || details.status === "Canceled") {
    const canceled = details.status === "Canceled";
    if (cs) {
      const verdict = canceled ? `Ne, seriál ${name} byl zrušen.` : `Ne, seriál ${name} skončil.`;
      return {
        question: `Bude další řada seriálu ${name}?`,
        answer: lastDate ? `${verdict} Poslední epizoda se vysílala ${lastDate}.` : verdict,
      };
    }
    const verdict = canceled ? `No, ${name} was canceled.` : `No, ${name} has ended.`;
    return {
      question: `Will there be another season of ${name}?`,
      answer: lastDate ? `${verdict} Its last episode aired on ${lastDate}.` : verdict,
    };
  }

  const special = scheduled && scheduled.season_number === 0 ? date(scheduled.air_date, locale) : null;
  if (special) {
    return cs
      ? {
          question: `Kdy vyjde další epizoda seriálu ${name}?`,
          answer: `Příští epizoda seriálu ${name} je speciál a vyjde ${special}.`,
        }
      : {
          question: `When is the next episode of ${name}?`,
          answer: `The next episode of ${name} is a special, out on ${special}.`,
        };
  }

  if (next) {
    const when = date(next.air_date, locale);
    const season = next.season_number;
    if (next.episode_number === 1 || season > lastAired) {
      // A season still to start: the first thing people search for. A series
      // whose regular seasons the payload cannot place (a special aired last,
      // no dated seasons) but whose next is season 5 has had four already.
      if (lastAired === 0 && season <= 1) {
        return cs
          ? {
              question: `Kdy vyjde seriál ${name}?`,
              answer: when
                ? `Seriál ${name} bude mít premiéru ${when}.`
                : `Seriál ${name} se připravuje, datum premiéry zatím není známé.`,
            }
          : {
              question: `When does ${name} come out?`,
              answer: when
                ? `${name} premieres on ${when}.`
                : `${name} is on its way, but it has no release date yet.`,
            };
      }
      return cs
        ? {
            question: `Kdy vyjde ${ordinal(season, locale)} řada seriálu ${name}?`,
            answer: when
              ? `${ordinal(season, locale)} řada seriálu ${name} začne ${when}.`
              : `${ordinal(season, locale)} řada seriálu ${name} se chystá, datum zatím není známé.`,
          }
        : {
            question: `When does season ${season} of ${name} come out?`,
            answer: when
              ? `Season ${season} of ${name} starts on ${when}.`
              : `Season ${season} of ${name} is on its way, but it has no release date yet.`,
          };
    }
    return cs
      ? {
          question: `Kdy vyjde další epizoda seriálu ${name}?`,
          answer: when
            ? `Právě se vysílá ${ordinal(season, locale)} řada. Její ${ordinal(next.episode_number, locale)} epizoda vyjde ${when}.`
            : `Právě se vysílá ${ordinal(season, locale)} řada, datum další epizody zatím není známé.`,
        }
      : {
          question: `When is the next episode of ${name}?`,
          answer: when
            ? `Season ${season} is airing now. Episode ${next.episode_number} comes out on ${when}.`
            : `Season ${season} is airing now; the date of the next episode isn't known yet.`,
        };
  }

  if (details.status === "Returning Series" && lastAired > 0) {
    const upcoming = lastAired + 1;
    return cs
      ? {
          question: `Bude ${ordinal(upcoming, locale)} řada seriálu ${name}?`,
          answer: `Seriál ${name} zrušený není, ale ${ordinal(upcoming, locale)} řada zatím nemá datum.`,
        }
      : {
          question: `Will there be a season ${upcoming} of ${name}?`,
          answer: `${name} hasn't been canceled, but season ${upcoming} has no release date yet.`,
        };
  }
  return null;
}

/**
 * Every episode end to end: the build's sum of the aired episodes when there
 * is one (`snapshot_runtime`), else TMDB's typical episode length times the
 * count. Without either, nothing – one episode's runtime is no stand-in for
 * the rest, and the finale TMDB lists last is often the longest.
 */
function bingeTime(
  details: TVShowDetails,
  locale: Locale,
  runtime: SeriesRuntime | undefined,
): TitleAnswer | null {
  const listed = (details.episode_run_time ?? []).filter((minutes) => minutes > 0);
  const typical =
    listed.length > 0
      ? Math.round(listed.reduce((sum, minutes) => sum + minutes, 0) / listed.length)
      : 0;
  const episodes = runtime?.episodes ?? details.number_of_episodes;
  const totalMinutes = runtime?.minutes ?? episodes * typical;
  if (!episodes || episodes < 2 || !totalMinutes || totalMinutes <= 0) return null;
  const perEpisode = Math.round(totalMinutes / episodes);

  const span =
    totalMinutes < 90
      ? formatCount(totalMinutes, locale, MINUTES_ACCUSATIVE)
      : formatCount(Math.round(totalMinutes / 60), locale, HOURS_ACCUSATIVE);
  const name = details.name;
  // Fewer aired than TMDB counts (`seasonCount` says how many): the sum is
  // of those, and the sentence says so rather than "all of it".
  if (airedSoFar(details, runtime) !== null) {
    return locale === "cs"
      ? {
          question: `Jak dlouho trvá zhlédnout celý seriál ${name}?`,
          answer: `Zatím odvysílané epizody seriálu ${name} trvají dohromady zhruba ${span}: ${formatCount(episodes, locale, EPISODES)} po asi ${formatCount(perEpisode, locale, MINUTES_LOCATIVE)}.`,
        }
      : {
          question: `How long does it take to watch all of ${name}?`,
          answer: `The episodes of ${name} aired so far take about ${span} to watch: ${formatCount(episodes, locale, EPISODES)} of around ${formatCount(perEpisode, locale, MINUTES_LOCATIVE)} each.`,
        };
  }
  return locale === "cs"
    ? {
        question: `Jak dlouho trvá zhlédnout celý seriál ${name}?`,
        answer: `Celý seriál ${name} trvá zhruba ${span}: ${formatCount(episodes, locale, EPISODES)} po asi ${formatCount(perEpisode, locale, MINUTES_LOCATIVE)}.`,
      }
    : {
        question: `How long does it take to watch all of ${name}?`,
        answer: `Watching all of ${name} takes about ${span}: ${formatCount(episodes, locale, EPISODES)} of around ${formatCount(perEpisode, locale, MINUTES_LOCATIVE)} each.`,
      };
}

/**
 * `runtime` is the build's sum of the episodes, passed apart from `details`:
 * the page swaps the snapshot for the browser's own answer once it loads, and
 * that answer has no sum, so the page keeps the snapshot's.
 */
export function tvAnswers(
  details: TVShowDetails,
  locale: Locale,
  runtime: SeriesRuntime | undefined = details.snapshot_runtime,
): TitleAnswer[] {
  return [
    seasonCount(details, locale, runtime),
    whatsNext(details, locale),
    whereToWatch("tv", details.name, details["watch/providers"], locale),
    bingeTime(details, locale, runtime),
    ...awardAnswers("tv", details.id, details.name, locale),
  ].filter((answer): answer is TitleAnswer => answer !== null);
}
