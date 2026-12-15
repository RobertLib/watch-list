import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { CalendarDays } from "lucide-react";
import { CalendarContent } from "@/components/CalendarContent";
import { CalendarFeeds } from "@/components/CalendarFeeds";

export const metadata: Metadata = pageMetadata({
  title: "Release Calendar",
  description:
    "Episode air dates and film release dates for titles you follow, with regional cinema dates where available and a calendar export.",
  noindex: true,
});

export default function CalendarPage() {
  return (
    <div className="page-container max-w-5xl pb-16 pt-10 sm:pt-14">
      <div className="mb-10 animate-fade-up sm:mb-12">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-inset ring-accent/25 shadow-[var(--shadow-glow)]">
          <CalendarDays className="size-7" aria-hidden="true" />
        </div>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Release Calendar</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Air dates for the series you are watching and release dates for the
          films on your watchlist. Regional cinema dates are used where available.
        </p>
      </div>

      <CalendarContent />
      <CalendarFeeds />
    </div>
  );
}
