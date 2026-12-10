import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft } from "lucide-react";
import { DailyArchiveGrid } from "@/components/DailyArchiveGrid";
import { StructuredData } from "@/components/StructuredData";
import { absoluteLocalizedUrl } from "@/lib/routes";

/**
 * The Czech counterpart of `app/(en)/daily/archive/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Archiv denních hádanek",
  description:
    "Všechny starší denní filmové hádanky, které si můžete kdykoli zahrát. Doženete dny, které jste vynechali, a uvidíte, jak si vede vaše série.",
  path: "/daily/archive",
  locale: "cs",
});

export default function DailyArchivePage() {
  return (
    <div className="page-container pb-8 pt-8 sm:pt-12">
      <StructuredData
        type="BreadcrumbList"
        locale="cs"
        data={{
          breadcrumbItems: [
            { name: "Domů", url: absoluteLocalizedUrl("/", "cs") },
            { name: "Denní hádanka", url: absoluteLocalizedUrl("/daily", "cs") },
            { name: "Archiv", url: absoluteLocalizedUrl("/daily/archive", "cs") },
          ],
        }}
      />

      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl animate-fade-up sm:mb-12">
          <Link
            href="/daily"
            prefetch={false}
            className="btn btn-ghost btn-sm -ml-3 mb-4 h-10"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Dnešní hádanka
          </Link>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">Archiv hádanek</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Všechny hádanky, které už proběhly. Které jste hráli, si pamatuje
            tento prohlížeč – stejně jako všechno ostatní tady.
          </p>
        </div>

        <DailyArchiveGrid />
      </div>
    </div>
  );
}
