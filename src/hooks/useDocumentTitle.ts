"use client";

import { useEffect } from "react";
import { documentTitle } from "@/lib/page-title";

/**
 * Set the browser tab's title.
 *
 * Every page still exports `metadata`, but a static export resolves it at build
 * time – and the pages addressed by query string are exactly the ones the build
 * cannot name. Nothing at build time knows which film `?id=550` is, so those
 * pages ship a generic title in their HTML and replace it here once the browser
 * has the answer. Passing null leaves the built-in one alone, which is what a
 * page that is still loading wants.
 */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    if (!title) return;

    const previous = document.title;
    // The same rule the build's metadata follows: the site's name after the
    // page's title where the two fit, the page's alone where they do not.
    const applied = documentTitle(title);
    document.title = applied;

    return () => {
      // Next can commit the next route's <title> before this passive cleanup.
      // Restore only while this hook still owns the document's current title.
      if (document.title === applied) document.title = previous;
    };
  }, [title]);
}
