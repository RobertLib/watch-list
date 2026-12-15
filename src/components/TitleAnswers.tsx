import Link from "@/i18n/Link";
import { ArrowRight } from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { useT } from "@/i18n/LocaleProvider";
import type { TitleAnswer } from "@/lib/title-answers";

/**
 * A film's or a series' page answering what people search for about it, each
 * question a heading of its own so a search engine can match it, and the same
 * pairs as FAQPage data. Google shows no FAQ panel for a site like this one;
 * the questions are here for the text and for whatever else reads the data.
 */
export function TitleAnswers({ answers }: { answers: TitleAnswer[] }) {
  const t = useT();
  if (answers.length === 0) return null;

  return (
    <section aria-labelledby="title-answers">
      <StructuredData type="FAQPage" data={{ faqItems: answers }} />
      <h2 id="title-answers" className="section-title mb-5 sm:mb-6">
        {t("Quick Answers", "Rychlé odpovědi")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {answers.map(({ question, answer, link }) => (
          <div key={question} className="panel p-5">
            <h3 className="font-medium text-fg">{question}</h3>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-muted">{answer}</p>
            {link && (
              <Link
                href={link.href}
                prefetch={false}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
              >
                {link.label}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
