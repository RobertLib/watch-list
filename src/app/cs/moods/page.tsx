import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowUpRight, Dices } from "lucide-react";
import { MOODS, MOOD_GROUPS, localizeMood, moodGroupHeading } from "@/lib/moods";
import { cn } from "@/lib/utils";
import { absoluteLocalizedUrl, moodHref } from "@/lib/routes";
import { StructuredData } from "@/components/StructuredData";

/**
 * The Czech counterpart of `app/(en)/moods/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

const TITLE = "Co sledovat podle nálady";
const DESCRIPTION =
  "Vyberte si večer, ne žánr: pro dobrou náladu, na přemýšlení, do 90 minut, o loupežích nebo z 90. let. Přes šedesát ručně sestavených výběrů, co sledovat.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/moods",
  locale: "cs",
});

const MOODS_CS = MOODS.map((mood) => localizeMood(mood, "cs"));

export default function MoodIndexPage() {
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="CollectionPage"
        locale="cs"
        data={{
          url: absoluteLocalizedUrl("/moods", "cs"),
          name: TITLE,
          overview: DESCRIPTION,
          listItems: MOODS_CS.map((mood) => ({
            name: mood.title,
            description: mood.description,
            url: absoluteLocalizedUrl(moodHref(mood.slug), "cs"),
          })),
        }}
      />
      <StructuredData
        type="BreadcrumbList"
        locale="cs"
        data={{
          breadcrumbItems: [
            { name: "Domů", url: absoluteLocalizedUrl("/", "cs") },
            { name: "Nálady", url: absoluteLocalizedUrl("/moods", "cs") },
          ],
        }}
      />

      <div className="max-w-3xl">
        <p className="eyebrow mb-3">Nálady</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-7xl">
          Na co máte náladu?
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Nikdo nechce „drama, 2019, seřazeno podle popularity“. Vyberte si
          raději, jaký má být večer.
        </p>
      </div>

      <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-16">
        {MOOD_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`moods-${group.id}`}>
            <h2
              id={`moods-${group.id}`}
              className="section-title mb-5 sm:mb-6"
            >
              {moodGroupHeading(group.id, "cs")}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
              {MOODS_CS.filter((mood) => mood.group === group.id).map((mood) => (
                <li key={mood.slug}>
                  <Link
                    href={moodHref(mood.slug)}
                    prefetch={false}
                    className="group panel relative flex h-full flex-col p-5 transition-[translate,border-color,background-color,box-shadow] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-line-strong hover:bg-surface-2 hover:shadow-[var(--shadow-card)] sm:p-6"
                  >
                    {/* The mood's own colour, kept to the tile around its
                        emoji: enough that sixty cards are not one grey wall. */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-12 place-items-center rounded-xl border bg-linear-to-br text-2xl leading-none",
                        mood.accent,
                      )}
                    >
                      {mood.emoji}
                    </span>
                    <ArrowUpRight
                      className="absolute right-5 top-5 size-4 -translate-x-1 translate-y-1 text-accent opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 sm:right-6 sm:top-6"
                      aria-hidden="true"
                    />
                    <h3 className="mt-5 font-display text-[1.625rem] leading-[1.1] tracking-[-0.01em] text-fg">
                      {mood.label}
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-fg-muted transition-colors group-hover:text-accent">
                      {mood.title}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-fg-subtle">
                      {mood.description}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="panel mt-16 flex flex-col gap-6 p-6 sm:mt-20 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4">
          <span
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"
            aria-hidden="true"
          >
            <Dices className="size-6" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-fg sm:text-xl">
              Už máte svůj seznam?
            </h2>
            <p className="mt-1 max-w-xl leading-relaxed text-fg-muted">
              Nechte ho vybrat za vás – podle toho, kolik máte času a co si
              můžete pustit právě teď.
            </p>
          </div>
        </div>
        <Link
          href="/tonight"
          prefetch={false}
          className="btn btn-primary shrink-0 self-start sm:self-auto"
        >
          Vybrat na dnešní večer
        </Link>
      </div>
    </div>
  );
}
