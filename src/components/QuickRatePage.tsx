import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { QuickRate } from "@/components/QuickRate";
import { getQuickRateSnapshot } from "@/lib/build-time-tmdb";
import { pageMetadata } from "@/lib/page-metadata";
import { QUICK_RATE_GOAL } from "@/lib/quick-rate";
import { t, type Locale } from "@/i18n/locale";

/**
 * `/rate`: what a visitor has seen, a card at a time, so that "Recommended for
 * you" has something to start from – see `quick-rate.ts`. The cards are read
 * at build time; everything the visitor answers stays in their browser.
 */

export const QUICK_RATE_PATH = "/rate";

export async function quickRateMetadata(locale: Locale = "en"): Promise<Metadata> {
  const pool = await getQuickRateSnapshot(locale);
  return pageMetadata({
    title: t(locale, "Rate What You've Seen, Get Recommendations", "Ohodnoťte, co jste viděli, a dostanete tipy"),
    description: t(
      locale,
      `Say what you thought of ${QUICK_RATE_GOAL} well-known movies and shows, one card at a time, and get recommendations that fit – free, no account, nothing leaves your browser.`,
      `Řekněte, jak se vám líbilo ${QUICK_RATE_GOAL} známých filmů a seriálů, kartu po kartě, a dostanete tipy na míru – zdarma, bez registrace a nic neopouští váš prohlížeč.`,
    ),
    path: QUICK_RATE_PATH,
    locale,
    noindex: !pool || pool.length === 0,
  });
}

export async function QuickRatePage({ locale = "en" }: { locale?: Locale }) {
  const pool = (await getQuickRateSnapshot(locale)) ?? [];
  return (
    <div className="page-container pb-16 pt-10 sm:pt-14">
      <header className="mx-auto mb-10 max-w-3xl animate-fade-up sm:mb-12">
        <p className="eyebrow mb-3 flex items-center gap-2">
          <Sparkles className="size-4 text-accent" aria-hidden="true" />
          {t(locale, "Recommendations in a minute", "Doporučení za minutu")}
        </p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          {t(locale, "Rate what you've seen", "Ohodnoťte, co jste viděli")}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-fg-muted">
          {t(
            locale,
            `Well-known movies and shows, one at a time. Say what you thought of the ones you have seen, skip the rest, and after ${QUICK_RATE_GOAL} answers your recommendations appear right here. Your answers are saved like any other rating – in this browser, nowhere else.`,
            `Známé filmy a seriály, jeden po druhém. U těch, které jste viděli, řekněte, jak se vám líbily, ostatní přeskočte – a po ${QUICK_RATE_GOAL} odpovědích se tu objeví doporučení pro vás. Odpovědi se uloží jako každé jiné hodnocení: v tomto prohlížeči a nikde jinde.`,
          )}
        </p>
      </header>

      <QuickRate pool={pool} />
    </div>
  );
}
