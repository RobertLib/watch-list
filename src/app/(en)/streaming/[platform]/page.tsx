import type { Metadata } from "next";
import {
  StreamingHubPage,
  streamingHubMetadata,
  streamingPlatformParams,
} from "@/components/StreamingPages";

interface Props {
  params: Promise<{ platform: string }>;
}

/** What to watch on one service – `/streaming/netflix`. Its services only; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return streamingPlatformParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { platform } = await params;
  return streamingHubMetadata(platform);
}

export default async function Page({ params }: Props) {
  const { platform } = await params;
  return <StreamingHubPage platformSlug={platform} />;
}
