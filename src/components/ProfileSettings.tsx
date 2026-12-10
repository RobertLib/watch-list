"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Check, Cloud, Globe, SlidersHorizontal } from "lucide-react";
import { RegionSelector } from "@/components/RegionSelector";
import { WatchProviderFilterSelector } from "@/components/WatchProviderFilterSelector";
import { StreamingProviderSelector } from "@/components/StreamingProviderSelector";
import { ProfileSettingsSkeleton } from "@/components/skeletons";
import { toast } from "@/components/Toast";
import { useHydrated } from "@/hooks/useHydrated";
import { useSettings, useSettingsActions } from "@/hooks/useSettings";
import { getRegionName } from "@/lib/region";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import type { Region } from "@/lib/region";
import type { WatchProviderFilter } from "@/lib/watch-provider-settings";

/**
 * The settings screen.
 *
 * There is no round trip left: a change is a `localStorage` write, and the store
 * it goes through notifies every listing on the site. The skeleton is still here
 * because the saved values cannot be read until the page is hydrated, and
 * rendering the defaults first would show a US visitor's settings to everyone.
 */
export function ProfileSettings() {
  const settings = useSettings();
  const { setRegion, setWatchProviderFilter, updateSelectedProviderIds } = useSettingsActions();
  const hydrated = useHydrated();
  const locale = useLocale();
  const t = useT();
  const [saveStatus, setSaveStatus] = useState<SaveState>("idle");
  const pendingWrites = useRef(0);
  const [isSaving, setIsSaving] = useState(false);

  // The controls below are aria-disabled while a write is pending, not
  // natively disabled: arrowing a closed select on Windows or Linux fires a
  // change per key, and native `disabled` dropped focus after the first one,
  // so the next arrow did nothing. This guard is what refuses a second change
  // while the first is still being saved. Platform updates are exempt: each
  // is applied to the list read under the lock, so queued ones compose, and
  // the catalogue's reconciliation after a region change must never be lost.
  const save = async (
    apply: () => Promise<boolean>,
    errorMessage: string,
    { exclusive = true }: { exclusive?: boolean } = {},
  ) => {
    if (exclusive && pendingWrites.current > 0) return;
    pendingWrites.current += 1;
    setIsSaving(true);
    try {
      if (!(await apply())) {
        setSaveStatus("failed");
        toast.showToast(errorMessage, "error");
        return;
      }
      setSaveStatus("saved");
    } catch (error) {
      console.error(errorMessage, error);
      setSaveStatus("failed");
      toast.showToast(errorMessage, "error");
    } finally {
      pendingWrites.current -= 1;
      if (pendingWrites.current === 0) setIsSaving(false);
    }
  };

  const handleRegionChange = (region: Region) =>
    save(
      () => setRegion(region),
      t(
        "Could not save your region. Please try again.",
        "Region se nepodařilo uložit. Zkuste to prosím znovu.",
      ),
    );

  const handleFilterChange = (filter: WatchProviderFilter) =>
    save(
      () => setWatchProviderFilter(filter),
      t(
        "Could not save what to show. Please try again.",
        "Nastavení, co zobrazovat, se nepodařilo uložit. Zkuste to prosím znovu.",
      ),
    );

  const handleProvidersUpdate = (
    update: (providers: number[]) => number[],
    expectedRegion: string,
  ) => save(
    () => updateSelectedProviderIds(update, expectedRegion),
    t(
      "Could not save your platforms. Please try again.",
      "Streamovací služby se nepodařilo uložit. Zkuste to prosím znovu.",
    ),
    // Presses are refused by the selector itself while `isSaving`.
    { exclusive: false },
  );

  if (!hydrated) return <ProfileSettingsSkeleton />;

  return (
    <div className="space-y-5 sm:space-y-6">
      <SaveStatus status={isSaving ? "saving" : saveStatus} />

      <section className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8">
        <div className="mb-6 lg:mb-0">
          <h2 className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <Globe className="size-5" />
            </span>
            {t("Region", "Region")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            {t(
              "Sets the release dates, ratings and streaming availability you see across WatchList.",
              "Určuje data premiér, věkové hranice a dostupnost na streamovacích službách, které na WatchListu uvidíte.",
            )}
          </p>
        </div>

        <div className="lg:pt-1">
          <label htmlFor="region-select" className="field-label">
            {t("Country or region", "Země nebo region")}
          </label>
          <RegionSelector
            id="region-select"
            value={settings.region}
            onChange={handleRegionChange}
            disabled={isSaving}
          />
        </div>
      </section>

      <section className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8">
        <div className="mb-6 lg:mb-0">
          <h2 className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <SlidersHorizontal className="size-5" />
            </span>
            {t("What to show", "Co zobrazovat")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            {t(
              "Filters discovery lists and carousels. Search and your saved lists always include all titles.",
              "Filtruje přehledy a řady tipů, co sledovat. Vyhledávání a vaše uložené seznamy vždy obsahují všechny tituly.",
            )}
          </p>
        </div>

        <div className="min-w-0 lg:pt-1">
          <WatchProviderFilterSelector
            value={settings.watchProviderFilter}
            onChange={handleFilterChange}
            disabled={isSaving}
          />

          {settings.watchProviderFilter === "streaming-only" && (
            <div className="mt-7 border-t border-line pt-7">
              <h3 className="text-base font-semibold text-fg">
                {t("Pick your platforms", "Vyberte své streamovací služby")}
              </h3>
              <p className="mb-5 mt-1 text-sm leading-relaxed text-fg-muted">
                {locale === "cs" ? (
                  <>
                    Služby dostupné v regionu {getRegionName(settings.region, locale)}.
                    Klepnutím službu přidáte nebo odeberete.
                  </>
                ) : (
                  <>
                    Platforms available in {getRegionName(settings.region)}. Tap a
                    platform to add or remove it.
                  </>
                )}
              </p>

              <StreamingProviderSelector
                selectedProviderIds={settings.selectedProviderIds}
                onUpdate={handleProvidersUpdate}
                region={settings.region}
                disabled={isSaving}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

type SaveState = "idle" | "saving" | "saved" | "failed";

function SaveStatus({ status }: { status: SaveState }) {
  const t = useT();
  return (
    <div
      className="flex min-h-5 items-center gap-2 text-sm text-fg-subtle"
      aria-live="polite"
    >
      {status === "saved" ? (
        <>
          <Check className="size-4 text-success" strokeWidth={2.75} aria-hidden="true" />
          <span className="text-fg-muted">
            {t("All changes saved", "Všechny změny jsou uložené")}
          </span>
        </>
      ) : status === "saving" ? (
        <>
          <span
            className="size-3.5 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
            aria-hidden="true"
          />
          {t("Saving changes…", "Ukládání změn…")}
        </>
      ) : status === "failed" ? (
        <>
          <AlertTriangle className="size-4 text-danger" aria-hidden="true" />
          <span className="text-danger">
            {t(
              "Changes could not be saved. Please try again.",
              "Změny se nepodařilo uložit. Zkuste to prosím znovu.",
            )}
          </span>
        </>
      ) : (
        <>
          <Cloud className="size-4" aria-hidden="true" />
          {t("Changes are saved automatically.", "Změny se ukládají automaticky.")}
        </>
      )}
    </div>
  );
}
