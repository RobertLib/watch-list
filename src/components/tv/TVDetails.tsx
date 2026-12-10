import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { tmdbApi } from "@/lib/tmdb";
import { formatTmdbDate } from "@/lib/dates";
import type { TVShowDetails } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { getRegionDataByCode } from "@/lib/regions-data";
import { languageLabel, mediaStatusLabel } from "@/lib/media-converters";

/** One fact: its label above, its value below, a hairline between facts. */
const FACT_ROW = "py-3 first:pt-0 last:pb-0";
const FACT_LABEL = "text-[0.8125rem] text-fg-subtle";
const FACT_VALUE = "mt-0.5 text-[0.9375rem] leading-snug text-fg";

interface TVDetailsProps {
  details: TVShowDetails;
  certification?: string;
  certificationRegion?: string;
}

// The short "4/17/2011" form these two rows have always used ("17. 4. 2011"
// in Czech) – spelled out because `formatTmdbDate` defaults to the long one the
// detail pages want.
const NUMERIC_DATE: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
};

function TVDetailsContent({
  details,
  certification,
  certificationRegion,
}: TVDetailsProps) {
  const locale = useLocale();
  const t = useT();
  const imdbId = details.external_ids?.imdb_id;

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
        {t("TV Show Facts", "O seriálu")}
      </h3>
      <dl className="mt-3 divide-y divide-line">
        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("Original Name:", "Původní název:")}
          </dt>
          <dd className={FACT_VALUE}>{details.original_name}</dd>
        </div>

        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("Status:", "Stav:")}
          </dt>
          <dd className={FACT_VALUE}>{mediaStatusLabel(details.status, locale)}</dd>
        </div>

        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("In Production:", "Ve výrobě:")}
          </dt>
          <dd className={FACT_VALUE}>
            {details.in_production ? t("Yes", "Ano") : t("No", "Ne")}
          </dd>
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

        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>
            {t("First Episode:", "První epizoda:")}
          </dt>
          <dd className={`${FACT_VALUE} tabular`}>
            {formatTmdbDate(details.first_air_date, NUMERIC_DATE, locale)}
          </dd>
        </div>

        {details.last_air_date && (
          <div className={FACT_ROW}>
            <dt className={FACT_LABEL}>
              {t("Last Episode:", "Poslední epizoda:")}
            </dt>
            <dd className={`${FACT_VALUE} tabular`}>
              {formatTmdbDate(details.last_air_date, NUMERIC_DATE, locale)}
            </dd>
          </div>
        )}

        {details.networks && details.networks.length > 0 && (
          <div className={FACT_ROW}>
            <dt className={FACT_LABEL}>
              {t("Networks:", "Stanice a platformy:")}
            </dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {details.networks.map((network) => (
                <div
                  key={network.id}
                  className="flex h-9 items-center rounded-lg bg-white/[0.06] px-2.5 ring-1 ring-inset ring-line"
                >
                  {network.logo_path ? (
                    <div className="relative h-6 w-14 shrink-0">
                      {/* A 56px box: w154 covers it at 2x. A light silhouette,
                          as most network logos are dark marks on transparency. */}
                      <Image
                        src={tmdbApi.getImageUrl(network.logo_path, "w154")}
                        alt={network.name}
                        fill
                        className="object-contain opacity-85 brightness-0 invert"
                      />
                    </div>
                  ) : (
                    <span className="text-sm font-medium text-fg">{network.name}</span>
                  )}
                </div>
              ))}
            </dd>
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

      {(details.homepage || imdbId) && (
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
          {imdbId && (
            <a
              href={`https://www.imdb.com/title/${imdbId}/`}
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

export function TVDetails(props: TVDetailsProps) {
  return <TVDetailsContent {...props} />;
}
