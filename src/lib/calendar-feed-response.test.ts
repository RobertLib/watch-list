import { afterEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "./release-calendar";

const getCalendarFeedSnapshot = vi.fn();
vi.mock("./build-time-tmdb", () => ({
  getCalendarFeedSnapshot: (...args: unknown[]) => getCalendarFeedSnapshot(...args),
}));

const { calendarFeedResponse } = await import("./calendar-feed-response");

const premiere: CalendarEvent = {
  key: "cinema-cs-movie-1",
  id: 1,
  mediaType: "movie",
  slug: "duna-cast-treti-1",
  title: "Duna: Část třetí",
  posterPath: null,
  date: "2026-12-17",
  movieReleaseSource: "regional-theatrical",
  seasonNumber: null,
  episodeNumber: null,
  episodeName: null,
  stillPath: null,
};

afterEach(() => getCalendarFeedSnapshot.mockReset());

describe("calendarFeedResponse", () => {
  it("serves a named calendar that asks to be fetched again", async () => {
    getCalendarFeedSnapshot.mockResolvedValue([premiere]);

    const response = await calendarFeedResponse("cinema", "cs");
    const body = await response.text();

    expect(getCalendarFeedSnapshot).toHaveBeenCalledWith("cinema", "cs");
    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    expect(body).toContain("X-WR-CALNAME:WatchList – premiéry v kinech");
    expect(body).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT12H");
    expect(body).toContain("SUMMARY:Duna: Část třetí – v kinech");
    expect(body).toContain("UID:cinema-cs-movie-1@watch-list.me");
    expect(body).toMatch(/URL:https:\/\/[^/]+\/cs\/movie\?id=duna-cast-treti-1/);
    // Nobody asked for an alarm on sixty films.
    expect(body).not.toContain("BEGIN:VALARM");
  });

  it("writes an empty calendar when the build has no TMDB", async () => {
    getCalendarFeedSnapshot.mockResolvedValue(null);

    const body = await (await calendarFeedResponse("episodes", "en")).text();

    expect(body).toContain("X-WR-CALNAME:WatchList: new episodes");
    expect(body).not.toContain("BEGIN:VEVENT");
  });
});
