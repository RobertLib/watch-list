"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { X, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { getImageUrl, type ImageSize } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";
import type { TMDBImage } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, type PluralForms } from "@/i18n/format";

interface MediaGalleryProps {
  backdrops: TMDBImage[];
  posters: TMDBImage[];
  title: string;
}

type Tab = "backdrops" | "posters";

// What each kind of image is fetched at. `next.config.ts` sets `unoptimized`,
// so there is no srcset to choose from: the size named here is what every
// screen downloads, picked for the box the image usually fills on a 2x screen.
//
// Grid tiles: backdrops run ~150–330px wide (two or three to a row), posters
// ~100–200px (three to six). They used to be fetched at w780 either way.
// The lightbox: a backdrop is shown up to 1024px wide, and a poster is held by
// the viewport's height to roughly 500px. It used to ask for `original` – a 4K
// backdrop, several megabytes per arrow press, for detail no screen here shows.
// The grid's first, double tile (`FEATURE_FROM`) is two tiles wide and tall,
// so it takes the lightbox's size – the same file the lightbox then opens on.
const GRID_SIZE: Record<Tab, ImageSize> = { backdrops: "w500", posters: "w300" };
const LIGHTBOX_SIZE: Record<Tab, ImageSize> = {
  backdrops: "w1280",
  posters: "w780",
};

function Lightbox({
  images,
  kind,
  startIndex,
  title,
  onClose,
}: {
  images: TMDBImage[];
  kind: Tab;
  startIndex: number;
  title: string;
  onClose: () => void;
}) {
  const t = useT();
  const [index, setIndex] = useState(startIndex);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const img = images[index];

  useEffect(() => {
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  // Keep this separate from focus setup so a new onClose callback never resets
  // focus or replaces the original scroll lock while the gallery is open.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        setIndex((i) => (i + direction + images.length) % images.length);
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      const controls = dialog?.querySelectorAll<HTMLButtonElement>("button");
      if (!dialog || !controls?.length) return;

      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [images.length, onClose]);

  function prev() {
    setIndex((i) => (i - 1 + images.length) % images.length);
  }
  function next() {
    setIndex((i) => (i + 1) % images.length);
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-canvas/95 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-label={t(`${title} image gallery`, `Galerie obrázků – ${title}`)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* Close */}
      <button
        ref={closeButtonRef}
        type="button"
        className="btn btn-secondary btn-icon absolute right-3 top-3 z-10 sm:right-5 sm:top-5"
        onClick={onClose}
        aria-label={t("Close", "Zavřít")}
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      {/* Counter */}
      <span
        className="glass tabular absolute left-1/2 top-4 z-10 inline-flex h-8 -translate-x-1/2 items-center rounded-full px-3.5 text-sm font-medium text-fg-muted sm:top-6"
        aria-live="polite"
        aria-atomic="true"
      >
        {index + 1} / {images.length}
      </span>

      {/* Prev */}
      {images.length > 1 && (
        <button
          type="button"
          className="btn btn-secondary btn-icon absolute left-2 z-10 sm:left-5"
          onClick={(e) => {
            e.stopPropagation();
            prev();
          }}
          aria-label={t("Previous", "Předchozí")}
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </button>
      )}

      {/* Image */}
      <div
        className="relative mx-14 h-[calc(100dvh-9rem)] w-full max-w-6xl animate-scale-in sm:mx-24"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={getImageUrl(img.file_path, LIGHTBOX_SIZE[kind])}
          alt={imageLabel(title, index, t)}
          fill
          className="object-contain drop-shadow-[0_30px_60px_rgb(0_0_0/0.6)]"
          sizes="(max-width: 1024px) 100vw, 1024px"
        />
      </div>

      {/* Next */}
      {images.length > 1 && (
        <button
          type="button"
          className="btn btn-secondary btn-icon absolute right-2 z-10 sm:right-5"
          onClick={(e) => {
            e.stopPropagation();
            next();
          }}
          aria-label={t("Next", "Další")}
        >
          <ChevronRight className="size-6" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

const MAX_DISPLAY = 18;

/**
 * How many images a set needs before its first takes a double tile: enough to
 * fill both rows beside it at the widest grid (four columns of backdrops, six
 * of posters). With fewer, the second row would have nothing to size it by.
 */
const FEATURE_FROM: Record<Tab, number> = { backdrops: 5, posters: 9 };

/** "Fight Club — image 3", one image's name in the grid and the lightbox. */
function imageLabel(
  title: string,
  index: number,
  t: (en: string, cs: string) => string,
): string {
  return t(`${title} — image ${index + 1}`, `${title} – obrázek ${index + 1}`);
}

/** The tab's noun, agreed with a count: "25 backdrops", "25 záběrů". */
const TAB_NOUN: Record<Tab, PluralForms> = {
  backdrops: { en: ["backdrop", "backdrops"], cs: ["záběr", "záběry", "záběrů"] },
  posters: { en: ["poster", "posters"], cs: ["plakát", "plakáty", "plakátů"] },
};

export function MediaGallery({ backdrops, posters, title }: MediaGalleryProps) {
  const locale = useLocale();
  const t = useT();
  const [tab, setTab] = useState<Tab>("backdrops");
  const [lightbox, setLightbox] = useState<{
    images: TMDBImage[];
    kind: Tab;
    index: number;
  } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const hasBackdrops = backdrops.length > 0;
  const hasPosters = posters.length > 0;

  if (!hasBackdrops && !hasPosters) return null;

  // Default to first available tab
  const activeTab =
    tab === "backdrops" && !hasBackdrops
      ? "posters"
      : tab === "posters" && !hasPosters
        ? "backdrops"
        : tab;
  const images = activeTab === "backdrops" ? backdrops : posters;
  const visible = showAll ? images : images.slice(0, MAX_DISPLAY);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-6">
        <h2 className="section-title">{t("Gallery", "Galerie")}</h2>

        {/* Tabs – toggle buttons rather than a tablist: there is no arrow-key
            roving or panel to label, just "which set is showing". aria-pressed is
            what tells a screen reader that, since the colour alone did not. */}
        {hasBackdrops && hasPosters && (
          <div
            className="inline-flex rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-line"
            role="group"
            aria-label={t("Image type", "Typ obrázků")}
          >
            {(["backdrops", "posters"] as Tab[]).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={activeTab === kind}
                onClick={() => {
                  setTab(kind);
                  setShowAll(false);
                }}
                className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-fg-muted transition-colors hover:text-fg aria-pressed:bg-surface-3 aria-pressed:text-fg aria-pressed:shadow"
              >
                {kind === "backdrops"
                  ? t("Backdrops", "Záběry")
                  : t("Posters", "Plakáty")}
                <span className="tabular ml-1.5 text-xs text-fg-subtle">
                  {kind === "backdrops" ? backdrops.length : posters.length}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid – a bento: the first image takes a double tile, the rest fill
          in around it. */}
      <div
        className={
          activeTab === "backdrops"
            ? "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4"
            : "grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6"
        }
      >
        {visible.map((img, i) => {
          const featured = i === 0 && visible.length >= FEATURE_FROM[activeTab];

          return (
            <button
              key={img.file_path}
              type="button"
              onClick={() => setLightbox({ images, kind: activeTab, index: i })}
              className={cn(
                "group relative overflow-hidden rounded-xl bg-surface-2",
                featured &&
                  (activeTab === "backdrops"
                    ? "col-span-2 aspect-video sm:row-span-2 sm:aspect-auto"
                    : "col-span-2 row-span-2"),
              )}
              // The featured tile is sized by the two rows it spans.
              style={
                featured ? undefined : { aspectRatio: `${img.width}/${img.height}` }
              }
              aria-label={imageLabel(title, i, t)}
              aria-haspopup="dialog"
            >
              <Image
                src={getImageUrl(
                  img.file_path,
                  featured ? LIGHTBOX_SIZE[activeTab] : GRID_SIZE[activeTab],
                )}
                alt={imageLabel(title, i, t)}
                fill
                className="poster-zoom"
                sizes={
                  featured
                    ? "(max-width: 640px) 100vw, (max-width: 1024px) 66vw, 600px"
                    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                }
              />
              {/* Hairline, a shade on hover and the "open" cue */}
              <span className="pointer-events-none absolute inset-0 rounded-xl bg-canvas/0 ring-1 ring-inset ring-white/[0.06] transition-colors duration-300 group-hover:bg-canvas/25" />
              <span className="glass pointer-events-none absolute bottom-2 right-2 grid size-8 scale-90 place-items-center rounded-full text-fg opacity-0 transition-[opacity,scale] duration-300 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100">
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>

      {images.length > MAX_DISPLAY && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="btn btn-secondary btn-sm mt-5"
        >
          {showAll
            ? t("Show fewer", "Zobrazit méně")
            : locale === "cs"
              ? // Only shown past MAX_DISPLAY, so always "všech" + genitive.
                `Zobrazit všech ${formatCount(images.length, locale, TAB_NOUN[activeTab])}`
              : `Show all ${images.length} ${activeTab}`}
        </button>
      )}

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          kind={lightbox.kind}
          startIndex={lightbox.index}
          title={title}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
