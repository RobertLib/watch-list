import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { ListPlus } from "lucide-react";
import { CollectionsManager } from "@/components/CollectionsManager";

/**
 * The Czech counterpart of `app/(en)/lists/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Vaše seznamy",
  description:
    "Kolekce, které jste si sestavili ze svého seznamu – uložené v tomto prohlížeči a sdílitelné odkazem.",
  noindex: true,
  locale: "cs",
});

export default function Page() {
  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <ListPlus className="size-4" aria-hidden="true" />
            Kolekce
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            Vaše seznamy
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
            Seznamy podle vás, uložené v tomto prohlížeči a sdílitelné odkazem.
          </p>
        </header>

        <CollectionsManager />
      </div>
    </div>
  );
}
