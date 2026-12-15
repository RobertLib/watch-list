// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AwardPageData, AwardRow, AwardTitle } from "@/lib/award-page";
import { LocaleProvider } from "@/i18n/LocaleProvider";

const snapshot = vi.hoisted(() => vi.fn());

vi.mock("@/lib/build-time-tmdb", () => ({ getAwardSnapshot: snapshot }));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span data-testid="image" data-alt={alt} />,
}));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a"> & { prefetch?: boolean }) => {
    const attrs = { ...props };
    delete attrs.prefetch;
    return <a {...attrs} />;
  },
}));
vi.mock("./WatchlistButton", () => ({
  WatchlistButton: ({ item }: { item: { title: string } }) => <button>{`Uložit ${item.title}`}</button>,
}));

const { AwardPage, awardPageMetadata } = await import("./AwardPages");

function title(id: number, name: string, overrides: Partial<AwardTitle> = {}): AwardTitle {
  return {
    id,
    mediaType: "movie",
    title: name,
    slug: `${name.toLowerCase().replace(/\s+/g, "-")}-${id}`,
    year: 2025,
    releaseDate: "2025-01-01",
    posterPath: null,
    voteAverage: 7.5,
    streaming: [],
    platforms: [],
    paid: false,
    ...overrides,
  };
}

const row = (year: number, winner: boolean, entry: AwardTitle): AwardRow => ({ year, winner, title: entry });

const battle = title(1054867, "Jedna bitva za druhou", { streaming: ["HBO Max"], platforms: ["hbo-max"] });
const anora = title(1064213, "Anora", { streaming: ["Netflix"], platforms: ["netflix"] });
const wings = title(28966, "Wings", { paid: true });
const PAGE: AwardPageData = {
  slug: "oscar-best-picture",
  winners: [row(2026, true, battle), row(2025, true, anora), row(1929, true, wings)],
  nominees: [row(2026, true, battle), row(2026, false, title(701387, "Bugonia"))],
  nomineeYear: 2026,
};

afterEach(() => {
  cleanup();
  snapshot.mockReset();
});

async function renderCs() {
  snapshot.mockResolvedValue(PAGE);
  render(<LocaleProvider locale="cs">{await AwardPage({ slug: "oscar-best-picture", locale: "cs" })}</LocaleProvider>);
}

describe("an award's page", () => {
  it("lists the latest nominees with the winner marked, then every winner", async () => {
    await renderCs();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Všechny filmy s Oscarem za nejlepší film");
    expect(screen.getByText(/Na streamovacích službách je jich teď 2 z 3\./)).toBeTruthy();

    const [nominees, winners] = screen.getAllByRole("list").filter((list) => list.tagName === "OL");
    expect(within(nominees).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Jedna bitva za druhou (2025) Vítěz",
      "Bugonia (2025)",
    ]);
    expect(within(winners).getByText("Ke streamování: Netflix")).toBeTruthy();
    expect(within(winners).getByText("Jen k půjčení nebo koupi")).toBeTruthy();
    expect(within(winners).getByRole("link", { name: "Anora" }).getAttribute("href")).toBe("/cs/movie?id=anora-1064213");
  });

  it("narrows the winners to one service and back", async () => {
    await renderCs();
    const winners = () => screen.getAllByRole("list").filter((list) => list.tagName === "OL")[1];
    const netflix = screen.getByRole("button", { name: /Netflix/ });
    fireEvent.click(netflix);
    expect(netflix.getAttribute("aria-pressed")).toBe("true");
    expect(within(winners()).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Anora (2025)"]);
    fireEvent.click(screen.getByRole("button", { name: "Vše" }));
    expect(within(winners()).getAllByRole("heading", { level: 3 })).toHaveLength(3);
  });

  it("is noindex when the build could not read the titles", async () => {
    snapshot.mockResolvedValue(null);
    const metadata = await awardPageMetadata("oscar-best-picture", "cs");
    expect(metadata.robots).toMatchObject({ index: false });
    snapshot.mockResolvedValue(PAGE);
    const indexed = await awardPageMetadata("oscar-best-picture");
    expect(indexed.description).toBe(
      "Every winner of the Oscar for Best Picture from 1929 to 2026, Jedna bitva za druhou the latest, and where each one streams in the US today.",
    );
  });
});
