// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WatchedProvider } from "@/contexts/WatchedContext";
import { WatchlistProvider } from "@/contexts/WatchlistContext";
import { withProfileStorage } from "@/lib/profile-storage";
import { ACTIVE_PROFILE_STORAGE_KEY, DEFAULT_PROFILE_ID, createProfile, switchProfile } from "@/lib/profiles";
import { getRatingsSnapshot, RATINGS_STORAGE_KEY } from "@/lib/ratings";
import { getWatched } from "@/lib/watched";
import { rateTitleAndMarkWatched } from "@/lib/watched-actions";
import { getWatchlist } from "@/lib/watchlist";
import { starterMediaItem, type QuickRateTitle } from "@/lib/quick-rate";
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

  it("keeps the progress and Back across a reload", async () => {
    renderCards();
    await press(/Liked it/);
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    cleanup();

    renderCards();
    await waitFor(() => expect(answered()).toBe("1"));
    await press(/Back/);
    await waitFor(() => expect(shown()).toBe("Inception"));
    expect(getRatingsSnapshot()["movie-27205"]).toBeUndefined();
    expect(answered()).toBe("0");
  });

  it("leaves a score changed since alone, and only forgets the answer", async () => {
    renderCards();
    await press(/Loved it/);
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    // Rated again on the title's own page: the visitor's newer word.
    await act(async () => {
      await rateTitleAndMarkWatched(DEFAULT_PROFILE_ID, starterMediaItem(POOL[0]), 6);
    });

    await press(/Back/);
    await waitFor(() => expect(answered()).toBe("0"));
    expect(getRatingsSnapshot()["movie-27205"]?.rating).toBe(6);
    expect(getWatched().map((item) => item.id)).toEqual([27205]);
    expect(shown()).toBe("Breaking Bad");
  });

  it("never takes back another profile's score after a switch in another tab", async () => {
    renderCards();
    await press(/Loved it/);
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));

    // Another tab switches to a profile that rated Inception long ago.
    const other = (await createProfile("Jana"))!;
    await act(async () => {
      await switchProfile(other.id);
      await rateTitleAndMarkWatched(other.id, starterMediaItem(POOL[0]), 7);
      window.dispatchEvent(new StorageEvent("storage", { key: ACTIVE_PROFILE_STORAGE_KEY }));
    });

    await waitFor(() => expect(answered()).toBe("0"));
    expect((screen.getByRole("button", { name: /Back/ }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    });
    expect(withProfileStorage(other.id, () => getRatingsSnapshot())["movie-27205"]?.rating).toBe(7);
    expect(withProfileStorage(other.id, () => getWatched()).map((item) => item.id)).toEqual([27205]);
    expect(withProfileStorage(DEFAULT_PROFILE_ID, () => getRatingsSnapshot())["movie-27205"]?.rating).toBe(10);
  });

  describe("presses that come before React has re-rendered", () => {
    // React's own scheduling, as in a browser: a key can be handled after an
    // answer is written but before the render that shows it.
    const flushMicrotasks = async () => {
      for (let i = 0; i < 300; i++) await Promise.resolve();
    };
    const unacted = async (run: () => Promise<void>) => {
      const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
      env.IS_REACT_ACT_ENVIRONMENT = false;
      try {
        await run();
        await new Promise((resolve) => setTimeout(resolve, 50));
      } finally {
        env.IS_REACT_ACT_ENVIRONMENT = true;
      }
      await act(async () => {});
    };

    it("take back one answer per press, each with its own score", async () => {
      renderCards();
      await press(/Loved it/);
      await press(/Liked it/);
      await waitFor(() => expect(shown()).toBe("Film 1"));

      await unacted(async () => {
        fireEvent.keyDown(document.body, { key: "ArrowLeft" });
        await flushMicrotasks();
        fireEvent.keyDown(document.body, { key: "ArrowLeft" });
        await flushMicrotasks();
      });

      expect(getRatingsSnapshot()).toEqual({});
      expect(getWatched()).toEqual([]);
      expect(answered()).toBe("0");
      expect(shown()).toBe("Inception");
    });

    it("take back the score just given, not the one before it", async () => {
      renderCards();
      await press(/Loved it/);
      await waitFor(() => expect(shown()).toBe("Breaking Bad"));

      await unacted(async () => {
        fireEvent.keyDown(document.body, { key: "3" });
        await flushMicrotasks();
        fireEvent.keyDown(document.body, { key: "ArrowLeft" });
        await flushMicrotasks();
      });

      expect(Object.keys(getRatingsSnapshot())).toEqual(["movie-27205"]);
      expect(answered()).toBe("1");
      expect(shown()).toBe("Breaking Bad");
    });
  });

  it("ignores a held key, and keys while something else has focus", async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <WatchlistProvider>
          <WatchedProvider>
            <QuickRate pool={POOL} />
          </WatchedProvider>
        </WatchlistProvider>
      </>,
    );
    await waitFor(() => expect((screen.getByRole("button", { name: /Liked it/ }) as HTMLButtonElement).disabled).toBe(false));

    let notPrevented = true;
    await act(async () => {
      notPrevented = fireEvent.keyDown(document.body, { key: "3", repeat: true });
    });
    expect(notPrevented).toBe(true);
    expect(getRatingsSnapshot()).toEqual({});

    // A carousel, a menu or a link has the keyboard: ← and → are its own.
    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    elsewhere.focus();
    await act(async () => {
      notPrevented = fireEvent.keyDown(elsewhere, { key: "ArrowRight" });
    });
    expect(notPrevented).toBe(true);
    expect(shown()).toBe("Inception");
  });

  it("puts focus on the same answer on the next card", async () => {
    renderCards();
    await waitFor(() => expect((screen.getByRole("button", { name: /Liked it/ }) as HTMLButtonElement).disabled).toBe(false));
    const liked = screen.getByRole("button", { name: /Liked it/ });
    liked.focus();
    await act(async () => {
      fireEvent.click(liked);
    });
    await waitFor(() => expect(shown()).toBe("Breaking Bad"));
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Liked it/));
    expect(document.activeElement).not.toBe(liked);

    // A key pressed on the page moves focus into the card it brings.
    (document.activeElement as HTMLElement).blur();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });
    });
    expect(shown()).toBe("Film 1");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2 })));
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
