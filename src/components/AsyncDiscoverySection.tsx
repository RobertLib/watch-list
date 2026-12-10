"use client";

import { Fragment, type ReactNode } from "react";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { SnapshotRefreshNotice } from "@/components/SnapshotRefreshNotice";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useT } from "@/i18n/LocaleProvider";

interface DiscoveryPage<T> {
  results: T[];
  total_pages: number;
}

/**
 * Whether the page a listing was handed is the build's snapshot, and what to
 * do about it. A paginated listing must not append the visitor's page two to
 * the snapshot's page one: the two come from different regions and settings,
 * and the snapshot is replaced – the listing remounted, its appended pages
 * with it – the moment the visitor's own page one arrives.
 */
export interface SnapshotState {
  /** The page is the build's snapshot, not the visitor's own page one. */
  isSnapshot: boolean;
  /** The visitor's own page one failed, and the snapshot is staying. */
  refreshFailed: boolean;
  /** Ask for the visitor's own page one again. */
  retry: () => void;
  isRetrying: boolean;
}

/**
 * Each listing owns its initial request and retry, preserving its siblings.
 *
 * `placeholder` is the build's snapshot of page one (`build-time-tmdb.ts`):
 * what the prerendered page shows, and what the browser starts from until its
 * own page one arrives.
 */
export function AsyncDiscoverySection<T>({
  title,
  loadKey,
  loadFirstPage,
  placeholder,
  children,
}: {
  title: string;
  loadKey: string;
  loadFirstPage: () => Promise<DiscoveryPage<T>>;
  placeholder?: DiscoveryPage<T> | null;
  children: (page: DiscoveryPage<T>, snapshot: SnapshotState) => ReactNode;
}) {
  const { data, isLoading, error, reload, isPlaceholder, refreshError, isRetrying } = useAsyncData(
    loadFirstPage,
    [loadKey],
    placeholder,
  );
  const t = useT();

  if (isLoading) return <LoadingSection title={title} count={12} />;

  if (error || !data) {
    return (
      <section>
        <h2 className="section-title mb-5 sm:mb-6">{title}</h2>
        <div className="panel">
          <LoadFailureNotice
            // Czech cannot lower-case a title into a sentence the way English
            // can – "Nejlépe hodnocené filmy" would need its own case – so the
            // section is named as it is headed.
            title={t(
              `Could not load ${title.toLowerCase()}`,
              `Sekci „${title}“ se nepodařilo načíst`,
            )}
            description={t(
              "TMDB did not answer. Check your connection and try again. The other listings are still available.",
              "TMDB neodpovídá. Zkontrolujte připojení a zkuste to znovu. Ostatní přehledy fungují dál.",
            )}
            onRetry={reload}
            compact
          />
        </div>
      </section>
    );
  }

  // The listing below keeps its pages in state seeded from `data`, so the
  // visitor's own page one has to remount it rather than reach it as a prop.
  return (
    <Fragment key={isPlaceholder ? "snapshot" : "loaded"}>
      {children(data, {
        isSnapshot: isPlaceholder,
        refreshFailed: refreshError != null,
        retry: reload,
        isRetrying,
      })}
    </Fragment>
  );
}

/**
 * A paginated listing's "Load More", aware of the snapshot it may be showing.
 *
 * While the page is the build's snapshot the button is there but disabled –
 * in the same place, so nothing below moves when it comes alive – because the
 * page it would add belongs to a different listing (see `SnapshotState`). If
 * the visitor's own page one failed and the snapshot is staying, the slot
 * offers a retry of that load instead: once it answers, the listing remounts
 * from it and "Load More" works as usual.
 */
export function SnapshotAwareLoadMore({
  snapshot,
  onLoadMore,
  children,
}: {
  snapshot?: SnapshotState;
  onLoadMore: () => Promise<void>;
  children: ReactNode;
}) {
  const t = useT();

  if (snapshot?.refreshFailed) {
    return (
      <SnapshotRefreshNotice
        className="mx-auto mb-12 mt-10 w-fit"
        message={t(
          "Showing a saved list – the one for your region could not be loaded.",
          "Zobrazujeme uložený výběr – ten pro váš region se nepodařilo načíst.",
        )}
        onRetry={snapshot.retry}
        isRetrying={snapshot.isRetrying}
      />
    );
  }

  return (
    <LoadMoreButton onLoadMore={onLoadMore} disabled={snapshot?.isSnapshot ?? false}>
      {children}
    </LoadMoreButton>
  );
}
