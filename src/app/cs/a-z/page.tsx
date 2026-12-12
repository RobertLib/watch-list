import { AzIndexPage, azIndexMetadata } from "@/components/AzIndex";

/**
 * The Czech counterpart of `app/(en)/a-z/page.tsx`. The words are in
 * `AzIndex`, which speaks both languages; the Czech tree has no list of people
 * (`AZ_KINDS`).
 */
export function generateMetadata() {
  return azIndexMetadata("cs");
}

export default function Page() {
  return <AzIndexPage locale="cs" />;
}
