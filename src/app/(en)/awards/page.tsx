import type { Metadata } from "next";
import { AwardsIndexPage, awardsIndexMetadata } from "@/components/AwardPages";

export const metadata: Metadata = awardsIndexMetadata();

export default function Page() {
  return <AwardsIndexPage />;
}
