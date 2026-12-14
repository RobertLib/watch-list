import type { Metadata } from "next";
import { StreamingIndexPage, streamingIndexMetadata } from "@/components/StreamingPages";

/** The Czech counterpart of the English route: the component speaks the page's language. */

export const metadata: Metadata = streamingIndexMetadata("cs");

export default function Page() {
  return <StreamingIndexPage locale="cs" />;
}
