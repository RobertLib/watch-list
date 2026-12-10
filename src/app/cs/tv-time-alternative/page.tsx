import type { Metadata } from "next";
import Link from "@/i18n/Link";
import {
  Bookmark,
  CalendarDays,
  FileUp,
  ListChecks,
  MonitorPlay,
  Tv,
  Users,
  X,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { pageMetadata } from "@/lib/page-metadata";
import { StructuredData } from "@/components/StructuredData";
import { absoluteLocalizedUrl } from "@/lib/routes";

/**
 * The Czech counterpart of `app/(en)/tv-time-alternative/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 *
 * The same rule as the English page: what the app does not do is said as
 * plainly as what it does, and every claim matches the English one.
 */

export const metadata: Metadata = pageMetadata({
  title: "Alternativa k TV Time bez účtu",
  description:
    "Služba TV Time skončila v červenci 2026. WatchList zdarma sleduje epizody, váš seznam i nové díly přímo v prohlížeči a načte i uložený export z TV Time.",
  path: "/tv-time-alternative",
  locale: "cs",
});

export default function TVTimeAlternativePage() {
  return (
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14 [&_code]:rounded-md [&_code]:bg-white/[0.07] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.875em] [&_code]:text-fg">
      <StructuredData
        type="BreadcrumbList"
        locale="cs"
        data={{
          breadcrumbItems: [
            { name: "Domů", url: absoluteLocalizedUrl("/", "cs") },
            {
              name: "Alternativa k TV Time",
              url: absoluteLocalizedUrl("/tv-time-alternative", "cs"),
            },
          ],
        }}
      />

      <div>
        <p className="eyebrow mb-3">Po konci TV Time</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          Alternativa k TV Time bez účtu
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted sm:text-xl">
          Služba TV Time skončila 15. července 2026 a s ní zmizela i historie
          sledování, kterou si v ní lidé roky vedli. WatchList hlídá totéž – co
          právě sledujete, u které epizody jste a co vyjde příště – bez účtu,
          který by vám mohl kdokoli zrušit.
        </p>
      </div>

      <section className="panel relative isolate mt-12 overflow-hidden p-6 sm:mt-14 sm:p-8">
        <div
          className="pointer-events-none absolute -right-28 -top-28 -z-10 size-80 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <h2 className="section-title mb-4">
          Pokud jste si data z TV Time uložili
        </h2>
        <p className="leading-relaxed text-fg-muted">
          Než služba skončila, šlo si z ní stáhnout vlastní data:{" "}
          <code>gdpr-data.zip</code> z žádosti o data, nebo v posledních
          měsících <code>tvtime-export-….zip</code> přímo z aplikace. Tady se
          dá načíst kterýkoli z nich. Zhlédnuté epizody se odškrtnou u svých
          seriálů, seriály, které jste ještě nezačali, přibudou na seznam,
          a filmy se přenesou jako zhlédnuté nebo ke zhlédnutí.
        </p>
        <Link
          href="/import"
          prefetch={false}
          className="btn btn-primary mt-6"
        >
          <FileUp className="size-[18px]" aria-hidden="true" />
          Importovat export z TV Time
        </Link>
        <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-fg-subtle">
          Pokud jste si ho nikdy neuložili, data už si vyžádat nejde. Jestli
          jste je mezitím přesunuli do Traktu, dá se sem importovat i export
          z Traktu. Jinak můžete seriály, které si pamatujete, přidat zpátky
          přes vyhledávání – a celou řadu odškrtnete jedním kliknutím.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-6">
          Co tu najdete stejně jako v TV Time
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <ListChecks className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Sledování epizod.</span> Epizody
              odškrtávejte po jedné, nebo celou řadu najednou. Každý seriál má
              ukazatel postupu a úvodní stránka začíná další nezhlédnutou
              epizodou každého seriálu, který máte rozkoukaný.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <CalendarDays className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Co vyjde příště.</span>{" "}
              <Link
                href="/calendar"
                prefetch={false}
                className="link rounded"
              >
                Kalendář vydání
              </Link>{" "}
              nadcházejících epizod a filmových premiér všeho, co sledujete.
              Dá se exportovat do vaší vlastní kalendářové aplikace.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <Bookmark className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Jeden seznam pro filmy
              i seriály</span>, který si můžete seřadit a seskupit podle toho, na
              které z vašich streamovacích služeb je titul právě k dispozici.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <StarIcon className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Hodnocení a statistiky.</span>{" "}
              Ohodnoťte cokoli na stupnici do deseti a podívejte se na počet
              zhlédnutých hodin, nejčastější žánry i shrnutí roku.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <MonitorPlay className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Kde sledovat</span>, pro víc než
              dvě stě zemí.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <Users className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Profily</span>, aby si dva lidé
              u jednoho prohlížeče vedli každý svůj seznam.
            </p>
          </li>
        </ul>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-6">Co neumí</h2>
        <ul className="panel divide-y divide-line overflow-hidden">
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Žádná komunita.</span> Pod
              epizodami nejsou komentáře, reakce ani seznam přátel. Pokud jste
              TV Time otevírali právě kvůli tomu, tohle za něj náhrada není.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">
                Žádná synchronizace mezi zařízeními.
              </span>{" "}
              Vaše seznamy žijí v prohlížeči, ve kterém jste je vytvořili. Když
              je chcete přenést nebo mít v bezpečí, stáhnete si soubor se zálohou
              a obnovíte ho jinde. Služby postavené na účtu, jako Trakt nebo
              Simkl, se synchronizují samy; tahle účet záměrně nemá.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Žádné automatické sledování.</span>{" "}
              Nic nehlídá, co si pouštíte na Netflixu. Co jste viděli, si
              odškrtnete sami.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Žádná aplikace z obchodu.</span>{" "}
              Je to web, který si nainstalujete na plochu telefonu a který funguje
              i offline – ne nativní aplikace.
            </p>
          </li>
        </ul>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-5">
          Proč právě bez účtu
        </h2>
        <p className="border-l-2 border-accent/60 pl-5 leading-relaxed text-fg-muted sm:text-lg">
          Historie z TV Time ležela v databázi TV Time, takže když firma
          skončila, skončila i historie. Tady žádná vaše databáze, kterou by
          šlo vypnout, není: všechno, co sledujete, ukládá váš vlastní
          prohlížeč, web tvoří jen statické soubory a{" "}
          <a
            href="https://github.com/RobertLib/watch-list"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            kód je otevřený
          </a>
          . Daní za to je výše zmíněné omezení – nic se nesynchronizuje, pokud
          zálohu nepřenesete sami. Záloha je ale obyčejný soubor, který si
          můžete otevřít, takže případný další přesun začne od něčeho, co už
          máte v ruce.
        </p>
      </section>

      <section className="panel mt-14 flex flex-col gap-5 p-6 sm:mt-16 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="text-xl font-semibold text-fg">Začněte bez exportu</h2>
          <p className="mt-1.5 leading-relaxed text-fg-muted">
            Najděte seriál, odškrtněte, kam jste došli, a je to.
          </p>
        </div>
        <Link
          href="/tv-shows"
          prefetch={false}
          className="btn btn-secondary shrink-0"
        >
          <Tv className="size-[18px]" aria-hidden="true" />
          Procházet seriály
        </Link>
      </section>
    </div>
  );
}
