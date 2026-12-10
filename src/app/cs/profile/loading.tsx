import { User } from "lucide-react";
import { ProfileSettingsSkeleton } from "@/components/skeletons";

/** As `app/(en)/profile/loading.tsx`, with the heading in Czech. */
export default function Loading() {
  return (
    <div className="page-container max-w-5xl pb-8 pt-10 sm:pt-14">
      <div className="mb-10 sm:mb-12">
        <p className="eyebrow mb-3 flex items-center gap-2">
          <User className="size-4" aria-hidden="true" />
          Váš profil
        </p>
        {/* Styled as the page's heading, but not one: the static export
            writes this fallback into the same HTML as the page it stands
            in for, and two `<h1>`s there are one too many for a crawler. */}
        <p className="heading-display text-5xl text-fg sm:text-6xl">Nastavení profilu</p>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Spravujte své předvolby a nastavení
        </p>
      </div>

      <ProfileSettingsSkeleton locale="cs" />
    </div>
  );
}
