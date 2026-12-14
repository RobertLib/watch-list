import type { Metadata } from "next";
import {
  StreamingNewsPage,
  streamingNewsMetadata,
  streamingPlatformParams,
} from "@/components/StreamingPages";

interface Props {
  params: Promise<{ platform: string }>;
}

/** What one service added in Czechia over the last 30 days – `/cs/streaming/netflix/new`. */
export const dynamicParams = false;

export function generateStaticParams() {
  return streamingPlatformParams("cs");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { platform } = await params;
  return streamingNewsMetadata(platform, "cs");
}

export default async function Page({ params }: Props) {
  const { platform } = await params;
  return <StreamingNewsPage platformSlug={platform} locale="cs" />;
}
