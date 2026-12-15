"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/i18n/Link";
import { Link2, Send, Users } from "lucide-react";
import { ShareListButton } from "@/components/ShareListButton";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { buildMatchPath, extractListFromInput } from "@/lib/list-match";
import { MAX_SHARED_LIST_ITEMS } from "@/lib/shared-list";
import { absoluteLocalizedUrl } from "@/lib/routes";
import { useLocale, useLocalizeHref, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, type PluralForms } from "@/i18n/format";

const TITLES: PluralForms = {
  en: ["title", "titles"],
  cs: ["titul", "tituly", "titulů"],
};

/**
 * Start a comparison: your list, plus a link somebody sent you.
 *
 * Your half comes out of this browser and theirs out of the address bar, which is
 * why this works with no account on either side. The result page holds both in
 * its URL, so it can be sent back – which is usually the next thing that happens.
 */
export function MatchStarter() {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const localizeHref = useLocalizeHref();
  const { watchlist, isLoading } = useWatchlist();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mine = watchlist.map((item) => ({
    id: item.id,
    mediaType: item.mediaType,
  }));

  function compare(event: React.FormEvent) {
    event.preventDefault();

    const theirs = extractListFromInput(input);

    if (theirs.length === 0) {
      setError(
        t(
          "That does not look like a WatchList share link. Paste the whole link they sent you.",
          "Tohle nevypadá jako odkaz ke sdílení z WatchListu. Vložte celý odkaz, který jste dostali.",
        ),
      );
      return;
    }

    const path = buildMatchPath(mine, theirs);
    if (!path) {
      setError(
        t(
          "Save a few titles of your own first – there is nothing to compare yet.",
          "Nejdřív si uložte pár vlastních titulů – zatím není co porovnávat.",
        ),
      );
      return;
    }

    router.push(localizeHref(path));
  }

  return (
    <div className="space-y-4">
      <form onSubmit={compare} className="panel p-5 sm:p-7">
        <label
          htmlFor="their-list"
          className="mb-3 block text-lg font-semibold text-fg"
        >
          {t("Paste their share link", "Vložte odkaz, který jste dostali")}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Link2
              className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-fg-subtle"
              aria-hidden="true"
            />
            <input
              id="their-list"
              type="text"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setError(null);
              }}
              placeholder={`${absoluteLocalizedUrl("/list", locale)}?items=…`}
              className="field h-[3.25rem] pl-11"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary btn-lg"
          >
            <Users className="size-[18px]" aria-hidden="true" />
            {t("Compare", "Porovnat")}
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 animate-fade-in rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </form>

      <div className="panel flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex min-w-0 gap-4">
          <div
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-fg-muted"
            aria-hidden="true"
          >
            <Send className="size-[18px]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-fg">
              {t("They will need your link too", "Druhá strana bude potřebovat i váš odkaz")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-fg-muted">
              {mine.length > MAX_SHARED_LIST_ITEMS
                ? t(
                    `Your watchlist has ${mine.length} titles. A share link includes the first ${MAX_SHARED_LIST_ITEMS}; comparisons here check your whole watchlist.`,
                    `Na vašem seznamu je ${formatCount(mine.length, locale, TITLES)}. Do odkazu ke sdílení se vejde prvních ${formatNumber(MAX_SHARED_LIST_ITEMS, locale)}, porovnání tady ale prochází celý seznam.`,
                  )
                : mine.length > 0
                ? t(
                    `Send them yours – ${mine.length} title${
                      mine.length === 1 ? "" : "s"
                    } travelling in the link itself, no account at either end.`,
                    `Pošlete jim ten svůj – ${formatCount(mine.length, locale, TITLES)} přímo v odkazu, bez účtu na obou stranách.`,
                  )
                : t(
                    "Save a few titles and you will have a link of your own to send.",
                    "Uložte si pár titulů a budete mít vlastní odkaz, který můžete poslat.",
                  )}
            </p>
          </div>
        </div>
        {mine.length > 0 && (
          <ShareListButton items={mine} defaultTitle={t("My watchlist", "Můj seznam")} />
        )}
      </div>

      <p className="pt-4 text-sm leading-relaxed text-fg-subtle">
        {t(
          "Nothing about either list is stored. Both travel in the address, which is also why the result page can be sent straight back.",
          "Ani jeden seznam se nikam neukládá. Oba jsou přímo v adrese, a proto můžete stránku s výsledkem rovnou poslat zpátky.",
        )}{" "}
        <Link href="/watchlist" prefetch={false} className="link">
          {t("Your watchlist", "Váš seznam")}
        </Link>
      </p>

      <p className="text-sm leading-relaxed text-fg-subtle">
        {t(
          "No lists to compare? Go through the same twenty movies or shows, each on your own phone, and see what you both said yes to.",
          "Nemáte seznamy k porovnání? Projděte každý na svém telefonu stejných dvacet filmů nebo seriálů a uvidíte, co jste chtěli oba.",
        )}{" "}
        <Link href="/pick" prefetch={false} className="link">
          {t("Pick together", "Výběr ve dvou")}
        </Link>
      </p>
    </div>
  );
}
