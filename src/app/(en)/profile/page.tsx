import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { User } from "lucide-react";
import { ProfileSettings } from "@/components/ProfileSettings";
import { DataPortability } from "@/components/DataPortability";
import { HiddenRecommendations } from "@/components/HiddenRecommendations";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";

export const metadata: Metadata = pageMetadata({
  title: "Profile",
  description:
    "Your region, your streaming services and your saved data, all kept in this browser.",
  noindex: true,
});

export default function ProfilePage() {
  return (
    <div className="page-container max-w-5xl pb-8 pt-10 sm:pt-14">
      <div className="mb-10 sm:mb-12">
        <p className="eyebrow mb-3 flex items-center gap-2">
          <User className="size-4" aria-hidden="true" />
          Your profile
        </p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">Profile Settings</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Manage your preferences and settings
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
