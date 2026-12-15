import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { User } from "lucide-react";
import { ProfileSettings } from "@/components/ProfileSettings";
import { DataPortability } from "@/components/DataPortability";
import { HiddenRecommendations } from "@/components/HiddenRecommendations";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";

/**
 * The Czech counterpart of `app/(en)/profile/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Profil",
  description:
    "Váš region, vaše streamovací služby a vaše uložená data – vše v tomto prohlížeči.",
  noindex: true,
  locale: "cs",
});

export default function ProfilePage() {
  return (
    <div className="page-container max-w-5xl pb-8 pt-10 sm:pt-14">
      <div className="mb-10 sm:mb-12">
        <p className="eyebrow mb-3 flex items-center gap-2">
          <User className="size-4" aria-hidden="true" />
          Váš profil
        </p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Nastavení profilu</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Spravujte své předvolby a nastavení
        </p>
      </div>

      <div className="space-y-5 sm:space-y-6">
        <ProfileSwitcher />
        <ProfileSettings />
        <HiddenRecommendations />
        <DataPortability />
      </div>
    </div>
  );
}
