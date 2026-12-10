"use client";

import { Suspense, type ReactNode } from "react";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Flame,
  History,
  Lightbulb,
  Scale,
  Search,
  type LucideIcon,
} from "lucide-react";
import { DailyGame } from "@/components/DailyGame";
import { DailyStreakPanel } from "@/components/DailyStreakPanel";
import { NotFoundNotice } from "@/components/NotFoundNotice";
import {
  isPlayableDay,
  puzzleNumberForDay,
  todayUtc,
} from "@/lib/daily-puzzle";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useT } from "@/i18n/LocaleProvider";

/**
 * The daily puzzle: today's by default, or one out of the archive via `?day=`.
 *
 * Those were two routes. They are one page with a branch now, which is what the
 * query-string addressing buys – and it suits them, because the archived board
 * is the same board with a different header.
 */
export function DailyContent() {
  return (
    <Suspense fallback={<TodaysPuzzle />}>
      <DailyPuzzle />
    </Suspense>
  );
}

function DailyPuzzle() {
  const searchParams = useSearchParams();
  const requestedDay = searchParams.get("day");

  if (!requestedDay) return <TodaysPuzzle />;

  return <ArchivedPuzzle day={requestedDay} />;
}

/**
 * One puzzle out of the archive.
 *
 * A future day is the case that matters: the schedule is a pure function of the
 * date, so serving one would hand out an answer nobody has earned yet.
 */
function ArchivedPuzzle({ day }: { day: string }) {
  const t = useT();
  const playable = isPlayableDay(day, todayUtc());

  useDocumentTitle(
    playable
      ? t(
          `Daily Puzzle #${puzzleNumberForDay(day)}`,
          `Denní hádanka #${puzzleNumberForDay(day)}`,
        )
      : t("Puzzle not found", "Hádanka nenalezena"),
  );

  if (!playable) {
    return (
      <NotFoundNotice
        title={t("Puzzle not found", "Hádanka nenalezena")}
        description={t(
          "That is not a day the archive has a puzzle for – tomorrow's is not out yet.",
          "Pro tenhle den archiv žádnou hádanku nemá – ta zítřejší ještě nevyšla.",
        )}
        backHref="/daily/archive"
        backLabel={t("Browse the archive", "Projít archiv")}
      />
    );
  }

  return (
    <div className="page-container pb-8 pt-8 sm:pt-12">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 max-w-2xl animate-fade-up sm:mb-10">
          <Link
            href="/daily/archive"
            prefetch={false}
            className="btn btn-ghost btn-sm -ml-3 mb-4 h-10"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Archive", "Archiv")}
          </Link>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            {t("Puzzle", "Hádanka")} #{puzzleNumberForDay(day)}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            {t(
              "Six guesses, same rules. Each wrong one sharpens the picture and unlocks a clue.",
              "Šest pokusů, stejná pravidla. Každý špatný tip zaostří obrázek a odemkne nápovědu.",
            )}
          </p>
        </div>

        <DailyGame day={day} />
      </div>
    </div>
  );
}

function TodaysPuzzle() {
  const t = useT();
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 max-w-2xl animate-fade-up sm:mb-10">
          <p className="eyebrow mb-3">
            {t("Daily film puzzle", "Denní filmová hádanka")}
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            {t("Guess the Movie", "Hádej film")}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            {t(
              "The daily film puzzle: one film a day, the same for everybody. Six guesses – each wrong one sharpens the picture and unlocks a clue.",
              "Denní filmová hádanka: jeden film denně, pro všechny stejný. Šest pokusů – každý špatný tip zaostří obrázek a odemkne nápovědu.",
            )}
          </p>
        </div>

        <DailyGame />

        <div className="mt-16 space-y-4 sm:mt-20">
          <DailyStreakPanel />

          <div className="grid gap-4 sm:grid-cols-2">
            <GameLink
              href="/daily/archive"
              icon={History}
              title={t("The archive", "Archiv")}
              description={t(
                "Every puzzle that has run so far. A day you missed is still there.",
                "Všechny hádanky, které už vyšly. Den, který jste vynechali, na vás pořád čeká.",
              )}
            />
            <GameLink
              href="/daily/higher-lower"
              icon={Scale}
              title={t("Higher or lower", "Vyšší, nebo nižší")}
              description={t(
                "Which film scored better? No daily limit – play until you get one wrong.",
                "Který film má lepší hodnocení? Bez denního limitu – hrajte, dokud se nespletete.",
              )}
            />
          </div>
        </div>

        {/* Part of the static shell, so the page says something to a first
            visitor while the board is still loading. */}
        <section
          aria-labelledby="how-to-play"
          className="mt-16 border-t border-line pt-12 sm:mt-20 sm:pt-16"
        >
          <h2 id="how-to-play" className="section-title mb-6 sm:mb-8">
            {t("How to play", "Jak hrát")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            <HowToStep icon={Eye}>
              {t(
                "You start with a heavily blurred still from one film. Everyone playing today gets the same one.",
                "Začínáte se silně rozmazaným záběrem z jednoho filmu. Všichni, kdo dnes hrají, dostanou ten stejný.",
              )}
            </HowToStep>
            <HowToStep icon={Search}>
              {/* Czech players can type either name: the film search matches
                  the Czech title and the original one alike, and a guess is
                  checked by its TMDB id, not by how it was spelled. */}
              {t(
                "Type a title and pick it from the list. Guesses are matched exactly, so you never have to worry about spelling or which edition of a title counts.",
                "Napište název – český i původní – a vyberte film ze seznamu. Tipy se porovnávají přesně, takže nemusíte řešit pravopis ani to, která verze názvu platí.",
              )}
            </HowToStep>
            <HowToStep icon={Lightbulb}>
              {t(
                "Every wrong guess sharpens the image and reveals a clue – decade first, then genre, runtime and tagline. The fifth reveals the director and the cast together, so your last guess gets every clue.",
                "Každý špatný tip zaostří obrázek a odhalí nápovědu – nejdřív desetiletí, pak žánr, stopáž a slogan. Pátý odhalí režiséra i obsazení najednou, takže k poslednímu tipu máte všechny nápovědy.",
              )}
            </HowToStep>
            <HowToStep icon={Flame}>
              {t(
                "Win within six guesses to keep your streak. Play tomorrow to extend it; skip a day and it starts over.",
                "Uhodněte film do šesti pokusů a vaše série pokračuje. Zahrajte si i zítra a prodlužte ji; vynecháte-li den, začínáte znovu od nuly.",
              )}
            </HowToStep>
          </ul>
        </section>
      </div>
    </div>
  );
}

/** A card linking to the archive or the other game, under today's board. */
function GameLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="panel group flex items-start gap-4 p-5 transition-[border-color,background-color] duration-200 hover:border-line-strong hover:bg-surface-2 sm:p-6"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold text-fg transition-colors group-hover:text-accent">
          {title}
        </h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-fg-muted">
          {description}
        </p>
      </div>
      <ArrowRight
        className="mt-1 size-5 shrink-0 text-fg-subtle transition-[color,translate] duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-1 group-hover:text-fg"
        aria-hidden="true"
      />
    </Link>
  );
}

/** One line of "How to play", with a picture of what it is about. */
function HowToStep({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-4 rounded-2xl border border-line bg-surface/60 p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-fg-muted">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <p className="text-[0.9375rem] leading-relaxed text-fg-muted">{children}</p>
    </li>
  );
}
