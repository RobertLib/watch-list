"use client";

import Image from "next/image";
import { getImageUrl } from "@/lib/tmdb-image";
import { WatchProvider } from "@/types/tmdb";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/LocaleProvider";

interface WatchProvidersProps {
  providers: WatchProvider[];
  loading?: boolean;
  className?: string;
}

export function WatchProviders({
  providers,
  loading = false,
  className,
}: WatchProvidersProps) {
  const t = useT();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {loading ? (
        <>
          <span className="text-[0.6875rem] text-fg-subtle">
            {t("Loading providers...", "Načítání služeb…")}
          </span>
          <div className="flex gap-1">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="skeleton size-6 rounded-md" />
            ))}
          </div>
        </>
      ) : providers.length > 0 ? (
        <>
          <span className="text-[0.6875rem] text-fg-subtle">
            {t("Available on:", "Dostupné na:")}
          </span>
          <div className="flex gap-1">
            {providers.slice(0, 3).map((provider) => (
              <div
                key={provider.provider_id}
                className="size-6 overflow-hidden rounded-md ring-1 ring-white/10"
                title={provider.provider_name}
              >
                {/* 24px on every card: w92 covers it at 2x and 3x, where w45
                    would blur. The w500 this used to name is thirty times the
                    pixels, fetched for up to three logos on every card. */}
                <Image
                  src={getImageUrl(provider.logo_path, "w92")}
                  alt={provider.provider_name}
                  width={24}
                  height={24}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
            {providers.length > 3 && (
              <div className="flex size-6 items-center justify-center rounded-md bg-white/10">
                <span className="text-[0.625rem] font-semibold text-fg">
                  +{providers.length - 3}
                </span>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
