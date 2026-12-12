import { AzListPage, azListMetadata } from "@/components/AzIndex";

/** The Czech counterpart of `app/(en)/a-z/tv-shows/page.tsx`. */
export function generateMetadata() {
  return azListMetadata("tv", "cs");
}

export default function Page() {
  return <AzListPage kind="tv" locale="cs" />;
}
