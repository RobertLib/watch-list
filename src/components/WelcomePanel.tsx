"use client";

import { useMemo, useSyncExternalStore } from "react";
import { X, Settings, Globe, Filter, ArrowRight } from "lucide-react";
import Link from "@/i18n/Link";
import { LogoMark } from "@/components/Logo";
import {
  dismissWelcomePanel,
  isWelcomeDismissed,
  subscribeToWelcomeDismissal,
} from "@/lib/welcome-panel";
import { useT } from "@/i18n/LocaleProvider";

interface WelcomePanelProps {
  hasUserSettings: boolean;
}

export function WelcomePanel({ hasUserSettings }: WelcomePanelProps) {
  const t = useT();
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const isDismissed = useSyncExternalStore(
    subscribeToWelcomeDismissal,
    isWelcomeDismissed,
    () => false,
  );

  const isVisible = useMemo(() => {
    if (!isClient) return false;
    return !isDismissed && !hasUserSettings;
  }, [isClient, isDismissed, hasUserSettings]);

  if (!isVisible) {
    return null;
  }

  return (
    // A `section` with an accessible name is a `region` landmark already, which
    // is what this is. It used to claim `role="banner"` – the landmark for the
    // site's own header – from inside `<main>`, where that is either ignored or
    // simply untrue.
    <section
      className="panel relative isolate animate-fade-up overflow-hidden p-6 shadow-[var(--shadow-card)] sm:p-8 lg:p-10"
      aria-labelledby="welcome-title"
    >
      {/* A soft marigold wash from the corner the eye starts in – enough to make
          this the warm spot on the page, not so much that it reads as an ad. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 -top-40 size-[30rem] rounded-full bg-accent/[0.13] blur-3xl" />
        <div className="absolute inset-0 bg-linear-to-br from-accent/[0.07] via-transparent to-transparent" />
        <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-accent/40 via-accent/10 to-transparent" />
      </div>

      <button
        type="button"
        onClick={dismissWelcomePanel}
        className="btn btn-ghost btn-icon absolute right-3 top-3 h-10 sm:right-4 sm:top-4"
        aria-label={t("Close welcome panel", "Zavřít uvítací panel")}
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      {/* Intro, then the two settings worth making, then the way on. On a wide
          screen the settings move into a column of their own and the buttons
          stay under the words they answer. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-14 lg:gap-y-8">
        <div className="lg:col-start-1 lg:row-start-1">
          <div
            className="mb-6 grid size-14 place-items-center rounded-2xl bg-white/[0.05] shadow-[var(--shadow-glow)] ring-1 ring-inset ring-line"
            role="img"
            aria-label={t("Movie icon", "Ikona filmu")}
          >
            <LogoMark className="size-9" />
          </div>
          <h2
            id="welcome-title"
            className="heading-display text-4xl text-fg sm:text-5xl"
          >
            {t("Welcome to WatchList!", "Vítejte na WatchListu!")}
          </h2>
          <p className="mt-3 text-lg text-fg-muted">
            {t("Discover the best movies & TV shows", "Objevujte nejlepší filmy a seriály")}
          </p>
          <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-fg-subtle">
            {t(
              "WatchList helps you discover amazing movies and TV shows from around the world. Stay on top of trends, find your next favorite content, and never miss what's important.",
              "WatchList vám pomůže objevit skvělé filmy a seriály z celého světa. Mějte přehled o trendech, najděte si další oblíbený titul a nepropásněte nic důležitého.",
            )}
          </p>
        </div>

        <div className="rounded-2xl bg-white/[0.03] p-5 ring-1 ring-inset ring-line sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <h3 className="mb-5 flex items-center gap-2 text-sm font-semibold text-fg">
            <Settings className="size-4 text-accent" aria-hidden="true" />
            {t("Customize your experience", "Přizpůsobte si WatchList")}
          </h3>
          <div className="space-y-5">
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Globe className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="font-medium text-fg">
                  {t("Set your region", "Nastavte si region")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-fg-subtle">
                  {t(
                    "For more accurate availability and release date information",
                    "Pro přesnější údaje o dostupnosti a termínech premiér",
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Filter className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="font-medium text-fg">
                  {t("Filter content", "Filtrujte obsah")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-fg-subtle">
                  {t(
                    "Show only movies and TV shows available on streaming platforms",
                    "Zobrazujte jen filmy a seriály dostupné na streamovacích službách",
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:col-start-1 lg:row-start-2 lg:self-end">
          <Link
            href="/profile"
            prefetch={false}
            className="btn btn-primary group"
            aria-label={t(
              "Go to profile settings to customize your experience",
              "Přejít do nastavení profilu a přizpůsobit si WatchList",
            )}
          >
            <Settings className="size-[18px]" aria-hidden="true" />
            {t("Set up profile", "Nastavit profil")}
            <ArrowRight
              className="size-[18px] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <button
            type="button"
            onClick={dismissWelcomePanel}
            className="btn btn-ghost"
            aria-label={t("Dismiss welcome panel", "Skrýt uvítací panel")}
          >
            {t("Maybe later", "Možná později")}
          </button>
        </div>
      </div>
    </section>
  );
}
