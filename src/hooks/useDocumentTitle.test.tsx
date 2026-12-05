// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, renderHook } from "@testing-library/react";
import { useDocumentTitle } from "./useDocumentTitle";

/**
 * The tab's title on a site where `export const metadata` reaches none of the
 * pages that need it. Every title, person and collection page is client-rendered
 * over a shared shell, so this hook is the only thing standing between a browser
 * tab and the root layout's generic default.
 */

afterEach(() => {
  cleanup();
  document.title = "";
});

describe("useDocumentTitle", () => {
  it("appends the site suffix", () => {
    renderHook(() => useDocumentTitle("Fight Club (1999)"));

    expect(document.title).toBe("Fight Club (1999) | WatchList");
  });

  // The same rule as the build's metadata, or the tab and the crawled HTML
  // would disagree about the title of every long-named film.
  it("leaves the suffix off a title it would make too long", () => {
    renderHook(() =>
      useDocumentTitle("The Hunger Games: Mockingjay - Part 1 (2014) – Where to Watch"),
    );

    expect(document.title).toBe(
      "The Hunger Games: Mockingjay - Part 1 (2014) – Where to Watch",
    );
  });

  // Otherwise the home page reads "WatchList | WatchList".
  it("does not append the suffix to the suffix", () => {
    renderHook(() => useDocumentTitle("WatchList"));

    expect(document.title).toBe("WatchList");
  });

  it("leaves the title alone while the page is still loading", () => {
    document.title = "WatchList – Free Movie & TV Show Watchlist Tracker";

    renderHook(() => useDocumentTitle(null));

    expect(document.title).toBe(
      "WatchList – Free Movie & TV Show Watchlist Tracker",
    );
  });

  it("follows the title as the page resolves", () => {
    const { rerender } = renderHook(
      ({ title }: { title: string | null }) => useDocumentTitle(title),
      { initialProps: { title: "Fight Club (1999)" as string | null } },
    );

    rerender({ title: "Inception (2010)" });

    expect(document.title).toBe("Inception (2010) | WatchList");
  });

  /**
   * The restore matters because of how these pages are addressed. Navigating
   * from `/movie?id=550` to `/about` unmounts this hook and mounts nothing in
   * its place – without the cleanup, the new page would keep the old film's
   * name in the tab.
   */
  it("puts back the previous title on unmount", () => {
    document.title = "WatchList";

    const { unmount } = renderHook(() => useDocumentTitle("Fight Club (1999)"));
    expect(document.title).toBe("Fight Club (1999) | WatchList");

    unmount();
    expect(document.title).toBe("WatchList");
  });

  it("keeps the next route's React metadata when the old page unmounts", () => {
    function MovieTitle() {
      useDocumentTitle("Fight Club (1999)");
      return null;
    }

    function Page({ movie }: { movie: boolean }) {
      return (
        <>
          <title>{movie ? "Movie Details | WatchList" : "About | WatchList"}</title>
          {movie && <MovieTitle />}
        </>
      );
    }

    const { rerender } = render(<Page movie />);
    expect(document.title).toBe("Fight Club (1999) | WatchList");

    rerender(<Page movie={false} />);
    expect(document.title).toBe("About | WatchList");
  });

  it("leaves a title set by another owner intact on unmount", () => {
    document.title = "Movie Details | WatchList";
    const { unmount } = renderHook(() => useDocumentTitle("Fight Club (1999)"));

    document.title = "Search | WatchList";
    unmount();

    expect(document.title).toBe("Search | WatchList");
  });
});
