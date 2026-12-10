import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { StarIcon } from "@/components/icons";
import { RatedTitles } from "@/components/RatedTitles";

/**
 * The Czech counterpart of `app/(en)/ratings/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Moje hodnocení",
  description:
    "Všechny tituly, které jste ohodnotili na stupnici do deseti, s histogramem toho, jak doopravdy hodnotíte.",
  noindex: true,
  locale: "cs",
});

export default function Page() {
  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <StarIcon className="size-4 fill-accent" aria-hidden="true" />
            Vaše hodnocení
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            Všechno, co jste ohodnotili
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
            Vaše hodnocení na jednom místě – ať už titul na seznamu ještě máte, nebo je označený jako zhlédnutý.
          </p>
        </header>

        <RatedTitles />
      </div>
    </div>
  );
}
