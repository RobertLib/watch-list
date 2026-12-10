import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { Dices } from "lucide-react";
import { TonightPicker } from "@/components/TonightPicker";

export const metadata: Metadata = pageMetadata({
  title: "Pick for Tonight",
  description:
    "Cannot decide? Narrow your own watchlist down to one title by runtime, mood and what you can actually stream right now.",
  noindex: true,
});

export default function TonightPage() {
  return (
    <div className="page-container max-w-4xl pb-16 pt-10 sm:pt-14">
      <div className="mb-10 animate-fade-up sm:mb-12">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-inset ring-accent/25 shadow-[var(--shadow-glow)]">
          <Dices className="size-7" aria-hidden="true" />
        </div>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Tonight</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          One title off your own list, chosen for the evening in front of you.
          Not another grid to scroll.
        </p>
      </div>

      <TonightPicker />
    </div>
  );
}
