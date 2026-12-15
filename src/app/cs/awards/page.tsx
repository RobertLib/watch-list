import type { Metadata } from "next";
import { AwardsIndexPage, awardsIndexMetadata } from "@/components/AwardPages";

/** The Czech counterpart of the English route: the component speaks the page's language. */

export const metadata: Metadata = awardsIndexMetadata("cs");

export default function Page() {
  return <AwardsIndexPage locale="cs" />;
}
