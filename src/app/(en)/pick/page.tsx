import type { Metadata } from "next";
import { PickTogetherPage, pickMetadata } from "@/components/PickTogetherPage";

export function generateMetadata(): Promise<Metadata> {
  return pickMetadata();
}

export default function Page() {
  return <PickTogetherPage />;
}
