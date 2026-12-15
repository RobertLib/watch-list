import type { Metadata } from "next";
import { PickTogetherPage, pickMetadata } from "@/components/PickTogetherPage";

/** The Czech counterpart of the English route: the component speaks the page's language. */

export function generateMetadata(): Promise<Metadata> {
  return pickMetadata("cs");
}

export default function Page() {
  return <PickTogetherPage locale="cs" />;
}
