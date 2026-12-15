import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { CalendarDays } from "lucide-react";
import { CalendarContent } from "@/components/CalendarContent";
import { CalendarFeeds } from "@/components/CalendarFeeds";

/**
 * The Czech counterpart of `app/(en)/calendar/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Kalendář premiér",
  description:
    "Data vysílání epizod a premiér filmů, které sledujete – s regionálními daty uvedení v kinech, kde jsou k dispozici, a exportem do kalendáře.",
  noindex: true,
  locale: "cs",
});

export default function CalendarPage() {
  return (
    <div className="page-container max-w-5xl pb-16 pt-10 sm:pt-14">
      <div className="mb-10 animate-fade-up sm:mb-12">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-inset ring-accent/25 shadow-[var(--shadow-glow)]">
          <CalendarDays className="size-7" aria-hidden="true" />
        </div>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Kalendář premiér</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Data vysílání seriálů, které sledujete, a premiéry filmů z vašeho
          seznamu. Kde je to možné, použijeme datum uvedení v kinech ve vašem
          regionu.
        </p>
      </div>

      <CalendarContent />
      <CalendarFeeds />
    </div>
  );
}
