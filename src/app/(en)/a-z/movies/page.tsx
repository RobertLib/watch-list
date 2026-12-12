import { AzListPage, azListMetadata } from "@/components/AzIndex";

export function generateMetadata() {
  return azListMetadata("movie", "en");
}

export default function Page() {
  return <AzListPage kind="movie" locale="en" />;
}
