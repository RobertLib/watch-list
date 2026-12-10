import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft, Swords } from "lucide-react";
import { WatchlistRanking } from "@/components/WatchlistRanking";

/**
 * The Czech counterpart of `app/(en)/watchlist/ranking/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Seřaďte svůj seznam",
  description:
    "Nikdo nedokáže seřadit osmdesát filmů, ale vybrat ze dvou zvládne každý. Stačí pár takových voleb a seznam se seřadí sám.",
  noindex: true,
  locale: "cs",
});

export default function WatchlistRankingPage() {
  return (
    <div className="page-container pb-16 pt-8 sm:pb-20 sm:pt-12">
      {/* On a wide screen the explanation stands to the left of the duel and
          stays there while the list below it scrolls; on anything narrower it
          comes first. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:items-start lg:gap-14 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:gap-20">
        <div className="lg:sticky lg:top-24">
          <Link
            href="/watchlist"
            prefetch={false}
            className="btn btn-ghost btn-sm -ml-3 mb-6 text-fg-subtle"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Můj seznam
          </Link>
          <header className="mb-8 animate-fade-up">
            <p className="eyebrow mb-3 flex items-center gap-2">
              <Swords className="size-4" aria-hidden="true" />
              Tváří v tvář
            </p>
            <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-[3.5rem]">
              Seřaďte svůj seznam
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted lg:text-base">
              Nikdo nedokáže seřadit osmdesát filmů. Vybrat ze dvou ale zvládne
              každý. Stačí pár takových voleb a pořadí vyjde samo.
            </p>
          </header>

          <ol className="mb-12 space-y-4 border-t border-line pt-6 text-sm leading-relaxed text-fg-muted sm:grid sm:grid-cols-3 sm:gap-6 sm:space-y-0 lg:mb-0 lg:block lg:space-y-5">
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                1
              </span>
              <span>
                Vybíráte ze dvou titulů z vlastního seznamu. Rychle, bez
                přemýšlení – prostě ten, který byste si pustili radši.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                2
              </span>
              <span>
                Každá odpověď posune oba tituly nahoru nebo dolů. Výhra nad
                titulem, který už máte vysoko, se počítá víc než výhra nad tím,
                který vysoko nemáte.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                3
              </span>
              <span>
                Po pár desítkách kol má váš seznam skutečné pořadí – osobní top
                desítku, kterou můžete sdílet odkazem, a jasnou první volbu na
                příště, až se nebudete moct rozhodnout.
              </span>
            </li>
          </ol>
        </div>

        <WatchlistRanking />
      </div>
    </div>
  );
}
