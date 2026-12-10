"use client";

import { useId } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { AdvancedFiltersPanel } from "./AdvancedFiltersPanel";
import {
  hasActiveDiscoverFilters,
  parseDiscoverFilters,
  type DiscoverMediaType,
} from "@/lib/discover-filters";
import type { FilterPreset } from "@/lib/filter-presets";
import { useT } from "@/i18n/LocaleProvider";

interface FilterPresetsProps {
  type: DiscoverMediaType;
  presets: FilterPreset[];
}

export function FilterPresets({ type, presets }: FilterPresetsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedPreset = searchParams.get("preset");
  const idPrefix = useId();
  const t = useT();

  // A preset replaces every other filter – picking the active one again clears it.
  // `pathname` is already this page in its own language (`/cs/movies`), so it
  // is pushed as it is rather than localised a second time.
  const handlePresetSelect = (preset: FilterPreset) => {
    router.push(
      selectedPreset === preset.id ? pathname : `${pathname}?preset=${preset.id}`,
      { scroll: false },
    );
  };

  const hasAdvancedFilters = hasActiveDiscoverFilters(
    parseDiscoverFilters(searchParams, type),
  );

  return (
    <div className="space-y-4">
      {/* Quick Presets. One row that scrolls sideways on a phone, bleeding to
          the screen's edges like the carousels do; a grid from `sm` up. */}
      <section>
        <h3
          id="quick-filters-heading"
          className="mb-3 text-sm font-semibold text-fg-muted"
        >
          {t("Quick Filters", "Rychlé filtry")}
        </h3>
        <div
          className="-mx-4 -my-1 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1 scrollbar-hide sm:mx-0 sm:my-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:py-0 lg:grid-cols-4"
          role="group"
          aria-labelledby="quick-filters-heading"
        >
          {/* Named by the preset's visible name and described by its visible
              description. An `aria-label` ("Apply … filter preset") used to
              replace both, so the description was never read and a voice
              command naming what is on the button matched nothing; whether it
              is applied is what `aria-pressed` says. The name is not a heading:
              a heading inside a button is invalid, and announced as neither. */}
          {presets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handlePresetSelect(preset)}
              className="group relative flex w-[15rem] shrink-0 snap-start flex-col rounded-2xl bg-surface p-4 text-left ring-1 ring-inset ring-line transition-[background-color,box-shadow,scale] duration-200 hover:bg-surface-2 hover:ring-line-strong active:scale-[0.98] aria-pressed:bg-accent-soft aria-pressed:ring-accent/45 aria-pressed:hover:bg-accent-soft sm:w-auto"
              aria-pressed={selectedPreset === preset.id}
              aria-labelledby={`${idPrefix}-${preset.id}-name`}
              aria-describedby={`${idPrefix}-${preset.id}-description`}
            >
              <span
                id={`${idPrefix}-${preset.id}-name`}
                className="block pr-8 font-semibold leading-snug text-fg group-aria-pressed:text-accent"
              >
                {preset.name}
              </span>
              <span
                id={`${idPrefix}-${preset.id}-description`}
                className="mt-1 block text-sm leading-snug text-fg-subtle"
              >
                {preset.description}
              </span>
              {/* What `aria-pressed` says, drawn: an empty ring, filled once
                  the preset is applied. */}
              <span
                className="absolute right-3.5 top-3.5 grid size-5 place-items-center rounded-full text-transparent ring-1 ring-inset ring-line-strong transition-colors group-aria-pressed:bg-accent group-aria-pressed:text-accent-ink group-aria-pressed:ring-accent"
                aria-hidden="true"
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Advanced Filters */}
      <AdvancedFiltersPanel type={type} isExpanded={hasAdvancedFilters} />
    </div>
  );
}
