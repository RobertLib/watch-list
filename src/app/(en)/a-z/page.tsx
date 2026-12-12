import { AzIndexPage, azIndexMetadata } from "@/components/AzIndex";

/** The A–Z index: a card per list (`@/lib/a-z` says why it exists). */
export function generateMetadata() {
  return azIndexMetadata("en");
}

export default function Page() {
  return <AzIndexPage locale="en" />;
}
