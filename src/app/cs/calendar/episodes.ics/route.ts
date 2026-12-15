import { calendarFeedResponse } from "@/lib/calendar-feed-response";

/** A public calendar to subscribe to, written by the build (`calendar-feeds.ts`). */
export const dynamic = "force-static";

export function GET() {
  return calendarFeedResponse("episodes", "cs");
}
