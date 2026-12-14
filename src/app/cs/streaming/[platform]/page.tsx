import type { Metadata } from "next";
import {
  StreamingHubPage,
  streamingHubMetadata,
  streamingPlatformParams,
} from "@/components/StreamingPages";

interface Props {
  params: Promise<{ platform: string }>;
}

/**
 * What to watch on one service – `/cs/streaming/netflix`. The Czech tree's
 * services only (`landingPlatforms`); anything else is a 404.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return streamingPlatformParams("cs");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { platform } = await params;
  return streamingHubMetadata(platform, "cs");
}

export default async function Page({ params }: Props) {
  const { platform } = await params;
  return <StreamingHubPage platformSlug={platform} locale="cs" />;
}
