import type { Metadata } from "next";
import { PickTogether } from "@/components/PickTogether";
import { getPickDecksSnapshot } from "@/lib/build-time-tmdb";
import { pageMetadata } from "@/lib/page-metadata";
import { t, type Locale } from "@/i18n/locale";

/**
 * `/pick`: two people, the same twenty cards, and what both said yes to – see
 * `pick-together.ts`. The decks are read at build time; a round in progress
 * lives in its link, so the page prerenders as its start and the browser reads
 * the rest from the address.
 */

export const PICK_PATH = "/pick";

export async function pickMetadata(locale: Locale = "en"): Promise<Metadata> {
  const decks = await getPickDecksSnapshot(locale);
  return pageMetadata({
    title: t(locale, "What Should We Watch? Pick a Movie Together", "Na co se podíváme? Vyberte film ve dvou"),
    description: t(
      locale,
      "Two people, the same twenty movies or shows, a yes or no each – and you see what you both want to watch. Free, no account: it all travels in the link.",
      "Dva lidé, stejných dvacet filmů nebo seriálů, u každého „chci“ nebo „nechci“ – a uvidíte, na čem se shodnete. Zdarma a bez registrace: všechno je v odkazu.",
    ),
    path: PICK_PATH,
    locale,
    noindex: !decks || (decks.movie.length === 0 && decks.tv.length === 0),
  });
}

export async function PickTogetherPage({ locale = "en" }: { locale?: Locale }) {
  const decks = (await getPickDecksSnapshot(locale)) ?? { movie: [], tv: [] };
  return <PickTogether decks={decks} />;
}
