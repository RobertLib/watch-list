import { describe, expect, it } from "vitest";
import { DEFAULT_REGION_FOR } from "@/i18n/locale";
import type { Episode, MovieDetails, TVShowDetails, WatchProvider } from "@/types/tmdb";
import {
  foldedServiceNames,
  movieAnswers,
  serviceNames,
  tvAnswers,
  type TitleAnswer,
} from "./title-answers";

const provider = (provider_id: number, provider_name: string): WatchProvider => ({
  provider_id,
  provider_name,
  logo_path: "/logo.png",
  display_priority: 1,
});

const NETFLIX = provider(8, "Netflix");
const NETFLIX_ADS = provider(1796, "Netflix Standard with Ads");
const HBO = provider(1899, "HBO Max");
const APPLE = provider(2, "Apple TV");
const GOOGLE = provider(3, "Google Play Movies");

function movie(overrides: Partial<MovieDetails> = {}): MovieDetails {
  return {
    id: 27205,
    title: "Počátek",
    runtime: 148,
    release_date: "2010-07-15",
    "watch/providers": { id: 27205, results: {} },
    release_dates: { id: 27205, results: [] },
    ...overrides,
  } as MovieDetails;
}

function show(overrides: Partial<TVShowDetails> = {}): TVShowDetails {
  return {
    id: 1396,
    name: "Perníkový táta",
    number_of_seasons: 5,
    number_of_episodes: 62,
    episode_run_time: [47],
    status: "Ended",
    last_air_date: "2013-09-29",
    next_episode_to_air: null,
    last_episode_to_air: episode(5, 16, "2013-09-29"),
    "watch/providers": { id: 1396, results: {} },
    ...overrides,
  } as TVShowDetails;
}

function episode(season: number, number: number, airDate: string | null, runtime: number | null = 47): Episode {
  return {
    id: season * 100 + number,
    name: "",
    overview: "",
    air_date: airDate,
    episode_number: number,
    season_number: season,
    still_path: null,
    vote_average: 0,
    runtime,
  };
}

const answerTo = (answers: { question: string; answer: string }[], start: string) =>
  answers.find((entry) => entry.question.startsWith(start))?.answer;

describe("the region the answers name", () => {
  it("is the page's own: the sentences say 'in the US' and 'v Česku'", () => {
    expect(DEFAULT_REGION_FOR).toEqual({ en: "US", cs: "CZ" });
  });
});

describe("serviceNames", () => {
  it("folds a service's ad tier into the service, whichever comes first", () => {
    expect(serviceNames([NETFLIX, NETFLIX_ADS, HBO], "en")).toBe("Netflix and HBO Max");
    expect(serviceNames([NETFLIX_ADS, HBO, NETFLIX], "cs")).toBe("HBO Max a Netflix");
  });

  it("names at most six services, then 'others'", () => {
    const many = Array.from({ length: 8 }, (_, i) => provider(i, `Service ${i}`));
    expect(serviceNames(many, "en")).toBe(
      "Service 0, Service 1, Service 2, Service 3, Service 4, Service 5, and others",
    );
    expect(serviceNames(many, "cs")).toMatch(/Service 5 a další$/);
  });
});

describe("where to watch", () => {
  const withProviders = (region: string, data: object) => ({
    "watch/providers": { id: 1, results: { [region]: { link: "", ...data } } },
  });

  it("names the streaming services, then where to rent or buy", () => {
    const answers = movieAnswers(
      movie(withProviders("CZ", { flatrate: [NETFLIX], rent: [APPLE, GOOGLE], buy: [APPLE] }) as Partial<MovieDetails>),
      "cs",
      "2026-12-14",
    );
    expect(answerTo(answers, "Kde sledovat")).toBe(
      "V Česku se dá film Počátek streamovat na službě Netflix. Půjčit nebo koupit si ho můžete na službách Apple TV a Google Play Movies.",
    );
  });

  it("says the verb there is: rent, buy, or both", () => {
    const rentOnly = movieAnswers(movie(withProviders("US", { rent: [APPLE] }) as Partial<MovieDetails>), "en", "");
    expect(answerTo(rentOnly, "Where")).toBe(
      "Počátek isn't streaming anywhere in the US right now, but you can rent it on Apple TV.",
    );
    const buyOnly = tvAnswers(show(withProviders("CZ", { buy: [APPLE] }) as Partial<TVShowDetails>), "cs");
    expect(answerTo(buyOnly, "Kde sledovat")).toBe(
      "Seriál Perníkový táta teď v Česku nejde streamovat. Koupit si ho můžete na službě Apple TV.",
    );
  });

  it("says when the region has nothing at all", () => {
    const answers = movieAnswers(movie(withProviders("US", {}) as Partial<MovieDetails>), "en", "");
    expect(answerTo(answers, "Where")).toBe(
      "Počátek isn't available to stream, rent or buy in the US right now.",
    );
  });

  it("says nothing when the page's region is missing from the data", () => {
    // A Czech page's answers are about Czechia: US providers say nothing of it.
    const answers = movieAnswers(movie(withProviders("US", { flatrate: [NETFLIX] }) as Partial<MovieDetails>), "cs", "");
    expect(answerTo(answers, "Kde sledovat")).toBeUndefined();
  });
});

describe("movieAnswers", () => {
  it("gives the length in hours and minutes, declined for the count", () => {
    expect(answerTo(movieAnswers(movie(), "cs", ""), "Jak dlouhý")).toBe(
      "Film Počátek trvá 2 hodiny 28 minut (148 minut).",
    );
    expect(answerTo(movieAnswers(movie({ runtime: 61 }), "cs", ""), "Jak dlouhý")).toBe(
      "Film Počátek trvá 1 hodinu 1 minutu (61 minut).",
    );
    expect(answerTo(movieAnswers(movie({ runtime: 120 }), "en", ""), "How long")).toBe(
      "Počátek is 2 hours long (120 minutes).",
    );
    expect(answerTo(movieAnswers(movie({ runtime: 45 }), "en", ""), "How long")).toBe(
      "Počátek is 45 minutes long.",
    );
    expect(answerTo(movieAnswers(movie({ runtime: 0 }), "en", ""), "How long")).toBeUndefined();
  });

  it("gives the release in the page's region's cinemas, in the right tense", () => {
    const regional = movie({
      release_dates: {
        id: 1,
        results: [{ iso_3166_1: "CZ", release_dates: [{ certification: "", iso_639_1: "", note: "", type: 3, release_date: "2010-07-22T00:00:00.000Z" }] }],
      },
    });
    expect(movieAnswers(regional, "cs", "2026-12-14")).toContainEqual({
      question: "Kdy měl film Počátek premiéru v českých kinech?",
      answer: "Do českých kin film Počátek vstoupil 22. července 2010.",
    });
    expect(movieAnswers(regional, "cs", "2010-07-01")).toContainEqual({
      question: "Kdy bude mít film Počátek premiéru v českých kinech?",
      answer: "Do českých kin film Počátek vstoupí 22. července 2010.",
    });
  });

  it("falls back to TMDB's first release, called a premiere", () => {
    expect(movieAnswers(movie(), "en", "2026-12-14")).toContainEqual({
      question: "When did Počátek come out?",
      answer: "Počátek premiered on July 15, 2010.",
    });
  });

  it("asks where first, then when, then how long", () => {
    const answers = movieAnswers(
      movie({ "watch/providers": { id: 1, results: { US: { link: "", flatrate: [NETFLIX] } } } }),
      "en",
      "",
    );
    expect(answers.map((entry) => entry.question)).toEqual([
      "Where can I watch Počátek?",
      "When did Počátek come out?",
      "How long is Počátek?",
    ]);
  });
});

describe("tvAnswers", () => {
  it("counts seasons and episodes in the accusative", () => {
    expect(answerTo(tvAnswers(show(), "cs"), "Kolik řad")).toBe("Seriál Perníkový táta má 5 řad a 62 epizod.");
    expect(answerTo(tvAnswers(show({ number_of_seasons: 1, number_of_episodes: 8 }), "cs"), "Kolik řad")).toBe(
      "Seriál Perníkový táta má 1 řadu a 8 epizod.",
    );
    expect(answerTo(tvAnswers(show({ number_of_seasons: 3, number_of_episodes: 24 }), "en"), "How many")).toBe(
      "Perníkový táta has 3 seasons and 24 episodes.",
    );
  });

  it("says an ended or canceled series has no next season", () => {
    expect(answerTo(tvAnswers(show(), "cs"), "Bude další řada")).toBe(
      "Ne, seriál Perníkový táta skončil. Poslední epizoda se vysílala 29. září 2013.",
    );
    expect(answerTo(tvAnswers(show({ status: "Canceled" }), "en"), "Will there be")).toBe(
      "No, Perníkový táta was canceled. Its last episode aired on September 29, 2013.",
    );
  });

  it("dates a season still to start", () => {
    const returning = show({
      status: "Returning Series",
      next_episode_to_air: episode(6, 1, "2027-01-15"),
    });
    expect(tvAnswers(returning, "cs")).toContainEqual({
      question: "Kdy vyjde 6. řada seriálu Perníkový táta?",
      answer: "6. řada seriálu Perníkový táta začne 15. ledna 2027.",
    });
    const undated = show({ status: "Returning Series", next_episode_to_air: episode(6, 1, null) });
    expect(answerTo(tvAnswers(undated, "en"), "When does season 6")).toBe(
      "Season 6 of Perníkový táta is on its way, but it has no release date yet.",
    );
  });

  it("dates the next episode of a season on air", () => {
    const airing = show({
      status: "Returning Series",
      last_episode_to_air: episode(2, 4, "2026-12-11"),
      next_episode_to_air: episode(2, 5, "2026-12-18"),
    });
    expect(tvAnswers(airing, "cs")).toContainEqual({
      question: "Kdy vyjde další epizoda seriálu Perníkový táta?",
      answer: "Právě se vysílá 2. řada. Její 5. epizoda vyjde 18. prosince 2026.",
    });
  });

  it("says a running series with nothing scheduled has no date yet", () => {
    expect(answerTo(tvAnswers(show({ status: "Returning Series" }), "en"), "Will there be a season 6")).toBe(
      "Perníkový táta hasn't been canceled, but season 6 has no release date yet.",
    );
  });

  it("dates a series that has not started", () => {
    const upcoming = show({
      status: "In Production",
      number_of_episodes: 0,
      last_air_date: null,
      last_episode_to_air: null,
      next_episode_to_air: episode(1, 1, "2027-03-03"),
    });
    const answers = tvAnswers(upcoming, "cs");
    expect(answers).toContainEqual({
      question: "Kdy vyjde seriál Perníkový táta?",
      answer: "Seriál Perníkový táta bude mít premiéru 3. března 2027.",
    });
    // No episodes yet: no count, no time to watch them.
    expect(answerTo(answers, "Kolik řad")).toBeUndefined();
    expect(answerTo(answers, "Jak dlouho")).toBeUndefined();
  });

  it("adds up the time to watch every episode", () => {
    expect(answerTo(tvAnswers(show(), "cs"), "Jak dlouho")).toBe(
      "Celý seriál Perníkový táta trvá zhruba 49 hodin: 62 epizod po asi 47 minutách.",
    );
    expect(answerTo(tvAnswers(show(), "en"), "How long")).toBe(
      "Watching all of Perníkový táta takes about 49 hours: 62 episodes of around 47 minutes each.",
    );
  });

  it("adds up the build's sum of the aired episodes when it has one", () => {
    // TMDB lists no typical runtime for most series now; the build reads the
    // seasons and adds up what has aired.
    const answers = tvAnswers(show({ episode_run_time: [], number_of_episodes: 42 }), "cs", {
      episodes: 42,
      minutes: 2724,
    });
    expect(answerTo(answers, "Jak dlouho")).toBe(
      "Celý seriál Perníkový táta trvá zhruba 45 hodin: 42 epizod po asi 65 minutách.",
    );
    const short = tvAnswers(show({ episode_run_time: [], number_of_episodes: 3 }), "en", { episodes: 3, minutes: 75 });
    expect(answerTo(short, "How long")).toBe(
      "Watching all of Perníkový táta takes about 75 minutes: 3 episodes of around 25 minutes each.",
    );
  });

  it("reads the sum from the snapshot by default", () => {
    const answers = tvAnswers(show({ episode_run_time: [], snapshot_runtime: { episodes: 62, minutes: 2994 } }), "en");
    expect(answerTo(answers, "How long")).toBe(
      "Watching all of Perníkový táta takes about 50 hours: 62 episodes of around 48 minutes each.",
    );
  });

  it("does not take one episode's runtime for all of them", () => {
    // Stranger Things' finale ran 129 minutes: 42 of those would be 90 hours.
    const finale = show({ episode_run_time: [], last_episode_to_air: episode(5, 8, "2025-12-31", 129) });
    expect(answerTo(tvAnswers(finale, "en"), "How long")).toBeUndefined();
  });

  it("says how many of the episodes have aired when TMDB counts announced ones too", () => {
    const airing = show({ status: "Returning Series", number_of_seasons: 2, number_of_episodes: 18, episode_run_time: [] });
    const sum = { episodes: 14, minutes: 700 };
    expect(answerTo(tvAnswers(airing, "en", sum), "How many")).toBe(
      "Perníkový táta has 2 seasons and 18 episodes, 14 aired so far.",
    );
    expect(answerTo(tvAnswers(airing, "en", sum), "How long")).toBe(
      "The episodes of Perníkový táta aired so far take about 12 hours to watch: 14 episodes of around 50 minutes each.",
    );
    expect(answerTo(tvAnswers(airing, "cs", sum), "Kolik řad")).toBe(
      "Seriál Perníkový táta má 2 řady a 18 epizod, zatím vyšlo 14.",
    );
    expect(answerTo(tvAnswers(airing, "cs", sum), "Jak dlouho")).toBe(
      "Zatím odvysílané epizody seriálu Perníkový táta trvají dohromady zhruba 12 hodin: 14 epizod po asi 50 minutách.",
    );
    // The Czech verb agrees with the count.
    const fewer = (episodes: number) =>
      answerTo(tvAnswers(airing, "cs", { episodes, minutes: episodes * 50 }), "Kolik řad");
    expect(fewer(1)).toBe("Seriál Perníkový táta má 2 řady a 18 epizod, zatím vyšla 1.");
    expect(fewer(3)).toBe("Seriál Perníkový táta má 2 řady a 18 epizod, zatím vyšly 3.");
    // Every episode aired: one number, as before.
    expect(answerTo(tvAnswers(airing, "en", { episodes: 18, minutes: 900 }), "How many")).toBe(
      "Perníkový táta has 2 seasons and 18 episodes.",
    );
  });
});

describe("tvAnswers around specials (season 0)", () => {
  const season = (season_number: number, air_date: string | null) =>
    ({ id: season_number, name: "", overview: "", poster_path: null, season_number, episode_count: 8, air_date, vote_average: 0 });
  const seasons = [
    season(0, "2021-12-24"),
    season(1, "2021-03-01"),
    season(2, "2022-03-01"),
    season(3, "2023-03-01"),
    season(4, "2024-03-01"),
    season(5, null),
  ];

  it("dates the next season when a special aired last, not a premiere", () => {
    const afterSpecial = show({
      status: "Returning Series",
      seasons,
      last_air_date: "2025-12-25",
      last_episode_to_air: episode(0, 4, "2025-12-25"),
      next_episode_to_air: episode(5, 1, "2027-04-01"),
    });
    expect(tvAnswers(afterSpecial, "en")).toContainEqual({
      question: "When does season 5 of Perníkový táta come out?",
      answer: "Season 5 of Perníkový táta starts on April 1, 2027.",
    });
    expect(answerTo(tvAnswers(afterSpecial, "en"), "When does Perníkový táta come out")).toBeUndefined();
    // Nothing scheduled: the regular run's answer, not silence.
    expect(answerTo(tvAnswers({ ...afterSpecial, next_episode_to_air: null }, "cs"), "Bude 5. řada")).toBe(
      "Seriál Perníkový táta zrušený není, ale 5. řada zatím nemá datum.",
    );
    // Without dated seasons, a next season 5 still means four came before.
    expect(answerTo(tvAnswers({ ...afterSpecial, seasons: [] }, "en"), "When does season 5")).toBe(
      "Season 5 of Perníkový táta starts on April 1, 2027.",
    );
  });

  it("names a special next as a special, never season 0", () => {
    const special = show({
      status: "Returning Series",
      seasons,
      last_air_date: "2024-04-19",
      last_episode_to_air: episode(4, 8, "2024-04-19"),
      next_episode_to_air: episode(0, 12, "2026-12-25"),
    });
    expect(tvAnswers(special, "en")).toContainEqual({
      question: "When is the next episode of Perníkový táta?",
      answer: "The next episode of Perníkový táta is a special, out on December 25, 2026.",
    });
    expect(tvAnswers(special, "cs")).toContainEqual({
      question: "Kdy vyjde další epizoda seriálu Perníkový táta?",
      answer: "Příští epizoda seriálu Perníkový táta je speciál a vyjde 25. prosince 2026.",
    });
    for (const locale of ["en", "cs"] as const) {
      const text = tvAnswers({ ...special, next_episode_to_air: episode(0, 1, "2026-12-25") }, locale)
        .map((entry) => `${entry.question} ${entry.answer}`)
        .join(" ");
      expect(text).not.toMatch(/season 0|0\. řad/i);
    }
    // A special with no date yet: the regular run's answer stands.
    expect(answerTo(tvAnswers({ ...special, next_episode_to_air: episode(0, 12, null) }, "en"), "Will there be")).toBe(
      "Perníkový táta hasn't been canceled, but season 5 has no release date yet.",
    );
  });
});

describe("foldedServiceNames", () => {
  it("folds a channel resold through Amazon or Apple into its service", () => {
    expect(
      foldedServiceNames([
        provider(1773, "SkyShowtime"),
        provider(2412, "Sky Showtime Amazon Channel"),
        provider(1899, "HBO Max"),
        provider(2333, "Paramount+ Apple TV Channel"),
      ]),
    ).toEqual(["SkyShowtime", "HBO Max", "Paramount+"]);
  });
});

describe("award answers", () => {
  const entryFor = (answers: TitleAnswer[], start: string) =>
    answers.find((entry) => entry.question.startsWith(start));

  it("says the year once when two Oscars came the same night", () => {
    const parasite = movie({ id: 496243, title: "Parasite" });
    expect(entryFor(movieAnswers(parasite, "en", "2026-12-15"), "Did Parasite win")).toEqual({
      question: "Did Parasite win an Oscar?",
      answer: "Yes. Parasite won the Oscar for Best Picture and the Oscar for Best International Feature in 2020.",
      link: { href: "/awards/oscar-best-picture", label: "Every winner of the Oscar for Best Picture" },
    });
    const parazit = movie({ id: 496243, title: "Parazit" });
    expect(answerTo(movieAnswers(parazit, "cs", "2026-12-15"), "Získal")).toBe(
      "Ano. Film Parazit získal Oscara za nejlepší film a Oscara za nejlepší mezinárodní film v roce 2020.",
    );
  });

  it("lists a series' years, and asks about each award family on its own", () => {
    expect(entryFor(tvAnswers(show(), "cs"), "Získal")).toMatchObject({
      question: "Získal seriál Perníkový táta cenu Emmy?",
      answer: "Ano. Seriál Perníkový táta získal cenu Emmy za nejlepší dramatický seriál v letech 2013 a 2014.",
      link: { href: "/awards/emmy-drama-series" },
    });
    // Kolja won the Czech Lion for 1996 and the Oscar at the 1997 ceremony.
    const kolja = movieAnswers(movie({ id: 784, title: "Kolja" }), "cs", "2026-12-15");
    expect(answerTo(kolja, "Získal film Kolja Českého lva")).toBe(
      "Ano. Film Kolja získal Českého lva za nejlepší film za rok 1996.",
    );
    expect(answerTo(kolja, "Získal film Kolja Oscara")).toBe(
      "Ano. Film Kolja získal Oscara za nejlepší mezinárodní film v roce 1997.",
    );
  });

  it("asks about a nomination only for the latest year, and never says no", () => {
    const agent = movie({ id: 1220564, title: "Tajný agent" });
    expect(entryFor(movieAnswers(agent, "cs", "2026-12-15"), "Byl film")).toMatchObject({
      question: "Byl film Tajný agent nominován na Oscara?",
      answer:
        "Ano. Film Tajný agent byl v roce 2026 nominován na Oscara za nejlepší film a Oscara za nejlepší mezinárodní film.",
    });
    expect(
      movieAnswers(movie(), "en", "2026-12-15").some((answer) => /Oscar|Emmy|Lion/.test(answer.question)),
    ).toBe(false);
  });

  it("never calls a comedy a drama winner: 1957's series awards went by length", () => {
    const caesar = tvAnswers(show({ id: 11389, name: "Caesar's Hour" }), "en");
    expect(answerTo(caesar, "Did Caesar's Hour win")).toBe(
      "Yes. Caesar's Hour won the Emmy for Outstanding Comedy Series in 1957.",
    );
    const bilko = tvAnswers(show({ id: 11747, name: "The Phil Silvers Show" }), "en");
    expect(answerTo(bilko, "Did The Phil Silvers Show win")).toBe(
      "Yes. The Phil Silvers Show won the Emmy for Outstanding Comedy Series in 1956, 1957, and 1958.",
    );
  });
});
