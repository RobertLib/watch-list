import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHero } from "@/components/PageHero";
import { TVShowsContent } from "@/components/TVShowsContent";
import { getTVSectionsSnapshot } from "@/lib/build-time-tmdb";

/**
 * The Czech counterpart of `app/(en)/tv-shows/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the headings, the editorial copy – is
 * written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Seriály – co sledovat a kde",
  description:
    "Populární, právě vysílané i nejlépe hodnocené seriály. Filtrujte podle žánru, hodnocení a streamovacích služeb, které už máte předplacené.",
  path: "/tv-shows",
  locale: "cs",
});

export default async function TVShowsPage() {
  const snapshot = await getTVSectionsSnapshot("cs");

  return (
    <div>
      <PageHero
        title="Seriály"
        description="Novinky, hity a seriály, které stojí za to vidět"
        mediaType="tv"
      />

      <div className="page-container pb-8 pt-4 sm:pt-6">
        <TVShowsContent snapshot={snapshot} />

        <section
          aria-labelledby="tv-guide-heading"
          className="mt-20 grid gap-10 border-t border-line pt-16 sm:mt-24 sm:pt-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16"
        >
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2
              id="tv-guide-heading"
              className="heading-display text-4xl text-fg sm:text-5xl"
            >
              Najděte další seriál, od kterého se neodtrhnete
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
              Od prestižních dramatických seriálů po návykové reality show –
              WatchList vám pomůže snadno najít, na co se dívat dál. Najdete tu
              tisíce seriálů všech žánrů ze všech služeb a každý den přibývají
              nové premiéry, pokračování dalších řad i aktuální trendy, takže
              vám nikdy nedojde, co sledovat.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Seriály podle streamovací služby
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Zobrazte si seriály, které najdete na Netflixu, HBO Max,
                Disney+, Prime Video, Apple TV, SkyShowtime, Oneplay a mnoha
                dalších službách. Najdete celé seriály, které máte v rámci svých
                předplatných, a můžete se do nich pustit hned – bez dalších
                výdajů.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filtr podle žánru a hodnocení
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Tisíce seriálů zúžíte podle žánru – drama, komedie, krimi,
                sci-fi, fantasy, dokument, reality show a další. V kombinaci s
                hodnocením diváků uvidíte jen seriály, které opravdu stojí za
                váš čas.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Právě vysílané a nejlépe hodnocené seriály
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Objevte seriály, ke kterým právě vycházejí nové epizody,
                pohlídejte si návrat oblíbených seriálů s novou řadou, nebo se
                pusťte do nejlépe hodnocených seriálů všech dob, které si
                oblíbili diváci po celém světě. Budete mít přehled o tom, co
                dnes vychází, aniž byste museli procházet nekonečné nabídky
                streamovacích služeb.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Podrobnosti o seriálu a přehled epizod
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Stránka každého seriálu nabízí obsazení a štáb, počet epizod,
                informace o jednotlivých řadách, recenze diváků, trailery a
                dostupnost na streamovacích službách – všechno, co potřebujete k
                rozhodnutí, jestli se do nového seriálu pustit. Na seznam si ho
                přidáte jedním kliknutím.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
