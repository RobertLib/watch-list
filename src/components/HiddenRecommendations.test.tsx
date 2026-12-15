// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getNotInterestedSnapshot, saveNotInterested } from "@/lib/not-interested";
import { createProfileLockManager } from "@/test/profile-locks";
import { HiddenRecommendations } from "./HiddenRecommendations";

vi.mock("next/image", () => ({
  default: ({ src }: { src: string }) => <span data-poster-src={src} />,
}));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a"> & { prefetch?: boolean }) => {
    const attrs = { ...props };
    delete attrs.prefetch;
    return <a {...attrs} />;
  },
}));

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("navigator", { locks: createProfileLockManager() });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HiddenRecommendations", () => {
  it("is not there while nothing is hidden", () => {
    const { container } = render(<HiddenRecommendations />);
    expect(container.innerHTML).toBe("");
  });

  it("lists what was hidden, and brings one or all of them back", async () => {
    saveNotInterested([
      { id: 693134, mediaType: "movie", title: "Dune: Part Two", posterPath: "/dune.jpg", hiddenAt: "" },
      { id: 1396, mediaType: "tv", title: "Breaking Bad", posterPath: null, hiddenAt: "" },
      { id: 27205, mediaType: "movie", title: "Inception", posterPath: null, hiddenAt: "" },
    ]);
    render(<HiddenRecommendations />);

    expect(screen.getByRole("heading", { name: "Hidden recommendations" })).toBeTruthy();
    expect(screen.getByText("3 titles")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Dune: Part Two/ }).getAttribute("href"))
      .toContain("dune-part-two-693134");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Bring back: Breaking Bad" }));
    });
    expect(getNotInterestedSnapshot().map((entry) => entry.id)).toEqual([693134, 27205]);
    expect(screen.queryByText("Breaking Bad")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Bring all back" }));
    });
    expect(getNotInterestedSnapshot()).toEqual([]);
    expect(screen.queryByRole("heading", { name: "Hidden recommendations" })).toBeNull();
  });
});
