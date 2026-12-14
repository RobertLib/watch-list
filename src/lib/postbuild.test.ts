import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  dropPrefetchFiles,
  isPrefetchFile,
  pagePayloadFor,
  publishCatalogState,
} from "../../scripts/postbuild.mjs";

/**
 * `out/` as a static export lays it out: a page's payload at `<page>.txt`
 * (`index.txt` for `/`), and the prefetcher's files beside it under `<page>/`.
 */
let out: string;

const PREFETCH_FILES = [
  "__next._full.txt",
  "__next._tree.txt",
  "__next.!KGVuKQ.txt",
  "__next.!KGVuKQ.movie.$d$slug.__PAGE__.txt",
];

function write(path: string, contents: string) {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

function page(route: string) {
  const dir = route === "/" ? "" : route.slice(1);
  write(route === "/" ? "index.txt" : `${dir}.txt`, "PAYLOAD");
  write(route === "/" ? "index.html" : `${dir}.html`, "<html>");
  for (const name of PREFETCH_FILES) write(join(dir, name), "SEGMENT");
}

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), "postbuild-"));
});

afterEach(() => {
  rmSync(out, { recursive: true, force: true });
});

describe("isPrefetchFile", () => {
  it("is every __next.….txt, and nothing a page or the host serves", () => {
    for (const name of PREFETCH_FILES) expect(isPrefetchFile(name)).toBe(true);
    for (const name of ["index.txt", "fight-club-550.txt", "robots.txt", "f3916a66.txt", "__next.html"]) {
      expect(isPrefetchFile(name)).toBe(false);
    }
  });
});

describe("pagePayloadFor", () => {
  it("is the page's .txt, and index.txt for the root", () => {
    expect(pagePayloadFor(join(out, "movie/fight-club-550/__next._tree.txt"), out)).toBe(
      join(out, "movie/fight-club-550.txt"),
    );
    expect(pagePayloadFor(join(out, "cs/__next._tree.txt"), out)).toBe(join(out, "cs.txt"));
    expect(pagePayloadFor(join(out, "__next._tree.txt"), out)).toBe(join(out, "index.txt"));
  });
});

describe("dropPrefetchFiles", () => {
  it("deletes the prefetch files and keeps what a navigation fetches", () => {
    page("/");
    page("/genres/movie/action-28");
    page("/genres/movie/action-28/netflix");
    page("/cs/movie/klub-rvacu-550");

    expect(dropPrefetchFiles(out)).toEqual({
      files: 4 * PREFETCH_FILES.length,
      bytes: 4 * PREFETCH_FILES.length * "SEGMENT".length,
    });

    for (const dir of ["", "genres/movie/action-28", "genres/movie/action-28/netflix", "cs/movie/klub-rvacu-550"]) {
      for (const name of PREFETCH_FILES) expect(existsSync(join(out, dir, name))).toBe(false);
    }
    for (const kept of [
      "index.txt",
      "index.html",
      "genres/movie/action-28.txt",
      // A landing nested under a page that has prefetch files of its own.
      "genres/movie/action-28/netflix.txt",
      "genres/movie/action-28/netflix.html",
      "cs/movie/klub-rvacu-550.txt",
    ]) {
      expect(existsSync(join(out, kept))).toBe(true);
    }
  });

  it("does nothing on a second run", () => {
    page("/movie/fight-club-550");
    dropPrefetchFiles(out);

    expect(dropPrefetchFiles(out)).toEqual({ files: 0, bytes: 0 });
  });

  // The whole export is checked before the first delete, so a refusal leaves
  // `out/` as Next wrote it.
  it("deletes nothing when a page's payload is missing", () => {
    page("/movie/fight-club-550");
    page("/tv/severance-95396");
    rmSync(join(out, "tv/severance-95396.txt"));

    expect(() => dropPrefetchFiles(out)).toThrow(/severance-95396\.txt is missing/);
    for (const name of PREFETCH_FILES) {
      expect(existsSync(join(out, "movie/fight-club-550", name))).toBe(true);
    }
  });
});

describe("publishCatalogState", () => {
  it("copies each region's catalogue state and recent arrivals into out/data/", () => {
    const state = join(out, "state");
    mkdirSync(state);
    writeFileSync(join(state, "catalog-us.json"), "US");
    writeFileSync(join(state, "catalog-cz.json"), "CZ");
    writeFileSync(join(state, "arrivals-cz.json"), "CZ arrivals");
    writeFileSync(join(state, "notes.txt"), "not a state");
    const site = join(out, "site");
    mkdirSync(site);

    expect(publishCatalogState(state, site)).toBe(3);
    expect(readFileSync(join(site, "data", "catalog-us.json"), "utf8")).toBe("US");
    expect(readFileSync(join(site, "data", "catalog-cz.json"), "utf8")).toBe("CZ");
    expect(readFileSync(join(site, "data", "arrivals-cz.json"), "utf8")).toBe("CZ arrivals");
    expect(existsSync(join(site, "data", "notes.txt"))).toBe(false);
  });

  it("publishes nothing when the prebuild tracked nothing", () => {
    expect(publishCatalogState(join(out, "missing"), out)).toBe(0);
    expect(existsSync(join(out, "data"))).toBe(false);
  });
});
