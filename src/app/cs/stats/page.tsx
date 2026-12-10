import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { BarChart3 } from "lucide-react";
import { WatchStatsContent } from "@/components/WatchStatsContent";

/**
 * The Czech counterpart of `app/(en)/stats/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Vaše statistiky",
  description:
    "Zhlédnuté hodiny, oblíbené žánry, desetiletí, ve kterých se pohybujete, a jak jsou rozložená vaše hodnocení.",
  noindex: true,
  locale: "cs",
});

export default function Page() {
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <BarChart3 className="size-4" aria-hidden="true" />
            Historie sledování
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">Vaše statistiky</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Spočítáno z toho, co má uloženo tento prohlížeč. Nic z toho se nikam neodesílá.
          </p>
        </div>

        <WatchStatsContent />
      </div>
    </div>
  );
}
