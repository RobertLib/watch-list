import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHero } from "@/components/PageHero";
import { MoviesContent } from "@/components/MoviesContent";
import { getMovieSectionsSnapshot } from "@/lib/build-time-tmdb";

/**
 * The Czech counterpart of `app/(en)/movies/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the headings, the editorial copy – is
 * written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Filmy – co sledovat a kde",
  description:
    "Trendy filmy, novinky v kinech, připravované premiéry i nejlépe hodnocené snímky. Filtrujte podle žánru, hodnocení, roku a služeb, které máte.",
  path: "/movies",
  locale: "cs",
});

export default async function MoviesPage() {
  const snapshot = await getMovieSectionsSnapshot("cs");

  return (
    <div>
      <PageHero
        title="Filmy"
        description="Novinky, trháky a filmy, které stojí za to vidět"
        mediaType="movie"
      />

      <div className="page-container pb-8 pt-4 sm:pt-6">
        <MoviesContent snapshot={snapshot} />

        <section
          aria-labelledby="movies-guide-heading"
          className="mt-20 grid gap-10 border-t border-line pt-16 sm:mt-24 sm:pt-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16"
        >
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2
              id="movies-guide-heading"
              className="heading-display text-4xl text-fg sm:text-5xl"
            >
              Najděte svůj další oblíbený film
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
              Od oscarových dramat po letní trháky – WatchList vám pomůže
              zorientovat se v obrovském světě filmu. Přehledy se každý den
              aktualizují o nejnovější premiéry, kasovní hity i skryté klenoty
              všech žánrů, takže vždy objevíte něco nového, ať jste příležitostný
              divák, nebo zapálený filmový fanoušek.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filmy podle streamovací služby
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Zobrazte si filmy, které najdete na Netflixu, HBO Max, Disney+,
                Prime Video, Apple TV, SkyShowtime, Oneplay a dalších
                streamovacích službách. Uvidíte přesně, co máte v rámci svých
                předplatných – bez příplatků, bez hádání a bez přeskakování mezi
                aplikacemi.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filtr podle žánru, hodnocení a roku
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Ať máte chuť na akční jízdu, oddechovou romantickou komedii,
                dokument, který vás přiměje k zamyšlení, nebo horor, při kterém
                vám běhá mráz po zádech, žánrové filtry vám nabídku okamžitě
                zúží. V kombinaci s hodnocením a rokem vydání rychle najdete
                přesně to, na co máte dnes večer náladu.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                V kinech, připravované a nejlépe hodnocené
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Sledujte, co právě běží v kinech, podívejte se na připravované
                premiéry dřív, než dorazí, nebo projděte nejlépe hodnocené filmy
                všech dob podle hodnocení diváků. WatchList načítá aktuální
                data, takže přehledy vždy odpovídají tomu, co se skutečně hraje
                a co diváci opravdu oceňují.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Uložte si filmy na svůj seznam
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Zaujal vás tip z recenze, trailer nebo doporučení od přátel?
                Přidejte si film na seznam jedním kliknutím. Účet nepotřebujete
                – seznam zůstává soukromě uložený ve vašem prohlížeči a čeká na
                vás, kdykoli se na stejném zařízení vrátíte.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
