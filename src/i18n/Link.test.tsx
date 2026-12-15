// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import Link from "./Link";
import { LocaleProvider } from "./LocaleProvider";

// What next/link was handed, prefetch included, as data attributes to read back.
vi.mock("next/link", () => ({
  default: ({ href, prefetch, rel, children }: ComponentProps<"a"> & { prefetch?: boolean | null }) => (
    <a href={href} rel={rel} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

describe("Link", () => {
  it("never prefetches, even when a spread of props asks it to", () => {
    // What an alias import or a pass-through component could hand it, past the
    // lint rule and the type.
    const passedOn = { prefetch: true } as unknown as { prefetch?: false };
    render(
      // eslint-disable-next-line no-restricted-syntax -- a spread asking to prefetch, which only the wrapper can stop
      <Link href="/movies" {...passedOn}>
        Movies
      </Link>,
    );
    expect(screen.getByRole("link", { name: "Movies" }).getAttribute("data-prefetch")).toBe("false");
  });

  it("does not prefetch when no prefetch is given at all", () => {
    // eslint-disable-next-line no-restricted-syntax -- the call the rule exists to catch, here to see what holds behind it
    render(<Link href="/movies">Movies</Link>);
    expect(screen.getByRole("link", { name: "Movies" }).getAttribute("data-prefetch")).toBe("false");
  });

  it("still moves the href into the page's language and keeps crawlers off query pages", () => {
    render(
      <LocaleProvider locale="cs">
        <Link href="/movies" prefetch={false}>
          Filmy
        </Link>
        <Link href="/person?id=287" prefetch={false}>
          Brad Pitt
        </Link>
      </LocaleProvider>,
    );
    expect(screen.getByRole("link", { name: "Filmy" }).getAttribute("href")).toBe("/cs/movies");
    expect(screen.getByRole("link", { name: "Brad Pitt" }).getAttribute("rel")).toBe("nofollow");
  });
});
