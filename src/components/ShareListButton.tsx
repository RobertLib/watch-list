"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, Link2, Share2, X } from "lucide-react";
import {
  buildSharedListPath,
  MAX_SHARED_LIST_ITEMS,
  MAX_SHARED_LIST_TITLE_LENGTH,
  type SharedListRef,
} from "@/lib/shared-list";
import { toast } from "@/components/Toast";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import { useLocale, useLocalizeHref, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";

/**
 * Turn the current list into a link.
 *
 * The titles travel in the URL itself, which is what makes this possible with no
 * account and nothing stored server-side: the same link shares a list with a
 * friend and carries it onto a second device.
 *
 * The panel opens first even where the native share sheet is available. Handing
 * straight to the sheet would skip naming the list – and a list arriving as
 * "A shared watchlist" is the whole difference between a link that gets opened
 * and one that gets ignored.
 */
export function ShareListButton({
  items,
  defaultTitle,
}: {
  items: SharedListRef[];
  defaultTitle: string;
}) {
  const locale = useLocale();
  const t = useT();
  const localizeHref = useLocalizeHref();
  const id = useId();
  const titleId = `${id}-title`;
  const urlId = `${id}-url`;
  const panelId = `${id}-panel`;
  const [open, setOpen] = useState(false);
  // Follow list renames until the visitor chooses a separate share title.
  // An intentionally empty title is an override too.
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const title = customTitle ?? defaultTitle;
  const [copiedRecently, markCopied] = useTransientFlag(2000);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hasItems = items.length > 0;

  // Whether the platform has a native share sheet. Read through a store rather
  // than in an effect: the server has no `navigator`, so branching on it during
  // render would make the two disagree at hydration – and the answer never
  // changes after load, hence the no-op subscribe.
  const canShareNatively = useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && !!navigator.share,
    () => false,
  );

  useLayoutEffect(() => {
    if (!open || !hasItems) return;

    function positionPanel() {
      const container = containerRef.current;
      const panel = panelRef.current;
      if (!container || !panel) return;

      // Keep the usual right-edge alignment where it fits, but leave both
      // sides of the panel reachable when Share sits near a viewport edge.
      const margin = 16;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const anchor = container.getBoundingClientRect();
      const width = panel.getBoundingClientRect().width;
      const left = Math.max(
        margin,
        Math.min(anchor.right - width, viewportWidth - margin - width),
      );
      panel.style.left = `${left - anchor.left}px`;
      panel.style.right = "auto";
    }

    positionPanel();
    window.addEventListener("resize", positionPanel);
    return () => window.removeEventListener("resize", positionPanel);
  }, [open, hasItems]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      // Escape during IME composition in the name field cancels the
      // composition, not the panel.
      if (event.key !== "Escape" || event.isComposing) return;
      // Spent on the panel, so the header's Escape (search, menu) stands down.
      event.preventDefault();
      if (panelRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus();
      }
      setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (items.length === 0) return null;

  // In the sharer's own language: a Czech visitor sends a Czech page. The query
  // is the same in both trees, so the link still opens in either.
  const path = localizeHref(buildSharedListPath(items, title));
  // `window` is absent during the prerender that writes the static HTML; the
  // relative path is replaced with the absolute one as soon as the browser
  // takes over, which is before anyone can click Copy.
  const url =
    typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  const copied = copiedRecently && copiedUrl === url;
  const truncated = items.length > MAX_SHARED_LIST_ITEMS;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      // The title or list can change while clipboard permission is pending.
      // Confirm only the URL this write actually copied.
      setCopiedUrl(url);
      markCopied();
    } catch {
      // Clipboard access can be refused outright. The field is selectable, so
      // there is still a way to get the link out – say so rather than failing
      // silently.
      toast.showToast(
        t("Copy the link from the box instead", "Zkopírujte si odkaz z políčka ručně"),
        "info",
      );
    }
  }

  async function shareNatively() {
    try {
      await navigator.share({ title: title || t("My watchlist", "Můj seznam"), url });
    } catch {
      // The visitor dismissed the sheet, which is not an error.
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        onClick={() => setOpen((value) => !value)}
        className="btn btn-secondary btn-sm shrink-0 aria-expanded:bg-white/[0.14]"
        aria-expanded={open}
        // The panel exists only while open, so it is referenced only then.
        aria-controls={open ? panelId : undefined}
      >
        <Share2 className="size-4" aria-hidden="true" />
        {t("Share", "Sdílet")}
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="popover absolute right-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw-32px)] origin-top-right animate-scale-in space-y-4 p-5 text-left"
        >
          <div className="flex items-start gap-3">
            <div
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <Link2 className="size-5" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[0.9375rem] font-semibold text-fg">
                {t("Share this list", "Sdílet tento seznam")}
              </p>
              <p className="mt-1 text-[0.8125rem] leading-snug text-fg-subtle">
                {t(
                  "The titles travel inside the link – no account needed on either end.",
                  "Tituly jsou přímo v odkazu – účet nepotřebuje ani jedna strana.",
                )}
              </p>
            </div>
            <button
              onClick={() => {
                triggerRef.current?.focus();
                setOpen(false);
              }}
              className="-mr-2 -mt-2 grid size-9 shrink-0 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-white/[0.08] hover:text-fg"
              aria-label={t("Close", "Zavřít")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor={titleId} className="field-label">
              {t("Name it (optional)", "Pojmenujte ho (nepovinné)")}
            </label>
            <input
              id={titleId}
              type="text"
              value={title}
              maxLength={MAX_SHARED_LIST_TITLE_LENGTH}
              onChange={(event) => {
                const value = event.target.value;
                setCustomTitle(value === defaultTitle ? null : value);
              }}
              placeholder={t("My sci-fi picks", "Moje sci-fi tipy")}
              className="field"
            />
          </div>

          <div>
            <label htmlFor={urlId} className="sr-only">
              {t("Share link", "Odkaz ke sdílení")}
            </label>
            <input
              id={urlId}
              type="text"
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="field h-10 bg-canvas/60 font-mono text-xs text-fg-muted"
            />
          </div>

          {truncated && (
            <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs leading-snug text-warning">
              {locale === "cs" ? (
                `Do odkazu se vejde jen prvních ${formatCount(MAX_SHARED_LIST_ITEMS, locale, {
                  en: ["title", "titles"],
                  cs: ["titul", "tituly", "titulů"],
                })}.`
              ) : (
                <>Only the first {MAX_SHARED_LIST_ITEMS} titles fit in a link.</>
              )}
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={copy}
              className="btn btn-primary btn-sm flex-1"
            >
              {copied ? (
                <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? t("Copied", "Zkopírováno") : t("Copy link", "Kopírovat odkaz")}
            </button>

            {canShareNatively && (
              <button
                onClick={shareNatively}
                className="btn btn-secondary btn-sm"
              >
                <Share2 className="size-4" aria-hidden="true" />
                {t("Share…", "Sdílet…")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
