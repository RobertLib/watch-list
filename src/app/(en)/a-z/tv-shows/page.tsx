import { AzListPage, azListMetadata } from "@/components/AzIndex";

export function generateMetadata() {
  return azListMetadata("tv", "en");
}

export default function Page() {
  return <AzListPage kind="tv" locale="en" />;
}
