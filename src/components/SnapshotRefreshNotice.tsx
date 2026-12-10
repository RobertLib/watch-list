"use client";

import { Info, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/LocaleProvider";

/**
 * "This is the saved copy; the live one did not arrive" – said beside content,
 * never instead of it.
 *
 * Shown where `useAsyncData` kept the build's snapshot on screen after the
 * browser's own load failed (`refreshError`). The snapshot is real content and
 * stays readable; what is missing is whatever the live answer adds – the
 * visitor's own region and services, the sections the snapshot leaves out – so
 * the notice is small, and its button is a retry of that load.
 *
 * A status rather than an alert: nothing the visitor was doing was interrupted.
 * The button stays mounted (and focusable) while the retry runs, reporting it
 * with `aria-disabled` instead of `disabled`, which would drop the focus of a
 * keyboard user who just pressed it.
 */
export function SnapshotRefreshNotice({
  message,
  onRetry,
  isRetrying = false,
  className,
}: {
  message?: string;
  onRetry: () => void;
  isRetrying?: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-info-soft py-2 pl-3.5 pr-2 text-sm text-fg-muted ring-1 ring-inset ring-info/25",
        className,
      )}
    >
      <Info className="size-4 shrink-0 text-info" aria-hidden="true" />
      <span className="min-w-0 flex-1 py-1 leading-snug">
        {message ??
          t(
            "Showing a saved copy – the latest version could not be loaded.",
            "Zobrazujeme uloženou kopii – nejnovější verzi se nepodařilo načíst.",
          )}
      </span>
      <button
        type="button"
        onClick={() => {
          if (!isRetrying) onRetry();
        }}
        aria-disabled={isRetrying}
        className="btn btn-secondary btn-sm shrink-0 aria-disabled:cursor-wait"
      >
        <RefreshCw
          className={cn("size-4", isRetrying && "animate-spin")}
          aria-hidden="true"
        />
        {isRetrying
          ? t("Retrying…", "Zkoušíme znovu…")
          : t("Try again", "Zkusit znovu")}
      </button>
    </div>
  );
}
