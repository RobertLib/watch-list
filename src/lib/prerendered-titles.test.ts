import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decodeLikePageIds,
  decodePrerenderedTitles,
  decodeRenamedSlugs,
  encodeLikePageIds,
  encodePrerenderedTitles,
  encodeRenamedSlugs,
  hasLikePage,
  hasPrerenderedPage,
  prerenderedPageSlug,
  slugHash,
} from "./prerendered-titles";
import { createSlug } from "./utils";

afterEach(() => {
  vi.unstubAllEnvs();
});

const title = (id: number, name: string) => ({ id, slug: createSlug(name, id) });

/**
 * The list of prerendered titles ships in the bundle, so it is encoded small –
 * and `routes.ts` asks it about every title link, in the build and in the
 * browser alike. A decode that disagreed with the encode would point links at
 * pages that do not exist.
 */
describe("prerendered titles", () => {
  it("round-trips ids and slug hashes, deduplicated and in any order", () => {
    const decoded = decodePrerenderedTitles(
      encodePrerenderedTitles({
        movie: [
          title(550, "Fight Club"),
          title(13, "Forrest Gump"),
          title(1_234_567, "Something"),
          title(13, "A later duplicate"),
        ],
        tv: [title(1396, "Breaking Bad")],
        person: [],
      }),
    );

    expect([...decoded.movie.keys()].sort((a, b) => a - b)).toEqual([13, 550, 1_234_567]);
    // The first entry for an id wins, as in `prebuild.mjs`.
    expect(decoded.movie.get(13)).toBe(slugHash("forrest-gump-13"));
    expect(decoded.movie.get(550)).toBe(slugHash("fight-club-550"));
    expect([...decoded.tv]).toEqual([[1396, slugHash("breaking-bad-1396")]]);
    expect(decoded.person.size).toBe(0);
  });

  it("hashes to two base-36 characters, stably", () => {
    // Pinned: the build and every browser must compute the same value.
    expect(slugHash("fight-club-550")).toMatch(/^[0-9a-z]{2}$/);
    expect(slugHash("fight-club-550")).toBe(slugHash("fight-club-550"));
    expect(slugHash("")).toMatch(/^[0-9a-z]{2}$/);
  });

  it("stays compact for a list the size the build prerenders", () => {
    // 650 films, 325 series and 250 people, spread over TMDB's id range.
    const spread = (count: number, step: number, offset: number) =>
      Array.from({ length: count }, (_, i) => title(offset + i * step, `Title number ${i}`));
    const encoded = encodePrerenderedTitles({
      movie: spread(650, 1_500, 11),
      tv: spread(325, 700, 7),
      person: spread(250, 9_000, 3),
    });

    // About five characters a title: a three-character gap, the two-character
    // hash and a separator.
    expect(encoded.length).toBeLessThan(1_225 * 6);
  });

  it("decodes nothing from an empty or absent list", () => {
    const decoded = decodePrerenderedTitles("");
    expect([decoded.movie.size, decoded.tv.size, decoded.person.size]).toEqual([0, 0, 0]);
  });

  it("answers from the list the build inlined, for the slug the page was written under", () => {
    vi.stubEnv(
      "PRERENDERED_TITLE_IDS",
      encodePrerenderedTitles({
        movie: [title(550, "Fight Club")],
        tv: [title(1396, "Breaking Bad"), title(90447, "호텔 델루나")],
        person: [title(31, "Tom Hanks")],
      }),
    );

    expect(hasPrerenderedPage("movie", 550, "fight-club-550")).toBe(true);
    expect(hasPrerenderedPage("tv", 550, "fight-club-550")).toBe(false);
    expect(hasPrerenderedPage("person", 31, "tom-hanks-31")).toBe(true);
    // A name with no Latin letters is a bare id, and that is its page.
    expect(hasPrerenderedPage("tv", 90447, "90447")).toBe(true);
    // Renamed since the build: the id is listed, the file is not this one.
    expect(hasPrerenderedPage("movie", 550, "fight-club-directors-cut-550")).toBe(false);

    vi.stubEnv("PRERENDERED_TITLE_IDS", "");
    expect(hasPrerenderedPage("movie", 550, "fight-club-550")).toBe(false);
  });
});

/**
 * A published page keeps its first slug for good, and TMDB renames titles: the
 * slug a link builds from the new name is not the page's. Those few slugs ship
 * whole, so a link still reaches the page instead of the `noindex` query page.
 */
describe("published titles renamed since", () => {
  /** A page published as "Fight Club", which TMDB now calls something else. */
  const renamed = { id: 550, slug: "fight-club-550", name: "Fight Club: Director's Cut" };

  it("lists only the entries whose slug is no longer their current name's", () => {
    const encoded = encodeRenamedSlugs({
      movie: [
        renamed,
        { ...title(13, "Forrest Gump"), name: "Forrest Gump" },
        // No name the build read: nothing to compare it with.
        title(680, "Pulp Fiction"),
      ],
      // Published under its Hangul name's bare id, translated since.
      tv: [{ id: 90447, slug: "90447", name: "Hotel Del Luna" }],
      person: [],
    });

    expect(encoded).toBe("fight-club-550|90447|");
    expect(encodeRenamedSlugs({ movie: [], tv: [], person: [] })).toBe("||");
  });

  it("keeps the first entry for an id, and nothing that is not a slug", () => {
    const encoded = encodeRenamedSlugs({
      movie: [
        renamed,
        { id: 550, slug: "fight-club-again-550", name: "Something" },
        { id: 7, slug: "Not A Slug|7", name: "Seven" },
      ],
      tv: [],
      person: [],
    });

    expect(encoded).toBe("fight-club-550||");
  });

  it("round-trips, mapping each id to its slug", () => {
    const decoded = decodeRenamedSlugs(
      encodeRenamedSlugs({
        movie: [renamed],
        tv: [{ id: 90447, slug: "90447", name: "Hotel Del Luna" }],
        person: [{ id: 31, slug: "tom-hanks-31", name: "Thomas Hanks" }],
      }),
    );

    expect([...decoded.movie]).toEqual([[550, "fight-club-550"]]);
    expect([...decoded.tv]).toEqual([[90447, "90447"]]);
    expect([...decoded.person]).toEqual([[31, "tom-hanks-31"]]);
    expect(decodeRenamedSlugs("").movie.size).toBe(0);
    expect(decodeRenamedSlugs("..!x.|").movie.size).toBe(0);
  });

  it("answers a link from either name with the slug the page was written under", () => {
    vi.stubEnv(
      "PRERENDERED_TITLE_IDS",
      encodePrerenderedTitles({
        movie: [renamed, title(13, "Forrest Gump")],
        tv: [],
        person: [],
      }),
    );
    vi.stubEnv(
      "RENAMED_TITLE_SLUGS",
      encodeRenamedSlugs({ movie: [renamed], tv: [], person: [] }),
    );

    // The new name, which every link built from TMDB's data now carries.
    expect(prerenderedPageSlug("movie", 550, "fight-club-directors-cut-550")).toBe(
      "fight-club-550",
    );
    // The old one, from a watchlist saved before the rename.
    expect(prerenderedPageSlug("movie", 550, "fight-club-550")).toBe("fight-club-550");
    // Not renamed: its own slug, and only that.
    expect(prerenderedPageSlug("movie", 13, "forrest-gump-13")).toBe("forrest-gump-13");
    expect(prerenderedPageSlug("movie", 13, "forrest-gump-remastered-13")).toBeNull();
    // Not prerendered at all.
    expect(prerenderedPageSlug("movie", 949, "heat-949")).toBeNull();
    // The Czech tree has lists of its own, and this is not in them.
    expect(prerenderedPageSlug("movie", 550, "fight-club-directors-cut-550", "cs")).toBeNull();
  });

  it("trusts a renamed slug only for a page the list has", () => {
    vi.stubEnv("PRERENDERED_TITLE_IDS", encodePrerenderedTitles({ movie: [], tv: [], person: [] }));
    vi.stubEnv("RENAMED_TITLE_SLUGS", "fight-club-550||");

    expect(prerenderedPageSlug("movie", 550, "fight-club-directors-cut-550")).toBeNull();
  });
});

describe("the titles with a \"like this\" page", () => {
  it("round-trips the ids of each kind", () => {
    const decoded = decodeLikePageIds(
      encodeLikePageIds({ movie: [550, 13, 157336, 13], tv: [1396] }),
    );

    expect([...decoded.movie]).toEqual([13, 550, 157336]);
    expect([...decoded.tv]).toEqual([1396]);
  });

  it("decodes nothing from an empty, absent or mangled list", () => {
    expect(decodeLikePageIds("").movie.size).toBe(0);
    expect(decodeLikePageIds("").tv.size).toBe(0);
    // Whatever cannot be a gap is skipped rather than read as an id.
    expect([...decodeLikePageIds("a.!.-3|").movie]).toEqual([10]);
  });

  it("answers yes only for a listed title whose own page is under that slug", () => {
    vi.stubEnv(
      "PRERENDERED_TITLE_IDS",
      encodePrerenderedTitles({
        movie: [title(550, "Fight Club"), title(13, "Forrest Gump")],
        tv: [title(1396, "Breaking Bad")],
        person: [],
      }),
    );
    vi.stubEnv("LIKE_PAGE_TITLE_IDS", encodeLikePageIds({ movie: [550], tv: [] }));

    expect(hasLikePage("movie", 550, "fight-club-550")).toBe(true);
    // Prerendered, but past the cut for a like page of its own.
    expect(hasLikePage("movie", 13, "forrest-gump-13")).toBe(false);
    expect(hasLikePage("tv", 1396, "breaking-bad-1396")).toBe(false);
    // The like page is written under the title page's slug: a renamed title's
    // link would name a file that is not there.
    expect(hasLikePage("movie", 550, "fight-club-directors-cut-550")).toBe(false);

    vi.stubEnv("LIKE_PAGE_TITLE_IDS", "");
    expect(hasLikePage("movie", 550, "fight-club-550")).toBe(false);
  });
});
