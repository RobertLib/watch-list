"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, ChevronUp, User } from "lucide-react";
import { StarIcon } from "@/components/icons";
import type { Review, ReviewsResponse } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { pluralForm } from "@/i18n/format";
import { INTL_LOCALE, type Locale } from "@/i18n/locale";

const INITIAL_REVIEWS = 3;

// What may not touch an emphasis delimiter on its outer side: a word character,
// or another delimiter.
const WORD_EDGE = "[\\p{L}\\p{N}_*]";

/**
 * Emphasis as CommonMark has it, simplified: the opening delimiter starts a word
 * and the closing one ends it, with no space just inside either, on one line.
 *
 * The old patterns were a bare non-greedy `_(.+?)_`, which paired any two
 * underscores it found – `snake_case and other_name` lost both, and
 * `wiki/Fight_Club_(film)` came out `wiki/FightClub(film)`. An underscore inside
 * a word is text, and so is a `*` with spaces either side of it.
 */
function emphasis(delimiter: "**" | "__" | "*" | "_"): RegExp {
  const d = delimiter.replace(/\*/g, "\\*");
  return new RegExp(
    `(^|(?!${WORD_EDGE}).)${d}(?=\\S)([^\\n]*?\\S)${d}(?!${WORD_EDGE})`,
    "gmu",
  );
}

// Strong before emphasis: the other way round, `**bold**` comes out `*bold*`.
const EMPHASIS = [emphasis("**"), emphasis("__"), emphasis("*"), emphasis("_")];

// A bare link in the review. Left exactly as written: whatever it contains is
// part of an address, not formatting.
const BARE_URL = /(?:https?:\/\/|www\.)[^\s<>"*]+/giu;

function stripInline(text: string): string {
  let out = text.replace(/`([^`\n]+)`/g, "$1");
  for (const pattern of EMPHASIS) out = out.replace(pattern, "$1$2");
  return out;
}

function stripMarkdown(text: string): string {
  const plain = text
    // [label](url) and ![alt](url) keep their words. The address may hold one
    // level of parentheses, as Wikipedia's `…/Fight_Club_(film)` does.
    .replace(/!?\[([^\]\n]+)\]\((?:[^()\s]|\([^()\s]*\))+\)/g, "$1")
    // Headings only where a heading can be – at the start of a line – so the
    // space after "C#" or a "#1" in the middle of a sentence is left alone.
    .replace(/^#{1,6}[ \t]+/gm, "");

  // Emphasis is stripped around bare URLs, never inside them.
  let result = "";
  let last = 0;
  for (const match of plain.matchAll(BARE_URL)) {
    result += stripInline(plain.slice(last, match.index)) + match[0];
    last = match.index + match[0].length;
  }
  return (result + stripInline(plain.slice(last))).trim();
}

// In UTC, like `formatTmdbDate`: a title page is rendered at build time as well
// as in the browser, and a review posted late in the UTC day would otherwise be
// dated differently by the two – a hydration mismatch, and the wrong date for
// half the world besides.
function formatDate(dateStr: string, locale: Locale): string {
  return new Date(dateStr).toLocaleDateString(INTL_LOCALE[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// ~5 lines at text-sm ≈ 350 characters
const LONG_THRESHOLD = 350;

function ReviewCard({ review }: { review: Review }) {
  const locale = useLocale();
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const content = stripMarkdown(review.content);
  const mightBeLong = content.length > LONG_THRESHOLD;

  // The same review can fit on desktop and be clipped after a phone rotates.
  // Measure its current layout again when its width or content changes.
  //
  // Only while collapsed: expanded text is never clipped, so a measurement then
  // says nothing about the clamp. It used to record "not clamped", and the
  // render that collapsed the review then had neither `expanded` nor
  // `isClamped` – the toggle unmounted under the keyboard focus that had just
  // pressed "Show less" and came back a frame later, with focus lost to the
  // page. Keeping the last collapsed reading keeps the same button mounted;
  // the measurement after collapsing corrects it if the width changed meanwhile.
  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;

    let frame: number | null = null;
    const scheduleMeasurement = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        setIsClamped(mightBeLong && el.scrollHeight > el.clientHeight);
      });
    };

    scheduleMeasurement();
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(scheduleMeasurement);
    observer?.observe(el);
    window.addEventListener("resize", scheduleMeasurement);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", scheduleMeasurement);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [content, expanded, mightBeLong]);

  return (
    <article className="panel p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-sm font-semibold text-fg ring-1 ring-inset ring-line"
            aria-hidden="true"
          >
            {Array.from(review.author.trim())[0]?.toUpperCase() ?? (
              <User className="size-4 text-fg-subtle" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[0.9375rem] font-semibold text-fg">
              {review.author}
            </p>
            <p className="tabular mt-0.5 text-xs text-fg-subtle">
              {formatDate(review.created_at, locale)}
            </p>
          </div>
        </div>
        {review.author_details.rating != null && (
          <span className="tag tabular h-7 shrink-0 gap-1 rounded-full bg-accent-soft px-2.5 text-xs text-accent">
            <StarIcon className="size-3.5 fill-current" aria-hidden="true" />
            {review.author_details.rating}/10
          </span>
        )}
      </div>

      {/* Full text always in HTML — only visually clamped via CSS */}
      <p
        ref={textRef}
        className={`whitespace-pre-line text-[0.9375rem] leading-relaxed text-fg-muted${!expanded && mightBeLong ? " line-clamp-5" : ""}`}
      >
        {content}
      </p>

      <div className="mt-4 flex items-center gap-4">
        {(isClamped || expanded) && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="-mx-2 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft"
          >
            {expanded ? (
              <>
                <ChevronUp className="size-4" aria-hidden="true" />{" "}
                {t("Show less", "Zobrazit méně")}
              </>
            ) : (
              <>
                <ChevronDown className="size-4" aria-hidden="true" />{" "}
                {t("Read more", "Číst dál")}
              </>
            )}
          </button>
        )}
        <a
          href={review.url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto rounded text-sm text-fg-subtle transition-colors hover:text-fg"
        >
          {t("Full review →", "Celá recenze →")}
        </a>
      </div>
    </article>
  );
}

interface MediaReviewsProps {
  reviews: ReviewsResponse | undefined;
}

/**
 * "Show all 7 reviews". Czech agrees "all" with the count as well as the noun:
 * "všechny 4 recenze", "všech 7 recenzí".
 */
function showAllReviews(count: number, locale: Locale): string {
  if (locale !== "cs") return `Show all ${count} reviews`;
  return pluralForm(count, locale, {
    en: ["", ""],
    cs: [
      `Zobrazit ${count} recenzi`,
      `Zobrazit všechny ${count} recenze`,
      `Zobrazit všech ${count} recenzí`,
    ],
  });
}

export function MediaReviews({ reviews }: MediaReviewsProps) {
  const locale = useLocale();
  const t = useT();
  const [showAll, setShowAll] = useState(false);

  if (!reviews?.results?.length) return null;

  const visible = showAll
    ? reviews.results
    : reviews.results.slice(0, INITIAL_REVIEWS);
  const hasMore = reviews.results.length > INITIAL_REVIEWS;

  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">
        {t("User Reviews", "Recenze uživatelů")}
        {reviews.total_results > 0 && (
          <span className="tabular ml-2.5 align-middle font-sans text-base font-medium text-fg-subtle">
            ({reviews.total_results})
          </span>
        )}
      </h2>

      <div className="space-y-3">
        {visible.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {hasMore && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="btn btn-secondary btn-sm mt-5"
        >
          {showAll ? (
            <>
              <ChevronUp className="size-4" aria-hidden="true" />{" "}
              {t("Show fewer reviews", "Zobrazit méně recenzí")}
            </>
          ) : (
            <>
              <ChevronDown className="size-4" aria-hidden="true" />{" "}
              {showAllReviews(reviews.results.length, locale)}
            </>
          )}
        </button>
      )}
    </section>
  );
}
