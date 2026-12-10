import { Globe, SlidersHorizontal } from "lucide-react";
import { t, type Locale } from "@/i18n/locale";

/**
 * Mirrors the layout of ProfileSettings so the page does not shift on load.
 *
 * A prop rather than the hook for the language: the profile page's
 * `loading.tsx`, a Server Component, renders it too.
 */
export function ProfileSettingsSkeleton({
  locale = "en",
}: {
  locale?: Locale;
}) {
  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex min-h-5 items-center">
        <div className="skeleton h-3.5 w-52 rounded-full" />
      </div>

      <div className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8">
        <div className="mb-6 lg:mb-0">
          <div className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <Globe className="size-5" />
            </span>
            {/* The same word in Czech. */}
            <h2>Region</h2>
          </div>
          <div className="mt-3 space-y-2">
            <div className="skeleton h-3.5 w-full rounded-full" />
            <div className="skeleton h-3.5 w-2/3 rounded-full" />
          </div>
        </div>
        <div className="lg:pt-1">
          <div className="skeleton mb-2.5 h-3 w-32 rounded-full" />
          <div className="skeleton h-12 w-full rounded-[0.875rem]" />
        </div>
      </div>

      <div className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8">
        <div className="mb-6 lg:mb-0">
          <div className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <SlidersHorizontal className="size-5" />
            </span>
            <h2>{t(locale, "What to show", "Co zobrazovat")}</h2>
          </div>
          <div className="mt-3 space-y-2">
            <div className="skeleton h-3.5 w-full rounded-full" />
            <div className="skeleton h-3.5 w-4/5 rounded-full" />
            <div className="skeleton h-3.5 w-1/2 rounded-full" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:pt-1">
          <div className="skeleton h-24 rounded-2xl" />
          <div className="skeleton h-24 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
