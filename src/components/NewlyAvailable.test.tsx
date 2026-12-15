// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NewlyAvailable } from "./NewlyAvailable";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/locale";
import type { WatchlistItem } from "@/lib/watchlist";

const state = vi.hoisted(() => ({
  watchlist: [] as WatchlistItem[],
  watched: new Set<string>(),
  region: "CZ",
  selectedProviderIds: [] as number[],
}));

vi.mock("@/contexts/WatchlistContext", () => ({
  useWatchlist: () => ({ watchlist: state.watchlist, isLoading: false }),
}));
vi.mock("@/contexts/WatchedContext", () => ({
  useWatched: () => ({ isWatched: (id: number, type: string) => state.watched.has(`${type}-${id}`) }),
}));
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ region: state.region, selectedProviderIds: state.selectedProviderIds }),
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a"> & { prefetch?: boolean }) => {
    const attrs = { ...props };
    delete attrs.prefetch;
    return <a {...attrs} />;
  },
}));

const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

function saved(id: number, title: string): WatchlistItem {
  return {
    id,
    title,
    mediaType: "movie",
    posterPath: null,
    voteAverage: 7,
    releaseDate: "2020-01-01",
    addedAt: "2026-11-01T00:00:00.000Z",
  };
}

function serve(region: string, services: Record<string, { movie: [number, number][]; tv: [number, number][] }>) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ v: 1, region, updated: "2026-12-20", services })),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function show(locale: Locale = "cs") {
  await act(async () => {
    render(
      <LocaleProvider locale={locale}>
        <NewlyAvailable />
      </LocaleProvider>,
    );
  });
}

beforeEach(() => {
  state.watchlist = [saved(1, "Počátek"), saved(2, "Duna"), saved(3, "Nic nového")];
  state.watched = new Set();
  state.region = "CZ";
  state.selectedProviderIds = [];
  // The day the served file was built: the thirty days count back from today.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("NewlyAvailable", () => {
  it("lists saved titles a service added, with where and since when", async () => {
    serve("CZ", {
      netflix: { movie: [[1, day("2026-12-19")]], tv: [] },
      oneplay: { movie: [[2, day("2026-12-15")]], tv: [] },
    });
    await show();

    expect(screen.getByRole("heading", { name: "Nově ke streamování z vašeho seznamu" })).toBeTruthy();
    expect(
      screen.getByText(/Za posledních 30 dní přibyly na streamovací služby 2 tituly z vašeho seznamu\./),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: /Počátek/ }).textContent).toContain("Netflix · 19. 12.");
    expect(screen.getByRole("link", { name: /Duna/ }).textContent).toContain("Oneplay · 15. 12.");
    expect(screen.queryByText("Nic nového")).toBeNull();
  });

  it("agrees the verb with one title, and says 'your services' when some are chosen", async () => {
    state.selectedProviderIds = [8];
    serve("CZ", {
      netflix: { movie: [[1, day("2026-12-19")]], tv: [] },
      oneplay: { movie: [[2, day("2026-12-15")]], tv: [] },
    });
    await show();

    expect(screen.getByText(/přibyl na vaše služby 1 titul z vašeho seznamu\./)).toBeTruthy();
    expect(screen.queryByText("Duna")).toBeNull();
  });

  it("speaks English on an English page", async () => {
    state.region = "US";
    serve("US", { hulu: { movie: [[1, day("2026-12-19")]], tv: [] } });
    await show("en");

    expect(screen.getByRole("heading", { name: "Newly streaming from your watchlist" })).toBeTruthy();
    expect(screen.getByText(/1 title on your list came to a streaming service in the last 30 days\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Počátek/ }).textContent).toContain("Hulu · Dec 19");
  });

  it("says nothing from a file the deploys left behind a month ago", async () => {
    vi.setSystemTime(new Date("2027-01-25T09:00:00Z"));
    serve("CZ", { netflix: { movie: [[1, day("2026-12-19")]], tv: [] } });
    await show();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("renders nothing when nothing on the list is new", async () => {
    serve("CZ", { netflix: { movie: [[99, day("2026-12-19")]], tv: [] } });
    await show();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("asks nothing for a region the build does not track", async () => {
    state.region = "DE";
    const fetchMock = serve("DE", {});
    await show();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("goes away for the visit when dismissed", async () => {
    serve("CZ", { netflix: { movie: [[1, day("2026-12-19")]], tv: [] } });
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Zavřít" }));
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
