import type { Keyword } from "@/types/tmdb";
import { useT } from "@/i18n/LocaleProvider";

interface MediaKeywordsProps {
  keywords: Keyword[];
}

export function MediaKeywords({ keywords }: MediaKeywordsProps) {
  const t = useT();
  if (!keywords || keywords.length === 0) return null;

  return (
    <section>
      <h2 className="section-title mb-5 sm:mb-6">
        {t("Keywords", "Klíčová slova")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {keywords.map((keyword) => (
          <span key={keyword.id} className="chip">
            {keyword.name}
          </span>
        ))}
      </div>
    </section>
  );
}
