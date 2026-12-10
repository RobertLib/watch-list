import Link from "@/i18n/Link";
import { createSlug } from "@/lib/utils";
import type { Credits } from "@/types/tmdb";
import { personHref } from "@/lib/routes";
import { crewJobLabel } from "@/lib/person-credits";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { pick, type Localized } from "@/i18n/locale";

interface MediaFullCrewProps {
  credits: Credits;
}

// Matched on TMDB's English department names, which it sends in either
// language; only the headings are the page's.
const CREW_DEPARTMENTS: { department: string; label: Localized }[] = [
  { department: "Directing", label: { en: "Direction", cs: "Režie" } },
  { department: "Writing", label: { en: "Writing", cs: "Scénář" } },
  { department: "Production", label: { en: "Production", cs: "Produkce" } },
  { department: "Sound", label: { en: "Music & Sound", cs: "Hudba a zvuk" } },
  { department: "Camera", label: { en: "Cinematography", cs: "Kamera" } },
  { department: "Editing", label: { en: "Editing", cs: "Střih" } },
  { department: "Art", label: { en: "Art Direction", cs: "Výprava" } },
  {
    department: "Costume & Make-Up",
    label: { en: "Costume & Make-Up", cs: "Kostýmy a masky" },
  },
  {
    department: "Visual Effects",
    label: { en: "Visual Effects", cs: "Vizuální efekty" },
  },
];

export function MediaFullCrew({ credits }: MediaFullCrewProps) {
  const locale = useLocale();
  const t = useT();
  const grouped = CREW_DEPARTMENTS.map(({ department, label }) => ({
    label: pick(locale, label),
    members: credits.crew
      .filter((m) => m.department === department)
      .slice(0, 6),
  })).filter(({ members }) => members.length > 0);

  if (grouped.length === 0) return null;

  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">{t("Full Crew", "Štáb")}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {grouped.map(({ label, members }) => (
          <div key={label} className="panel p-4 sm:p-5">
            <h3 className="mb-3 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
              {label}
            </h3>
            <ul className="space-y-1.5">
              {members.map((member) => (
                <li
                  key={`${member.id}-${member.job}`}
                  className="text-sm leading-snug text-fg"
                >
                  <span className="text-fg-subtle">
                    {crewJobLabel(member.job, locale)}:{" "}
                  </span>
                  <Link
                    href={personHref(createSlug(member.name, member.id))}
                    prefetch={false}
                    className="rounded font-medium transition-colors hover:text-accent"
                  >
                    {member.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
