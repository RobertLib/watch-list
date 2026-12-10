"use client";

import { useMemo } from "react";
import { getSortedRegions, getPopularRegions } from "@/lib/regions-data";
import { useLocale, useT } from "@/i18n/LocaleProvider";

interface RegionSelectorProps {
  id: string;
  value: string;
  onChange: (region: string) => void;
  /**
   * Unavailable while a change is being saved. The select stays focusable and
   * changes are not passed on: on Windows and Linux, arrowing through a closed
   * select fires a change per key, and native `disabled` dropped focus after
   * the first one, so the next arrow went nowhere.
   */
  disabled?: boolean;
}

export function RegionSelector({
  id,
  value,
  onChange,
  disabled = false,
}: RegionSelectorProps) {
  const locale = useLocale();
  const t = useT();
  // Named, sorted and picked for the page's language: Czech gets "Česko"
  // between "Čad" and "Dánsko", and its neighbours at the top.
  const allRegions = useMemo(() => getSortedRegions(locale), [locale]);
  const popularRegions = useMemo(() => getPopularRegions(locale), [locale]);

  return (
    <div className="relative">
      {/* The chevron is the `field` class's own. */}
      <select
        id={id}
        value={value}
        onChange={(event) => {
          // The controlled value snaps back to the saved region.
          if (!disabled) onChange(event.target.value);
        }}
        aria-disabled={disabled || undefined}
        className="field h-12 cursor-pointer pl-4 text-base aria-disabled:cursor-wait aria-disabled:opacity-50 [&_optgroup]:bg-surface [&_option]:bg-surface [&_option]:text-fg"
      >
        <optgroup label={t("Popular", "Nejčastější")}>
          {popularRegions.map((region) => (
            <option key={`popular-${region.code}`} value={region.code}>
              {region.name} ({region.code})
            </option>
          ))}
        </optgroup>
        <optgroup
          label={t(
            `All countries and regions (${allRegions.length})`,
            `Všechny země a regiony (${allRegions.length})`,
          )}
        >
          {allRegions.map((region) => (
            <option key={region.code} value={region.code}>
              {region.name} ({region.code})
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
}
