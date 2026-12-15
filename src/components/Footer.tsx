import { Code2, Heart } from "lucide-react";
import { Logo } from "./Logo";
import Link from "@/i18n/Link";
import { LanguageSwitch } from "@/i18n/LanguageSwitch";
import { t as translate, type Locale } from "@/i18n/locale";

export function Footer({ locale = "en" }: { locale?: Locale }) {
  const t = (en: string, cs: string) => translate(locale, en, cs);
  return (
    <footer
      className="relative mt-24 border-t border-line bg-linear-to-b from-surface/60 to-canvas"
      role="contentinfo"
    >
      <div className="page-container pt-16 pb-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.2fr_2fr]">
          {/* About */}
          <div>
            <h3 className="sr-only">{t("About WatchList", "O WatchListu")}</h3>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fg-subtle">
              {t(
                "Discover the best movies and TV shows across all streaming platforms. Never miss what's trending and find your next favorite watch.",
                "Objevujte nejlepší filmy a seriály napříč všemi streamovacími službami. Nic populárního vám neuteče a další oblíbený titul najdete snadno.",
              )}
            </p>
            <LanguageSwitch className="mt-6 h-9 bg-white/[0.06] px-3.5 ring-1 ring-line ring-inset hover:bg-white/10" />
          </div>

          <div className="grid grid-cols-1 gap-10 sm:grid-cols-3">

          {/* Links */}
          <div>
            <h3 className="eyebrow mb-5 text-fg-subtle">
              {t("Quick Links", "Rychlé odkazy")}
            </h3>
            <nav
              className="space-y-3"
              aria-label={t("Footer navigation", "Navigace v patičce")}
            >
              <Link
                href="/movies"
                prefetch={false}
                className="footer-link"
              >
                {t("Popular Movies", "Populární filmy")}
              </Link>
              <Link
                href="/tv-shows"
                prefetch={false}
                className="footer-link"
              >
                {t("Popular TV Shows", "Populární seriály")}
              </Link>
              <Link
                href="/genres"
                prefetch={false}
                className="footer-link"
              >
                {t("Browse Genres", "Procházet žánry")}
              </Link>
              <Link
                href="/streaming"
                prefetch={false}
                className="footer-link"
              >
                {t("What's new on Netflix & co.", "Novinky na Netflixu a spol.")}
              </Link>
              <Link
                href="/awards"
                prefetch={false}
                className="footer-link"
              >
                {t("Oscar & Emmy winners", "Oscarové filmy a Český lev")}
              </Link>
              <Link
                href="/people"
                prefetch={false}
                className="footer-link"
              >
                {t("People", "Osobnosti")}
              </Link>
              {/* Every title and person with a page, two clicks from every
                  page: some had no other link to them (`@/lib/a-z`). */}
              <Link
                href="/a-z"
                prefetch={false}
                className="footer-link"
              >
                {t("A–Z Index", "Rejstřík A–Z")}
              </Link>
              <Link
                href="/about"
                prefetch={false}
                className="footer-link"
              >
                {t("About WatchList", "O WatchListu")}
              </Link>
            </nav>
          </div>

          {/* The things that answer "what now" rather than "what exists". */}
          <div>
            <h3 className="eyebrow mb-5 text-fg-subtle">
              {t("Decide & Play", "Vybírejte a hrajte")}
            </h3>
            <nav
              className="space-y-3"
              aria-label={t("Tools and games", "Nástroje a hry")}
            >
              <Link
                href="/tonight"
                prefetch={false}
                className="footer-link"
              >
                {t("What to watch tonight", "Co dnes večer sledovat")}
              </Link>
              <Link
                href="/moods"
                prefetch={false}
                className="footer-link"
              >
                {t("Browse by mood", "Podle nálady")}
              </Link>
              <Link
                href="/match"
                prefetch={false}
                className="footer-link"
              >
                {t("What should we watch?", "Na co se podíváme?")}
              </Link>
              <Link
                href="/pick"
                prefetch={false}
                className="footer-link"
              >
                {t("Pick a movie together", "Výběr filmu ve dvou")}
              </Link>
              <Link
                href="/daily"
                prefetch={false}
                className="footer-link"
              >
                {t("Daily film puzzle", "Denní filmová hádanka")}
              </Link>
              <Link
                href="/daily/higher-lower"
                prefetch={false}
                className="footer-link"
              >
                {t("Higher or lower", "Vyšší, nebo nižší")}
              </Link>
              <Link
                href="/lists"
                prefetch={false}
                className="footer-link"
              >
                {t("Your lists", "Vaše seznamy")}
              </Link>
              <Link
                href="/ratings"
                prefetch={false}
                className="footer-link"
              >
                {t("Everything you rated", "Vše, co jste ohodnotili")}
              </Link>
              <Link
                href="/stats"
                prefetch={false}
                className="footer-link"
              >
                {t("Your stats", "Vaše statistiky")}
              </Link>
              <Link
                href="/import"
                prefetch={false}
                className="footer-link"
              >
                {t("Import from Letterboxd, IMDb, Trakt", "Import z Letterboxd, IMDb, Trakt")}
              </Link>
              <Link
                href="/tv-time-alternative"
                prefetch={false}
                className="footer-link"
              >
                {t("TV Time alternative", "Alternativa k TV Time")}
              </Link>
            </nav>
          </div>

          {/* Data Sources */}
          <div>
            <h3 className="eyebrow mb-5 text-fg-subtle">
              {t("Data Sources", "Zdroje dat")}
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-fg-muted">
              {t("Powered by", "Data poskytuje")}{" "}
              <a
                href="https://www.themoviedb.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="link rounded"
                aria-label={t(
                  "Visit The Movie Database website (opens in new tab)",
                  "Web The Movie Database (otevře se v nové kartě)",
                )}
              >
                The Movie Database (TMDb)
              </a>
            </p>
            <p className="mb-4 text-sm leading-relaxed text-fg-muted">
              {t("Streaming availability by", "Dostupnost na streamovacích službách:")}{" "}
              <a
                href="https://www.justwatch.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="link rounded"
                aria-label={t(
                  "Visit JustWatch website (opens in new tab)",
                  "Web JustWatch (otevře se v nové kartě)",
                )}
              >
                JustWatch
              </a>
              {t(", via TMDb.", ", přes TMDb.")}
            </p>
            <a
              href="https://github.com/RobertLib/watch-list"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              aria-label={t(
                "View source code on GitHub (opens in new tab)",
                "Zdrojový kód na GitHubu (otevře se v nové kartě)",
              )}
            >
              <Code2 className="size-4" aria-hidden="true" />
              {t("View on GitHub", "Zdrojový kód na GitHubu")}
            </a>
          </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-line pt-8 text-sm text-fg-subtle md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} WatchList.{" "}
            {t("All rights reserved.", "Všechna práva vyhrazena.")}
          </p>
          <p className="flex items-center gap-1.5">
            {t("Made with", "Vytvořeno s")}{" "}
            <Heart
              className="size-3.5 fill-accent text-accent"
              aria-label={t("love", "láskou")}
            />{" "}
            {t("for movie lovers", "pro milovníky filmů")}
          </p>
        </div>
      </div>
    </footer>
  );
}
