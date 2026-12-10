import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { BarChart3 } from "lucide-react";
import { WatchStatsContent } from "@/components/WatchStatsContent";

export const metadata: Metadata = pageMetadata({
  title: "Your Stats",
  description:
    "Hours watched, top genres, the decades you live in and how your own scores are spread.",
  noindex: true,
});

export default function StatsPage() {
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <BarChart3 className="size-4" aria-hidden="true" />
            Watch history
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">Your stats</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Worked out from what this browser holds. Nothing here has been sent
            anywhere.
          </p>
        </div>

        <WatchStatsContent />
      </div>
    </div>
  );
}
