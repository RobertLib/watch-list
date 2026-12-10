"use client";

import { useEffect, useState } from "react";
import Link from "@/i18n/Link";
import { Download, Share, Smartphone, X } from "lucide-react";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";

const DISMISSED_KEY = "keep-data-nudge-dismissed";

/**
 * The one warning this app owes anybody.
 *
 * There is no account, so browser storage is the only copy that exists. Clearing
 * site data, a new phone, a reinstalled browser – any of them takes the lot, and
 * the visitor finds out at the worst possible moment. Backup has been available
 * on the profile page all along; nobody goes looking for it before they need it.
 *
 * So it is raised once, when the list has become worth keeping, and never again.
 * Installing the app is offered alongside it because it solves the same problem
 * from the other end – an installed app is much less likely to have its storage
 * swept.
 */
const NUDGE_AFTER_TITLES = 10;

export function KeepYourDataNudge() {
  const { watchlist, isLoading } = useWatchlist();
  const locale = useLocale();
  const t = useT();
  const [dismissed, setDismissed] = useState(true);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reading browser-only
       state that the server render cannot see */
    try {
      setDismissed(window.localStorage.getItem(DISMISSED_KEY) === "1");
    } catch {
      // Storage refused: treat it as dismissed rather than nagging every load.
      setDismissed(true);
    }

    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
    setIsInstalled(window.matchMedia("(display-mode: standalone)").matches);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Nothing to do – it will be asked once more next time, at worst.
    }
  }

  if (isLoading || dismissed) return null;
  if (watchlist.length < NUDGE_AFTER_TITLES) return null;

  return (
    <section
      aria-labelledby="keep-data-heading"
      className="relative overflow-hidden rounded-2xl border border-warning/20 bg-warning/[0.05] p-5 sm:p-6"
    >
      <div className="flex items-start gap-4 sm:gap-5">
        <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning ring-1 ring-inset ring-warning/20 sm:grid">
          <Download className="size-5" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-2">
            <h2
              id="keep-data-heading"
              className="flex items-center gap-2.5 text-lg font-semibold leading-snug text-fg"
            >
              <Download className="size-5 shrink-0 text-warning sm:hidden" aria-hidden="true" />
              {locale === "cs"
                ? `${formatCount(watchlist.length, locale, {
                    en: ["title", "titles"],
                    cs: ["titul", "tituly", "titulů"],
                  })} a jen jedna kopie`
                : `${watchlist.length} titles, and only one copy`}
            </h2>
            <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-fg-muted">
              {locale === "cs" ? (
                <>
                  Účet tu nemáte, a právě o to jde – jenže to také znamená, že
                  seznam žije jen v tomto prohlížeči a nikde jinde. Vymazáním dat webu
                  nebo přechodem na nový telefon o něj přijdete. Pomůže záložní
                  soubor, který obnovíte kdekoli.
                </>
              ) : (
                <>
                  There is no account here, which is the point – but it also means this
                  list lives in this browser and nowhere else. Clearing site data or
                  moving to a new phone would take it. A backup file is the fix, and it
                  restores anywhere.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/profile"
              prefetch={false}
              className="btn btn-sm h-10 bg-warning px-4 text-canvas hover:brightness-110"
            >
              <Download className="size-4" aria-hidden="true" />
              {t("Back it up", "Zálohovat")}
            </Link>

            {!isInstalled && (
              <span className="inline-flex items-start gap-2 text-sm leading-snug text-fg-subtle">
                {isIOS ? (
                  <>
                    <Share className="mt-px size-4 shrink-0" aria-hidden="true" />
                    {t(
                      "Or add to your home screen from the share menu",
                      "Nebo si aplikaci přidejte na plochu přes nabídku Sdílet",
                    )}
                  </>
                ) : (
                  <>
                    <Smartphone className="mt-px size-4 shrink-0" aria-hidden="true" />
                    {t(
                      "Or install the app from your browser menu – storage survives longer that way",
                      "Nebo si aplikaci nainstalujte z nabídky prohlížeče – data tak vydrží déle",
                    )}
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label={t("Dismiss", "Zavřít")}
          className="btn btn-ghost btn-icon -mr-1.5 -mt-1.5 h-10 shrink-0"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
