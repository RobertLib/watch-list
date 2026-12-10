import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { tmdbApi } from "@/lib/tmdb";
import type { MovieDetails as MovieDetailsType } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber } from "@/i18n/format";
import { getRegionDataByCode } from "@/lib/regions-data";
import { languageLabel, mediaStatusLabel } from "@/lib/media-converters";

/** One fact: its label above, its value below, a hairline between facts. */
const FACT_ROW = "py-3 first:pt-0 last:pb-0";
const FACT_LABEL = "text-[0.8125rem] text-fg-subtle";
const FACT_VALUE = "mt-0.5 text-[0.9375rem] leading-snug text-fg";

interface MovieDetailsProps {
  details: MovieDetailsType;
  certification?: string;
  certificationRegion?: string;
}

function MovieDetailsContent({
  details,
  certification,
  certificationRegion,
}: MovieDetailsProps) {
  const locale = useLocale();
  const t = useT();

  function formatCurrency(amount: number): string {
    return formatNumber(amount, locale, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }

  // TMDB names languages and countries in English, or in the language's own
  // name, whatever it is asked in; a Czech page looks them up by code.
  const languages = (details.spoken_languages ?? [])
    .map((lang) => languageLabel(lang.iso_639_1, lang.name, locale))
    .join(", ");
  const countries = (details.production_countries ?? [])
    .map((c) =>
      locale === "en"
        ? c.name
        : (getRegionDataByCode(c.iso_3166_1, locale)?.name ?? c.name),
    )
    .join(", ");

  return (
    <div className="panel p-5 sm:p-6">
      <h3 className="text-lg font-semibold text-fg">
        {t("Movie Information", "O filmu")}
      </h3>
      <dl className="mt-3 divide-y divide-line">
        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("Original Title:", "Původní název:")}
          </dt>
          <dd className={FACT_VALUE}>{details.original_title}</dd>
        </div>

        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("Status:", "Stav:")}
          </dt>
          <dd className={FACT_VALUE}>{mediaStatusLabel(details.status, locale)}</dd>
        </div>

        {certification && (
          <div className={FACT_ROW}>
            <dt className={FACT_LABEL}>
              {t("Age Rating", "Přístupnost")}
              {certificationRegion ? ` (${certificationRegion})` : ""}:
            </dt>
            <dd className="mt-1.5">
              <span className="tag h-6 px-2 text-xs text-fg ring-1 ring-inset ring-line-strong">
                {certification}
              </span>
            </dd>
          </div>
        )}

        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("Language:", "Jazyk:")}
          </dt>
          <dd className={FACT_VALUE}>
            {languages
              ? locale === "cs"
                ? capitalize(languages)
                : languages
              : t("N/A", "Neuvedeno")}
          </dd>
        </div>

        {details.production_countries &&
          details.production_countries.length > 0 && (
            <div className={FACT_ROW}>
              <dt className={FACT_LABEL}>
                {t("Country of Origin:", "Země původu:")}
              </dt>
              <dd className={FACT_VALUE}>{countries}</dd>
            </div>
          )}

        {details.budget > 0 && (
          <div className={FACT_ROW}>
            <dt className={FACT_LABEL}>
              {t("Budget:", "Rozpočet:")}
            </dt>
            <dd className={`${FACT_VALUE} tabular`}>{formatCurrency(details.budget)}</dd>
          </div>
        )}

        {details.revenue > 0 && (
          <div className={FACT_ROW}>
            <dt className={FACT_LABEL}>
              {t("Revenue:", "Tržby:")}
            </dt>
            <dd className={`${FACT_VALUE} tabular`}>{formatCurrency(details.revenue)}</dd>
          </div>
        )}

        {details.production_companies &&
          details.production_companies.length > 0 && (
            <div className={FACT_ROW}>
              <dt className={FACT_LABEL}>
                {t("Production Companies:", "Produkční společnosti:")}
              </dt>
              <dd className="mt-2 space-y-2.5">
                {details.production_companies.map((company) => (
                  <div key={company.id} className="flex items-center gap-2.5">
                    {company.logo_path && (
                      <div className="relative h-5 w-10 shrink-0">
                        {/* A 40px box: w92 covers it at 2x. Drawn as a light
                            silhouette – most studio logos are dark marks on
                            transparency and would vanish on this surface. */}
                        <Image
                          src={tmdbApi.getImageUrl(company.logo_path, "w92")}
                          alt={company.name}
                          fill
                          className="object-contain object-left opacity-80 brightness-0 invert"
                        />
                      </div>
                    )}
                    <span className="text-sm text-fg">{company.name}</span>
                  </div>
                ))}
              </dd>
            </div>
          )}
      </dl>

      {(details.homepage || details.imdb_id) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-5">
          {details.homepage && (
            <a
              href={details.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              {t("Official Website", "Oficiální web")}
              <ExternalLink className="size-3.5 text-fg-subtle" aria-hidden="true" />
            </a>
          )}
          {details.imdb_id && (
            <a
              href={`https://www.imdb.com/title/${details.imdb_id}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              {t("View on IMDb", "Zobrazit na IMDb")}
              <ExternalLink className="size-3.5 text-fg-subtle" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/** "angličtina, francouzština" opens a line as "Angličtina, francouzština". */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function MovieDetails(props: MovieDetailsProps) {
  return <MovieDetailsContent {...props} />;
}
