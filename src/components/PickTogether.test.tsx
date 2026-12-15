// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PickCard } from "@/lib/pick-together";
import type { SharedListRef } from "@/lib/shared-list";
import type { MediaItem } from "@/types/tmdb";

let query = "";
const shared = vi.hoisted(() => ({ text: vi.fn() }));
// What TMDB answers: the titles it no longer has (a 404, gone for good) and
// the ones it fails to answer this time.
const tmdb = vi.hoisted(() => ({ gone: new Set<number>(), failing: new Set<number>(), asked: [] as number[][] }));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query) }));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span data-alt={alt} /> }));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a"> & { prefetch?: boolean }) => {
    const attrs = { ...props };
    delete attrs.prefetch;
    return <a {...attrs} />;
  },
}));
vi.mock("./Toast", () => ({ toast: { showToast: vi.fn() } }));
vi.mock("@/lib/share-text", () => ({ shareText: shared.text }));
vi.mock("@/lib/shared-list-data", () => ({
  getSharedListResolution: async (refs: SharedListRef[]) => {
    tmdb.asked.push(refs.map((ref) => ref.id));
    return {
      items: refs
        .filter((ref) => !tmdb.gone.has(ref.id) && !tmdb.failing.has(ref.id))
        .map((ref) => ({ id: ref.id, title: `Title ${ref.id}`, media_type: ref.mediaType, overview: "", poster_path: null })),
      failedRefs: refs.filter((ref) => tmdb.failing.has(ref.id)),
    };
  },
}));
vi.mock("@/components/MediaGrid", () => ({
  MediaGrid: ({ items }: { items: MediaItem[] }) => (
    <ul>{items.map((item) => <li key={item.id}>{item.title}</li>)}</ul>
  ),
}));

const { PickTogether } = await import("./PickTogether");

const card = (id: number, mediaType: "movie" | "tv" = "movie"): PickCard => ({
  id,
  mediaType,
  title: `Title ${id}`,
  releaseDate: "2024-03-01",
  posterPath: null,
  voteAverage: 7.5,
  overview: `About ${id}`,
});
const DECKS = { movie: [1, 2, 3, 4].map((id) => card(id)), tv: [card(10, "tv"), card(11, "tv")] };

const shown = () => screen.getByRole("heading", { level: 2 }).textContent;
const keyDown = (key: string) => act(() => void fireEvent.keyDown(document.body, { key }));

beforeEach(() => {
  query = "";
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/pick");
  // The third card has left TMDB since the links were made.
  tmdb.gone = new Set([3]);
  tmdb.failing = new Set();
  tmdb.asked = [];
  shared.text.mockResolvedValue("copied");
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PickTogether", () => {
  it("deals a deck, takes the answers, and makes the link with them", async () => {
    render(<PickTogether decks={DECKS} />);
    fireEvent.click(screen.getByRole("button", { name: /Movies/ }));
    expect(shown()).toBe("Title 1");

    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    keyDown("ArrowLeft");
    expect(shown()).toBe("Title 3");
    // Back, and the answer is asked again.
    keyDown("Backspace");
    expect(shown()).toBe("Title 2");
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    keyDown("ArrowRight");
    keyDown("ArrowRight");

    expect(screen.getByRole("heading", { name: "Now send the link" })).toBeTruthy();
    expect(screen.getByText(/You want to watch 3 of the 4/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Sign it/), { target: { value: "Petr" } });
    const url = (screen.getByLabelText(/copy it yourself/) as HTMLInputElement).value;
    expect(url).toMatch(/\/pick\?deck=m1\.m2\.m3\.m4&a=1011&an=Petr$/);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Send the link/ }));
    });
    expect(shared.text).toHaveBeenCalledWith(expect.stringContaining(url));
    expect(window.localStorage.getItem("pick-name")).toBe("Petr");
  });

  it("lets the second person answer the same deck, then shows what both said yes to", async () => {
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr";
    render(<PickTogether decks={DECKS} />);
    expect(screen.getByText("An invitation from Petr")).toBeTruthy();
    await waitFor(() => expect(shown()).toBe("Title 1"));

    // Title 3 could not be loaded: it is skipped, and counts as a no. The
    // buttons, not the keys: a card can be on screen a moment before its key
    // listener is, and a key pressed in that moment would be lost (CI, once).
    for (let card = 0; card < 3; card++) {
      fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    }

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("You both want to watch");
    expect(screen.getByText("You agreed on 2 of 4.")).toBeTruthy();
    const section = (name: string) => screen.getByRole("heading", { name }).closest("section")!;
    expect(section("Both of you").textContent).toBe("Both of youTitle 1Title 4");
    expect(section("Only you").textContent).toBe("Only youTitle 2");
    expect(screen.queryByRole("heading", { name: "Only Petr" })).toBeNull();
    expect((screen.getByLabelText(/copy it yourself/) as HTMLInputElement).value).toMatch(
      /\/pick\?deck=m1\.m2\.m3\.m4&a=1011&an=Petr&b=1101$/,
    );
  });

  it("shows a comparison straight from its link, by the names in it", async () => {
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr&b=0100&bn=Jana";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("No match this time"));
    expect(screen.getByRole("heading", { name: "Only Petr" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Only Jana" })).toBeTruthy();
  });

  it("says a link that lost part of itself is broken", () => {
    query = "deck=m1.m2.m3.m4&a=10";
    render(<PickTogether decks={DECKS} />);
    expect(screen.getByRole("heading", { name: "This link is not complete" })).toBeTruthy();
  });

  it("keeps a round's answers through a refresh", async () => {
    render(<PickTogether decks={DECKS} />);
    fireEvent.click(screen.getByRole("button", { name: /Movies/ }));
    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    expect(shown()).toBe("Title 2");
    cleanup();

    render(<PickTogether decks={DECKS} />);
    expect(shown()).toBe("Title 2");
    expect(screen.getByText("2 / 4")).toBeTruthy();
    keyDown("Backspace");
    expect(shown()).toBe("Title 1");

    // The second person's round too, kept per invitation.
    cleanup();
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(shown()).toBe("Title 1"));
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    cleanup();
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(shown()).toBe("Title 2"));
  });

  it("puts the second answers into the address, so a refresh shows the comparison", async () => {
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(shown()).toBe("Title 1"));
    for (let card = 0; card < 3; card++) {
      fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    }
    expect(window.location.pathname).toBe("/pick");
    expect(window.location.search).toBe("?deck=m1.m2.m3.m4&a=1011&an=Petr&b=1101");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    cleanup();

    query = window.location.search.slice(1);
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("You both want to watch"));
    // Still this tab's own comparison: it offers to send it back.
    expect(screen.getByRole("heading", { name: "Send the result back" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Only you" })).toBeTruthy();
  });

  it("holds back a card that failed to load instead of counting it a no", async () => {
    tmdb.failing = new Set([2]);
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(shown()).toBe("Title 1"));
    expect(screen.getByText("1 card could not be loaded yet – they come last.")).toBeTruthy();
    expect(screen.getByText("1 / 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    // Every card that loaded is answered, and the round waits for the rest.
    expect(screen.getByRole("heading", { name: "Nearly done" })).toBeTruthy();
    expect(window.location.search).not.toContain("b=");

    tmdb.failing = new Set();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(tmdb.asked.at(-1)).toEqual([2]);
    await waitFor(() => expect(shown()).toBe("Title 2"));
    fireEvent.click(screen.getByRole("button", { name: "No" }));

    expect(screen.getByText("You agreed on 2 of 4.")).toBeTruthy();
    expect(window.location.search).toContain("b=1001");
  });

  it("finishes without the missing cards only when asked to, and says they count as a no", async () => {
    tmdb.failing = new Set([2]);
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(shown()).toBe("Title 1"));
    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    fireEvent.click(screen.getByRole("button", { name: /Want to watch/ }));
    expect(screen.getByText(/then they count as a no/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See the result without them" }));
    expect(window.location.search).toContain("b=1001");
  });

  it("counts the matches it lists, and says which could not be loaded", async () => {
    tmdb.failing = new Set([4]);
    query = "deck=m1.m2.m3.m4&a=1011&an=Petr&b=1001&bn=Jana";
    render(<PickTogether decks={DECKS} />);
    await waitFor(() => expect(screen.getByText("You agreed on 2 of 4.")).toBeTruthy());
    expect(screen.getByText("1 title you both want could not be loaded.")).toBeTruthy();
    const both = () => screen.getByRole("heading", { name: "Both of you" }).closest("section")!.textContent;
    expect(both()).toBe("Both of youTitle 1");

    tmdb.failing = new Set();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    await waitFor(() => expect(both()).toBe("Both of youTitle 1Title 4"));
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
  });

  it("ignores a held key, and keys while something else has focus", () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <PickTogether decks={DECKS} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Movies/ }));

    let notPrevented = true;
    act(() => {
      notPrevented = fireEvent.keyDown(document.body, { key: "ArrowRight", repeat: true });
    });
    expect(notPrevented).toBe(true);
    expect(shown()).toBe("Title 1");

    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    elsewhere.focus();
    act(() => {
      notPrevented = fireEvent.keyDown(elsewhere, { key: "ArrowLeft" });
    });
    expect(notPrevented).toBe(true);
    expect(shown()).toBe("Title 1");
  });

  it("moves focus to the same answer on the next card, and announces that card", () => {
    render(<PickTogether decks={DECKS} />);
    fireEvent.click(screen.getByRole("button", { name: /Movies/ }));
    // The first card takes the place – and the focus – of the deck's button.
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2 }));
    const yes = screen.getByRole("button", { name: /Want to watch/ });
    yes.focus();
    fireEvent.click(yes);

    expect(shown()).toBe("Title 2");
    expect(document.activeElement).not.toBe(yes);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Want to watch/ }));
    expect(screen.getByText("Title 2, card 2 of 4")).toBeTruthy();

    // The last answer hands the focus to what replaces the cards.
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Now send the link" }));
  });
});
