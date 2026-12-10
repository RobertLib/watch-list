"use client";

import { useState, useRef, useEffect, useId } from "react";
import { Share2, Link as LinkIcon, X, Check } from "lucide-react";
import { toast } from "@/components/Toast";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import { useT } from "@/i18n/LocaleProvider";

interface ShareButtonProps {
  title: string;
  url: string;
}

/**
 * `url` is shared as given: the caller passes the page's own address in the
 * page's language (`absoluteMediaUrl(…, locale)`), so a share from a Czech
 * page links to the Czech page.
 */
export function ShareButton({ title, url }: ShareButtonProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [copied, markCopied] = useTransientFlag(2000);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Dismissed by clicking away or pressing Escape, like every other panel here.
  // Escape had no effect at all, so a keyboard user who opened the panel could
  // only leave it by tabbing out with it still open.
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      // Escape during IME composition cancels the composition, not the panel.
      if (e.key !== "Escape" || e.isComposing) return;
      // This Escape is spent on the panel: prevented, so the header's own
      // Escape handling (search bar, menu) leaves its layers alone – one key,
      // one layer closed.
      e.preventDefault();
      // Focus inside the panel would be lost when it unmounts; focus anywhere
      // else on the page is the visitor's and stays where it is.
      if (panelRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus();
      }
      setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // A dismissed sheet is intentional; a refused or unsupported share
        // still needs the copy and social links below.
        if (
          error !== null && typeof error === "object" &&
          "name" in error && error.name === "AbortError"
        ) return;
      }
    }
    setOpen((prev) => !prev);
  }

  /**
   * The clipboard is not always there to be written to.
   *
   * `navigator.clipboard` is undefined outside a secure context, and even on
   * HTTPS the write can be refused outright. This was the one of the app's four
   * copy buttons that assumed neither ever happens: the rejection escaped an
   * async handler nothing was awaiting, so the failure arrived as an unhandled
   * rejection in the console and, on screen, as a button that did nothing at all
   * when pressed. The other three already said so – this one now says the same
   * thing in the same place.
   */
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      markCopied();
    } catch {
      toast.showToast(
        t("Could not copy the link", "Odkaz se nepodařilo zkopírovat"),
        "error",
      );
    }
  }

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const socials = [
    {
      label: "X / Twitter",
      href: `https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="size-4 fill-current"
          aria-hidden="true"
        >
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="size-4 fill-current"
          aria-hidden="true"
        >
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.791-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
        </svg>
      ),
    },
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="size-4 fill-current"
          aria-hidden="true"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="relative inline-flex items-center" ref={containerRef}>
      <button
        ref={triggerRef}
        onClick={handleShare}
        // Icon-only on a phone, where the action row has no room for every
        // label; `aria-label` names it either way.
        className="btn btn-secondary btn-lg max-sm:w-[3.25rem] max-sm:px-0"
        aria-label={t("Share", "Sdílet")}
        // Describes the fallback panel below. Where the native sheet opens
        // instead it stays false – nothing of ours expanded. The panel exists
        // only while open, so it is referenced only then.
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
      >
        <Share2 className="size-5" aria-hidden="true" />
        <span className="max-sm:sr-only">{t("Share", "Sdílet")}</span>
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="popover absolute left-0 top-full z-50 mt-2 w-60 origin-top-left animate-scale-in p-1.5"
        >
          <div className="flex items-center justify-between py-1 pl-2.5 pr-0.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-fg-subtle">
              {t("Share", "Sdílet")}
            </p>
            <button
              onClick={() => {
                // The button closing the panel goes with it; hand focus back.
                triggerRef.current?.focus();
                setOpen(false);
              }}
              className="grid size-8 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-white/10 hover:text-fg"
              aria-label={t("Close", "Zavřít")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 items-center gap-3 rounded-xl px-2.5 text-sm font-medium text-fg transition-colors hover:bg-white/[0.06]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-fg-muted">
                {s.icon}
              </span>
              {s.label}
            </a>
          ))}

          <div className="mx-2.5 my-1.5 h-px bg-line" aria-hidden="true" />

          <button
            onClick={copyLink}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-sm font-medium text-fg transition-colors hover:bg-white/[0.06]"
          >
            <span
              className={
                copied
                  ? "grid size-8 shrink-0 place-items-center rounded-lg bg-success-soft text-success"
                  : "grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-fg-muted"
              }
            >
              {copied ? (
                <Check className="size-4 animate-pop" strokeWidth={2.75} />
              ) : (
                <LinkIcon className="size-4" />
              )}
            </span>
            {copied
              ? t("Copied!", "Zkopírováno!")
              : t("Copy link", "Kopírovat odkaz")}
          </button>
        </div>
      )}
    </div>
  );
}
