import type { Metadata } from "next";
import { absoluteLocalizedUrl } from "@/lib/routes";
import { languageAlternates } from "@/lib/page-metadata";
import { ArrowRight, Bookmark, Clapperboard, MonitorPlay, SlidersHorizontal, TrendingUp } from "lucide-react";
import Link from "@/i18n/Link";
import { HeroSection } from "@/components/HeroSection";
import { WelcomePanelContent } from "@/components/WelcomePanelContent";
import { HomeWatchlistPanel } from "@/components/HomeWatchlistPanel";
import { ContinueWatching } from "@/components/ContinueWatching";
import { DailyGameTeaser } from "@/components/DailyGameTeaser";
import { WelcomeBack } from "@/components/WelcomeBack";
import { NewlyAvailable } from "@/components/NewlyAvailable";
import { KeepYourDataNudge } from "@/components/KeepYourDataNudge";
import { RecommendedForYou } from "@/components/RecommendedForYou";
import { QuickRateInvite } from "@/components/QuickRateInvite";
import { GenreQuickNav } from "@/components/GenreQuickNav";
import { StructuredData } from "@/components/StructuredData";
import { getHomeSnapshot } from "@/lib/build-time-tmdb";
import {
  TrendingCarousel,
  NowPlayingCarousel,
  PopularMoviesCarousel,
  PopularTVShowsCarousel,
  TopRatedMoviesCarousel,
  TopRatedTVShowsCarousel,
  AiringTodayCarousel,
  UpcomingMoviesCarousel,
} from "@/components/carousels";

/**
 * The Czech counterpart of `app/(en)/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the headings, the editorial copy – is
 * written here in Czech.
 */

export const metadata: Metadata = {
  // Title and description are the Czech root layout's own, written for this page.
  alternates: {
    canonical: absoluteLocalizedUrl("/", "cs"),
    languages: languageAlternates("/"),
  },
};

export default async function Home() {
  const rows = await getHomeSnapshot("cs");

  return (
    <>
      <StructuredData type="Website" locale="cs" data={{}} />
      <StructuredData type="WebApplication" locale="cs" data={{}} />
      <StructuredData type="Organization" locale="cs" data={{}} />
      <StructuredData
        type="FAQPage"
        locale="cs"
        data={{
          faqItems: [
            {
              question: "Co je WatchList?",
              answer:
                "WatchList je bezplatná webová aplikace, ve které budete mít přehled o všech filmech a seriálech, které chcete vidět. Sestavíte si vlastní seznam, objevíte, co je právě populární, a zjistíte, na které streamovací službě daný titul najdete – a to bez registrace.",
            },
            {
              question: "Je WatchList zdarma?",
              answer:
                "Ano, WatchList je zcela zdarma. Nemá žádné předplatné, registraci ani skryté poplatky. Seznam ke zhlédnutí, dostupnost na streamovacích službách i procházení filmů a seriálů máte k dispozici bez placení.",
            },
            {
              question: "Jak si přidám film nebo seriál na seznam?",
              answer:
                "Najděte film nebo seriál přes vyhledávání nebo v přehledech a klikněte na „Přidat na seznam“ – na stránce titulu nebo přímo na jeho kartě. Seznam se ukládá ve vašem prohlížeči, takže nepotřebujete žádný účet.",
            },
            {
              question: "Které streamovací služby WatchList pokrývá?",
              answer:
                "WatchList ukazuje, kde je titul právě k dispozici – Netflix, HBO Max, Disney+, Prime Video, Apple TV, SkyShowtime, Oneplay a řada dalších služeb. Dostupnost se zobrazuje pro každou zemi zvlášť, takže vždy víte, kde film nebo seriál uvidíte tam, kde jste.",
            },
            {
              question: "Mohu procházet filmy a seriály podle žánru?",
              answer:
                "Ano. Filmy i seriály můžete procházet podle žánrů – akční, komedie, drama, thriller, sci-fi, horor a mnoho dalších. Výběr si navíc zúžíte podle streamovací služby a seřadíte podle hodnocení nebo data vydání.",
            },
          ],
        }}
      />

      {/* Semantic h1 for SEO – visually hidden, hero section shows featured title as h2 */}
      <h1 className="sr-only">
        WatchList – váš seznam filmů a seriálů ke zhlédnutí zdarma
      </h1>

      <HeroSection />

      <div className="page-container relative space-y-16 pb-8 sm:space-y-20">
        <WelcomePanelContent />

        <WelcomeBack />

        {/* Beside "since you were last here": the other thing on the page that
            is news about the visitor's own list. Renders nothing most visits. */}
        <NewlyAvailable />

        <DailyGameTeaser />

        <ContinueWatching />

        <HomeWatchlistPanel />

        {/* Where the picks will be, until there is anything to pick from. */}
        <QuickRateInvite />

        <RecommendedForYou />

        <TrendingCarousel snapshot={rows?.trending} />

        <section className="space-y-12 sm:space-y-14">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-6">
            <div>
              <p className="eyebrow mb-2">V kinech i online</p>
              <h2 className="heading-display text-4xl text-fg sm:text-5xl">Filmy</h2>
            </div>
            <Link href="/movies" prefetch={false} className="btn btn-ghost btn-sm -mr-2 shrink-0">
              Zobrazit vše
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <NowPlayingCarousel headingLevel={3} snapshot={rows?.nowPlaying} />
          <PopularMoviesCarousel headingLevel={3} snapshot={rows?.popularMovies} />
          <UpcomingMoviesCarousel headingLevel={3} snapshot={rows?.upcomingMovies} />
          <TopRatedMoviesCarousel headingLevel={3} snapshot={rows?.topRatedMovies} />
        </section>

        <section className="space-y-12 sm:space-y-14">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-6">
            <div>
              <p className="eyebrow mb-2">Seriály, které stojí za to</p>
              <h2 className="heading-display text-4xl text-fg sm:text-5xl">Seriály</h2>
            </div>
            <Link href="/tv-shows" prefetch={false} className="btn btn-ghost btn-sm -mr-2 shrink-0">
              Zobrazit vše
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <AiringTodayCarousel headingLevel={3} snapshot={rows?.airingToday} />
          <PopularTVShowsCarousel headingLevel={3} snapshot={rows?.popularTVShows} />
          <TopRatedTVShowsCarousel headingLevel={3} snapshot={rows?.topRatedTVShows} />
        </section>

        <GenreQuickNav locale="cs" />

        <KeepYourDataNudge />

        <section
          aria-labelledby="features-heading"
          className="border-t border-line pt-16 sm:pt-20"
        >
          <p className="eyebrow mb-3">Proč WatchList</p>
          <h2
            id="features-heading"
            className="heading-display mb-5 max-w-3xl text-4xl text-fg sm:text-5xl"
          >
            Seznam filmů a seriálů ke zhlédnutí – zdarma
          </h2>
          <p className="mb-10 max-w-2xl text-lg leading-relaxed text-fg-muted">
            S WatchListem máte přehled o všech filmech a seriálech, které chcete
            vidět – zdarma a bez registrace. Ať hledáte nový thriller na
            Netflixu, chcete dohnat oceňovaný seriál na HBO Max, nebo plánujete
            víkendový filmový maraton, všechno máte pohromadě na jednom místě.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="panel group relative overflow-hidden p-7 transition-colors hover:border-line-strong lg:col-span-2">
              <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <Bookmark className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Sestavte si vlastní seznam
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-fg-subtle">
                Jakýkoli film nebo seriál si na seznam přidáte jedním kliknutím.
                Budete mít přehled o tom, co chcete vidět – od novinek v kinech
                přes filmovou klasiku po seriály, na které jste se ještě
                nedostali. Bez registrace.
              </p>
            </div>
            <div className="panel group relative overflow-hidden p-7 transition-colors hover:border-line-strong lg:col-span-2">
              <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <TrendingUp className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Objevte, co se teď sleduje
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-fg-subtle">
                Procházejte trendy filmy, novinky v kinech, populární seriály a
                nejlépe hodnocené tituly, které se každý den aktualizují. Od
                kasovních trháků po seriály, od kterých se nedá odtrhnout –
                budete vědět, co se právě sleduje na Netflixu, HBO Max, Disney+
                i jinde.
              </p>
            </div>
            <div className="panel group relative overflow-hidden p-7 transition-colors hover:border-line-strong lg:col-span-2">
              <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <MonitorPlay className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Zjistěte, kde co sledovat
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-fg-subtle">
                Na stránce každého filmu a seriálu uvidíte, kde je ve vaší zemi
                aktuálně k dispozici – jestli na Netflixu, HBO Max, Disney+,
                Prime Video, Apple TV nebo SkyShowtime. Už nemusíte přepínat mezi
                aplikacemi, abyste to zjistili.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="panel group relative overflow-hidden p-7 transition-colors hover:border-line-strong ">
              <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <SlidersHorizontal className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filtrujte podle žánru a služby
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-fg-subtle">
                Výběr zúžíte pomocí filtrů: zvolte žánr, třeba akční, komedii,
                drama nebo sci-fi, vyberte streamovací služby, které máte, a
                seřaďte výsledky podle hodnocení nebo data vydání. Tak rychle
                najdete, co si pustit dnes večer.
              </p>
            </div>
            <div className="panel group relative overflow-hidden p-7 transition-colors hover:border-line-strong ">
              <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
                <Clapperboard className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Obsazení, štáb a recenze na jednom místě
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-fg-subtle">
                Stránka každého titulu nabízí kompletní obsazení a štáb, recenze
                diváků, trailery, zajímavosti a podobné tituly – všechno, co
                potřebujete k rozhodnutí, co si pustit příště, a to bez
                opouštění stránky.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="about-heading"
          className="grid gap-8 border-t border-line pt-16 sm:pt-20 lg:grid-cols-[1fr_2fr] lg:gap-16"
        >
          <h2 id="about-heading" className="heading-display text-4xl text-fg sm:text-5xl">
            Jak WatchList funguje
          </h2>
          <div className="grid gap-8 leading-relaxed text-fg-muted md:grid-cols-2 md:gap-10">
            <div className="space-y-4">
              <p>
                WatchList čerpá aktuální data z The Movie Database (TMDb), takže
                máte přesné a čerstvé informace o tisících filmů a seriálů.
                Dostupnost na streamovacích službách se načítá pro každou zemi
                zvlášť – vidíte tedy, co jednotlivé služby skutečně nabízejí
                tam, kde jste.
              </p>
              <p>
                Váš seznam se ukládá přímo ve vašem prohlížeči – bez účtu, hesla
                i e-mailu. Zůstává soukromý v prohlížeči, který používáte, takže
                si můžete tituly začít ukládat hned teď.
              </p>
            </div>
            <div className="space-y-4">
              <p>
                Stránka každého filmu a seriálu spojuje oficiální údaje,
                obsazení a štáb, recenze diváků, zajímavosti a informace z
                Wikipedie do jednoho přehledného celku. Podívejte se na ni dřív,
                než filmu věnujete dvě hodiny nebo se pustíte do seriálu o
                několika řadách.
              </p>
              <p>
                Na stránkách žánrů najdete nejlepší akční filmy, nejlépe
                hodnocené dramatické seriály, dokumenty, které stojí za to
                vidět, a mnohem víc – vše s filtrem podle streamovací služby a
                země. Začněte tím, co je právě v trendu, nebo se ponořte do
                konkrétní kategorie.
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
