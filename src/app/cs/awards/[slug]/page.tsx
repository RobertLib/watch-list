import type { Metadata } from "next";
import { AwardPage, awardPageMetadata, awardParams } from "@/components/AwardPages";

interface Props {
  params: Promise<{ slug: string }>;
}

/** One award's winners – `/cs/awards/czech-lion-best-film`. The same awards as in English. */
export const dynamicParams = false;

export function generateStaticParams() {
  return awardParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return awardPageMetadata((await params).slug, "cs");
}

export default async function Page({ params }: Props) {
  return <AwardPage slug={(await params).slug} locale="cs" />;
}
