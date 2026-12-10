import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { Dices } from "lucide-react";
import { TonightPicker } from "@/components/TonightPicker";

/**
 * The Czech counterpart of `app/(en)/tonight/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Výběr na dnešní večer",
  description:
    "Nemůžete se rozhodnout? Zužte svůj seznam na jediný titul podle délky, nálady a toho, co právě můžete streamovat.",
  noindex: true,
  locale: "cs",
});

export default function Page() {
  return (
    <div className="page-container max-w-4xl pb-16 pt-10 sm:pt-14">
      <div className="mb-10 animate-fade-up sm:mb-12">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-inset ring-accent/25 shadow-[var(--shadow-glow)]">
          <Dices className="size-7" aria-hidden="true" />
        </div>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Dnes večer</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Jeden titul z vašeho vlastního seznamu, vybraný na večer, který máte před sebou. Žádná další mřížka k procházení.
        </p>
      </div>

      <TonightPicker />
    </div>
  );
}
