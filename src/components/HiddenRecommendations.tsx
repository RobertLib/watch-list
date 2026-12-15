"use client";

import Image from "next/image";
import Link from "@/i18n/Link";
import { EyeOff } from "lucide-react";
import { toast } from "@/components/Toast";
import { useNotInterested } from "@/hooks/useNotInterested";
import { useHydrated } from "@/hooks/useHydrated";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber, pluralForm } from "@/i18n/format";
import { storageRefusedMessage } from "@/lib/media-list";
import { mediaHref } from "@/lib/routes";
import { getImageUrl } from "@/lib/tmdb-image";
import { createSlug, mediaItemKey } from "@/lib/utils";

/**
 * The titles this profile hid from "Recommended for You", each with a way
 * back. Without it, one mistaken "Not interested" would be for ever.
 */
export function HiddenRecommendations() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { hidden, unhide, unhideAll } = useNotInterested();

  // The prerendered page knows nothing about this browser; nothing hidden
  // means nothing to manage, and the section would only be an empty box.
  if (!hydrated || hidden.length === 0) return null;

  const report = (stored: boolean) => {
    if (!stored) toast.showToast(storageRefusedMessage(locale), "error");
  };

  return (
    <section
      aria-labelledby="hidden-recommendations-heading"
      className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8"
    >
      <div className="mb-6 lg:mb-0">
        <h2
          id="hidden-recommendations-heading"
          className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4"
        >
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
            aria-hidden="true"
          >
            <EyeOff className="size-5" />
          </span>
          {t("Hidden recommendations", "Skrytá doporučení")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t(
            "Titles you marked “Not interested”. They stay out of your recommendations until you bring them back.",
            "Tituly, u kterých jste zvolili „Nezajímá mě“. V doporučeních se neobjeví, dokud je nevrátíte.",
          )}
        </p>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm text-fg-subtle">
            {formatNumber(hidden.length, locale)}{" "}
            {pluralForm(hidden.length, locale, {
              en: ["title", "titles"],
              cs: ["titul", "tituly", "titulů"],
            })}
          </p>
          {hidden.length > 1 && (
            <button
              type="button"
              onClick={async () => report(await unhideAll())}
              className="btn btn-ghost btn-sm"
            >
              {t("Bring all back", "Vrátit všechny")}
            </button>
          )}
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-xl ring-1 ring-inset ring-line">
          {hidden.map((entry) => {
            const title = entry.title || t(`Title ${entry.id}`, `Titul ${entry.id}`);

            return (
              <li
                key={mediaItemKey(entry.id, entry.mediaType)}
                className="flex items-center gap-3 px-3 py-2.5 sm:px-4"
              >
                <Link
                  href={mediaHref(entry.mediaType, createSlug(title, entry.id))}
                  prefetch={false}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg"
                >
                  <div className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-md bg-surface-2 ring-1 ring-inset ring-white/[0.06]">
                    {entry.posterPath && (
                      <Image src={getImageUrl(entry.posterPath, "w92")} alt="" fill sizes="36px" className="object-cover" />
                    )}
                  </div>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-fg">{title}</span>
                    <span className="block text-xs text-fg-subtle">
                      {entry.mediaType === "movie" ? t("Movie", "Film") : t("TV show", "Seriál")}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={async () => report(await unhide(entry.id, entry.mediaType))}
                  className="btn btn-secondary btn-sm shrink-0"
                  aria-label={`${t("Bring back", "Vrátit")}: ${title}`}
                >
                  {t("Bring back", "Vrátit")}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
