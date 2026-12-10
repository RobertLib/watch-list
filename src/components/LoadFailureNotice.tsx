"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";

/**
 * "We asked TMDB and got nothing back", rendered inside a page that did load.
 *
 * The counterpart to `NotFoundNotice`: that one says the title does not exist,
 * this one says the request failed and is worth repeating. The distinction
 * matters to the visitor – one is a dead end, the other is a button.
 *
 * It exists because `app/error.tsx` cannot cover this. Every load in the app
 * goes through `useAsyncData`, which catches its own rejections, so a failed
 * fetch never reaches an error boundary; without something like this the page
 * that failed simply sat on its skeleton forever.
 *
 * The full-size notice usually *is* the page – a detail page that failed has
 * nothing else on it – so its title is the page's `h1` by default; without one
 * a screen reader landing there found no heading to orient by. The compact one
 * sits inside a page that has its own, and is an `h2`. A full-size notice
 * shown under a page heading of its own passes `headingLevel={2}`.
 */
export function LoadFailureNotice({
  title,
  description,
  onRetry,
  compact = false,
  headingLevel = compact ? 2 : 1,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  compact?: boolean;
  headingLevel?: 1 | 2;
}) {
  const t = useT();
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <div
      role="alert"
      className={
        compact
          ? "py-12 text-center"
          : "page-container py-28 text-center"
      }
    >
      <div
        className={`${
          compact ? "size-12 mb-5 rounded-xl" : "size-16 mb-7 rounded-2xl"
        } mx-auto grid place-items-center bg-danger-soft text-danger ring-1 ring-inset ring-danger/20`}
      >
        <AlertTriangle
          className={compact ? "size-5" : "size-7"}
          aria-hidden="true"
        />
      </div>

      <Heading
        className={
          compact
            ? "mb-2 text-xl font-semibold text-fg"
            : "heading-display mb-3 text-4xl text-fg sm:text-5xl"
        }
      >
        {title ??
          t("Could not load this section", "Tuto část se nepodařilo načíst")}
      </Heading>
      <p className="mx-auto max-w-md leading-relaxed text-fg-muted">
        {description ??
          t(
            "TMDB did not answer. It may be a connection problem, or the service may be busy.",
            "Databáze TMDB neodpověděla. Může jít o potíže s připojením, nebo je služba přetížená.",
          )}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-primary mt-7"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {t("Try again", "Zkusit znovu")}
        </button>
      )}
    </div>
  );
}
