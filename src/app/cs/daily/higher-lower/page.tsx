import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft } from "lucide-react";
import { HigherLowerGame } from "@/components/HigherLowerGame";

/**
 * The Czech counterpart of `app/(en)/daily/higher-lower/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Vyšší, nebo nižší – hra s hodnocením filmů",
  description:
    "Který film má vyšší hodnocení? Dva filmy, u jednoho vidíte skóre – odhadněte to druhé a udržte sérii. Zdarma, bez konce, bez registrace.",
  path: "/daily/higher-lower",
  locale: "cs",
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
          Denní hádanka
        </Link>
        <h1 className="heading-display max-w-3xl text-4xl text-fg sm:text-5xl lg:text-6xl">
          Vyšší, nebo nižší: který film má vyšší hodnocení?
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Dva filmy, u jednoho vidíte hodnocení. Odhadněte, jestli má ten druhý
          na TMDb vyšší, nebo nižší skóre, a pokračujte v sérii. Remíza se
          počítá ve váš prospěch.
        </p>
      </div>

      <HigherLowerGame />
    </div>
  );
}
