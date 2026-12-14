import type { Metadata } from "next";
import { StreamingIndexPage, streamingIndexMetadata } from "@/components/StreamingPages";

export const metadata: Metadata = streamingIndexMetadata();

export default function Page() {
  return <StreamingIndexPage />;
}
