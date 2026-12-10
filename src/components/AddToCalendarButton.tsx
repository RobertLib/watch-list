"use client";

import { CalendarPlus, Check } from "lucide-react";
import { buildCalendarIcs } from "@/lib/calendar-ics";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import type { CalendarEvent } from "@/lib/release-calendar";
import { useLocale, useT } from "@/i18n/LocaleProvider";

/**
 * Hand the calendar to the visitor's own calendar app as an `.ics` download.
 *
 * Built in the browser rather than served from a route: the events are already
 * on this page, so a round trip would buy nothing.
 *
 * It is a snapshot: it holds the episodes that were scheduled the day it was
 * saved and never learns about the next season. There used to be a live feed
 * beside it that a calendar app could subscribe to, but that was a URL a server
 * answered, and this app no longer has one.
 */
export function AddToCalendarButton({ events }: { events: CalendarEvent[] }) {
  const [saved, markSaved] = useTransientFlag(3000);
  const locale = useLocale();
  const t = useT();

  if (events.length === 0) return null;

  function download() {
    const ics = buildCalendarIcs(events, {
      baseUrl: window.location.origin,
      now: new Date(),
      // A date sitting silently in a calendar is a date nobody sees. The alarm is
      // what makes the export worth doing.
      alarms: true,
      // The calendar's name, each event's title and its link back to the
      // title's page, all in the page's language.
      locale,
    });

    const url = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = t("watchlist-releases.ics", "watchlist-premiery.ics");
    link.click();
    // Revoking immediately can cancel the download in some browsers, so the
    // object URL is released once the click has certainly been handled.
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    markSaved();
  }

  return (
    <button
      onClick={download}
      className="btn btn-secondary"
    >
      {saved ? (
        <Check
          className="size-[18px] animate-pop text-success"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      ) : (
        <CalendarPlus className="size-[18px]" aria-hidden="true" />
      )}
      {saved
        ? t("Downloaded", "Staženo")
        : t("Add to my calendar", "Přidat do kalendáře")}
    </button>
  );
}
