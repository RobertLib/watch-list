import type { Metadata } from "next";
import { QuickRatePage, quickRateMetadata } from "@/components/QuickRatePage";

/** The Czech counterpart of the English route: the component speaks the page's language. */

export function generateMetadata(): Promise<Metadata> {
  return quickRateMetadata("cs");
}

export default function Page() {
  return <QuickRatePage locale="cs" />;
}
