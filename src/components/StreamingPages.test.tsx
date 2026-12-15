// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/locale";
import type { PlatformArrival, PlatformNews } from "@/lib/platform-news";

const news = vi.hoisted(() => ({ current: null as PlatformNews | null }));

vi.mock("@/lib/platform-news-server", () => ({ platformNews: () => news.current }));
vi.mock("@/lib/build-time-tmdb", () => ({
  getGenreSnapshot: async () => null,
  getMoodSnapshot: async () => null,
  getPlatformHubSnapshot: async () => null,
}));
vi.mock("@/components/MediaSection", () => ({
  MediaSection: ({ title, items }: { title: string; items: unknown[] }) => (
    <section data-testid="media-section" data-title={title} data-count={items.length} />
  ),
}));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a"> & { prefetch?: boolean }) => {
    const attrs = { ...props };
    delete attrs.prefetch;
    return <a {...attrs} />;
  },
}));

const { StreamingHubPage, StreamingIndexPage, StreamingNewsPage, streamingNewsMetadata } = await import(
  "./StreamingPages"
);

function arrival(id: number, day: string): PlatformArrival {
  return {
    id,
    day,
    title: `Title ${id}`,
    overview: "",
    poster_path: null,
    backdrop_path: null,
    release_date: "",
    vote_average: 0,
    vote_count: 0,
    genre_ids: [],
    media_type: "movie",
  };
}

/** A service tracked all year, read on `updated`, with `count` arrivals. */
function tracked(count: number, updated = "2026-12-15"): PlatformNews {
  return {
    updated,
    region: "US",
    since: "2026-01-01",
    items: Array.from({ length: count }, (_, i) => arrival(i + 1, updated)),
  };
}

beforeEach(() => {
  news.current = null;
});

afterEach(cleanup);

function show(node: React.ReactNode, locale: Locale = "en") {
  render(<LocaleProvider locale={locale}>{node}</LocaleProvider>);
}

describe("a service's \"new on\" page", () => {
  it("is titled with the months its thirty days fall in, in the title, the card and the page alike", () => {
    news.current = tracked(12);
    const metadata = streamingNewsMetadata("netflix");
    expect(metadata.title).toBe("New on Netflix – November–December 2026");
    expect(metadata.openGraph?.title).toBe("New on Netflix – November–December 2026");

    show(<StreamingNewsPage platformSlug="netflix" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("New on Netflix");
    expect(screen.getByText("November–December 2026")).toBeTruthy();
  });

  it("names one month where the thirty days are all in it, and both years across New Year", () => {
    news.current = tracked(12, "2026-12-31");
    expect(streamingNewsMetadata("netflix").title).toBe("New on Netflix – December 2026");
    news.current = tracked(12, "2027-01-02");
    expect(streamingNewsMetadata("netflix", "cs").title).toBe("Novinky na Netflixu – prosinec 2026 – leden 2027");
  });

  it("says every arrival of the thirty days while the list holds them all", () => {
    news.current = tracked(99);
    expect(streamingNewsMetadata("netflix").description).toMatch(
      /^Every film and series Netflix added in the US over the last 30 days/,
    );
    show(<StreamingNewsPage platformSlug="netflix" />);
    expect(screen.getByText(/^Films and series Netflix added in the US over the last 30 days, newest first\./)).toBeTruthy();
  });

  it("says the latest hundred once the list stops there, in either language", () => {
    news.current = tracked(100);
    expect(streamingNewsMetadata("prime-video").description).toMatch(
      /^The latest 100 films and series Amazon Prime Video added in the US, newest first/,
    );
    expect(streamingNewsMetadata("prime-video", "cs").description).toMatch(
      /^Posledních 100 filmů a seriálů, které na Amazon Prime Video v Česku přibyly, od nejnovějších/,
    );
    show(<StreamingNewsPage platformSlug="prime-video" locale="cs" />, "cs");
    expect(screen.getByText(/^Posledních 100 filmů a seriálů, které na Amazon Prime Video v Česku přibyly/)).toBeTruthy();
    expect(screen.queryByText(/za posledních 30 dní/)).toBeNull();
  });
});

describe("a service's hub and the services' index", () => {
  it("link to the whole list by its count while it holds every arrival", async () => {
    news.current = tracked(40);
    show(await StreamingHubPage({ platformSlug: "netflix" }));
    expect(screen.getByRole("link", { name: "All 40 from the last 30 days" })).toBeTruthy();
    cleanup();
    show(<StreamingIndexPage />);
    expect(screen.getAllByRole("link", { name: "40 new titles in 30 days" })).not.toHaveLength(0);
  });

  it("link to the latest hundred once the list stops there", async () => {
    news.current = tracked(100);
    show(await StreamingHubPage({ platformSlug: "netflix", locale: "cs" }), "cs");
    expect(screen.getByRole("link", { name: "Posledních 100" })).toBeTruthy();
    expect(screen.queryByText(/Všech 100/)).toBeNull();
    cleanup();
    show(<StreamingIndexPage />);
    expect(screen.getAllByRole("link", { name: "The latest 100 new titles" })).not.toHaveLength(0);
    expect(screen.queryByText(/100 new titles in 30 days/)).toBeNull();
  });
});
