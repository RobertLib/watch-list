import { BookOpen, ExternalLink } from "lucide-react";
import type { WikipediaContent } from "@/lib/wikipedia";
import { useLocale, useT } from "@/i18n/LocaleProvider";

interface WikipediaInsightsProps {
  content: WikipediaContent;
}

/**
 * The article's lead and a few of its sections, from English Wikipedia in
 * either language: the CSP admits en.wikipedia.org only, and the article is
 * found through the title's Wikidata link to its English page. A Czech page
 * says so, and marks the text `lang="en"` so a screen reader reads it as
 * English rather than mispronouncing it as Czech.
 */
export function WikipediaInsights({ content }: WikipediaInsightsProps) {
  const locale = useLocale();
  const t = useT();
  const allSections = [
    ...(content.intro ? [{ title: "Overview", text: content.intro }] : []),
    ...content.sections,
  ];

  if (allSections.length === 0) return null;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 sm:mb-6">
        <div className="flex items-center gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
            aria-hidden="true"
          >
            <BookOpen className="size-5" />
          </span>
          <h2 className="section-title">
            {t("Editorial Insights", "Zajímavosti z Wikipedie")}
          </h2>
        </div>
        <a
          href={content.pageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost btn-sm -mr-2"
        >
          {t("Full article", "Celý článek (anglicky)")}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </div>
      <div
        className="panel divide-y divide-line"
        lang={locale === "cs" ? "en" : undefined}
      >
        {allSections.map((section, i) => (
          <div key={i} className="px-5 py-5 sm:px-7 sm:py-6">
            {section.title !== "Overview" && (
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-fg-subtle">
                {section.title}
              </h3>
            )}
            <p
              className={
                section.title === "Overview"
                  ? // The lead, opened with a serif drop cap.
                    "max-w-3xl text-[0.9375rem] leading-relaxed text-fg-muted first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:font-display first-letter:text-[3.25rem] first-letter:leading-[0.8] first-letter:text-accent sm:text-base"
                  : "max-w-3xl text-sm leading-relaxed text-fg-muted sm:text-[0.9375rem]"
              }
            >
              {section.text}
            </p>
          </div>
        ))}
      </div>
      {locale === "cs" ? (
        <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
          Obsah pochází z{" "}
          <a
            href={content.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded underline decoration-line-strong underline-offset-2 transition-colors hover:text-fg hover:decoration-current"
          >
            anglické Wikipedie
          </a>{" "}
          a je k dispozici pod licencí{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.cs"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded underline decoration-line-strong underline-offset-2 transition-colors hover:text-fg hover:decoration-current"
          >
            CC BY-SA 4.0
          </a>
          .
        </p>
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
          Content sourced from{" "}
          <a
            href={content.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded underline decoration-line-strong underline-offset-2 transition-colors hover:text-fg hover:decoration-current"
          >
            Wikipedia
          </a>{" "}
          under{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded underline decoration-line-strong underline-offset-2 transition-colors hover:text-fg hover:decoration-current"
          >
            CC BY-SA 4.0
          </a>
        </p>
      )}
    </div>
  );
}
