"use client";

import { useMemo } from "react";
import { Info, Languages } from "lucide-react";
import type {
  TranslationsResponse,
  TVTranslationsResponse,
} from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { languageLabel } from "@/lib/media-converters";

interface LanguageSupportProps {
  translations: TranslationsResponse | TVTranslationsResponse;
}

// Language flag mapping for better display
const languageFlags: Record<string, string> = {
  cs: "🇨🇿",
  sk: "🇸🇰",
  en: "🇺🇸",
  de: "🇩🇪",
  fr: "🇫🇷",
  es: "🇪🇸",
  it: "🇮🇹",
  ru: "🇷🇺",
  pl: "🇵🇱",
  hu: "🇭🇺",
  pt: "🇵🇹",
  nl: "🇳🇱",
  ja: "🇯🇵",
  ko: "🇰🇷",
  zh: "🇨🇳",
  ar: "🇸🇦",
  hi: "🇮🇳",
  th: "🇹🇭",
  tr: "🇹🇷",
  sv: "🇸🇪",
  da: "🇩🇰",
  no: "🇳🇴",
  fi: "🇫🇮",
};

export function LanguageSupport({ translations }: LanguageSupportProps) {
  const locale = useLocale();
  const t = useT();
  // TMDB translations describe localized catalog metadata. Country codes are
  // locales, so they cannot establish audio, subtitle or streaming availability.
  // Collapse locale variants of the same language into one entry.
  const allLanguages = useMemo(() => {
    const byCode = new Map<string, { code: string; name: string }>();

    for (const translation of translations.translations) {
      if (!byCode.has(translation.iso_639_1)) {
        const tmdbName =
          translation.english_name || translation.name || translation.iso_639_1;
        // A Czech page names the language in Czech ("Němčina"), capitalised
        // because each one stands alone on a chip.
        const localName = languageLabel(translation.iso_639_1, tmdbName, locale);
        byCode.set(translation.iso_639_1, {
          code: translation.iso_639_1,
          name:
            locale === "cs"
              ? localName.charAt(0).toUpperCase() + localName.slice(1)
              : localName,
        });
      }
    }

    // The locale is pinned, as in `regions-data.ts`: with none, the order is
    // the runtime's – English in the build that prerenders a title page, the
    // visitor's own in the browser that hydrates it – and the two orders of the
    // same list are a hydration mismatch. Pinned to the page's language, so a
    // Czech list sorts "Č" after "C" and "Ch" after "H".
    return [...byCode.values()].sort((a, b) =>
      a.name.localeCompare(b.name, locale === "cs" ? "cs" : "en"),
    );
  }, [translations, locale]);

  const getLanguageDisplay = (langCode: string, langName: string) => {
    const flag = languageFlags[langCode];
    return flag ? `${flag} ${langName}` : `🌍 ${langName}`;
  };

  return (
    <div className="panel p-5 sm:p-6">
      <h3 className="mb-4 flex items-center gap-2.5 text-lg font-semibold text-fg">
        <Languages className="size-5 text-accent" aria-hidden="true" />
        {t("Translated Title Information", "Překlady názvu a popisu")}
      </h3>

      <div className="space-y-4">
        <div>
          <h4 className="mb-3 text-sm font-medium text-fg-muted">
            {t(
              "Title and description translations:",
              "Název a popis jsou přeložené do těchto jazyků:",
            )}
          </h4>
          {allLanguages.length > 0 ? (
            <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {allLanguages.map((lang) => (
                <div
                  key={lang.code}
                  className="pill"
                >
                  {getLanguageDisplay(lang.code, lang.name)}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-fg-subtle">
              {t(
                "No title translations available",
                "Překlady názvu nejsou k dispozici",
              )}
            </p>
          )}
        </div>

        {/* Information Note */}
        <div className="flex gap-2.5 rounded-xl bg-info-soft px-3.5 py-3">
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-fg-muted">
            {t(
              "These languages describe translated titles and descriptions on TMDb. Check your streaming service for audio and subtitle options.",
              "Jde o překlady názvu a popisu na TMDb, ne o dabing či titulky. Jazyky zvuku a titulků zjistíte u své streamovací služby.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
