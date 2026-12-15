import type { NextConfig } from "next";
import {
  encodeLikePageIds,
  encodePrerenderedTitles,
  encodeRenamedSlugs,
} from "./src/lib/prerendered-titles";
import {
  likePageTitles,
  prerenderedTitles,
} from "./src/lib/prerendered-titles-server";

/**
 * The titles `scripts/prebuild.mjs` chose to prerender, as the compact id and
 * slug-hash list the bundle carries (`src/lib/prerendered-titles.ts`). Read
 * through `prerenderedTitles`, the same function `generateStaticParams` and the
 * sitemap use, so the slugs hashed here are the slugs the pages are written
 * under.
 *
 * Empty when there is no list – a build without a TMDB token, or a `next build`
 * run without `npm run build`'s prebuild – and then every title link stays on
 * its query-string page. `next dev` reads whatever list the last
 * `npm run build` left in `.next/cache`, if any; the server and the browser
 * read the same one, so the links still agree with each other.
 */
function prerenderedTitleIds(locale: "en" | "cs"): string {
  return encodePrerenderedTitles({
    movie: prerenderedTitles("movie", locale),
    tv: prerenderedTitles("tv", locale),
    person: prerenderedTitles("person", locale),
  });
}

/**
 * Beside it, the slugs of the published titles TMDB has renamed since, whole:
 * their pages keep the old slug, and a link built from the new name has to
 * find them (`encodeRenamedSlugs`). From the same list, so the same in the
 * server and the browser; usually empty.
 */
function renamedTitleSlugs(locale: "en" | "cs"): string {
  return encodeRenamedSlugs({
    movie: prerenderedTitles("movie", locale),
    tv: prerenderedTitles("tv", locale),
    person: prerenderedTitles("person", locale),
  });
}

/**
 * The ids of the titles that also get a "movies like this" page, inlined for
 * the same reason: a title page links to one only where the build wrote it,
 * and the prerendered HTML and the hydrating browser have to agree on that.
 */
function likePageTitleIds(locale: "en" | "cs"): string {
  return encodeLikePageIds({
    movie: likePageTitles("movie", locale).map(({ id }) => id),
    tv: likePageTitles("tv", locale).map(({ id }) => id),
  });
}

/**
 * The app is a static export: `next build` writes plain HTML, CSS and JS to
 * `out/`, and there is no server component of the deployment at all. Every page
 * renders a Client Component that talks to TMDB from the browser, which is what
 * makes that possible – and what makes a crawl cost nothing but bandwidth.
 *
 * The trade this locks in: no request-time rendering, no route handlers that
 * read the request, no redirects or rewrites, and no image optimisation. Dynamic
 * routes do work, but only for parameters `generateStaticParams` lists at build
 * time (with `dynamicParams = false`) – which is how the genres, the genre
 * landings per platform, the moods and the best-known titles and people get a
 * path and an HTML file each, with a build-time snapshot of their content in
 * it. What the build cannot list – the rest of TMDB's catalogue – is addressed
 * by query string instead (see `src/lib/routes.ts`).
 */
const nextConfig: NextConfig = {
  output: "export",
  experimental: {
    // Two root layouts – the English tree and the Czech one under `/cs` – leave
    // no single layout a 404 could render in, so the page for a URL matching
    // no route is `app/global-not-found.tsx`, a whole document of its own.
    globalNotFound: true,
  },
  env: {
    PRERENDERED_TITLE_IDS: prerenderedTitleIds("en"),
    RENAMED_TITLE_SLUGS: renamedTitleSlugs("en"),
    LIKE_PAGE_TITLE_IDS: likePageTitleIds("en"),
    // The Czech tree's own, smaller list, under the slugs of the Czech names.
    PRERENDERED_TITLE_IDS_CS: prerenderedTitleIds("cs"),
    RENAMED_TITLE_SLUGS_CS: renamedTitleSlugs("cs"),
    LIKE_PAGE_TITLE_IDS_CS: likePageTitleIds("cs"),
  },
  images: {
    // No optimiser exists in a static export, so next/image serves TMDB URLs
    // as-is. `src/lib/tmdb-image.ts` therefore has to name the right size at the
    // call site: whatever it asks for is what the browser downloads.
    unoptimized: true,
  },
};

export default nextConfig;
