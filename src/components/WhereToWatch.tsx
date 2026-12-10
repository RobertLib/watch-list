import Image from "next/image";
import Link from "@/i18n/Link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { tmdbApi } from "@/lib/tmdb";
import { formatTmdbDate } from "@/lib/dates";
import { getProviderSearchUrl } from "@/lib/provider-urls";
import { whereToWatchSummary } from "@/lib/where-to-watch";
import type { RegionWatchProviders, WatchProvider } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";

interface WhereToWatchProps {
  /**
   * The region's providers – or null where they are not known yet: the page
   * is showing the build's snapshot, which carries the build's region only,
   * to a visitor somewhere else. Null is "not checked", never "none".
   */
  providers: RegionWatchProviders | null;
  title: string;
  /** The region the providers are for, as the visitor knows it. */
  regionName: string;
  /** `YYYY-MM-DD` the providers were read on; empty before the browser knows. */
  checkedOn?: string;
}

function ProviderLinks({
  providers,
  title,
}: {
  providers: WatchProvider[];
  title: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap">
      {providers.map((provider) => {
        const searchUrl = getProviderSearchUrl(provider.provider_id, title);
        const content = (
          <>
            {/* A 40px logo: w92, the narrowest size there is, still covers it
                at 2x. */}
            <Image
              src={tmdbApi.getImageUrl(provider.logo_path, "w92")}
              alt={provider.provider_name}
              width={40}
              height={40}
              className="size-10 shrink-0 rounded-xl bg-surface-2 ring-1 ring-white/10"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
              {provider.provider_name}
            </span>
          </>
        );

        return searchUrl ? (
          <Link
            key={provider.provider_id}
            href={searchUrl}
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.04] p-1.5 pr-3 ring-1 ring-inset ring-line transition-colors hover:bg-white/[0.08] hover:ring-line-strong sm:min-w-44"
          >
            {content}
            <ArrowUpRight
              className="size-4 shrink-0 text-fg-subtle transition-[color,translate] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
              aria-hidden="true"
            />
          </Link>
        ) : (
          <div
            key={provider.provider_id}
            className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.04] p-1.5 pr-4 ring-1 ring-inset ring-line sm:min-w-44"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Where a film or a series can be watched – the first thing under the hero.
 *
 * It was a sidebar panel, the last thing in the document, under an `h3` that
 * said "Where to Watch" and nothing about what. But the page's own title ends
 * "– Where to Watch": this is the question the visitor arrived with, so the
 * answer leads the page, under a heading that names the title, and opens with a
 * sentence (`whereToWatchSummary`) rather than leaving the logos to be read.
 * A title with no providers still gets the section, because "nowhere, right
 * now" is the answer for it. A title whose providers are not known yet gets
 * it too, saying exactly that: the section holds its place at the top of the
 * page while the visitor's own region loads, and never passes "not checked"
 * off as "not available".
 *
 * Films and series had a copy of this each, identical but for the name.
 *
 * Given its providers rather than fetching them: the detail page already asked
 * TMDB for `watch/providers` alongside everything else, so this section costs
 * no request of its own.
 */
export function WhereToWatch({
  providers,
  title,
  regionName,
  checkedOn,
}: WhereToWatchProps) {
  const locale = useLocale();
  const t = useT();
  const sections = providers
    ? [
        { label: t("Streaming", "Streamování"), items: providers.streaming },
        { label: t("Rent", "Půjčit"), items: providers.rent },
        { label: t("Buy", "Koupit"), items: providers.buy },
      ].filter((section) => section.items.length > 0)
    : [];

  const checked = providers ? formatTmdbDate(checkedOn, undefined, locale) : null;

  return (
    <section>
      <h2 className="section-title">
        {t(`Where to watch ${title}`, `Kde sledovat ${title}`)}
      </h2>
      <p className="mt-3 max-w-3xl leading-relaxed text-fg-muted sm:text-lg">
        {providers
          ? whereToWatchSummary(title, providers, locale)
          : t(
              "Checking where it is available in your region…",
              "Zjišťujeme, kde je k dispozici ve vašem regionu…",
            )}
      </p>
      <p className="mt-2 text-sm text-fg-subtle">
        <MapPin
          className="mr-1.5 inline-block size-3.5 -translate-y-px align-middle"
          aria-hidden="true"
        />
        {t("Region:", "Region:")} {regionName}
        {checked && (
          <>
            {" "}
            · {t("Checked", "Ověřeno")} {checked}
          </>
        )}
      </p>
      {/* Not known yet: the shape of the answer, while it loads. */}
      {!providers && (
        <div className="panel mt-5 p-4 sm:mt-6 sm:p-5" aria-hidden="true">
          <div className="skeleton mb-3 h-2.5 w-20 rounded-full" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-[3.25rem] w-44 rounded-2xl" />
            ))}
          </div>
        </div>
      )}
      {sections.length > 0 && (
        <div className="panel mt-5 p-4 sm:mt-6 sm:p-5">
          <div className="space-y-5">
            {sections.map((section) => (
              <div key={section.label}>
                <h3 className="mb-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
                  {section.label}
                </h3>
                <ProviderLinks providers={section.items} title={title} />
              </div>
            ))}
          </div>
          <p className="mt-5 border-t border-line pt-3.5 text-xs text-fg-subtle">
            {t(
              "Availability data from JustWatch, via TMDB",
              "Údaje o dostupnosti: JustWatch, přes TMDB",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
