import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowUpRight, Dices } from "lucide-react";
import { MOODS, MOOD_GROUPS } from "@/lib/moods";
import { cn } from "@/lib/utils";
import { SITE_URL, absoluteUrl, moodHref } from "@/lib/routes";
import { StructuredData } from "@/components/StructuredData";

export const metadata: Metadata = pageMetadata({
  title: "What to Watch, by Mood",
  description:
    "Pick an evening rather than a genre: feel-good, mind-bending, under 90 minutes, heists, the best of the 1990s. Over sixty hand-built lists of what to watch.",
  path: "/moods",
});

/**
 * The mood picker.
 *
 * At `/moods` rather than `/mood`, which now names one of them – the same
 * plural-index / singular-detail pairing the app already uses for `/lists` and
 * `/list`.
 */
export default function MoodIndexPage() {
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      {/* Prerendered, because this page is a Server Component over static data:
          the moods are in the bundle at build time, so the list reaches a
          crawler that runs no JavaScript. */}
      <StructuredData
        type="CollectionPage"
        data={{
          url: absoluteUrl("/moods"),
          name: "What to Watch, by Mood",
          overview:
            "Pick an evening rather than a genre: feel-good, mind-bending, under 90 minutes, heists, the best of the 1990s. Over sixty hand-built lists of what to watch.",
          listItems: MOODS.map((mood) => ({
            name: mood.title,
            description: mood.description,
            url: absoluteUrl(moodHref(mood.slug)),
          })),
        }}
      />
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            { name: "Moods", url: absoluteUrl("/moods") },
          ],
        }}
      />

      <div className="max-w-3xl">
        <p className="eyebrow mb-3">Moods</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-7xl">
          What are you in the mood for?
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Nobody wants &ldquo;Drama, 2019, sorted by popularity&rdquo;. Pick the
          kind of evening instead.
        </p>
      </div>

      <div className="mt-12 space-y-14 sm:mt-16 sm:space-y-16">
        {/* Grouped, because sixty cards in one grid is a wall. The groups are the
            questions people actually start from – how they feel, how long they
            have, what it should be about – in that order. */}
        {MOOD_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`moods-${group.id}`}>
            <h2
              id={`moods-${group.id}`}
              className="section-title mb-5 sm:mb-6"
            >
              {group.heading}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
              {MOODS.filter((mood) => mood.group === group.id).map((mood) => (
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
                    {/* What the card opens, in plain words: the label is the
                        voice, this is the shelf. */}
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
              Already have a watchlist?
            </h2>
            <p className="mt-1 max-w-xl leading-relaxed text-fg-muted">
              Let it pick one for you, filtered by how long you have and what you
              can play right now.
            </p>
          </div>
        </div>
        <Link
          href="/tonight"
          prefetch={false}
          className="btn btn-primary shrink-0 self-start sm:self-auto"
        >
          Pick for tonight
        </Link>
      </div>
    </div>
  );
}
