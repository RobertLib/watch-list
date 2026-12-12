import { AzListPage, azListMetadata } from "@/components/AzIndex";

/** The Czech counterpart of `app/(en)/a-z/movies/page.tsx`. */
export function generateMetadata() {
  return azListMetadata("movie", "cs");
}

export default function Page() {
  return <AzListPage kind="movie" locale="cs" />;
}
