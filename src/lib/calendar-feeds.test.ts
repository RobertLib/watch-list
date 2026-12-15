import { describe, expect, it } from "vitest";
import {
  calendarFeedPath,
  calendarFeedUrl,
  calendarFeedWindow,
  cinemaFeedEvents,
  episodeFeedEvents,
  feedCandidateIds,
  feedDayShift,
  feedSeasons,
  googleCalendarUrl,
  isDailyProgramme,
  isFeedShow,
  publishedFeedIds,
  webcalUrl,
  type FeedShow,
} from "./calendar-feeds";
import { buildCalendarIcs } from "./calendar-ics";
import type { Episode, MovieDetails, SeasonDetails, TVShowDetails } from "@/types/tmdb";

const WINDOW = { from: "2026-12-01", to: "2027-03-15" };

function film(id: number, title: string, dates: Array<{ region: string; type: number; date: string }>, primary = "2026-10-01"): MovieDetails {
  const regions = new Map<string, Array<{ type: number; release_date: string }>>();
  for (const { region, type, date } of dates) {
    regions.set(region, [...(regions.get(region) ?? []), { type, release_date: `${date}T00:00:00.000Z` }]);
  }
  return {
    id,
    title,
    original_title: title,
    release_date: primary,
    release_dates: {
      results: [...regions].map(([iso, entries]) => ({
        iso_3166_1: iso,
        release_dates: entries.map((entry) => ({ ...entry, certification: "", iso_639_1: "", note: "" })),
      })),
    },
  } as unknown as MovieDetails;
}

function episode(season: number, number: number, airDate: string | null, name = `Episode ${number}`): Episode {
  return {
    id: season * 100 + number,
    name,
    overview: "",
    air_date: airDate,
    season_number: season,
    episode_number: number,
    still_path: null,
    vote_average: 0,
    runtime: null,
  };
}

function show(id: number, name: string, episodes: Episode[]): FeedShow {
  return {
    details: { id, name, original_name: name } as unknown as TVShowDetails,
    seasons: [{ season_number: episodes[0]?.season_number ?? 1, episodes } as unknown as SeasonDetails],
  };
}

describe("calendar feed addresses", () => {
  it("puts each language's feed in its own tree", () => {
    expect(calendarFeedPath("cinema", "en")).toBe("/calendar/cinema.ics");
    expect(calendarFeedPath("episodes", "cs")).toBe("/cs/calendar/episodes.ics");
    expect(calendarFeedUrl("cinema", "cs")).toMatch(/^https:\/\/[^/]+\/cs\/calendar\/cinema\.ics$/);
  });

  it("offers the address to calendar apps as webcal", () => {
    expect(webcalUrl("https://www.watch-list.me/calendar/cinema.ics")).toBe(
      "webcal://www.watch-list.me/calendar/cinema.ics",
    );
  });

  it("fills in Google Calendar's add-by-URL", () => {
    const url = new URL(googleCalendarUrl("https://www.watch-list.me/calendar/cinema.ics"));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("cid")).toBe("webcal://www.watch-list.me/calendar/cinema.ics");
  });

  it("keeps two weeks behind and looks further ahead for films than episodes", () => {
    expect(calendarFeedWindow("cinema", "2026-12-15")).toEqual({ from: "2026-12-01", to: "2027-03-15" });
    expect(calendarFeedWindow("episodes", "2026-12-15")).toEqual({ from: "2026-12-01", to: "2027-01-29" });
  });
});

describe("cinemaFeedEvents", () => {
  it("lists films by the region's own cinema date, in date order", () => {
    const events = cinemaFeedEvents(
      [
        film(2, "Dune: Part Three", [{ region: "CZ", type: 3, date: "2026-12-17" }, { region: "US", type: 3, date: "2026-12-18" }]),
        film(1, "Zootopia 2", [{ region: "CZ", type: 3, date: "2026-12-03" }]),
      ],
      "CZ",
      WINDOW,
      "cs",
    );

    expect(events.map((event) => [event.title, event.date])).toEqual([
      ["Zootopia 2", "2026-12-03"],
      ["Dune: Part Three", "2026-12-17"],
    ]);
    expect(events[0]).toMatchObject({
      key: "cinema-cs-movie-1",
      mediaType: "movie",
      slug: "zootopia-2-1",
      movieReleaseSource: "regional-theatrical",
    });
  });

  it("leaves out a film with no cinema date in the region", () => {
    const events = cinemaFeedEvents(
      [film(3, "Elsewhere", [{ region: "US", type: 3, date: "2026-12-20" }], "2026-12-20")],
      "CZ",
      WINDOW,
      "cs",
    );

    expect(events).toEqual([]);
  });

  it("leaves out a re-screening of a film that first opened years ago", () => {
    const events = cinemaFeedEvents(
      [film(4, "Home Alone", [
        { region: "CZ", type: 3, date: "1991-08-01" },
        { region: "CZ", type: 3, date: "2026-12-20" },
      ])],
      "CZ",
      WINDOW,
      "cs",
    );

    expect(events).toEqual([]);
  });

  it("takes a limited release when there is no wide one, and lists a film once", () => {
    const limited = film(5, "Small Film", [{ region: "CZ", type: 2, date: "2027-01-08" }]);
    const events = cinemaFeedEvents([limited, limited], "CZ", WINDOW, "cs");

    expect(events.map((event) => event.date)).toEqual(["2027-01-08"]);
  });
});

describe("which series and seasons the episode feed reads", () => {
  it("skips news, kids, reality, soap and talk", () => {
    expect(isFeedShow({ genre_ids: [18, 9648] })).toBe(true);
    for (const genre of [10762, 10763, 10764, 10766, 10767]) {
      expect(isFeedShow({ genre_ids: [35, genre] })).toBe(false);
    }
  });

  it("reads the season that last aired and the one airing next, once each", () => {
    expect(feedSeasons({ last_episode_to_air: episode(2, 8, "2026-11-30"), next_episode_to_air: episode(3, 1, "2027-01-10") })).toEqual([2, 3]);
    expect(feedSeasons({ last_episode_to_air: episode(4, 3, "2026-12-08"), next_episode_to_air: episode(4, 4, "2026-12-15") })).toEqual([4]);
    expect(feedSeasons({ last_episode_to_air: episode(0, 1, "2026-12-01"), next_episode_to_air: null })).toEqual([]);
  });

  it("tells a daily programme from a weekly one", () => {
    expect(isDailyProgramme(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"])).toBe(true);
    expect(isDailyProgramme(["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29"])).toBe(false);
    expect(isDailyProgramme(["2026-12-01", "2026-12-02"])).toBe(false);
  });

  // The median gap this replaced classed a Saturday-and-Sunday series as daily
  // on most days' builds and weekly on the rest, so it left subscribers'
  // calendars and came back twice a week. A weekly rhythm has to get the same
  // answer wherever the window cuts it.
  it.each([
    { rhythm: "Saturday and Sunday", weekdays: [6, 0], daily: false },
    { rhythm: "Monday and Tuesday", weekdays: [1, 2], daily: false },
    { rhythm: "Monday, Wednesday and Friday", weekdays: [1, 3, 5], daily: false },
    { rhythm: "Monday to Wednesday", weekdays: [1, 2, 3], daily: false },
    { rhythm: "weekly", weekdays: [4], daily: false },
    { rhythm: "Monday to Thursday", weekdays: [1, 2, 3, 4], daily: true },
    { rhythm: "Monday to Friday", weekdays: [1, 2, 3, 4, 5], daily: true },
    { rhythm: "every day", weekdays: [0, 1, 2, 3, 4, 5, 6], daily: true },
  ])("gives a $rhythm series one answer at every window position", ({ weekdays, daily }) => {
    const airDays: string[] = [];
    for (let day = new Date("2026-10-01T00:00:00Z"); day < new Date("2027-04-01T00:00:00Z"); day.setUTCDate(day.getUTCDate() + 1)) {
      if (weekdays.includes(day.getUTCDay())) airDays.push(day.toISOString().slice(0, 10));
    }

    const answers = new Set<boolean>();
    for (let offset = 0; offset < 21; offset += 1) {
      const today = new Date(Date.UTC(2026, 11, 1 + offset)).toISOString().slice(0, 10);
      const { from, to } = calendarFeedWindow("episodes", today);
      answers.add(isDailyProgramme(airDays.filter((day) => day >= from && day <= to)));
    }

    expect([...answers]).toEqual([daily]);
  });

  it("does not take a premiere week of four nights for a daily programme", () => {
    expect(isDailyProgramme(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-11", "2026-12-18"])).toBe(false);
  });
});

describe("the Czech feed's day for a US evening network", () => {
  const networks = (...ids: number[]) => ids.map((id) => ({ id, name: "", logo_path: null, origin_country: "US" }));

  it("moves a US cable or broadcast episode to the next day in Czech only", () => {
    expect(feedDayShift({ networks: networks(49) }, "cs")).toBe(1);
    expect(feedDayShift({ networks: networks(6) }, "cs")).toBe(1);
    expect(feedDayShift({ networks: networks(49) }, "en")).toBe(0);
  });

  it("keeps a streaming original on its own date", () => {
    for (const streaming of [213, 1024, 2739, 2552, 3186, 453, 4330, 3353]) {
      expect(feedDayShift({ networks: networks(streaming) }, "cs")).toBe(0);
    }
    expect(feedDayShift({ networks: [] } as unknown as TVShowDetails, "cs")).toBe(0);
  });

  it("dates, windows and groups the moved episodes by the Czech day", () => {
    const hbo = (locale: "en" | "cs") => episodeFeedEvents(
      [{
        details: { id: 100088, name: "The Last of Us", networks: networks(49) } as unknown as TVShowDetails,
        seasons: [{
          season_number: 3,
          episodes: [
            episode(3, 1, "2026-11-30", "Too early by a day"),
            episode(3, 2, "2027-03-15", "Last day of the window"),
          ],
        } as unknown as SeasonDetails],
      }],
      WINDOW,
      locale,
    );

    expect(hbo("cs").map((event) => [event.date, event.key])).toEqual([
      ["2026-12-01", "episodes-cs-tv-100088-3-1"],
    ]);
    expect(hbo("en").map((event) => event.date)).toEqual(["2027-03-15"]);
  });
});

describe("reading the published feed back", () => {
  it("finds every title the file holds, folded lines and all, once each", () => {
    const longName = "A title long enough that its summary line has to be folded across two lines";
    const ics = buildCalendarIcs(
      [
        ...episodeFeedEvents(
          [
            show(1399, longName, [episode(1, 1, "2026-12-05", "Pilot"), episode(1, 2, "2026-12-12", "Second")]),
            show(42, "Other", [episode(2, 3, "2026-12-06", "Third")]),
          ],
          WINDOW,
          "en",
        ),
      ],
      { baseUrl: "https://www.watch-list.me", now: new Date("2026-12-15T04:17:00Z"), locale: "en" },
    );

    expect(publishedFeedIds(ics, "episodes", "en")).toEqual([1399, 42]);
    expect(publishedFeedIds(ics, "episodes", "cs")).toEqual([]);
    expect(publishedFeedIds(ics, "cinema", "en")).toEqual([]);
  });

  it("reads a film's id from the cinema feed", () => {
    const ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:cinema-cs-movie-6\r\n 93134@watch-list.me\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
    expect(publishedFeedIds(ics, "cinema", "cs")).toEqual([693134]);
    expect(publishedFeedIds("not a calendar", "cinema", "cs")).toEqual([]);
  });

  it("keeps every published title beside today's most popular", () => {
    expect(feedCandidateIds([5, 4, 3, 2, 1], [9, 4, 8], 3)).toEqual([5, 4, 3, 9, 8]);
    expect(feedCandidateIds([1, 1, 2], [], 3)).toEqual([1, 2]);
    // A backstop, not a cut a feed is expected to reach.
    expect(feedCandidateIds([1], [2, 3, 4, 5], 1)).toEqual([1, 2, 3]);
  });
});

describe("episodeFeedEvents", () => {
  it("lists each episode in the window under its series, keeping a real name", () => {
    const events = episodeFeedEvents(
      [show(10, "The Gilded Age", [
        episode(4, 5, "2026-11-29", "Too early"),
        episode(4, 6, "2026-12-06", "Mrs. Russell Goes Out"),
        episode(4, 7, "2026-12-13", "Episode 7"),
        episode(4, 8, null),
      ])],
      WINDOW,
      "en",
    );

    expect(events).toEqual([
      expect.objectContaining({
        key: "episodes-en-tv-10-4-6",
        slug: "the-gilded-age-10",
        date: "2026-12-06",
        seasonNumber: 4,
        episodeNumber: 6,
        episodeName: "Mrs. Russell Goes Out",
        lastEpisodeNumber: null,
      }),
      expect.objectContaining({ date: "2026-12-13", episodeNumber: 7, episodeName: null }),
    ]);
  });

  it("drops the names TMDB makes up in Czech too", () => {
    const events = episodeFeedEvents(
      [show(11, "Elsbeth", [episode(4, 7, "2026-12-03", "7. epizoda"), episode(4, 8, "2026-12-10", "Díl 8")])],
      WINDOW,
      "cs",
    );

    expect(events.map((event) => event.episodeName)).toEqual([null, null]);
  });

  it("makes one event of a season released in one go", () => {
    const events = episodeFeedEvents(
      [show(12, "Fanfare", Array.from({ length: 8 }, (_, index) => episode(1, 8 - index, "2026-12-11", `Part ${8 - index}`)))],
      WINDOW,
      "en",
    );

    expect(events).toEqual([
      expect.objectContaining({ episodeNumber: 1, lastEpisodeNumber: 8, episodeName: null }),
    ]);
  });

  it("leaves out a daily programme whatever its genre", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"];
    const events = episodeFeedEvents(
      [show(13, "Morning Show", days.map((day, index) => episode(31, 60 + index, day)))],
      WINDOW,
      "en",
    );

    expect(events).toEqual([]);
  });

  it("orders the whole feed by day, then title", () => {
    const events = episodeFeedEvents(
      [
        show(14, "Zebra", [episode(1, 1, "2026-12-05", "Pilot")]),
        show(15, "Aardvark", [episode(1, 1, "2026-12-05", "Pilot"), episode(1, 2, "2026-12-02", "Earlier")]),
      ],
      WINDOW,
      "en",
    );

    expect(events.map((event) => `${event.date} ${event.title}`)).toEqual([
      "2026-12-02 Aardvark",
      "2026-12-05 Aardvark",
      "2026-12-05 Zebra",
    ]);
  });
});
