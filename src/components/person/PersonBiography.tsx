"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";

interface PersonBiographyProps {
  biography: string;
}

const COLLAPSE_THRESHOLD = 600; // characters

export function PersonBiography({ biography }: PersonBiographyProps) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();
  const isLong = biography.length > COLLAPSE_THRESHOLD;

  const paragraphs = biography.split("\n").filter((p) => p.trim().length > 0);

  // For collapsed state, show only first paragraph(s) that fit within threshold
  const collapsedText =
    isLong && !expanded ? biography.slice(0, COLLAPSE_THRESHOLD) : null;

  const collapsedParagraphs = collapsedText
    ? collapsedText.split("\n").filter((p) => p.trim().length > 0)
    : null;

  return (
    <section>
      <h2 className="section-title mb-4 sm:mb-5">{t("Biography", "Životopis")}</h2>
      <div className="max-w-prose space-y-4 text-[0.9375rem] leading-relaxed text-fg-muted sm:text-base sm:leading-[1.7]">
        {(expanded || !isLong ? paragraphs : collapsedParagraphs!).map(
          (paragraph, i, arr) => (
            <p key={i}>
              {paragraph}
              {!expanded && isLong && i === arr.length - 1 && "…"}
            </p>
          ),
        )}
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="btn btn-ghost btn-sm -ml-3.5 mt-3 text-accent hover:text-accent-strong"
        >
          {expanded ? (
            <>
              <ChevronUp className="size-4" aria-hidden="true" /> {t("Show less", "Zobrazit méně")}
            </>
          ) : (
            <>
              <ChevronDown className="size-4" aria-hidden="true" />{" "}
              {t("Read full biography", "Celý životopis")}
            </>
          )}
        </button>
      )}
    </section>
  );
}
