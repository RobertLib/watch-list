import type { Metadata } from "next";
import { AwardPage, awardPageMetadata, awardParams } from "@/components/AwardPages";

interface Props {
  params: Promise<{ slug: string }>;
}

/** Every award is listed in `awards.ts`; any other path is a 404, not a render. */
export const dynamicParams = false;

export function generateStaticParams() {
  return awardParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return awardPageMetadata((await params).slug);
}

export default async function Page({ params }: Props) {
  return <AwardPage slug={(await params).slug} />;
}
