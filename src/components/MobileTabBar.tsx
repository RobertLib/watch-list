"use client";

import { usePathname } from "next/navigation";
import { Bookmark, Clapperboard, Dices, House, Tv } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "@/i18n/Link";
import { useT } from "@/i18n/LocaleProvider";
import { stripLocale } from "@/i18n/locale";
import { useWatchlist } from "@/contexts/WatchlistContext";

interface Tab {
  href: string;
  en: string;
  cs: string;
  icon: LucideIcon;
  isActive: (path: string) => boolean;
}

const TABS: Tab[] = [
  { href: "/", en: "Home", cs: "Domů", icon: House, isActive: (p) => p === "/" },
  {
    href: "/movies",
    en: "Movies",
    cs: "Filmy",
    icon: Clapperboard,
    isActive: (p) => p.startsWith("/movie"),
  },
  {
    href: "/tv-shows",
    en: "TV Shows",
    cs: "Seriály",
    icon: Tv,
    // Segment-wise, so /tv-time-alternative does not light up TV Shows.
    isActive: (p) => /^\/(tv-shows|tv|shows-like)(\/|$)/.test(p),
  },
  {
    href: "/tonight",
    en: "Tonight",
    cs: "Dnes večer",
    icon: Dices,
    isActive: (p) => p === "/tonight",
  },
  {
    href: "/watchlist",
    en: "Watchlist",
    cs: "Můj seznam",
    icon: Bookmark,
    isActive: (p) => p.startsWith("/watchlist"),
  },
];

/**
 * The thumb-reach bar along the bottom of a phone screen: the five places
 * people go most, one tap away. The header keeps search, the profile and the
 * full menu; from a tablet up the header has room for all of it and this bar
 * is not drawn.
 */
export function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const path = stripLocale(pathname);
  const t = useT();
  const { watchlist, isLoading } = useWatchlist();
  const saved = isLoading ? 0 : watchlist.length;

  return (
    <nav
      id="tab-bar"
      className="glass fixed inset-x-0 bottom-0 z-30 border-x-0 border-b-0 bg-canvas/88 safe-bottom md:hidden"
      // Denser than other glass: the bar stays put while the page scrolls
      // under it, a white poster included. At glass's 72% its quiet labels
      // fell to 2.7:1 over white; at 88% they keep 4.9:1 over anything.
      aria-label={t("Quick navigation", "Rychlá navigace")}
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 px-1">
        {TABS.map(({ href, en, cs, icon: Icon, isActive }) => {
          const active = isActive(path);
          const showCount = href === "/watchlist" && saved > 0;
          return (
            <li key={href} className="flex">
              <Link
                href={href}
                prefetch={false}
                // `.tab-link` and `.tab-pill` in globals.css light the
                // current tab from `aria-current`.
                className="tab-link"
                aria-current={active ? "page" : undefined}
              >
                <span className="tab-pill" aria-hidden="true">
                  <Icon className="size-[18px]" strokeWidth={active ? 2.25 : 2} />
                  {showCount && (
                    <span className="absolute -top-1 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-fg px-1 text-[0.625rem] font-bold leading-none text-canvas tabular">
                      {saved > 99 ? "99+" : saved}
                    </span>
                  )}
                </span>
                <span className="leading-none">{t(en, cs)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
