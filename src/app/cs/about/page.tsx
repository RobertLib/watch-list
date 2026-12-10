import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { Clapperboard, Tv } from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { absoluteLocalizedUrl } from "@/lib/routes";

/**
 * The Czech counterpart of `app/(en)/about/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the headings, the copy – is written here in
 * Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "O aplikaci",
  description:
    "Co je WatchList, kdo za ním stojí a proč k přehledu o filmech a seriálech, které chcete vidět, nepotřebujete účet ani předplatné.",
  path: "/about",
  locale: "cs",
});

export default function AboutPage() {
  return (
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        locale="cs"
        data={{
          breadcrumbItems: [
            { name: "Domů", url: absoluteLocalizedUrl("/", "cs") },
            { name: "O aplikaci", url: absoluteLocalizedUrl("/about", "cs") },
          ],
        }}
      />

      <div>
        <p className="eyebrow mb-3">Zdarma · Bez účtu · Open source</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          O aplikaci WatchList
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted sm:text-xl">
          WatchList je bezplatný nástroj, který vám pomůže najít filmy a seriály
          dostupné na streamovacích službách, které už máte předplacené.
        </p>
      </div>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">Co umí</h2>
        <p className="leading-relaxed text-fg-muted">
          Místo přepínání mezi Netflixem, Disney+, HBO Max, SkyShowtime a
          dalšími službami, abyste zjistili, co na nich zrovna běží, si ve
          WatchListu vyberete své služby a hned uvidíte, co můžete sledovat
          právě teď. Nabídku zúžíte podle žánru, jazyka a hodnocení a najdete
          něco, co sedí vaší náladě – aniž byste za cokoli platili navíc.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">Jak to funguje</h2>
        <p className="leading-relaxed text-fg-muted">
          Údaje o filmech a seriálech pocházejí z databáze{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            The Movie Database (TMDb)
          </a>
          . Dostupnost na streamovacích službách poskytuje{" "}
          <a
            href="https://www.justwatch.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            JustWatch
          </a>{" "}
          prostřednictvím API služby TMDb. WatchList z těchto dat skládá
          aktuální přehled toho, co je v trendu, co nově přibylo a co má
          nejlepší hodnocení – podle vaší země a vašich streamovacích služeb.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">Soukromí</h2>
        <p className="leading-relaxed text-fg-muted">
          WatchList nevyžaduje účet. Váš seznam, zhlédnuté tituly, postup ve
          sledování epizod, hodnocení, zvolená země a streamovací služby se
          ukládají v úložišti tohoto prohlížeče. Neexistuje žádný účet
          WatchList ani kopie vašich osobních záznamů na serveru.
        </p>
        <p className="mt-4 leading-relaxed text-fg-muted">
          Aby se na webu mohly zobrazit informace, obrací se váš prohlížeč na
          tyto externí služby:
        </p>
        <ul className="panel mt-5 divide-y divide-line overflow-hidden text-[0.9375rem] leading-relaxed text-fg-muted">
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">TMDb</span> – katalogy, plakáty,
            doporučení, podrobnosti o titulech a dostupnost na streamovacích
            službách. Požadavky obsahují ID titulů nebo osob, hledané výrazy a
            kódy země a služeb potřebné k filtrování. Dostupnost, doporučení,
            kalendáře a statistiky navíc používají ID z vašich uložených
            seznamů nebo historie sledování, aby k nim dohledaly příslušné
            tituly.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">Wikipedie</span> – doplňující
            informace o pozadí zobrazené na některých stránkách titulů;
            vyžadují se podle názvu, když stránku otevřete.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">YouTube</span> – náhledy trailerů
            a po spuštění přehrávání i samotný přehrávač. Trailery se vkládají
            přes youtube-nocookie.com.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">Google Analytics</span> –
            volitelné měření návštěvnosti, zapnuté jen tehdy, když ho
            provozovatel webu nastaví. Pokud je zapnuté, dostává informace o
            návštěvách a adresách stránek a může používat cookies. WatchList
            funguje i bez něj.
          </li>
        </ul>
        <p className="mt-4 leading-relaxed text-fg-muted">
          Externí služby dostávají vaši IP adresu a údaje potřebné pro každý
          požadavek. Vaše hodnocení a postup ve sledování epizod se zpracovávají
          lokálně. Pokud se rozhodnete sdílet seznam, jeho odkaz obsahuje ID
          titulů a název seznamu, pokud ho zadáte; kdokoli s tímto odkazem si
          seznam může prohlédnout.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">
          Otevřený zdrojový kód
        </h2>
        <p className="leading-relaxed text-fg-muted">
          WatchList je open source. Na{" "}
          <a
            href="https://github.com/RobertLib/watch-list"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            GitHubu
          </a>{" "}
          si můžete prohlédnout kód, nahlásit chybu nebo přispět vlastní
          úpravou.
        </p>
      </section>

      <div className="mt-14 flex flex-col gap-3 border-t border-line pt-10 sm:mt-16 sm:flex-row">
        <Link
          href="/movies"
          prefetch={false}
          className="btn btn-primary btn-lg"
        >
          <Clapperboard className="size-[18px]" aria-hidden="true" />
          Procházet filmy
        </Link>
        <Link
          href="/tv-shows"
          prefetch={false}
          className="btn btn-secondary btn-lg"
        >
          <Tv className="size-[18px]" aria-hidden="true" />
          Procházet seriály
        </Link>
      </div>
    </div>
  );
}
