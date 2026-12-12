import { AzListPage, azListMetadata } from "@/components/AzIndex";

export function generateMetadata() {
  return azListMetadata("person", "en");
}

export default function Page() {
  return <AzListPage kind="person" locale="en" />;
}
