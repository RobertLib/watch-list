import type { Metadata } from "next";
import Link from "@/i18n/Link";
import { pageMetadata } from "@/lib/page-metadata";
import { StructuredData } from "@/components/StructuredData";
import { ImportData } from "@/components/ImportData";
import { absoluteLocalizedUrl } from "@/lib/routes";
import { formatNumber } from "@/i18n/format";

/**
 * The Czech counterpart of `app/(en)/import/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 *
 * The menu names of the other services stay in English: none of them has a
 * Czech interface, so that is what the reader will see on screen.
 */

export const metadata: Metadata = pageMetadata({
  title: "Import z Letterboxd, IMDb, Trakt nebo TV Time",
  description:
    "Přeneste si seznam, zhlédnuté tituly, hodnocení a rozkoukané epizody z Letterboxd, IMDb, Trakt či TV Time. Načte se v prohlížeči – bez účtu a nahrávání.",
  path: "/import",
  locale: "cs",
});

/** What each service's export brings across, and how to get it. */
const SOURCES = [
  {
    name: "Letterboxd",
    file: "ZIP",
    how: (
      <>
        Na Letterboxd otevřete <strong>Settings → Data → Export Your Data</strong>.
        Stáhne se soubor ZIP – vyberte ho tady tak, jak je.
      </>
    ),
    brings:
      "Váš seznam ke zhlédnutí, zhlédnuté filmy, data z deníku a vaše hodnocení – hvězdičky z pěti se převedou na hodnocení z deseti.",
    note: "Letterboxd pozná film podle názvu a roku, a tak se každý dohledává v TMDB. Film, jehož název a rok ničemu v TMDB neodpovídají, se neodhaduje, ale vypíše se na konci.",
  },
  {
    name: "IMDb",
    file: "CSV",
    how: (
      <>
        Na IMDb otevřete <strong>Your Watchlist</strong>, <strong>Your Ratings</strong>{" "}
        nebo kterýkoli seznam a zvolte <strong>Export</strong>. IMDb připraví
        soubor CSV ke stažení; vyberte ho tady. Klidně i několik souborů
        najednou.
      </>
    ),
    brings:
      "Hodnocení se přenesou jako body i jako zhlédnuté tituly. Watchlist nebo jakýkoli jiný seznam přibude jako tituly ke zhlédnutí.",
    note: "Watchlist i vlastní seznamy exportuje IMDb ve stejném tvaru, takže i seznam, který jste si vedli z jiného důvodu, skončí na vašem seznamu ke zhlédnutí. Jednotlivě hodnocené epizody se vynechají: tady pro ně není místo.",
  },
  {
    name: "Trakt",
    file: "ZIP",
    how: (
      <>
        Ve webové aplikaci Trakt otevřete <strong>Settings → Data → Export</strong>.
        Stáhne se ZIP s názvem <code>trakt-export-…</code>; vyberte tento soubor.
      </>
    ),
    brings:
      "Váš seznam ke zhlédnutí, zhlédnuté filmy, hodnocení a každá epizoda z vaší historie – odškrtnutá u svého seriálu, takže u každého navážete tam, kde jste skončili.",
    note: "Trakt si u titulů pamatuje jejich ID z TMDB, takže není co odhadovat. Kolekce, vlastní seznamy, komentáře a lajky se nenačítají.",
  },
  {
    name: "TV Time",
    file: "ZIP",
    how: (
      <>
        Služba TV Time skončila 15. července 2026 a nový export už si vyžádat
        nelze. Pokud jste si ho uložili dřív, vyberte ho tady: buď{" "}
        <code>gdpr-data.zip</code> z žádosti o data, nebo{" "}
        <code>tvtime-export-….zip</code>, který aplikace nabízela v posledních
        měsících.
      </>
    ),
    brings:
      "Každá zhlédnutá epizoda, odškrtnutá u svého seriálu; seriály, které jste si přidali, ale ještě nezačali sledovat, jako tituly ke zhlédnutí; a vaše filmy, zhlédnuté i ty ke zhlédnutí.",
    note: "Seriály se párují podle ID z TheTVDB, které si k nim ukládala služba TV Time. Filmy ve starším exportu žádné ID nemají – jen název, někdy přeložený, a datum vydání – takže některé se nenajdou.",
  },
] as const;

export default function ImportPage() {
  return (
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14 [&_code]:rounded-md [&_code]:bg-white/[0.07] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.875em] [&_code]:text-fg">
      <StructuredData
        type="BreadcrumbList"
        locale="cs"
        data={{
          breadcrumbItems: [
            { name: "Domů", url: absoluteLocalizedUrl("/", "cs") },
            { name: "Import", url: absoluteLocalizedUrl("/import", "cs") },
          ],
        }}
      />

      <div className="mb-10 sm:mb-12">
        <p className="eyebrow mb-3">Import</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          Importujte svůj seznam a historii
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted">
          Přeneste si, co už máte zaznamenané ve službách Letterboxd, IMDb, Trakt
          nebo TV Time: co chcete vidět, co jste viděli, jak jste to hodnotili
          a u které epizody právě jste. Nemusíte si zakládat žádný účet – export
          se načte ve vašem prohlížeči a vaše seznamy v něm zůstanou.
        </p>
      </div>

      <ImportData />

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-6">
          Kde export získáte
        </h2>
        <div className="space-y-3">
          {SOURCES.map((source) => (
            <div key={source.name} className="panel p-5 sm:p-7">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-fg">
                  {source.name}
                </h3>
                <span className="tag">{source.file}</span>
              </div>
              <p className="leading-relaxed text-fg-muted [&_strong]:font-semibold [&_strong]:text-fg">
                {source.how}
              </p>
              <p className="mt-3 leading-relaxed text-fg-muted">
                <span className="font-semibold text-fg">Co se přenese:</span>{" "}
                {source.brings}
              </p>
              <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-fg-subtle">
                {source.note}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-5">
          Co import udělá a co ne
        </h2>
        <ul className="list-disc space-y-3 pl-5 leading-relaxed text-fg-muted marker:text-accent">
          <li>
            Jen přidává. Nic, co už na svých seznamech máte, se neodstraní ani
            nezmění, a hodnocení, které jste dali tady, importované nikdy
            nepřepíše.
          </li>
          <li>
            Titul, který jste podle exportu už viděli, z vašeho seznamu zmizí –
            stejně, jako když ho sami označíte jako zhlédnutý.
          </li>
          <li>
            Nic se neuloží, dokud nejsou dohledané všechny tituly, takže import
            můžete v půlce zrušit. A protože jen přidává, nevadí, když stejný
            soubor naimportujete dvakrát.
          </li>
          <li>
            Recenze, komentáře, lajky, sledující ani vlastní seznamy se
            neimportují. Stejně tak nic o vašem účtu.
          </li>
          <li>
            Každý seznam pojme {formatNumber(2000, "cs")} titulů. Z delší
            historie zůstane posledních {formatNumber(2000, "cs")}.
          </li>
        </ul>
      </section>

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-5">
          Kam vaše data putují
        </h2>
        <p className="leading-relaxed text-fg-muted">
          Nikam. Soubor otevře tato stránka přímo ve vašem prohlížeči a nikam
          se nenahrává. Aby se každý titul našel, vyhledá se jeho název nebo ID
          v TMDB – veřejné filmové databázi, kterou tu používá každá stránka.
          Co naimportujete, se uloží do úložiště tohoto prohlížeče, kde jsou
          i vaše ostatní seznamy. Žádný účet za tím není, a tak si po
          dokončení{" "}
          <Link
            href="/profile"
            prefetch={false}
            className="link rounded"
          >
            stáhněte zálohu
          </Link>
          .
        </p>
      </section>

      <section className="panel relative isolate mt-16 overflow-hidden p-6 sm:mt-20 sm:p-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <h2 className="text-xl font-semibold text-fg">Přecházíte z TV Time?</h2>
        <p className="mt-2 max-w-xl leading-relaxed text-fg-muted">
          Co z toho, co nabízela služba TV Time, tu najdete, co ne a co dělat,
          když jste si export nikdy neuložili.
        </p>
        <Link
          href="/tv-time-alternative"
          prefetch={false}
          className="btn btn-secondary mt-5 h-auto min-h-11 whitespace-normal py-3 text-left"
        >
          WatchList jako alternativa k TV Time →
        </Link>
      </section>
    </div>
  );
}
