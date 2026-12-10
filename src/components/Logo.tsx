import { cn } from "@/lib/utils";

/**
 * The WatchList mark: a bookmark with a play button punched through it, on a
 * marigold tile. Flat colours from the design tokens, so it needs no gradient
 * ids and can appear any number of times on a page.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="9" className="fill-accent" />
      <path
        d="M10.75 7.25h10.5a1.75 1.75 0 0 1 1.75 1.75v15.9a.75.75 0 0 1-1.17.62L16 21.4l-5.83 4.12A.75.75 0 0 1 9 24.9V9a1.75 1.75 0 0 1 1.75-1.75Z"
        className="fill-accent-ink"
      />
      <path
        d="M14.1 11.55v5.6a.55.55 0 0 0 .84.47l4.42-2.8a.55.55 0 0 0 0-.93l-4.42-2.8a.55.55 0 0 0-.84.46Z"
        className="fill-accent"
      />
    </svg>
  );
}

/** The mark and the wordmark together, as the header and footer show it. */
export function Logo({
  className,
  markClassName,
}: {
  className?: string;
  markClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span className="font-display text-[1.625rem] leading-none tracking-[-0.01em] text-fg">
        Watch<span className="italic text-accent">List</span>
      </span>
    </span>
  );
}
