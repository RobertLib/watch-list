"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  Search,
  SearchX,
  Menu,
  X,
  User,
  Bookmark,
  CalendarDays,
  Dices,
  Sparkles,
  House,
  Clapperboard,
  Tv,
  LayoutGrid,
  Users,
} from "lucide-react";
import Link from "@/i18n/Link";
import { LanguageSwitch } from "@/i18n/LanguageSwitch";
import { useLocale, useLocalizeHref, useT } from "@/i18n/LocaleProvider";
import { stripLocale } from "@/i18n/locale";
import { formatCount, pluralForm } from "@/i18n/format";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { isPlainPrimaryClick } from "@/lib/plain-click";
import { MediaCarousel } from "./MediaCarousel";
import { LoadingSpinner } from "./LoadingSpinner";
import { Logo } from "./Logo";
import { WatchlistCounter } from "./WatchlistCounter";
import { PersonGrid } from "./PersonGrid";
import { MediaItem, Person } from "@/types/tmdb";
import { searchMulti, searchPerson } from "@/lib/api";
import { parseTitleLink } from "@/lib/title-links";
import { resolveTitleLink } from "@/lib/title-link-data";

/**
 * Whether the search shortcut is Cmd+K (Apple) rather than Ctrl+K.
 *
 * On macOS Ctrl+K is a text-editing command – "delete to the end of the line"
 * in every field – so there only Cmd+K may be claimed.
 */
function isApplePlatform(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || "");
}

/**
 * Takes the page out of reach while something from the header covers it – the
 * search results, the menu sheet – and returns the undo. The page and its skip
 * link go inert, so neither Tab nor a screen reader wanders into what cannot be
 * seen. Focus already in the page is moved first, to `refocus`: focus left
 * inside an inert element is lost.
 *
 * `lockScroll` also stops the body scrolling under the cover. What was there
 * before is put back on the way out, not a fixed value: `VideoOverlay` locks
 * the same property, and two locks that each reset it to a constant undo each
 * other – closing a trailer opened from the results used to unlock the page
 * under a panel that was still open.
 */
function coverPage(refocus: () => void, lockScroll: boolean): () => void {
  const background = Array.from(document.querySelectorAll<HTMLElement>(
    '#main-content, footer, #tab-bar, a[href="#main-content"]',
  ));
  const previousInert = background.map((element) => element.getAttribute("inert"));

  if (background.some((element) => element.contains(document.activeElement))) {
    refocus();
  }
  background.forEach((element) => element.setAttribute("inert", ""));

  const previousOverflow = document.body.style.overflow;
  if (lockScroll) document.body.style.overflow = "hidden";

  return () => {
    if (lockScroll) document.body.style.overflow = previousOverflow;
    background.forEach((element, index) => {
      const previous = previousInert[index];
      if (previous === null) element.removeAttribute("inert");
      else element.setAttribute("inert", previous);
    });
  };
}

/** Tailwind's `xl`, where the menu sheet gives way to the full header. */
const FULL_HEADER_QUERY = "(min-width: 80rem)";

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const localizeHref = useLocalizeHref();
  const [searchResults, setSearchResults] = useState<MediaItem[]>([]);
  const [personResults, setPersonResults] = useState<Person[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearchError, setHasSearchError] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // The header is see-through over the top of a page – a banner shows through
  // it – and frosted once the page has scrolled under it.
  const [isScrolled, setIsScrolled] = useState(false);
  // Which chord the search pill advertises. Read after hydration: the
  // prerendered HTML cannot know the visitor's platform.
  const [isAppleShortcut, setIsAppleShortcut] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Where focus goes when Escape closes the search bar itself: the input it was
  // in is collapsed and taken out of the tab order, and focus left on a hidden
  // field is focus lost.
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  // Where Escape returns focus when it closes the mobile menu from inside it.
  const mobileMenuToggleRef = useRef<HTMLButtonElement>(null);
  const restorePanelFocus = useCallback(() => {
    const active = document.activeElement;
    // Only reclaim focus from a panel we are closing. A new page may already
    // have focused its main content, and navigation must leave that alone.
    if (
      active instanceof HTMLElement &&
      active.closest("#search-container, #search-results, #mobile-menu")
    ) {
      searchToggleRef.current?.focus();
    }
  }, []);
  // Both opening paths delay focus until the panel expands. Closing or leaving
  // the page must cancel either one before it can focus a hidden input.
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusFrameRef = useRef<number | null>(null);
  const cancelScheduledFocus = useCallback(() => {
    if (focusTimerRef.current !== null) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    if (focusFrameRef.current !== null) {
      cancelAnimationFrame(focusFrameRef.current);
      focusFrameRef.current = null;
    }
  }, []);
  // Each keystroke starts its own request and they can come back out of order –
  // typing "bat" then "batman" would leave the slower "bat" results on screen.
  // Only the most recently started search is allowed to write to state.
  const searchRunId = useRef(0);

  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- platform is only known in the browser
    setIsAppleShortcut(isApplePlatform());
  }, []);

  // Check if link is active. The links are written as English paths, and on a
  // Czech page the pathname is `/cs/…` – compared without the prefix, so the
  // same ladder marks the same link in both trees.
  const isActiveLink = (href: string) => {
    const path = stripLocale(pathname);
    if (href === "/") {
      return path === "/";
    }
    if (href === "/genres") {
      return path.startsWith("/genres");
    }
    if (href === "/movies") {
      return path.startsWith("/movies") || path.startsWith("/movie");
    }
    if (href === "/tv-shows") {
      // Segment-wise, so /tv-time-alternative does not light up TV Shows.
      return /^\/(tv-shows|tv|shows-like)(\/|$)/.test(path);
    }
    if (href === "/watchlist") {
      return path === "/watchlist";
    }
    if (href === "/calendar") {
      return path === "/calendar";
    }
    if (href === "/tonight") {
      return path === "/tonight";
    }
    if (href === "/moods") {
      return path === "/moods" || path.startsWith("/mood");
    }
    if (href === "/people") {
      return path.startsWith("/people") || path.startsWith("/person");
    }
    return path === href;
  };

  // The header survives navigation. Discard its open panels before the new page
  // renders, including navigation through the browser's Back/Forward buttons.
  const [panelPathname, setPanelPathname] = useState(pathname);
  if (panelPathname !== pathname) {
    setPanelPathname(pathname);
    setIsMobileMenuOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setPersonResults([]);
    setIsSearching(false);
    setIsLoading(false);
    setHasSearchError(false);
    setIsSearchOpen(false);
  }

  const updateSearchQuery = (query: string) => {
    if (query === searchQuery) return;

    // An edit supersedes the current request immediately, before the next
    // debounce starts. Otherwise its answer can appear under the new query.
    searchRunId.current += 1;
    setSearchQuery(query);

    if (!query.trim()) {
      setSearchResults([]);
      setPersonResults([]);
      setIsSearching(false);
      setIsLoading(false);
      setHasSearchError(false);
    }
  };

  const handleSearch = async (query: string) => {
    const runId = ++searchRunId.current;
    const isStale = () => runId !== searchRunId.current;

    if (!query.trim()) {
      setSearchResults([]);
      setPersonResults([]);
      setIsSearching(false);
      setIsLoading(false);
      setHasSearchError(false);
      return;
    }

    try {
      setIsSearching(true);
      setIsLoading(true);
      setHasSearchError(false);
      setSearchResults([]);
      setPersonResults([]);
      // Close mobile menu when search starts
      setIsMobileMenuOpen(false);

      // A pasted link (`title-links.ts`): its title, not a search for the
      // address. An id goes straight to the title; a name read out of the
      // address is searched for instead; a link neither can read finds
      // nothing here, and Enter opens the page that says why.
      const link = parseTitleLink(query);
      if (link && link.kind !== "search") {
        const titles = link.kind === "unreadable" || link.kind === "unknown"
          ? []
          : await resolveTitleLink(link);
        if (isStale()) return;
        setSearchResults(titles);
        setPersonResults([]);
        return;
      }
      const searched = link?.kind === "search" ? link.query : query;
      const [mediaResponse, peopleResponse] = await Promise.allSettled([
        searchMulti(searched, 1),
        searchPerson(searched, 1),
      ]);
      if (isStale()) return;
      setSearchResults(
        mediaResponse.status === "fulfilled" ? mediaResponse.value.results : [],
      );
      setPersonResults(
        peopleResponse.status === "fulfilled"
          ? peopleResponse.value.results.slice(0, 8)
          : [],
      );
      setHasSearchError(
        mediaResponse.status === "rejected" || peopleResponse.status === "rejected",
      );
      for (const response of [mediaResponse, peopleResponse]) {
        if (response.status === "rejected") {
          console.error("Error searching:", response.reason);
        }
      }
    } catch (error) {
      if (isStale()) return;
      console.error("Error searching:", error);
      setSearchResults([]);
      setPersonResults([]);
      setHasSearchError(true);
    } finally {
      if (!isStale()) setIsLoading(false);
    }
  };

  // Debounced search
  const debouncedSearch = useCallback((query: string) => {
    // Closing results invalidates queued searches too, before they have started
    // a request. The query stays in the input, so its effect will not clean up
    // this timer when Escape dismisses the popup.
    const runId = searchRunId.current;
    const timeoutId = setTimeout(() => {
      if (runId !== searchRunId.current) return;
      handleSearch(query.trim());
    }, 300); // 300ms delay

    return () => clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    const cleanup = debouncedSearch(searchQuery);
    return cleanup;
  }, [searchQuery, debouncedSearch]);

  // Submitting leaves the overlay for the search page. The overlay is a preview –
  // it holds one screenful and its results cannot be linked to or returned to
  // with the Back button, which is what someone pressing Enter is asking for.
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    goToSearchPage(searchQuery);
  };

  const goToSearchPage = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    router.push(localizeHref(`/search?q=${encodeURIComponent(trimmed)}`));
    clearSearch();
  };

  const clearSearch = useCallback(() => {
    restorePanelFocus();
    cancelScheduledFocus();
    searchRunId.current += 1;
    setSearchQuery("");
    setSearchResults([]);
    setPersonResults([]);
    setIsSearching(false);
    setIsLoading(false);
    setHasSearchError(false);
    setIsSearchOpen(false);
  }, [cancelScheduledFocus, restorePanelFocus]);

  // Escape on the results: the popup closes, the box keeps what was typed and
  // gets focus back – the combobox pattern's Escape, not a reset. The run id is
  // bumped so neither a queued search nor an in-flight answer reopens the panel.
  const closeResults = () => {
    searchRunId.current += 1;
    setSearchResults([]);
    setPersonResults([]);
    setIsSearching(false);
    setIsLoading(false);
    setHasSearchError(false);
    searchInputRef.current?.focus();
  };

  // The ✕ inside the box: an empty box to type the next query into, not a
  // closed bar. It used to call `clearSearch`, which also collapsed the bar and
  // sent focus up to the toolbar – "Close search" under another name, leaving
  // whoever wanted to start over to reopen the search before typing again.
  // Focus moves first: the button disappears with the query it clears.
  const clearQuery = () => {
    searchInputRef.current?.focus();
    updateSearchQuery("");
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const handleMobileMenuToggle = () => {
    if (!isMobileMenuOpen) clearSearch();
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  // A header link closes search and the menu only when it takes this tab
  // somewhere. Cmd/Ctrl/Shift-click opens a new tab or window and this page
  // stays as it was – query, results and an open menu included.
  const handleLinkClick = (e: React.MouseEvent) => {
    if (isPlainPrimaryClick(e)) clearSearch();
  };

  const handleMobileLinkClick = (e: React.MouseEvent) => {
    if (!isPlainPrimaryClick(e)) return;
    clearSearch();
    closeMobileMenu();
  };

  const handleSearchIconClick = () => {
    if (isSearchOpen) {
      // Closing the bar also dismisses its results and invalidates any queued
      // or in-flight lookup, so none can reopen a popup with its input hidden.
      clearSearch();
      return;
    }

    cancelScheduledFocus();
    setIsSearchOpen(true);
    setIsMobileMenuOpen(false);
    // Focus the search input after the transition.
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      if (searchInputRef.current?.tabIndex === 0) {
        searchInputRef.current.focus();
      }
    }, 100);
  };

  useEffect(() => {
    // Pathname alone does not change between two film details or two pages of
    // search results. Popstate also dismisses panels on query-only Back/Forward.
    const dismissPanels = () => {
      clearSearch();
      setIsMobileMenuOpen(false);
    };
    window.addEventListener("popstate", dismissPanels);

    return () => {
      window.removeEventListener("popstate", dismissPanels);
      restorePanelFocus();
      cancelScheduledFocus();
      // Invalidate queued debounces and responses from the page we just left.
      searchRunId.current += 1;
    };
  }, [pathname, clearSearch, cancelScheduledFocus, restorePanelFocus]);

  // Keyboard: Escape closes, "/" and Cmd/Ctrl+K open. The shortcuts are what make
  // search reachable without going for the mouse, which is how it gets used at
  // all on a site whose whole job is looking things up.
  useEffect(() => {
    const isApple = isApplePlatform();

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;

      // "/" is a legitimate character in a search box or a comment field, so the
      // shortcut has to stand down wherever text is being entered.
      return (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      );
    };

    const openSearch = () => {
      cancelScheduledFocus();
      setIsSearchOpen(true);
      setIsMobileMenuOpen(false);
      // After the panel has been given a frame to expand, or the focus lands on
      // an element that is still collapsed and gets skipped.
      focusFrameRef.current = requestAnimationFrame(() => {
        focusFrameRef.current = null;
        if (searchInputRef.current?.tabIndex === 0) searchInputRef.current.focus();
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Keys typed while an input method is composing belong to it. Escape
      // there cancels the composition, and must not also close the results or
      // throw away the query. Safari reports the keydown that ends a
      // composition with `isComposing` already false, but as key code 229.
      if (e.isComposing || e.keyCode === 229) return;

      // A trailer or gallery owns the keyboard while it is open, and so does an
      // open panel on the page (Share, Add to list): each closes itself on
      // Escape and prevents the default to say it took the key. This listener
      // is on `window`, so it runs after every `document` listener and every
      // React handler – one Escape closes one layer, whichever order the
      // listeners happened to be registered in. The modal check stays as a
      // second line for a dialog that does not prevent the default.
      if (
        e.defaultPrevented ||
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }

      if (e.key === "Escape") {
        // Two layers, closed one at a time: first the results popup, then the
        // bar itself. Escape used to do nothing at all unless results were up,
        // which left an opened-but-empty search bar with no key to dismiss it.
        if (isSearching) {
          closeResults();
        } else if (isSearchOpen) {
          clearSearch();
          searchToggleRef.current?.focus();
        } else if (isMobileMenuOpen) {
          // The menu is a disclosure, and Escape is how one is put away. Focus
          // goes back to its toggle only if it was in the menu: the collapsed
          // menu is inert, so focus left inside it would be lost – but focus
          // somewhere else on the page is the visitor's and stays put.
          const active = document.activeElement;
          const toggle = mobileMenuToggleRef.current;
          setIsMobileMenuOpen(false);
          if (
            active === toggle ||
            document.getElementById("mobile-menu")?.contains(active)
          ) {
            toggle?.focus();
          }
        }
        return;
      }

      // Cmd+K on Apple platforms, Ctrl+K elsewhere – never both: Ctrl+K edits
      // text on a Mac. And never inside another text field, where the chord
      // has a meaning of its own; the search box is the exception, since it
      // can only mean "search".
      //
      // The K is the character first, and the physical key only when the
      // layout types no Latin letter there: on a Russian, Greek or Hebrew
      // keyboard `e.key` is "л", "κ" or "ל" and the shortcut never fired. A
      // Latin layout that puts another letter on that key – Dvorak types "t"
      // there – keeps its own meaning for the chord.
      const hasShortcutModifier = isApple
        ? e.metaKey && !e.ctrlKey
        : e.ctrlKey && !e.metaKey;
      const key = e.key.toLowerCase();
      const isK = key === "k" || (!/^[a-z]$/.test(key) && e.code === "KeyK");
      if (
        isK &&
        hasShortcutModifier &&
        !e.altKey &&
        !e.shiftKey
      ) {
        if (isTypingTarget(e.target) && e.target !== searchInputRef.current) {
          return;
        }
        e.preventDefault();
        openSearch();
        return;
      }

      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isTypingTarget(e.target)) return;

        // Prevented so the character does not land in the box that just took
        // focus – Firefox's quick-find would also open on it.
        e.preventDefault();
        openSearch();
      }
    };

    // `window`, not `document`: see the `defaultPrevented` check above. On
    // `document` this listener ran before any panel registered after it – and
    // it re-registers whenever the search or the menu opens – so Escape in a
    // Share panel also closed the search bar and moved focus up to the header.
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearching, isSearchOpen, isMobileMenuOpen, cancelScheduledFocus, clearSearch]);

  // "Found 3 results" for the screen reader. Czech agrees the verb with the
  // count as well as the noun – "Nalezen 1 výsledek", "Nalezeny 3 výsledky",
  // "Nalezeno 12 výsledků" – so it is built from both forms.
  const foundResultsMessage = (count: number) =>
    locale === "cs"
      ? `${pluralForm(count, locale, {
          en: ["", ""],
          cs: ["Nalezen", "Nalezeny", "Nalezeno"],
        })} ${formatCount(count, locale, {
          en: ["result", "results"],
          cs: ["výsledek", "výsledky", "výsledků"],
        })}`
      : `Found ${count} results`;

  // The results panel is open. Read by the combobox attributes on the input and
  // by the panel itself, so the two cannot disagree about it.
  const isResultsOpen =
    isSearching &&
    (isLoading ||
      searchResults.length > 0 ||
      personResults.length > 0 ||
      searchQuery.trim().length > 0);

  // Block scrolling and interaction with the page covered by the results.
  // The header and its search input remain available alongside the popup.
  useEffect(() => {
    if (!isResultsOpen) return;

    // The debounce gives Tab time to leave the search box before the popup
    // appears; focus that reached the page comes back to the box.
    return coverPage(() => {
      const input = searchInputRef.current;
      if (input?.tabIndex === 0) input.focus();
      else searchToggleRef.current?.focus();
    }, true);
  }, [isResultsOpen]);

  // The same for the menu sheet. It is opaque and as tall as the screen, so
  // the page behind it was out of sight yet still in the tab order: Tab past
  // its last link went on into a page nobody could see.
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    // The sheet is drawn below `xl` only. A window widened past that while it
    // is open would hide the sheet and leave the page inert with nothing over
    // it, so the menu closes instead.
    const fullHeader =
      typeof window.matchMedia === "function"
        ? window.matchMedia(FULL_HEADER_QUERY)
        : null;
    if (fullHeader?.matches) return;
    const closeOnWiden = () => {
      if (fullHeader?.matches) setIsMobileMenuOpen(false);
    };
    fullHeader?.addEventListener("change", closeOnWiden);

    // Inert only. The menu has never locked the body's scroll, and doing so
    // is a separate change from taking the page out of the tab order.
    const uncover = coverPage(() => mobileMenuToggleRef.current?.focus(), false);
    return () => {
      fullHeader?.removeEventListener("change", closeOnWiden);
      uncover();
    };
  }, [isMobileMenuOpen]);

  // The links look like `.nav-link` (header) and `.menu-link` / `.menu-tile`
  // (menu sheet) in globals.css, which light the current page from its
  // `aria-current` – so every link sets `aria-current` with `isActiveLink`.

  return (
    <>
      {/* Navigation */}
      <nav
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,box-shadow] duration-300",
          // Solid while a sheet hangs below it: a frosted parent would make
          // itself the backdrop of the sheet's own frosting, and the page
          // underneath would show through unblurred.
          isSearchOpen || isMobileMenuOpen
            ? "border-b border-line bg-canvas"
            : isScrolled
              ? "glass border-x-0 border-t-0 shadow-[0_10px_30px_-20px_rgb(0_0_0/0.8)]"
              : "border-b border-transparent bg-linear-to-b from-canvas/85 to-canvas/0 bg-no-repeat",
        )}
        aria-label={t("Main navigation", "Hlavní navigace")}
      >
        <div className="page-container">
          <div className="flex h-16 items-center justify-between gap-3">
            {/* Logo */}
            <div className="flex items-center">
              <Link
                href="/"
                prefetch={false}
                onClick={handleLinkClick}
                className="group -m-1 flex items-center rounded-xl p-1 transition-opacity hover:opacity-90"
                aria-label={t("WatchList home page", "Úvodní stránka WatchListu")}
              >
                <Logo markClassName="transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-105" />
              </Link>
            </div>

            {/* Use the full menu below xl so none of its links disappear. */}
            <div
              className="hidden xl:flex items-center gap-0.5"
              role="navigation"
              aria-label={t("Main menu", "Hlavní nabídka")}
            >
              <Link
                href="/"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/") ? "page" : undefined}
              >
                {t("Home", "Domů")}
              </Link>
              <Link
                href="/movies"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/movies") ? "page" : undefined}
              >
                {t("Movies", "Filmy")}
              </Link>
              <Link
                href="/tv-shows"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/tv-shows") ? "page" : undefined}
              >
                {t("TV Shows", "Seriály")}
              </Link>
              <Link
                href="/genres"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/genres") ? "page" : undefined}
              >
                {t("Genres", "Žánry")}
              </Link>
              <Link
                href="/people"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/people") ? "page" : undefined}
              >
                {t("People", "Osobnosti")}
              </Link>

              <span className="mx-2 h-5 w-px bg-line-strong" aria-hidden="true" />

              <Link
                href="/tonight"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/tonight") ? "page" : undefined}
                aria-label={t("What to watch tonight", "Co dnes večer sledovat")}
              >
                <Dices className="size-4 text-accent" aria-hidden="true" />
                {t("Tonight", "Dnes večer")}
              </Link>
              <Link
                href="/calendar"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/calendar") ? "page" : undefined}
                aria-label={t("Release calendar", "Kalendář premiér")}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                {t("Calendar", "Kalendář")}
              </Link>
              <Link
                href="/watchlist"
                prefetch={false}
                onClick={handleLinkClick}
                className="nav-link"
                aria-current={isActiveLink("/watchlist") ? "page" : undefined}
                // Named by its content, not an `aria-label`: a label replaced
                // the counter too, so a screen reader never heard how many
                // titles were saved. The counter adds its own spoken form.
              >
                <Bookmark className="size-4" aria-hidden="true" />
                {t("Watchlist", "Můj seznam")}
                {/* Pinned to the link's corner, out of the row's flow: the
                    count is only known once storage is read, and inline it
                    widened the link after hydration, nudging every other
                    header link sideways. */}
                <WatchlistCounter className="absolute -right-2 -top-2" />
              </Link>
            </div>

            {/* Search and Profile */}
            <div className="flex items-center gap-1.5">
              {/* Search Button: a field-shaped pill where there is room, so
                  the shortcut is in plain sight; an icon on a phone. */}
              <button
                ref={searchToggleRef}
                onClick={handleSearchIconClick}
                className={cn(
                  "group flex h-10 items-center gap-2.5 rounded-full transition-colors",
                  "w-10 justify-center text-fg-muted hover:bg-white/[0.07] hover:text-fg",
                  "md:w-auto md:justify-start md:bg-white/[0.06] md:pl-3.5 md:pr-1.5 md:ring-1 md:ring-line md:ring-inset md:hover:bg-white/[0.1]",
                  isSearchOpen && "bg-white/10 text-fg md:bg-white/[0.12]",
                )}
                aria-label={
                  isSearchOpen
                    ? t("Close search", "Zavřít hledání")
                    : t("Open search", "Otevřít hledání")
                }
                aria-expanded={isSearchOpen}
                aria-controls="search-container"
              >
                {isSearchOpen ? (
                  <X className="size-[18px]" aria-hidden="true" />
                ) : (
                  <Search className="size-[18px]" aria-hidden="true" />
                )}
                <span className="hidden md:inline text-sm text-fg-subtle group-hover:text-fg-muted lg:pr-6" aria-hidden="true">
                  {t("Search", "Hledat")}
                </span>
                {/* Both chords share one cell, the other kept invisible, so
                    the key is as wide as "Ctrl K" on every platform: the
                    chord is only known after hydration, and swapping one
                    label for the other moved the whole header. */}
                <span className="kbd hidden place-items-center md:inline-grid" aria-hidden="true">
                  <span className={cn("col-start-1 row-start-1", !isAppleShortcut && "invisible")}>
                    ⌘K
                  </span>
                  <span className={cn("col-start-1 row-start-1", isAppleShortcut && "invisible")}>
                    Ctrl K
                  </span>
                </span>
              </button>

              {/* The same page in the other language. Only where the full menu
                  is shown; below xl it sits at the foot of the mobile menu. */}
              <div className="hidden xl:flex">
                <LanguageSwitch
                  compact
                  className="h-10 rounded-full px-3 hover:bg-white/[0.07]"
                />
              </div>

              {/* Profile */}
              <Link
                href="/profile"
                prefetch={false}
                onClick={handleLinkClick}
                className={cn(
                  "grid size-10 place-items-center rounded-full transition-colors",
                  stripLocale(pathname) === "/profile"
                    ? "bg-accent text-accent-ink"
                    : "bg-white/[0.06] text-fg-muted ring-1 ring-line ring-inset hover:bg-white/[0.12] hover:text-fg",
                )}
                aria-label={t("Go to profile page", "Přejít na profil")}
              >
                <User className="size-[18px]" aria-hidden="true" />
              </Link>

              {/* Mobile Menu Button */}
              <button
                ref={mobileMenuToggleRef}
                onClick={handleMobileMenuToggle}
                className={cn(
                  "xl:hidden grid size-10 place-items-center rounded-full transition-colors",
                  isMobileMenuOpen
                    ? "bg-white/10 text-fg"
                    : "text-fg-muted hover:bg-white/[0.07] hover:text-fg",
                )}
                aria-label={
                  isMobileMenuOpen
                    ? t("Close menu", "Zavřít nabídku")
                    : t("Open menu", "Otevřít nabídku")
                }
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-menu"
              >
                {isMobileMenuOpen ? (
                  <X className="size-5" aria-hidden="true" />
                ) : (
                  <Menu className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Search bar.

            Floats below the bar rather than growing it. In the flow it made the
            fixed header taller while the content wrapper still reserved 64px,
            so opening search hid the top of whatever page was underneath – easy
            to hit now that "/" opens it from anywhere. As an overlay the header
            keeps its height and nothing below shifts. */}
        <div
          id="search-container"
          className={cn(
            "absolute inset-x-0 top-16 z-10 transition-all duration-300 ease-[var(--ease-out-expo)]",
            isSearchOpen
              ? "max-h-28 opacity-100"
              : "max-h-0 overflow-hidden opacity-0",
          )}
          aria-hidden={!isSearchOpen}
        >
          <div className="glass border-x-0 border-t-0 pb-4 pt-3">
            <form
              onSubmit={handleSearchSubmit}
              className="page-container relative"
              role="search"
            >
              <label htmlFor="search-input" className="sr-only">
                {t(
                  "Search movies, TV shows and people",
                  "Hledat filmy, seriály a osobnosti",
                )}
              </label>
              {/* The card shadow is on this wrapper, not the input: as a
                  utility there it replaced the halo `.field:focus` draws
                  with the same property, leaving the site's main input a
                  1px border change for a focus ring. */}
              <div className="relative mx-auto max-w-3xl rounded-2xl shadow-[var(--shadow-card)]">
                <input
                  id="search-input"
                  ref={searchInputRef}
                  type="text"
                  placeholder={t(
                    "Search movies, TV shows, people…  (press / anywhere)",
                    "Hledejte filmy, seriály, osobnosti…  (stiskněte / kdekoli)",
                  )}
                  value={searchQuery}
                  onChange={(e) => updateSearchQuery(e.target.value)}
                  className="field h-14 rounded-2xl bg-surface pl-13 pr-12 text-lg"
                  // The combobox pattern: the box owns the popup below it. The
                  // popup used to be a *modal* dialog, which told assistive
                  // technology that everything outside it – including this very
                  // input, the one being typed into – was off limits.
                  role="combobox"
                  aria-haspopup="dialog"
                  aria-expanded={isResultsOpen}
                  aria-controls="search-results"
                  aria-describedby={
                    searchResults.length > 0 ? "search-results-info" : undefined
                  }
                  tabIndex={isSearchOpen ? 0 : -1}
                  autoComplete="off"
                  spellCheck={false}
                />
                <Search
                  className="pointer-events-none absolute left-4.5 top-1/2 size-5 -translate-y-1/2 text-accent"
                  aria-hidden="true"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={clearQuery}
                    className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-white/10 hover:text-fg"
                    aria-label={t("Clear search", "Vymazat hledání")}
                    tabIndex={isSearchOpen ? 0 : -1}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Mobile Menu: a sheet under the header, grouped like the site is. */}
        <div
          id="mobile-menu"
          className={cn(
            "xl:hidden absolute inset-x-0 top-16 overflow-x-hidden transition-all duration-300 ease-[var(--ease-out-expo)]",
            // The header is fixed, so a short viewport needs the menu itself
            // to scroll before its last links can move onto the screen.
            isMobileMenuOpen
              ? "h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain opacity-100"
              : "h-0 overflow-y-hidden opacity-0",
          )}
          aria-hidden={!isMobileMenuOpen}
          // `aria-hidden` alone hides the menu from a screen reader but not
          // from the Tab key: nine links behind a zero-height clip were still
          // focus stops, each one landing on nothing visible.
          inert={!isMobileMenuOpen ? true : undefined}
        >
          <div className="min-h-full bg-canvas">
            <nav
              className="page-container grid gap-8 pb-10 pt-6 sm:grid-cols-2"
              role="navigation"
              aria-label={t("Mobile menu", "Mobilní nabídka")}
            >
              <div>
                <p className="eyebrow mb-3 px-3 text-fg-subtle">
                  {t("Browse", "Procházet")}
                </p>
                <div className="space-y-1">
                  <Link
                    href="/"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <House className="size-[18px]" />
                    </span>
                    {t("Home", "Domů")}
                  </Link>
                  <Link
                    href="/movies"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/movies") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Clapperboard className="size-[18px]" />
                    </span>
                    {t("Movies", "Filmy")}
                  </Link>
                  <Link
                    href="/tv-shows"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/tv-shows") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Tv className="size-[18px]" />
                    </span>
                    {t("TV Shows", "Seriály")}
                  </Link>
                  <Link
                    href="/genres"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/genres") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <LayoutGrid className="size-[18px]" />
                    </span>
                    {t("Genres", "Žánry")}
                  </Link>
                  <Link
                    href="/people"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/people") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Users className="size-[18px]" />
                    </span>
                    {t("People", "Osobnosti")}
                  </Link>
                  <Link
                    href="/moods"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/moods") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Sparkles className="size-[18px]" />
                    </span>
                    {t("Moods", "Nálady")}
                  </Link>
                </div>
              </div>

              <div>
                <p className="eyebrow mb-3 px-3 text-fg-subtle">
                  {t("For you", "Pro vás")}
                </p>
                <div className="space-y-1">
                  <Link
                    href="/tonight"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/tonight") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Dices className="size-[18px]" />
                    </span>
                    {t("Tonight", "Dnes večer")}
                  </Link>
                  <Link
                    href="/calendar"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/calendar") ? "page" : undefined}
                    aria-label={t("Release calendar", "Kalendář premiér")}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <CalendarDays className="size-[18px]" />
                    </span>
                    {t("Calendar", "Kalendář")}
                  </Link>
                  <Link
                    href="/watchlist"
                    prefetch={false}
                    onClick={handleMobileLinkClick}
                    className="menu-link"
                    aria-current={isActiveLink("/watchlist") ? "page" : undefined}
                  >
                    <span className="menu-tile" aria-hidden="true">
                      <Bookmark className="size-[18px]" />
                    </span>
                    {t("Watchlist", "Můj seznam")}
                    <WatchlistCounter className="ml-auto" />
                  </Link>
                </div>

                <div className="mt-6 border-t border-line px-3 pt-5">
                  <LanguageSwitch />
                </div>
              </div>
            </nav>
          </div>
        </div>
      </nav>

      {/* Search Results Overlay – the combobox's popup. A dialog, but not a
          modal one: the input driving it sits in the header above, and
          `aria-modal` would have declared that input out of bounds. */}
      {isResultsOpen && (
        <div
          id="search-results"
          className="fixed inset-0 z-40 overflow-y-auto bg-canvas/95 backdrop-blur-xl animate-fade-in"
          role="dialog"
          aria-labelledby="search-results-title"
          onClick={(e) => {
            // Close search if clicking on the background
            if (e.target === e.currentTarget) {
              clearSearch();
            }
          }}
        >
          {/* Room for the header, and for the search bar when it is open. */}
          <div
            className={cn(
              "transition-all duration-300",
              isSearchOpen ? "h-36" : "h-16",
            )}
          ></div>
          <div className="min-h-screen">
            <div className="page-container pb-16 pt-4">
              <div className="mb-8 flex items-center justify-between gap-4">
                <div>
                  <p className="eyebrow mb-1.5">{t("Search", "Hledání")}</p>
                  <h2
                    id="search-results-title"
                    className="section-title"
                  >
                    {isLoading
                      ? t("Searching...", "Hledáme…")
                      : searchResults.length > 0 || personResults.length > 0
                        ? t("Search Results", "Výsledky hledání")
                        : hasSearchError
                          ? t("Search unavailable", "Hledání není dostupné")
                          : t("No Results", "Žádné výsledky")}
                  </h2>
                </div>
                <button
                  onClick={clearSearch}
                  className="btn btn-secondary btn-icon"
                  aria-label={t("Close search results", "Zavřít výsledky hledání")}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              {hasSearchError && !isLoading && (
                <p role="alert" className="mb-6 rounded-2xl bg-danger-soft px-4 py-3 text-center text-sm text-danger">
                  {t(
                    "Some search results could not be loaded. Try again in a moment.",
                    "Některé výsledky se nepodařilo načíst. Zkuste to za chvíli znovu.",
                  )}
                </p>
              )}

              <div id="search-results-info" className="sr-only">
                {isLoading
                  ? t("Searching for results...", "Hledáme výsledky…")
                  : searchResults.length > 0 || personResults.length > 0
                    ? foundResultsMessage(searchResults.length + personResults.length)
                    : hasSearchError
                      ? t("Search unavailable", "Hledání není dostupné")
                      : t("No results found", "Nic jsme nenašli")}
              </div>

              {isLoading ? (
                <div
                  className="py-16 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <LoadingSpinner className="mb-4" />
                  <p className="text-fg-muted">
                    {t("Searching for results...", "Hledáme výsledky…")}
                  </p>
                </div>
              ) : searchResults.length > 0 || personResults.length > 0 ? (
                <div>
                  {searchResults.length > 0 && (
                    <MediaCarousel
                      title=""
                      items={searchResults}
                      onCardClick={clearSearch}
                    />
                  )}
                  {personResults.length > 0 && (
                    <div className="mt-4">
                      <h3 className="mb-5 text-lg font-semibold text-fg">
                        {t("People", "Osobnosti")}
                      </h3>
                      <PersonGrid
                        people={personResults}
                        onSelect={clearSearch}
                      />
                    </div>
                  )}

                  {/* The overlay only ever holds a screenful; everything past
                        that lives on the search page. */}
                  <div className="mt-12 text-center">
                    <button
                      onClick={() => goToSearchPage(searchQuery)}
                      className="btn btn-primary btn-lg"
                    >
                      <Search className="size-4" aria-hidden="true" />
                      {locale === "cs"
                        ? `Zobrazit všechny výsledky pro „${searchQuery.trim()}“`
                        : `See all results for “${searchQuery.trim()}”`}
                    </button>
                  </div>
                </div>
              ) : !hasSearchError ? (
                <div
                  className="py-16 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
                    <SearchX className="size-6" aria-hidden="true" />
                  </div>
                  <p className="text-lg text-fg-muted">
                    {t(
                      "No results found. Try a different search term.",
                      "Nic jsme nenašli. Zkuste jiný hledaný výraz.",
                    )}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
