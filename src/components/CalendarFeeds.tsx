"use client";

import { CalendarPlus, Check, Clapperboard, Copy, Tv } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import {
  CALENDAR_FEED_KINDS,
  calendarFeedUrl,
  googleCalendarUrl,
  webcalUrl,
  type CalendarFeedKind,
} from "@/lib/calendar-feeds";

/**
 * The public calendars (`calendar-feeds.ts`), offered to subscribe to.
 *
 * Beside the personal calendar rather than instead of it: that one is the
 * visitor's own titles but a one-off file, these keep themselves current but
 * are the same for everyone. A visitor with nothing followed yet gets
 * something from the page too.
 *
 * The addresses are the production ones even on a preview: a calendar app
 * keeps fetching the address it was given, for years.
 */
export function CalendarFeeds() {
  const t = useT();

  return (
    <section aria-labelledby="calendar-feeds-heading" className="mt-16">
      <h2 id="calendar-feeds-heading" className="section-title">
        {t("Calendars to subscribe to", "Kalendáře k odběru")}
      </h2>
      <p className="mt-2 max-w-2xl text-fg-muted">
        {t(
          "Add one to the calendar on your phone or computer and it keeps itself up to date. No account needed.",
          "Přidejte si je do kalendáře v telefonu nebo počítači a budou se samy aktualizovat. Žádný účet nepotřebujete.",
        )}
      </p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {CALENDAR_FEED_KINDS.map((kind) => (
          <FeedCard key={kind} kind={kind} />
        ))}
      </ul>
      <p className="mt-4 text-sm text-fg-subtle">
        {t(
          "The calendars are updated once a day. Google Calendar picks up changes up to a day later.",
          "Kalendáře se aktualizují jednou denně. Google Kalendář si změny načte až o den později.",
        )}
      </p>
    </section>
  );
}

function FeedCard({ kind }: { kind: CalendarFeedKind }) {
  const locale = useLocale();
  const t = useT();
  const [copied, markCopied] = useTransientFlag(3000);
  const [copying, setCopying] = useState(false);
  const url = calendarFeedUrl(kind, locale);
  const Icon = kind === "cinema" ? Clapperboard : Tv;
  const name = kind === "cinema"
    ? t("In cinemas", "Premiéry v kinech")
    : t("New episodes", "Nové díly seriálů");
  const headingId = `calendar-feed-${kind}`;

  async function copy() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(url);
      markCopied();
    } catch {
      toast.showToast(
        t(`Copy the address yourself: ${url}`, `Zkopírujte si adresu ručně: ${url}`),
        "info",
      );
    } finally {
      setCopying(false);
    }
  }

  return (
    <li className="panel flex flex-col p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <h3 id={headingId} className="text-lg font-semibold text-fg">{name}</h3>
      </div>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-fg-muted">
        {kind === "cinema"
          ? t(
              "The most anticipated films opening in US cinemas over the next three months.",
              "Nejočekávanější filmy, které jdou do českých kin v příštích třech měsících.",
            )
          : t(
              "New episodes and seasons of the most popular series on Netflix, Disney+, HBO Max and other services, six weeks ahead.",
              "Nové díly a série nejpopulárnějších seriálů na Netflixu, Disney+, HBO Max a dalších službách, šest týdnů dopředu.",
            )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={webcalUrl(url)}
          className="btn btn-primary btn-sm"
          aria-label={t(`Subscribe: ${name}`, `Odebírat: ${name}`)}
        >
          <CalendarPlus className="size-4" aria-hidden="true" />
          {t("Subscribe", "Odebírat")}
        </a>
        <a
          href={googleCalendarUrl(url)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary btn-sm"
          aria-label={t(`Add to Google Calendar: ${name}`, `Přidat do Google Kalendáře: ${name}`)}
        >
          {t("Google Calendar", "Google Kalendář")}
        </a>
        <button
          type="button"
          onClick={copy}
          disabled={copying}
          className="btn btn-ghost btn-sm"
          aria-label={t(`Copy the address: ${name}`, `Kopírovat adresu: ${name}`)}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? t("Copied", "Zkopírováno") : t("Copy address", "Kopírovat adresu")}
        </button>
      </div>
    </li>
  );
}
