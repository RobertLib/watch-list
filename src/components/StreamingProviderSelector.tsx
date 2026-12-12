"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { AlertTriangle, Check, RefreshCw, Tv } from "lucide-react";
import { cn } from "@/lib/utils";
import { getRegionCode } from "@/lib/region";
import { getImageUrl } from "@/lib/tmdb-image";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm } from "@/i18n/format";
import {
  getRegionalStreamingProviders,
  MAX_PROVIDERS_SHOWN,
  type StreamingProvider,
} from "@/lib/streaming-providers";

const POPULAR_COUNT = 7;

interface StreamingProviderSelectorProps {
  selectedProviderIds: number[];
  onUpdate: (update: (providerIds: number[]) => number[], expectedRegion: string) => void;
  region: string;
  /**
   * Unavailable while a change is being saved. Controls stay focusable and
   * refuse presses instead of using native `disabled`, which blurred the
   * platform that had just been toggled and left keyboard focus nowhere. The
   * catalogue's own reconciliation after a load is not a press, and still runs.
   */
  disabled?: boolean;
}

export function StreamingProviderSelector({
  selectedProviderIds,
  onUpdate,
  region,
  disabled = false,
}: StreamingProviderSelectorProps) {
  const [providers, setProviders] = useState<StreamingProvider[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedRegion, setLoadedRegion] = useState<string | null>(null);
  // Whether the catalogue failed; the sentence is written at render, in the
  // page's language, so the effect below need not depend on it.
  const [error, setError] = useState(false);
  const locale = useLocale();
  const t = useT();

  // Latest props for the region effect, which must only re-run on region change
  const latestRef = useRef(onUpdate);
  useEffect(() => {
    latestRef.current = onUpdate;
  });

  // Fetch providers from API when region changes
  useEffect(() => {
    let cancelled = false;

    async function fetchProviders() {
      try {
        setIsLoading(true);
        setError(false);
        const nextProviders = await getRegionalStreamingProviders(
          getRegionCode(region),
        );
        if (cancelled) return;

        setProviders(nextProviders);

        // The region can change while this picker is hidden, or before a reload
        // retries a failed catalogue. Reconcile every successful full load,
        // including mounting again. Keep platforms below the display cutoff
        // and let the updater check the latest selection and region under lock.
        const available = new Set(
          nextProviders.map((provider) => provider.provider_id),
        );
        latestRef.current((current) => current.filter((id) => available.has(id)), region);
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching streaming providers:", err);
        setError(true);
      } finally {
        if (!cancelled) {
          setLoadedRegion(region);
          setIsLoading(false);
        }
      }
    }

    fetchProviders();

    return () => {
      cancelled = true;
    };
  }, [region]);

  const toggleProvider = (providerId: number) => {
    if (disabled) return;
    // Capture the displayed choice, then apply it to the latest stored list.
    // Two tabs selecting the same unchecked platform must both leave it picked.
    // Keep its region too, in case a restore changes it while the write waits.
    const wantsSelected = !selectedProviderIds.includes(providerId);
    onUpdate((current) => wantsSelected
      ? current.includes(providerId) ? current : [...current, providerId]
      : current.filter((id) => id !== providerId), region);
  };

  if (isLoading || loadedRegion !== region) {
    return (
      <div role="status" aria-live="polite">
        <p className="mb-4 flex h-9 items-center gap-2.5 text-sm text-fg-subtle">
          <span
            className="size-4 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
            aria-hidden="true"
          />
          {t("Loading platforms...", "Načítání streamovacích služeb…")}
        </p>
        {/* The tiles' own shape, so the grid does not jump when it fills. */}
        <div
          className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-4"
          aria-hidden="true"
        >
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="flex flex-col items-center gap-2.5 rounded-xl bg-white/[0.03] px-2 pb-3 pt-4 ring-1 ring-line"
            >
              <div className="skeleton size-12 rounded-xl" />
              <div className="skeleton h-3 w-3/4 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-danger-soft px-4 py-4 ring-1 ring-inset ring-danger/20 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2.5 text-sm font-medium text-danger">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {t("Failed to load streaming platforms", "Streamovací služby se nepodařilo načíst")}
        </p>
        <button
          type="button"
          aria-disabled={disabled || undefined}
          onClick={() => {
            if (!disabled) window.location.reload();
          }}
          className="btn btn-secondary btn-sm shrink-0 aria-disabled:cursor-wait"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {t("Try Again", "Zkusit znovu")}
        </button>
      </div>
    );
  }

  const selectedCount = selectedProviderIds.length;
  // Keep saved platforms editable even when their new regional priority puts
  // them below the usual offer. Unselected options remain bounded.
  const displayedProviders = providers.filter(
    (provider, index) =>
      index < MAX_PROVIDERS_SHOWN ||
      selectedProviderIds.includes(provider.provider_id),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p
          className={cn(
            "flex items-center gap-2 text-sm font-medium",
            selectedCount === 0 ? "text-warning" : "text-fg-muted",
          )}
          aria-live="polite"
        >
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              selectedCount === 0 ? "bg-warning" : "bg-accent",
            )}
            aria-hidden="true"
          />
          {selectedCount === 0
            ? t(
                "Nothing picked yet, so everything is shown",
                "Zatím nemáte nic vybráno, takže se zobrazuje vše",
              )
            : locale === "cs"
              ? `${pluralForm(selectedCount, locale, {
                  en: ["picked", "picked"],
                  cs: ["Vybrána", "Vybrány", "Vybráno"],
                })} ${formatCount(selectedCount, locale, {
                  en: ["platform", "platforms"],
                  cs: ["streamovací služba", "streamovací služby", "streamovacích služeb"],
                })}`
              : `${selectedCount} platform${selectedCount !== 1 ? "s" : ""} picked`}
        </p>

        <div className="flex flex-wrap gap-2">
          <QuickAction
            disabled={disabled}
            onClick={() =>
              onUpdate(
                () => providers
                  .slice(0, POPULAR_COUNT)
                  .map((provider) => provider.provider_id),
                region,
              )
            }
          >
            {t("Popular", "Oblíbené")}
          </QuickAction>
          <QuickAction
            disabled={disabled}
            onClick={() =>
              onUpdate(() => displayedProviders.map((provider) => provider.provider_id), region)
            }
          >
            {t("Select all", "Vybrat vše")}
          </QuickAction>
          <QuickAction
            onClick={() => onUpdate(() => [], region)}
            disabled={disabled || selectedCount === 0}
          >
            {t("Clear", "Zrušit výběr")}
          </QuickAction>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-4">
        {displayedProviders.map((provider) => (
          <ProviderCard
            key={provider.provider_id}
            provider={provider}
            isSelected={selectedProviderIds.includes(provider.provider_id)}
            onToggle={() => toggleProvider(provider.provider_id)}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * aria-disabled rather than disabled: a quick action that empties the
 * selection disables itself, and native `disabled` would blur it mid-press.
 */
function QuickAction({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        if (!disabled) onClick();
      }}
      aria-disabled={disabled || undefined}
      className="btn btn-secondary btn-sm max-sm:h-10"
    >
      {children}
    </button>
  );
}

interface ProviderCardProps {
  provider: StreamingProvider;
  isSelected: boolean;
  onToggle: () => void;
  disabled: boolean;
}

function ProviderCard({ provider, isSelected, onToggle, disabled }: ProviderCardProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-disabled={disabled || undefined}
      role="checkbox"
      aria-checked={isSelected}
      className={cn(
        "group relative flex min-w-0 cursor-pointer flex-col items-center gap-2.5 rounded-xl px-2 pb-3 pt-4 transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.97] aria-disabled:cursor-wait aria-disabled:opacity-50 aria-disabled:active:scale-100",
        isSelected
          ? "bg-accent-soft ring-2 ring-accent"
          : "bg-white/[0.03] ring-1 ring-line hover:bg-white/[0.06] hover:ring-line-strong",
      )}
    >
      {isSelected && (
        <span
          className="absolute right-1.5 top-1.5 grid size-5 animate-pop place-items-center rounded-full bg-accent text-accent-ink shadow-[0_2px_8px_-2px_rgb(0_0_0/0.6)]"
          aria-hidden="true"
        >
          <Check className="size-3" strokeWidth={3.5} />
        </span>
      )}

      <span
        className={cn(
          "relative grid size-12 place-items-center overflow-hidden rounded-xl bg-surface-3 shadow-[0_6px_16px_-8px_rgb(0_0_0/0.8)] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:scale-105",
          !isSelected && "saturate-[0.85]",
        )}
      >
        <ProviderImage provider={provider} />
      </span>

      <span
        className={cn(
          "line-clamp-2 w-full text-center text-xs font-medium leading-snug",
          isSelected ? "text-fg" : "text-fg-muted group-hover:text-fg",
        )}
      >
        {provider.provider_name}
      </span>
    </button>
  );
}

function ProviderImage({ provider }: { provider: StreamingProvider }) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !provider.logo_path) {
    return (
      <span className="grid size-full place-items-center bg-surface-3">
        <Tv className="size-5 text-fg-subtle" aria-hidden="true" />
      </span>
    );
  }

  return (
    <Image
      src={getImageUrl(provider.logo_path, "w92")}
      // The tile's visible label already names the platform.
      alt=""
      fill
      className="object-cover"
      unoptimized
      onError={() => setHasError(true)}
    />
  );
}
