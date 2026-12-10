"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/LocaleProvider";

interface LoadMoreButtonProps {
  onLoadMore: () => Promise<void>;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
  onLoadComplete?: () => void;
}

export function LoadMoreButton({
  onLoadMore,
  disabled = false,
  className,
  children,
  onLoadComplete,
}: LoadMoreButtonProps) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const errorId = useId();

  const handleClick = async () => {
    if (disabled || loading) return;

    setLoading(true);
    setFailed(false);
    try {
      await onLoadMore();
      // Call the completion callback after successful load
      onLoadComplete?.();
    } catch (error) {
      console.error("Error loading more items:", error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  // No `aria-label` on the button: its name is the text on it. An override like
  // "Load more content" on a button that reads "Load More Movies" or "Try again"
  // left a voice-control user saying the words on screen to no effect (WCAG
  // 2.5.3, label in name). The failure is attached by `aria-describedby`, and
  // the spinner is decoration beside "Loading...", not a second name.
  return (
    <div className="mt-10 mb-12 flex flex-col items-center gap-3">
      {failed && (
        <p id={errorId} role="alert" className="text-center text-sm text-danger">
          {t(
            "Could not load more titles. Try again.",
            "Další tituly se nepodařilo načíst. Zkuste to znovu.",
          )}
        </p>
      )}
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || loading}
        className={cn(
          "btn btn-secondary btn-lg min-w-48",
          loading && "cursor-wait",
          className,
        )}
        aria-describedby={failed ? errorId : undefined}
        aria-busy={loading}
      >
        {loading ? (
          <div className="flex items-center gap-2.5">
            <div
              className="size-4 animate-spin rounded-full border-2 border-fg/25 border-t-accent"
              aria-hidden="true"
            />
            <span>{t("Loading...", "Načítání…")}</span>
          </div>
        ) : failed ? (
          t("Try again", "Zkusit znovu")
        ) : (
          children ?? t("Load More", "Načíst další")
        )}
      </button>
    </div>
  );
}
