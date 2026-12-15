// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PickCard } from "@/lib/pick-together";
import type { SharedListRef } from "@/lib/shared-list";
import type { MediaItem } from "@/types/tmdb";

let query = "";
const shared = vi.hoisted(() => ({ text: vi.fn() }));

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
  getSharedListResolution: async (refs: SharedListRef[]) => ({
    // The third card has left TMDB since the link was made.
    items: refs
      .filter((ref) => ref.id !== 3)
      .map((ref) => ({ id: ref.id, title: `Title ${ref.id}`, media_type: ref.mediaType, overview: "", poster_path: null })),
    failedRefs: [],
  }),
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
});
