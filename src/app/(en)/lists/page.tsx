import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { ListPlus } from "lucide-react";
import { CollectionsManager } from "@/components/CollectionsManager";

export const metadata: Metadata = pageMetadata({
  title: "Your Lists",
  description:
    "The collections you have built from your watchlist, kept in this browser and shareable as a link.",
  noindex: true,
});

export default function ListsPage() {
  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <ListPlus className="size-4" aria-hidden="true" />
            Collections
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            Your lists
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
            Lists of your own making, kept in this browser and shareable as a
            link.
          </p>
        </header>

        <CollectionsManager />
      </div>
    </div>
  );
}
