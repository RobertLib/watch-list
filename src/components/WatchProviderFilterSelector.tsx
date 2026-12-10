"use client";

import { Check, Clapperboard, Tv } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WatchProviderFilter } from "@/lib/watch-provider-settings";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { pick, type Localized } from "@/i18n/locale";

const OPTIONS: {
  value: WatchProviderFilter;
  label: Localized;
  description: Localized;
  icon: typeof Tv;
}[] = [
  {
    value: "all",
    label: { en: "Everything", cs: "Vše" },
    description: {
      en: "All movies and shows, wherever they are available",
      cs: "Všechny filmy a seriály, ať jsou k vidění kdekoli",
    },
    icon: Clapperboard,
  },
  {
    value: "streaming-only",
    label: { en: "Only my platforms", cs: "Jen moje služby" },
    description: {
      en: "Just titles you can stream on the platforms you pick",
      cs: "Jen tituly, které můžete streamovat na vybraných službách",
    },
    icon: Tv,
  },
];

interface WatchProviderFilterSelectorProps {
  value: WatchProviderFilter;
  onChange: (filter: WatchProviderFilter) => void;
  /**
   * Unavailable while a change is being saved. The radios stay focusable and
   * changes are not passed on: arrow keys move and select a radio in one step,
   * and native `disabled` blurred the radio that had just been chosen.
   */
  disabled?: boolean;
}

export function WatchProviderFilterSelector({
  value,
  onChange,
  disabled = false,
}: WatchProviderFilterSelectorProps) {
  const locale = useLocale();
  const t = useT();

  return (
    <fieldset aria-disabled={disabled || undefined}>
      <legend className="sr-only">
        {t("Choose what to show", "Vyberte, co zobrazit")}
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const isSelected = value === option.value;
          const Icon = option.icon;

          return (
            <label key={option.value} className={disabled ? "cursor-wait" : "cursor-pointer"}>
              <input
                type="radio"
                name="watch-provider-filter"
                value={option.value}
                checked={isSelected}
                aria-disabled={disabled || undefined}
                onChange={() => {
                  // The controlled `checked` puts the saved choice back.
                  if (!disabled) onChange(option.value);
                }}
                className="peer sr-only"
              />
              <div
                className={cn(
                  "relative flex h-full items-start gap-3.5 rounded-2xl p-4 pr-12 ring-1 ring-inset transition-[background-color,box-shadow] duration-200",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
                  disabled && "opacity-60",
                  isSelected
                    ? "bg-accent-soft ring-accent/45"
                    : "bg-surface-2/60 ring-line hover:bg-surface-2 hover:ring-line-strong",
                )}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                    isSelected
                      ? "bg-accent text-accent-ink"
                      : "bg-white/[0.06] text-fg-muted",
                  )}
                  aria-hidden="true"
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <div
                    className={cn(
                      "font-semibold",
                      isSelected ? "text-accent" : "text-fg",
                    )}
                  >
                    {pick(locale, option.label)}
                  </div>
                  <div className="mt-0.5 text-sm leading-snug text-fg-subtle">
                    {pick(locale, option.description)}
                  </div>
                </div>
                {/* The radio, drawn: a ring, filled when chosen. */}
                <span
                  className={cn(
                    "absolute right-4 top-4 grid size-5 place-items-center rounded-full ring-1 ring-inset transition-colors",
                    isSelected
                      ? "bg-accent text-accent-ink ring-accent"
                      : "text-transparent ring-line-strong",
                  )}
                  aria-hidden="true"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
