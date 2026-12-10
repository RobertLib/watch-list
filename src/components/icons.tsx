import type { CSSProperties, ReactNode, SVGProps } from "react";

/**
 * Compact copies of the lucide icons that repeat dozens of times on one page:
 * the star on every poster and rating, and the save, seen and play controls on
 * every card.
 *
 * A lucide icon writes ten presentation attributes and two class names on every
 * `<svg>`. Here the `.icon` class in globals.css carries them once, and the star
 * is the short outline lucide drew before it rounded the points. Across the
 * thousands of prerendered pages that is tens of megabytes of HTML – the export
 * has a size budget (`scripts/postbuild.mjs`). Same 24px grid, same strokes.
 *
 * Use these only where an icon repeats; anywhere else lucide-react is fine.
 * Colour the fill with a class (`fill-current`, `fill-accent`): `.icon` sets
 * `fill: none` in CSS, which a `fill` attribute could not beat, so there is no
 * `fill` prop.
 */
type IconProps = Omit<SVGProps<SVGSVGElement>, "strokeWidth" | "fill"> & {
  /** As on a lucide icon. Written inline, as it has to beat the `.icon` default. */
  strokeWidth?: number;
};

function createIcon(name: string, body: ReactNode) {
  function Icon({ className, strokeWidth, style, ...rest }: IconProps) {
    const merged: CSSProperties | undefined =
      strokeWidth === undefined ? style : { ...style, strokeWidth };
    return (
      <svg
        viewBox="0 0 24 24"
        // Decoration unless it was given a name of its own.
        aria-hidden={rest["aria-label"] ? undefined : true}
        {...rest}
        className={className ? `icon ${className}` : "icon"}
        style={merged}
      >
        {body}
      </svg>
    );
  }
  Icon.displayName = `${name}Icon`;
  return Icon;
}

export const StarIcon = createIcon(
  "Star",
  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
);

export const BookmarkIcon = createIcon(
  "Bookmark",
  <path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.5.87l-4.51-2.58a2 2 0 0 0-1.98 0L6.5 20.87A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />,
);

export const BookmarkCheckIcon = createIcon(
  "BookmarkCheck",
  <path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.5.87l-4.51-2.58a2 2 0 0 0-1.98 0L6.5 20.87A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2zM9 10l2 2 4-4" />,
);

export const EyeIcon = createIcon(
  "Eye",
  <>
    <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
    <circle cx="12" cy="12" r="3" />
  </>,
);

export const CheckIcon = createIcon("Check", <path d="M20 6 9 17l-5-5" />);

export const PlayIcon = createIcon(
  "Play",
  <path d="M5 5a2 2 0 0 1 3-1.73l12 7a2 2 0 0 1 0 3.46l-12 7A2 2 0 0 1 5 19z" />,
);
