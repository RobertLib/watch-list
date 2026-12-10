import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft } from "lucide-react";
import { DailyArchiveGrid } from "@/components/DailyArchiveGrid";
import { StructuredData } from "@/components/StructuredData";
import { SITE_URL, absoluteUrl } from "@/lib/routes";

export const metadata: Metadata = pageMetadata({
  title: "Daily Puzzle Archive",
  description:
    "Every past daily film puzzle, playable at any time. Catch up on the days you missed and see how your streak holds up.",
  path: "/daily/archive",
});

export default function DailyArchivePage() {
  return (
    <div className="page-container pb-8 pt-8 sm:pt-12">
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            { name: "Daily puzzle", url: absoluteUrl("/daily") },
            { name: "Archive", url: absoluteUrl("/daily/archive") },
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
            Today&apos;s puzzle
          </Link>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">Puzzle archive</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Every puzzle that has run. Which ones you have played is kept in
            this browser, like everything else here.
          </p>
        </div>

        <DailyArchiveGrid />
      </div>
    </div>
  );
}
