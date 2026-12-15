// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getTitleJournalSnapshot } from "@/lib/title-journal";
import { createProfileLockManager } from "@/test/profile-locks";
import type { WatchedItem } from "@/lib/watched";
import { TitleJournal } from "./TitleJournal";
import { JournalLine } from "./JournalLine";

const lists = vi.hoisted(() => ({ watched: [] as WatchedItem[] }));
vi.mock("@/contexts/WatchedContext", () => ({ useWatched: () => ({ watched: lists.watched }) }));
vi.mock("./Toast", () => ({ toast: { showToast: vi.fn() } }));

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date(2026, 11, 15, 12));
  window.localStorage.clear();
  lists.watched = [];
  vi.stubGlobal("navigator", { locks: createProfileLockManager() });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TitleJournal", () => {
  it("saves a note after a pause in typing, and who recommended it on Enter", async () => {
    render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    const note = screen.getByLabelText("Note");

    fireEvent.focus(note);
    fireEvent.change(note, { target: { value: "The twist!" } });
    expect(getTitleJournalSnapshot()).toEqual({});
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(getTitleJournalSnapshot()["movie-550"].note).toBe("The twist!");
    expect(screen.getByText("Saved")).toBeTruthy();

    const by = screen.getByLabelText("Recommended by");
    fireEvent.focus(by);
    fireEvent.change(by, { target: { value: "Jana" } });
    fireEvent.keyDown(by, { key: "Enter" });
    fireEvent.blur(by);
    await flush();
    expect(getTitleJournalSnapshot()["movie-550"]).toMatchObject({ note: "The twist!", recommendedBy: "Jana" });
  });

  it("still saves a note typed just before the page moves on", async () => {
    const view = render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    const note = screen.getByLabelText("Note");
    fireEvent.focus(note);
    fireEvent.change(note, { target: { value: "Half a thought" } });
    view.unmount();
    await flush();

    expect(getTitleJournalSnapshot()["movie-550"].note).toBe("Half a thought");
  });

  // Closing or reloading the tab unmounts nothing and leaves no field, so
  // neither of the saves above ran: the last words before it were lost.
  it("saves a note typed just before the tab goes hidden, without waiting for the pause", async () => {
    render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    const note = screen.getByLabelText("Note");
    fireEvent.focus(note);
    fireEvent.change(note, { target: { value: "Before the tab closed" } });

    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    try {
      fireEvent(document, new Event("visibilitychange"));
      await flush();
    } finally {
      visibility.mockRestore();
    }

    expect(getTitleJournalSnapshot()["movie-550"].note).toBe("Before the tab closed");
  });

  it("saves a note typed just before a reload on pagehide, and not again after the pause", async () => {
    render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    const note = screen.getByLabelText("Note");
    fireEvent.focus(note);
    fireEvent.change(note, { target: { value: "Before the reload" } });

    fireEvent(window, new Event("pagehide"));
    await flush();
    expect(getTitleJournalSnapshot()["movie-550"].note).toBe("Before the reload");

    // The pause's own save was cancelled with it, and a page shown again
    // with nothing new typed has nothing to save.
    const updatedAt = getTitleJournalSnapshot()["movie-550"].updatedAt;
    vi.setSystemTime(new Date(2026, 11, 15, 13));
    fireEvent(window, new Event("pagehide"));
    await act(async () => { await vi.advanceTimersByTimeAsync(800); });
    expect(getTitleJournalSnapshot()["movie-550"].updatedAt).toBe(updatedAt);
  });

  it("counts viewings only for a title that is watched, and adds and removes them", async () => {
    const { rerender } = render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    expect(screen.queryByRole("button", { name: "Watched again" })).toBeNull();

    lists.watched = [{
      id: 550, title: "Fight Club", mediaType: "movie", posterPath: null, voteAverage: 8.4,
      releaseDate: "1999-10-15", watchedAt: new Date(2026, 0, 3, 20).toISOString(),
    }];
    rerender(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    expect(screen.getByText("Watched once")).toBeTruthy();
    expect(screen.getByText("1/3/2026")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Day of another viewing: Fight Club"), { target: { value: "2026-12-14" } });
    fireEvent.click(screen.getByRole("button", { name: "Watched again" }));
    await flush();
    expect(getTitleJournalSnapshot()["movie-550"].rewatches).toEqual(["2026-12-14"]);
    expect(screen.getByText("Watched 2 times")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove the viewing on 12/14/2026" }));
    await flush();
    expect(getTitleJournalSnapshot()).toEqual({});
  });

  it("puts a series on hold, and offers no hold for a film", async () => {
    const { unmount } = render(<TitleJournal id={550} mediaType="movie" title="Fight Club" />);
    expect(screen.queryByLabelText(/On hold/)).toBeNull();
    unmount();

    render(<TitleJournal id={1396} mediaType="tv" title="Breaking Bad" />);
    fireEvent.click(screen.getByLabelText(/On hold/));
    await flush();
    expect(getTitleJournalSnapshot()["tv-1396"].onHold).toBe(true);
    expect((screen.getByLabelText(/On hold/) as HTMLInputElement).checked).toBe(true);
  });
});

describe("JournalLine", () => {
  const entry = { note: "", recommendedBy: "", rewatches: [] as string[], onHold: false, updatedAt: "" };

  it("is nothing for a title with no diary", () => {
    const { container } = render(<JournalLine entry={entry} showViewings />);
    expect(container.innerHTML).toBe("");
  });

  it("says who recommended it, that it has a note, and how often it was watched", () => {
    render(<JournalLine entry={{ ...entry, note: "Rewatch with Dad", recommendedBy: "Jana", rewatches: ["2026-12-01"] }} showViewings />);
    expect(screen.getByText("From Jana")).toBeTruthy();
    expect(screen.getByText("Your note: Rewatch with Dad")).toBeTruthy();
    expect(screen.getByText("Watched 2×")).toBeTruthy();
  });
});
