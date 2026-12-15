import type { Metadata } from "next";
import { QuickRatePage, quickRateMetadata } from "@/components/QuickRatePage";

export function generateMetadata(): Promise<Metadata> {
  return quickRateMetadata();
}

export default function Page() {
  return <QuickRatePage />;
}
