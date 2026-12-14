/**
 * Run by npm after every `npm run build` (the `postbuild` script).
 *
 * Three jobs, in this order.
 *
 * First it deletes the files Next writes for the client router's prefetcher,
 * which this app never runs (see `dropPrefetchFiles`) – about 30% of `out/`.
 *
 * Then it publishes the catalogue state the prebuild wrote, as
 * `out/data/catalog-<region>.json`, for the next build to compare its own
 * with (`scripts/catalog-news.mjs`), and each region's recent arrivals, as
 * `out/data/arrivals-<region>.json`, for the browser to check a watchlist
 * against (`src/lib/newly-available.ts`). A build that tracked nothing – no
 * TMDB token – publishes none.
 *
 * Then it fails the build when what is left of `out/` is close to GitHub
 * Pages' limit of 1 GB for a published site. Nearly all of it is the
 * prerendered title pages, whose number `scripts/prebuild.mjs` sets – and a
 * site that grew past the limit would build, pass, and then be refused at
 * deploy time, with the reason buried in the Pages action's log. Here it is one
 * line, with the size and what to change.
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const LIMIT_BYTES = 900 * 1024 * 1024;

/**
 * Whether a file is one of the prefetcher's.
 *
 * A static export writes every page's RSC payload as `<page>.txt` (`index.txt`
 * for `/`): what a Link navigation fetches. Beside it, under `<page>/`, it
 * writes the payload again in pieces, for prefetching: the route tree
 * (`__next._tree.txt`), one file per layout and page segment
 * (`__next.<segment>.txt`, `__next.<segment>.__PAGE__.txt`), and the whole
 * payload once more (`__next._full.txt`, which only a server reads).
 */
export function isPrefetchFile(name) {
  return name.startsWith("__next.") && name.endsWith(".txt");
}

/** The payload a navigation to the page that `<page>/__next.….txt` belongs to fetches instead. */
export function pagePayloadFor(prefetchFile, outDir) {
  const dir = dirname(prefetchFile);
  return dir === outDir ? join(outDir, "index.txt") : `${dir}.txt`;
}

function filesUnder(dir, keep) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...filesUnder(path, keep));
    else if (keep(entry.name)) found.push(path);
  }
  return found;
}

/**
 * Deletes every prefetch file under `outDir`, and answers how many and how many
 * bytes.
 *
 * Only a prefetch reads them – a `<Link>` entering the viewport or under the
 * pointer, or `router.prefetch()` – and this app makes none: every Link says
 * `prefetch={false}` and nothing calls `prefetch()`, both held by
 * `eslint.config.mjs`, which says why. A navigation with no prefetch to go on
 * fetches `<page>.txt` and nothing else, on GitHub Pages as anywhere; going
 * back and forward, `router.push` and `router.refresh` do the same. So these
 * are about 30% of the export that no browser asks for, each repeating a share
 * of its page's build-time snapshot.
 *
 * Were a prefetch to come back, it would cost requests, not navigations: Pages
 * answers 404 for the route tree, the router drops the prefetch, and the click
 * still navigates with `<page>.txt` (`navigateToUnknownRoute` in
 * `next/dist/client/components/app-router-state.js`).
 *
 * Nothing is deleted unless every page these belong to has its `<page>.txt`,
 * checked for the whole export first – a Next upgrade that moved the payload
 * fails the build here rather than shipping pages that cannot be navigated to.
 */
export function dropPrefetchFiles(outDir) {
  const files = filesUnder(outDir, isPrefetchFile);
  const pages = new Set(files.map((file) => pagePayloadFor(file, outDir)));
  for (const page of pages) {
    let isFile = false;
    try {
      isFile = statSync(page).isFile();
    } catch {}
    if (!isFile) {
      throw new Error(
        `${page} is missing, and a navigation would fetch it in place of the prefetch files beside it. ` +
          "Check how Next now lays out a static export before letting scripts/postbuild.mjs delete them.",
      );
    }
  }

  let bytes = 0;
  for (const file of files) {
    bytes += statSync(file).size;
    rmSync(file);
  }
  return { files: files.length, bytes };
}

/** Copies each state file in `stateDir` into `outDir/data/`; answers how many. */
export function publishCatalogState(stateDir, outDir) {
  if (!existsSync(stateDir)) return 0;
  const files = readdirSync(stateDir).filter((name) =>
    /^(?:catalog|arrivals)-[a-z]+\.json$/.test(name),
  );
  if (files.length === 0) return 0;
  mkdirSync(join(outDir, "data"), { recursive: true });
  for (const name of files) copyFileSync(join(stateDir, name), join(outDir, "data", name));
  return files.length;
}

function sizeOf(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    total += entry.isDirectory() ? sizeOf(path) : statSync(path).size;
  }
  return total;
}

const mb = (n) => `${Math.round(n / 1024 / 1024)} MB`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = fileURLToPath(new URL("../out", import.meta.url));

  try {
    const dropped = dropPrefetchFiles(out);
    console.log(
      `postbuild: deleted ${dropped.files} prefetch files (${mb(dropped.bytes)}); nothing in the app prefetches.`,
    );
  } catch (error) {
    console.error(`postbuild: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }

  const published = publishCatalogState(
    fileURLToPath(new URL("../.next/cache/catalog-state", import.meta.url)),
    out,
  );
  if (published > 0) console.log(`postbuild: published ${published} catalogue files (states and recent arrivals) under out/data/.`);

  const bytes = sizeOf(out);
  if (bytes > LIMIT_BYTES) {
    console.error(
      `postbuild: out/ is ${mb(bytes)}, past the ${mb(LIMIT_BYTES)} this build allows itself under GitHub Pages' 1 GB. ` +
        "Prerender fewer titles (LIMITS in scripts/prebuild.mjs) or cut their snapshots (src/lib/title-details.ts).",
    );
    process.exit(1);
  }

  console.log(`postbuild: out/ is ${mb(bytes)}.`);
}
