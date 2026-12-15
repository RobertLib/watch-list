"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { isQueryShellHref, localizeHref } from "@/lib/routes";
import { useLocale } from "./LocaleProvider";

/**
 * `next/link`, with the href moved into the page's language.
 *
 * Every builder in `routes.ts` answers with the English path; this is the one
 * place a Czech page turns `/movies` into `/cs/movies` (and a title into the
 * Czech tree's own page for it – see `localizeHref`). Components import this
 * in place of `next/link` and keep writing English paths.
 *
 * It is also the one place a link to a `noindex` query-string page gets
 * `rel="nofollow"` (see `isQueryShellHref`), so a crawler spends its visits on
 * pages that can be indexed.
 *
 * A link between the two trees – the language switch – is a full page load
 * anyway, because each tree has its own root layout.
 *
 * And it never prefetches, whatever it is given: `scripts/postbuild.mjs`
 * deletes the files a prefetch reads (see `eslint.config.mjs`). The lint rule
 * asks every call for `prefetch={false}` so the intent is on the page, but a
 * rule reads names, and an alias or a spread of props slips past it; this is
 * what holds whatever slips. The type takes only `false` for the same reason.
 */
export default function Link({
  href,
  rel,
  ...props
}: Omit<ComponentProps<typeof NextLink>, "prefetch"> & { prefetch?: false }) {
  const locale = useLocale();
  const target = typeof href === "string" ? localizeHref(href, locale) : href;
  const nofollow =
    typeof target === "string" &&
    isQueryShellHref(target) &&
    !rel?.split(/\s+/).includes("nofollow");
  return (
    <NextLink
      href={target}
      rel={nofollow ? (rel ? `${rel} nofollow` : "nofollow") : rel}
      {...props}
      // After the spread, so nothing in it can turn prefetching back on.
      prefetch={false}
    />
  );
}
