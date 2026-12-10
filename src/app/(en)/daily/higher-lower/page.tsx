import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft } from "lucide-react";
import { HigherLowerGame } from "@/components/HigherLowerGame";

// "Higher or lower" alone is a card game and a hundred other sites; the title
// says which one this is.
export const metadata: Metadata = pageMetadata({
  title: "Higher or Lower – Movie Ratings Game",
  description:
    "Which movie is rated higher? Two films, one score showing – guess the other and keep the streak going. Free, endless, no sign-up.",
  path: "/daily/higher-lower",
});

export default function HigherLowerPage() {
  return (
    <div className="page-container pb-8 pt-8 sm:pt-12">
      <div className="mx-auto mb-8 max-w-5xl animate-fade-up sm:mb-10">
        <Link
          href="/daily"
          prefetch={false}
          className="btn btn-ghost btn-sm -ml-3 mb-4 h-10"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Daily puzzle
        </Link>
        <h1 className="heading-display max-w-3xl text-4xl text-fg sm:text-5xl lg:text-6xl">
          Higher or lower: which movie is rated higher?
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Two films, one score showing. Guess whether the other scored higher or
          lower on TMDb and keep the run going. A tie counts in your favour.
        </p>
      </div>

      <HigherLowerGame />
    </div>
  );
}
