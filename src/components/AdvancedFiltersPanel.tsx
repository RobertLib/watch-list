"use client";

import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { DiscoverFilterBar } from "./DiscoverFilterBar";
import { LoadFailureNotice } from "./LoadFailureNotice";
import { useGenres } from "@/contexts/GenresContext";
import type { DiscoverMediaType } from "@/lib/discover-filters";
import { useLocale, useT } from "@/i18n/LocaleProvider";

interface AdvancedFiltersPanelProps {
  type: DiscoverMediaType;
  isExpanded?: boolean;
}

export function AdvancedFiltersPanel({
  type,
  isExpanded = false,
}: AdvancedFiltersPanelProps) {
  const [isOpen, setIsOpen] = useState(isExpanded);
  const { movieGenres, tvGenres, movieFailed, tvFailed, loading, requestGenres } = useGenres();
  const genresFailed = type === "movie" ? movieFailed : tvFailed;
  const locale = useLocale();
  const t = useT();

  return (
    <div className="panel overflow-hidden">
      {/* Toggle Header. The outline is drawn inside: the panel clips anything
          past its rounded edge. */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:-outline-offset-2 sm:gap-4 sm:px-5"
        aria-expanded={isOpen}
        aria-controls="filters-panel"
        aria-label={
          isOpen
            ? t("Collapse advanced filters", "Sbalit pokročilé filtry")
            : t("Expand advanced filters", "Rozbalit pokročilé filtry")
        }
      >
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition-colors ${
            isOpen
              ? "bg-accent-soft text-accent ring-accent/30"
              : "bg-white/[0.06] text-fg-muted ring-line"
          }`}
          aria-hidden="true"
        >
          <SlidersHorizontal className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-2">
          <span className="block font-semibold text-fg">
            {t("Advanced Filters & Sorting", "Pokročilé filtry a řazení")}
          </span>
          <span className="block text-sm text-fg-subtle">
            {t(
              "(Sort, filter by year, genre, rating, and more)",
              "(řazení, rok, žánr, hodnocení a další)",
            )}
          </span>
        </span>
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.05] text-fg-muted transition-transform duration-300 ease-[var(--ease-out-expo)] ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          <ChevronDown className="size-[18px]" />
        </span>
      </button>

      {/* Collapsible Content. Animating the grid row instead of a max-height
          keeps tall content (stacked selects on a phone) from being clipped. */}
      <div
        id="filters-panel"
        className={`grid transition-all duration-300 ease-[var(--ease-out-expo)] ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
        aria-hidden={!isOpen}
        inert={!isOpen ? true : undefined}
      >
        {/* The padding lives one level deeper so it collapses with the row. */}
        <div className="overflow-hidden">
          <div className="border-t border-line px-4 pb-5 pt-5 sm:px-5">
            {genresFailed && (loading ? (
              <p role="status" className="mb-5 text-sm text-fg-subtle">
                {t("Retrying genres…", "Znovu načítáme žánry…")}
              </p>
            ) : (
              <div className="mb-5 rounded-2xl bg-white/[0.03] ring-1 ring-inset ring-line">
                <LoadFailureNotice
                  title={t(
                    "Could not load genre choices",
                    "Nabídku žánrů se nepodařilo načíst",
                  )}
                  description={t(
                    "The other filters are still available.",
                    "Ostatní filtry fungují dál.",
                  )}
                  onRetry={requestGenres}
                  compact
                />
              </div>
            ))}
            <DiscoverFilterBar
              type={type}
              genres={type === "movie" ? movieGenres : tvGenres}
            />

            {/* Filter Tips */}
            <div className="mt-6 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-line sm:p-5">
              <h4 className="mb-3 text-sm font-semibold text-fg">
                {t("💡 Filter Tips:", "💡 Tipy k filtrům:")}
              </h4>
              {locale === "cs" ? (
                <ul className="gap-x-8 text-[0.8125rem] leading-relaxed text-fg-subtle *:mb-1.5 *:break-inside-avoid lg:columns-2">
                  <li>
                    • V nabídce Řadit podle seřadíte výsledky podle popularity,
                    hodnocení, data premiéry nebo názvu
                  </li>
                  <li>
                    • Rok premiéry najde {type === "movie" ? "filmy" : "seriály"}{" "}
                    z konkrétního roku
                  </li>
                  <li>
                    • Žánrem si zúžíte výběr na kategorie, které máte nejraději
                  </li>
                  <li>
                    • Min. hodnocení počítá jen s tituly, které mají dost hlasů –
                    dostanete opravdu dobře hodnocené tituly, ne náhodné výkyvy
                    z pár hlasů
                  </li>
                  <li>
                    • Původní jazyk najde tituly natočené v konkrétním jazyce
                  </li>
                  <li>
                    • Streamovací služba zúží výsledky na služby uložené ve
                    vašem profilu, nebo na jednu službu dostupnou ve vašem
                    regionu – hodí se, když zvažujete, co by vám dala služba,
                    kterou zatím nemáte
                  </li>
                  <li>
                    • Jednotlivý filtr odeberete křížkem ✕ na jeho štítku, vše
                    najednou tlačítkem „Zrušit filtry“
                  </li>
                </ul>
              ) : (
                <ul className="gap-x-8 text-[0.8125rem] leading-relaxed text-fg-subtle *:mb-1.5 *:break-inside-avoid lg:columns-2">
                  <li>
                    • Use Sort By to order results by popularity, rating, release
                    date, or title
                  </li>
                  <li>
                    • Filter by Year to find{" "}
                    {type === "movie" ? "movies" : "TV shows"} from specific years
                  </li>
                  <li>
                    • Select a Genre to discover content in your favorite
                    categories
                  </li>
                  <li>
                    • Min. Rating only counts titles with enough votes, so you get
                    genuinely well-rated content instead of obscure one-off
                    ratings
                  </li>
                  <li>
                    • Choose Original Language to find content produced in a
                    specific language
                  </li>
                  <li>
                    • Streaming Platform narrows results to the platforms saved in
                    your profile, or to any single platform available in your
                    region – handy for checking what a service you don&apos;t have
                    yet would give you
                  </li>
                  <li>
                    • Remove a single filter with its ✕ chip, or click &ldquo;Clear
                    Filters&rdquo; to reset everything
                  </li>
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
