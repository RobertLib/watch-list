// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CalendarFeeds } from "./CalendarFeeds";
import { LocaleProvider } from "@/i18n/LocaleProvider";

const showToast = vi.fn();
vi.mock("@/components/Toast", () => ({ toast: { showToast: (...args: unknown[]) => showToast(...args) } }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  showToast.mockReset();
});

describe("CalendarFeeds", () => {
  it("offers both calendars to subscribe to, in a calendar app or Google", () => {
    render(<CalendarFeeds />);

    expect(screen.getByRole("heading", { name: "Calendars to subscribe to" })).toBeTruthy();
    const subscribe = screen.getByRole("link", { name: "Subscribe: In cinemas" });
    expect(subscribe.getAttribute("href")).toMatch(/^webcal:\/\/[^/]+\/calendar\/cinema\.ics$/);

    const google = screen.getByRole("link", { name: "Add to Google Calendar: New episodes" });
    const cid = new URL(google.getAttribute("href") ?? "").searchParams.get("cid");
    expect(cid).toMatch(/^webcal:\/\/[^/]+\/calendar\/episodes\.ics$/);
    expect(google.getAttribute("target")).toBe("_blank");
  });

  it("links the Czech page to the Czech calendars", () => {
    render(
      <LocaleProvider locale="cs">
        <CalendarFeeds />
      </LocaleProvider>,
    );

    expect(screen.getByRole("heading", { name: "Kalendáře k odběru" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Odebírat: Premiéry v kinech" }).getAttribute("href"),
    ).toMatch(/\/cs\/calendar\/cinema\.ics$/);
    expect(screen.getByText(/do českých kin/)).toBeTruthy();
  });

  it("copies the web address and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(<CalendarFeeds />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy the address: New episodes" }));
    });

    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/[^/]+\/calendar\/episodes\.ics$/));
    expect(screen.getByText("Copied")).toBeTruthy();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("shows the address when the clipboard refuses", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(<CalendarFeeds />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy the address: In cinemas" }));
    });

    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/calendar\/cinema\.ics$/), "info");
  });
});
