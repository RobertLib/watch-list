"use client";

import { Suspense } from "react";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import { Blend, Users } from "lucide-react";
import { MediaGrid } from "@/components/MediaGrid";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { MatchStarter } from "@/components/MatchStarter";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useSettingsKey } from "@/hooks/useSettings";
import { getSharedListResolution } from "@/lib/shared-list-data";
import { decodeSharedList } from "@/lib/shared-list";
import { matchLists } from "@/lib/list-match";
import { mediaItemKey } from "@/lib/utils";
import type { SharedListRef } from "@/lib/shared-list";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, type PluralForms } from "@/i18n/format";

// "u 1 titulu", "z 5 titulů" – the genitive after "u" and "z".
const TITLES_GENITIVE: PluralForms = {
  en: ["title", "titles"],
  cs: ["titulu", "titulů", "titulů"],
};

/**
 * Two watchlists, compared.
 *
 * With no parameters this is the form that asks for a link; with `?mine=` and
 * `?theirs=` it is the comparison. Nothing is stored either way – both lists
 * arrive in the URL, and the overlap is computed from them.
 */
export function MatchContent() {
  return (
    <Suspense fallback={<MatchStarterPage />}>
      <MatchRouter />
    </Suspense>
  );
}

function MatchRouter() {
  const searchParams = useSearchParams();
  const mine = searchParams.get("mine") ?? "";
  const theirs = searchParams.get("theirs") ?? "";
  const mineTruncated = searchParams.get("mineTruncated") === "1";
  const t = useT();

  useDocumentTitle(
    mine && theirs
      ? t("What you both want to watch", "Co chcete vidět společně")
      : t("What should we watch?", "Na co se podíváme?"),
  );

  if (!mine || !theirs) return <MatchStarterPage />;

  return <MatchResults mine={mine} theirs={theirs} mineTruncated={mineTruncated} />;
}

function MatchStarterPage() {
  const t = useT();
  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-2xl">
        <header className="mb-10 animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <Users className="size-4" aria-hidden="true" />
            {t("Watch together", "Společné sledování")}
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            {t("What should we watch?", "Na co se podíváme?")}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            {t(
              "Two lists, one evening. Paste the link somebody sent you and see what you have both already saved.",
              "Dva seznamy, jeden večer. Vložte odkaz, který vám někdo poslal, a uvidíte, co už máte uložené na obou seznamech.",
            )}
          </p>
        </header>

        <MatchStarter />
      </div>
    </div>
  );
}

function MatchResults({ mine, theirs, mineTruncated }: {
  mine: string;
  theirs: string;
  mineTruncated: boolean;
}) {
  const settingsKey = useSettingsKey();
  const locale = useLocale();
  const t = useT();

  const { data, error, reload } = useAsyncData(async (signal) => {
    const match = matchLists(decodeSharedList(mine), decodeSharedList(theirs));

    // The links establish the overlap even when a title has left TMDB. Resolve
    // all buckets together so a failed bucket cannot hide another usable one.
    // Up to 120 background reads, released when the comparison is left.
    const resolution = await getSharedListResolution([
      ...match.shared,
      ...match.onlyMine,
      ...match.onlyTheirs,
    ], signal);
    const byKey = new Map(
      resolution.items.map((item) => [mediaItemKey(item.id, item.media_type), item]),
    );
    const cardsFor = (refs: SharedListRef[]) => refs.flatMap((ref) => {
      const item = byKey.get(mediaItemKey(ref.id, ref.mediaType));
      return item ? [item] : [];
    });

    return {
      shared: cardsFor(match.shared),
      onlyMine: cardsFor(match.onlyMine),
      onlyTheirs: cardsFor(match.onlyTheirs),
      counts: {
        shared: match.shared.length,
        onlyMine: match.onlyMine.length,
        onlyTheirs: match.onlyTheirs.length,
      },
      failedCount: resolution.failedRefs.length,
    };
  }, [mine, theirs, settingsKey]);

  // A rejected load used to leave the skeleton up for good: `data` stays null
  // and nothing re-runs the effect, so the only way out was a full reload.
  if (error) {
    return (
      <LoadFailureNotice
        title={t("Could not compare these lists", "Seznamy se nepodařilo porovnat")}
        description={t(
          "TMDB did not answer. Both links are fine – check your connection and try again.",
          "TMDB neodpovídá. Oba odkazy jsou v pořádku – zkontrolujte připojení a zkuste to znovu.",
        )}
        onRetry={reload}
      />
    );
  }

  if (!data) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14">
        <div className="mb-10 sm:mb-12" aria-hidden="true">
          <div className="skeleton h-3 w-32 rounded-full" />
          <div className="skeleton mt-4 h-12 w-96 max-w-full rounded-2xl sm:h-14" />
          <div className="skeleton mt-5 h-4 w-72 max-w-full rounded-full" />
          <div className="mt-10 grid grid-cols-3 gap-2 sm:gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-24 rounded-[1.25rem] sm:h-28" />
            ))}
          </div>
        </div>
        <LoadingSection count={12} />
      </div>
    );
  }

  const { shared, onlyMine, onlyTheirs, counts, failedCount } = data;

  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <header className="mb-10 max-w-3xl animate-fade-up sm:mb-12">
        <p className="eyebrow mb-3 flex items-center gap-2">
          <Users className="size-4" aria-hidden="true" />
          {t("Watch together", "Společné sledování")}
        </p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          {t("Where your lists agree", "Na čem se vaše seznamy shodnou")}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-fg-muted">
          {counts.shared > 0
            ? t(
                `${counts.shared} title${
                  counts.shared === 1 ? "" : "s"
                } you have both saved. Start there.`,
                `${formatCount(counts.shared, locale, {
                  en: ["title", "titles"],
                  cs: [
                    "titul je na obou seznamech",
                    "tituly jsou na obou seznamech",
                    "titulů je na obou seznamech",
                  ],
                })}. Začněte tam.`,
              )
            : t(
                "No overlap between these two lists – but there is plenty below to argue about.",
                "Tyhle dva seznamy nemají nic společného – ale níže je o čem debatovat.",
              )}
        </p>
        {mineTruncated && (
          <p className="mt-5 rounded-2xl bg-warning-soft px-4 py-3 text-sm leading-relaxed text-warning" role="note">
            {t(
              "Your full watchlist was checked for matches with the shared list. All shared titles are included; some titles unique to your list are omitted.",
              "Se sdíleným seznamem jsme porovnali celý váš seznam. Všechny společné tituly jsou zahrnuté; některé tituly, které máte jen vy, jsou vynechané.",
            )}
          </p>
        )}
      </header>

      {/* The comparison at a glance, read left to right like the two circles
          of a Venn diagram: what only the first has, what both have, what only
          the second has. The overlap is the one in the accent. */}
      <dl className="mb-12 grid grid-cols-3 gap-2 sm:mb-16 sm:gap-3">
        <div className="panel flex flex-col justify-between gap-2 px-4 py-4 sm:px-6 sm:py-5">
          <dt className="text-xs font-medium text-fg-subtle sm:text-sm">
            {t("First list only", "Jen první")}
          </dt>
          <dd className="font-display text-4xl leading-none text-fg tabular sm:text-5xl">
            {formatNumber(counts.onlyMine, locale)}
          </dd>
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-[1.25rem] bg-accent-soft px-4 py-4 ring-1 ring-inset ring-accent/40 sm:px-6 sm:py-5">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-accent sm:text-sm">
            <Blend className="hidden size-4 shrink-0 sm:block" aria-hidden="true" />
            {t("In common", "Společné")}
          </dt>
          <dd className="font-display text-4xl leading-none text-accent tabular sm:text-5xl">
            {formatNumber(counts.shared, locale)}
          </dd>
        </div>
        <div className="panel flex flex-col justify-between gap-2 px-4 py-4 sm:px-6 sm:py-5">
          <dt className="text-xs font-medium text-fg-subtle sm:text-sm">
            {t("Second list only", "Jen druhý")}
          </dt>
          <dd className="font-display text-4xl leading-none text-fg tabular sm:text-5xl">
            {formatNumber(counts.onlyTheirs, locale)}
          </dd>
        </div>
      </dl>

      {failedCount > 0 && (
        <div className="panel mb-12">
          <LoadFailureNotice
            compact
            title={t(
              "Some title details could not be loaded",
              "Podrobnosti některých titulů se nepodařilo načíst",
            )}
            description={t(
              `Details for ${failedCount} title${failedCount === 1 ? "" : "s"} could not be loaded. The comparison still includes every title in the links; try again to load the missing details.`,
              `U ${formatCount(failedCount, locale, TITLES_GENITIVE)} se podrobnosti nepodařilo načíst. Porovnání přesto zahrnuje všechny tituly z odkazů; chybějící podrobnosti zkuste načíst znovu.`,
            )}
            onRetry={reload}
          />
        </div>
      )}

      {counts.shared > 0 && (
        <section
          aria-labelledby="both-heading"
          className="relative mb-12 overflow-hidden rounded-[1.75rem] bg-accent/[0.05] p-5 ring-1 ring-inset ring-accent/25 sm:mb-16 sm:p-8"
        >
          <div
            className="pointer-events-none absolute -left-24 -top-32 size-80 rounded-full bg-accent/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="mb-5 flex items-center gap-3 sm:mb-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink">
                <Blend className="size-5" aria-hidden="true" />
              </span>
              <h2 id="both-heading" className="section-title">
                {t("Both of you", "Na obou seznamech")}
              </h2>
            </div>
            <DetailsCoverage shown={shared.length} total={counts.shared} />
            {shared.length > 0 && <MediaGrid items={shared} size="medium" />}
          </div>
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
        {counts.onlyMine > 0 && (
          <section aria-labelledby="mine-heading" className="panel p-5 sm:p-7">
            <h2
              id="mine-heading"
              className="mb-5 font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:mb-6 sm:text-[1.75rem]"
            >
              {t("Only on the first list", "Jen na prvním seznamu")}
            </h2>
            <DetailsCoverage shown={onlyMine.length} total={counts.onlyMine} />
            {onlyMine.length > 0 && <MediaGrid items={onlyMine} size="small" />}
          </section>
        )}

        {counts.onlyTheirs > 0 && (
          <section aria-labelledby="theirs-heading" className="panel p-5 sm:p-7">
            <h2
              id="theirs-heading"
              className="mb-5 font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:mb-6 sm:text-[1.75rem]"
            >
              {t("Only on the second", "Jen na druhém")}
            </h2>
            <DetailsCoverage shown={onlyTheirs.length} total={counts.onlyTheirs} />
            {onlyTheirs.length > 0 && <MediaGrid items={onlyTheirs} size="small" />}
          </section>
        )}
      </div>

      <p className="mt-14 text-sm text-fg-subtle">
        {t(
          "Worked out from the two links alone – nothing about either list is stored here.",
          "Spočítáno jen z obou odkazů – z žádného seznamu se tu nic neukládá.",
        )}{" "}
        <Link href="/match" prefetch={false} className="link">
          {t("Compare a different pair", "Porovnat jinou dvojici")}
        </Link>
        .
      </p>
    </div>
  );
}

function DetailsCoverage({ shown, total }: { shown: number; total: number }) {
  const locale = useLocale();
  if (shown >= total) return null;

  return (
    <p className="mb-5 text-sm leading-relaxed text-fg-subtle" role="note">
      {locale === "cs" ? (
        <>
          Podrobnosti zobrazujeme u {formatNumber(shown, locale)} z{" "}
          {formatCount(total, locale, TITLES_GENITIVE)}.{" "}
          {total - shown === 1
            ? "Zbývající titul se do porovnání pořád počítá, jen jeho podrobnosti nejsou k dispozici."
            : "Zbývající tituly se do porovnání pořád počítají, jen jejich podrobnosti nejsou k dispozici."}
        </>
      ) : (
        <>
          Showing details for {shown} of {total} title{total === 1 ? "" : "s"}.
          The remaining {total - shown === 1 ? "title still counts" : "titles still count"} in
          the comparison, but {total - shown === 1 ? "its" : "their"} details are unavailable.
        </>
      )}
    </p>
  );
}
