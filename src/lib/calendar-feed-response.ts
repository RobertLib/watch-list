import type { Locale } from "@/i18n/locale";
import { DEFAULT_REFRESH_HOURS, buildCalendarIcs } from "./calendar-ics";
import { calendarFeedDescription, calendarFeedName, type CalendarFeedKind } from "./calendar-feeds";
import { getCalendarFeedSnapshot } from "./build-time-tmdb";
import { SITE_URL } from "./routes";

/**
 * The body of `/calendar/<kind>.ics`, written once per build.
 *
 * A build without TMDB (CI's) writes a valid calendar with nothing in it, like
 * every other snapshot that falls back; a deployment always has the token.
 */
export async function calendarFeedResponse(kind: CalendarFeedKind, locale: Locale): Promise<Response> {
  const events = (await getCalendarFeedSnapshot(kind, locale)) ?? [];
  const ics = buildCalendarIcs(events, {
    baseUrl: SITE_URL,
    now: new Date(),
    locale,
    calendarName: calendarFeedName(kind, locale),
    calendarDescription: calendarFeedDescription(kind, locale),
    // The file changes once a day, with the build; asking more often buys nothing.
    refreshHours: DEFAULT_REFRESH_HOURS,
  });
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
}
