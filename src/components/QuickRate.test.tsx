// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WatchedProvider } from "@/contexts/WatchedContext";
import { WatchlistProvider } from "@/contexts/WatchlistContext";
import { getRatingsSnapshot, RATINGS_STORAGE_KEY } from "@/lib/ratings";
import { getWatched } from "@/lib/watched";
import { getWatchlist } from "@/lib/watchlist";
import type { QuickRateTitle } from "@/lib/quick-rate";
import { createProfileLockManager } from "@/test/profile-locks";

vi.mock("./Toast", () => ({ toast: { showToast: vi.fn() } }));
vi.mock("./RecommendedForYou", () => ({ RecommendedForYou: () => <p>Your picks</p> }));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span data-alt={alt} /> }));

const { QuickRate } = await import("./QuickRate");
const { QuickRateInvite } = await import("./QuickRateInvite");

const card = (id: number, title: string, mediaType: "movie" | "tv" = "movie"): QuickRateTitle => ({
  id,
  mediaType,
  title,
  originalTitle: title,
  releaseDate: "2010-07-15",
  posterPath: `/${id}.jpg`,
  voteAverage: 8,
  genreIds: [],
});

const POOL = [
  card(27205, "Inception"),
  card(1396, "Breaking Bad", "tv"),
  ...Array.from({ length: 12 }, (_, i) => card(100 + i, `Film ${i + 1}`)),
];

function renderCards(pool = POOL) {
  return render(
    <WatchlistProvider>
      <WatchedProvider>
        <QuickRate pool={pool} />
      </WatchedProvider>
    </WatchlistProvider>,
  );
}

const shown = () => screen.getByRole("heading", { level: 2 }).textContent;
const answered = () => screen.getByRole("progressbar").getAttribute("aria-valuenow");

async function press(name: string | RegExp) {
  await waitFor(() => expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(false));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

beforeEach(() => {
  vi.stubGlobal("navigator", { locks: createProfileLockManager() });
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("QuickRate", () => {
  it("saves a score the way a title page does: rated and watched", async () => {
    renderCards();
    expect(shown()).toBe("Inception");
    await press(/Loved it/);

    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    expect(getRatingsSnapshot()["movie-27205"]?.rating).toBe(10);
    expect(getWatched().map((item) => item.id)).toEqual([27205]);
    expect(answered()).toBe("1");
  });

  it("never deals a title already rated or on a list", async () => {
    window.localStorage.setItem(
      RATINGS_STORAGE_KEY,
      JSON.stringify({ "movie-27205": { rating: 7, ratedAt: "2026-01-01T00:00:00.000Z" } }),
    );
    renderCards();
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
  });

  it("puts a title on the watchlist, and takes it off again on Back", async () => {
    renderCards();
    await press(/Want to watch/);
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    expect(getWatchlist().map((item) => item.id)).toEqual([27205]);

    await press(/Back/);
    await waitFor(() => expect(shown()).toBe("Inception"));
    expect(getWatchlist()).toEqual([]);
    expect(answered()).toBe("0");
  });

  it("takes a score back: unrated and off the watched list", async () => {
    renderCards();
    await press(/Liked it/);
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    await press(/Back/);
    await waitFor(() => expect(shown()).toBe("Inception"));
    expect(getRatingsSnapshot()["movie-27205"]).toBeUndefined();
    expect(getWatched()).toEqual([]);
  });

  it("skips a title for the session, without counting it", async () => {
    renderCards();
    await press(/Haven't seen it/);
    expect(shown()).toBe("Breaking Bad");
    expect(answered()).toBe("0");
    cleanup();
    renderCards();
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
  });

  it("answers to the number keys and the arrows", async () => {
    renderCards();
    await waitFor(() => expect((screen.getByRole("button", { name: /Liked it/ }) as HTMLButtonElement).disabled).toBe(false));
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "3" });
    });
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    expect(getRatingsSnapshot()["movie-27205"]?.rating).toBe(8);
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });
    });
    expect(shown()).toBe("Film 1");
  });

  it("shows the picks once there are ten answers", async () => {
    renderCards();
    for (let i = 0; i < 9; i++) await press(/It was OK/);
    expect(screen.queryByText("Your picks")).toBeNull();
    await press(/Want to watch/);
    await waitFor(() => expect(screen.getByText("Your picks")).toBeTruthy());
    expect(screen.getByText(/Done/)).toBeTruthy();
  });

  it("says when the cards have run out", async () => {
    renderCards([card(27205, "Inception")]);
    await press(/Haven't seen it/);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("That was every card");
  });
});

describe("QuickRateInvite", () => {
  const renderInvite = () =>
    render(
      <WatchlistProvider>
        <WatchedProvider>
          <QuickRateInvite />
        </WatchedProvider>
      </WatchlistProvider>,
    );

  it("invites a visitor with nothing to recommend from", async () => {
    renderInvite();
    const link = await screen.findByRole("link", { name: /Rate a few/ });
    expect(link.getAttribute("href")).toBe("/rate");
  });

  it("is gone once there is a score to go on", async () => {
    window.localStorage.setItem(
      RATINGS_STORAGE_KEY,
      JSON.stringify({ "movie-27205": { rating: 7, ratedAt: "2026-01-01T00:00:00.000Z" } }),
    );
    renderInvite();
    await act(async () => {});
    expect(screen.queryByRole("link", { name: /Rate a few/ })).toBeNull();
  });
});
