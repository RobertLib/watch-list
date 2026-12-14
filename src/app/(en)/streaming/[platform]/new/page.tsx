import type { Metadata } from "next";
import {
  StreamingNewsPage,
  streamingNewsMetadata,
  streamingPlatformParams,
} from "@/components/StreamingPages";

interface Props {
  params: Promise<{ platform: string }>;
}

/** What one service added over the last 30 days – `/streaming/netflix/new`. */
export const dynamicParams = false;

export function generateStaticParams() {
  return streamingPlatformParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { platform } = await params;
  return streamingNewsMetadata(platform);
}

export default async function Page({ params }: Props) {
  const { platform } = await params;
  return <StreamingNewsPage platformSlug={platform} />;
}
