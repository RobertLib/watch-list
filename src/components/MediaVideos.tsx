"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { VideoOverlay } from "@/components/VideoOverlay";
import { isPlayableYouTubeVideo } from "@/lib/trailer";
import type { Video } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";

interface MediaVideosProps {
  videos: Video[];
}

const TYPE_ORDER = [
  "Trailer",
  "Teaser",
  "Clip",
  "Behind the Scenes",
  "Featurette",
  "Bloopers",
];

/**
 * TMDB's video types are English in every language, so the badge is
 * translated here. A type not listed keeps TMDB's word.
 */
const TYPE_LABEL_CS: Record<string, string> = {
  Trailer: "Trailer",
  Teaser: "Teaser",
  Clip: "Ukázka",
  "Behind the Scenes": "Ze zákulisí",
  Featurette: "Z natáčení",
  Bloopers: "Přebrepty",
  "Opening Credits": "Úvodní titulky",
};

function sortVideos(videos: Video[]): Video[] {
  return [...videos]
    // Only what the shared player can embed, and whose key is safe to put in
    // the thumbnail's and the player's URL paths.
    .filter(isPlayableYouTubeVideo)
    .sort((a, b) => {
      const ai = TYPE_ORDER.indexOf(a.type);
      const bi = TYPE_ORDER.indexOf(b.type);
      const aOrder = ai === -1 ? 99 : ai;
      const bOrder = bi === -1 ? 99 : bi;
      if (aOrder !== bOrder) return aOrder - bOrder;
      // Official first within same type
      return (b.official ? 1 : 0) - (a.official ? 1 : 0);
    });
}

const INITIAL_COUNT = 6;

export function MediaVideos({ videos }: MediaVideosProps) {
  const locale = useLocale();
  const t = useT();
  const [active, setActive] = useState<Video | null>(null);
  const [showAll, setShowAll] = useState(false);

  // Stable, because `VideoOverlay` re-binds its key handler whenever this
  // changes – a fresh closure per render would do that on every render.
  const closeVideo = useCallback(() => setActive(null), []);

  const sorted = sortVideos(videos);
  if (sorted.length === 0) return null;

  const visible = showAll ? sorted : sorted.slice(0, INITIAL_COUNT);

  return (
    <div>
      <h2 className="section-title mb-5 sm:mb-6">{t("Videos", "Videa")}</h2>

      <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((video) => {
          return (
            <button
              key={video.id}
              onClick={() => setActive(video)}
              className="group min-w-0 rounded-xl text-left"
            >
              {/* Thumbnail */}
              <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)]">
                <Image
                  src={`https://img.youtube.com/vi/${video.key}/mqdefault.jpg`}
                  alt={video.name}
                  fill
                  className="poster-zoom"
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                />
                {/* Shade, lifted on hover, and a hairline over the picture */}
                <div className="absolute inset-0 rounded-xl bg-linear-to-t from-canvas/70 via-canvas/10 to-canvas/0 ring-1 ring-inset ring-white/[0.06] transition-opacity duration-300 group-hover:opacity-60" />
                {/* Play button */}
                <div className="absolute inset-0 grid place-items-center">
                  <div className="grid size-14 place-items-center rounded-full bg-white/15 text-fg ring-1 ring-inset ring-white/30 backdrop-blur-md transition-[background-color,color,scale] duration-300 ease-[var(--ease-out-expo)] group-hover:scale-110 group-hover:bg-fg group-hover:text-canvas">
                    <Play className="ml-0.5 size-6 fill-current" aria-hidden="true" />
                  </div>
                </div>
                {/* Type badge */}
                <span className="glass absolute left-2.5 top-2.5 inline-flex h-6 items-center rounded-md border-white/10 px-2 text-[0.6875rem] font-semibold text-fg">
                  {locale === "cs"
                    ? (TYPE_LABEL_CS[video.type] ?? video.type)
                    : video.type}
                </span>
              </div>
              {/* Title */}
              <p className="mt-3 line-clamp-2 px-0.5 text-[0.9375rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
                {video.name}
              </p>
            </button>
          );
        })}
      </div>

      {sorted.length > INITIAL_COUNT && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="btn btn-secondary btn-sm mt-6"
        >
          {showAll
            ? t("Show fewer", "Zobrazit méně")
            : locale === "cs"
              ? // Only shown past INITIAL_COUNT, so always "všech" + genitive.
                `Zobrazit všech ${formatCount(sorted.length, locale, {
                  en: ["video", "videos"],
                  cs: ["video", "videa", "videí"],
                })}`
              : `Show all ${sorted.length} videos`}
        </button>
      )}

      {/* The same player the posters use, rather than a second copy of it.
          The copy that lived here had no dialog role, no name, no Escape and
          no focus handling – every one of which the shared one carries. */}
      <VideoOverlay
        isOpen={active !== null}
        video={active}
        isLoading={false}
        onClose={closeVideo}
      />
    </div>
  );
}
