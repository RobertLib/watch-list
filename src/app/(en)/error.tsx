"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";

/**
 * `retry` rather than `reset`.
 *
 * Both props are passed, and the button worked either way – but they do
 * different things, and this one wanted the other. `reset()` clears the error
 * state and re-renders the boundary's children; `retry()` re-fetches first and
 * then re-renders. Next 16.3 made `retry` stable and documents it as the one to
 * reach for, keeping `reset` for the narrow case where re-fetching is
 * specifically not wanted.
 *
 * Nothing here is that case. Every page in this app loads from TMDB in an effect
 * and the errors that land in this boundary are overwhelmingly a failed load –
 * a request that timed out, a 429 against a shared read token. Re-rendering
 * those children without re-fetching asks the visitor to press a button that
 * re-runs the render which already threw.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useT();
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="page-container relative isolate flex min-h-[60svh] flex-col items-center justify-center py-20 text-center sm:py-28">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-72 w-[min(36rem,100%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-danger/[0.08] blur-3xl"
        aria-hidden="true"
      />
      <div className="mb-8 grid size-20 animate-scale-in place-items-center rounded-3xl bg-danger-soft text-danger shadow-[var(--shadow-card)] ring-1 ring-inset ring-danger/25">
        <AlertTriangle className="size-9" aria-hidden="true" />
      </div>
      <h2 className="heading-display text-4xl text-fg sm:text-5xl">
        {t("Something went wrong!", "Něco se pokazilo.")}
      </h2>
      <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-fg-muted">
        {t(
          "Failed to load content. Please try again later.",
          "Obsah se nepodařilo načíst. Zkuste to prosím znovu později.",
        )}
      </p>
      <button
        onClick={() => retry()}
        className="btn btn-primary btn-lg mt-9"
      >
        <RefreshCw className="size-[18px]" aria-hidden="true" />
        {t("Try Again", "Zkusit znovu")}
      </button>
    </div>
  );
}
