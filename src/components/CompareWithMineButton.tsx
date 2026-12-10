"use client";

import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { toast } from "@/components/Toast";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { buildMatchPath } from "@/lib/list-match";
import type { SharedListRef } from "@/lib/shared-list";
import { useLocalizeHref, useT } from "@/i18n/LocaleProvider";

/**
 * "Do we want the same things?" – asked from the list somebody just sent.
 *
 * This is the moment the question occurs to people, so the button belongs here
 * rather than only on a page they would have to go and find. Their list is
 * already in the address; ours comes out of this browser.
 */
export function CompareWithMineButton({ items }: { items: SharedListRef[] }) {
  const router = useRouter();
  const localizeHref = useLocalizeHref();
  const t = useT();
  const { watchlist, isLoading } = useWatchlist();

  if (isLoading || watchlist.length === 0) return null;

  function compare() {
    const mine = watchlist.map((item) => ({
      id: item.id,
      mediaType: item.mediaType,
    }));

    const path = buildMatchPath(mine, items);
    if (!path) {
      toast.showToast(t("Nothing to compare yet", "Zatím není co porovnávat"), "error");
      return;
    }

    router.push(localizeHref(path));
  }

  return (
    <button
      onClick={compare}
      className="btn btn-secondary"
    >
      <Users className="size-[18px]" aria-hidden="true" />
      {t("Compare with mine", "Porovnat s mým seznamem")}
    </button>
  );
}
