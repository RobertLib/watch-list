import { useT } from "@/i18n/LocaleProvider";

export function LoadingSpinner({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <div
      className={`flex items-center justify-center ${className}`}
      role="status"
      aria-live="polite"
    >
      <div
        className="size-8 animate-spin rounded-full border-[2.5px] border-fg/15 border-t-accent"
        aria-hidden="true"
      ></div>
      <span className="sr-only">{t("Loading...", "Načítání…")}</span>
    </div>
  );
}

/**
 * One pulsing placeholder tile.
 *
 * Deliberately carries no ARIA of its own. It used to be a `role="status"` live
 * region announcing "Loading content..." – per card, twenty cards to a section
 * and up to thirteen sections to a page, which came to 260 live regions in the
 * markup of /movies alone. A screen reader read the same sentence 260 times for
 * one page load. The announcement belongs to the section, once; the tiles are
 * decoration and are hidden from the accessibility tree by the grid below.
 */
function LoadingCard() {
  return (
    <div>
      <div className="skeleton aspect-[2/3] w-full rounded-xl" />
      <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
      <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
    </div>
  );
}

export function LoadingSection({
  title,
  count = 20,
}: {
  /** Omitted where the skeleton stands in for a section that has no heading. */
  title?: string;
  count?: number;
}) {
  const t = useT();
  return (
    <section role="status">
      {/* Rendered only when there is one. An unconditional `<h2>{title}</h2>`
          with `title=""` emitted an empty heading, which is a WCAG failure and
          shows up as one in every audit. */}
      {title && <h2 className="section-title mb-6">{title}</h2>}

      <span className="sr-only">
        {t("Loading content...", "Načítání obsahu…")}
      </span>

      <div
        className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        aria-hidden="true"
      >
        {Array.from({ length: count }).map((_, i) => (
          <LoadingCard key={i} />
        ))}
      </div>
    </section>
  );
}
