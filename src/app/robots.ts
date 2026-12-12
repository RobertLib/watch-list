import { MetadataRoute } from "next";
import { LOCALE_PREFIX } from "@/i18n/locale";
import { absoluteUrl } from "@/lib/routes";

// A static export has no runtime, so this file is written once at build time.
export const dynamic = "force-static";

/**
 * The query-string pages: `/movie?id=…` and its siblings, and search. Each is
 * one `noindex` shell, the same HTML for any query, filled in by the browser –
 * and since the host answers every query with it, there is no end to them.
 * Crawlers found plenty: Ahrefs had fetched 1.35 million URLs of this site
 * that answered 200, on a site of a few thousand pages, and Bing names "URL
 * parameters" as why it crawls so little of it. Every one of those fetches is
 * one not spent on a page that can be indexed.
 *
 * Their links already say `nofollow` (`@/i18n/Link`); this keeps crawlers off
 * the URLs they know from before. A Disallow is right for these, where it is
 * wrong for the personal pages below: nothing here is worth indexing under any
 * query, and the shell's `noindex` only ever said so after the fetch this
 * saves.
 *
 * Prefixes, as robots.txt reads them: `/movie?` matches `/movie?id=…` and not
 * `/movie/fight-club-550` or `/movies?page=2`.
 */
const QUERY_SHELLS = ["/movie?", "/tv?", "/person?", "/collection?", "/search?"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // The personal pages – /profile, /watchlist, /stats and the rest – are
        // deliberately not listed here. They are personal rather than secret,
        // and they keep themselves out of the index with `noindex` instead (see
        // `pageMetadata`). That is the stronger of the two for a page with one
        // address: a Disallow would stop a crawler fetching the page, and a
        // page it never fetches is a page whose noindex it never reads – which
        // is how a disallowed URL still ends up listed, on anchor text alone.
        disallow: Object.values(LOCALE_PREFIX).flatMap((prefix) =>
          QUERY_SHELLS.map((path) => `${prefix}${path}`),
        ),
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
