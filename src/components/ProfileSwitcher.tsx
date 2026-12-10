"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Pencil, Plus, RefreshCw, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "@/components/Toast";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useWatched } from "@/contexts/WatchedContext";
import { useEpisodeProgress } from "@/contexts/EpisodeProgressContext";
import {
  createProfile,
  DEFAULT_PROFILE,
  deleteProfile,
  getActiveProfileId,
  getProfiles,
  MAX_PROFILE_NAME_LENGTH,
  MAX_PROFILES,
  profileDisplayName,
  renameProfile,
  subscribeProfiles,
  switchProfileWithResult,
  type Profile,
} from "@/lib/profiles";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, type PluralForms } from "@/i18n/format";

const PROFILES = {
  en: ["profile", "profiles"],
  cs: ["profil", "profily", "profilů"],
} satisfies PluralForms;

/**
 * Avatar tints, from the accent and the warm neutrals. A profile keeps the same
 * one for as long as it exists – picked by its id, not its place in the list,
 * so deleting someone does not recolour everyone after them.
 */
const AVATAR_TINTS = [
  "bg-accent-soft text-accent",
  "bg-white/[0.1] text-fg",
  "bg-warning-soft text-warning",
  "bg-surface-3 text-fg-muted",
  "bg-accent/25 text-accent-strong",
] as const;

function avatarTint(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length];
}

/**
 * Who is watching.
 *
 * Switching reloads the page on purpose: every context in the app read its store
 * once on mount, and quietly leaving them holding the previous person's watchlist
 * would be worse than the half-second.
 */
export function ProfileSwitcher() {
  const { refreshWatchlist } = useWatchlist();
  const { refreshWatched } = useWatched();
  const { refreshProgress } = useEpisodeProgress();
  const [profiles, setProfiles] = useState<Profile[]>([DEFAULT_PROFILE]);
  const [activeId, setActiveId] = useState(DEFAULT_PROFILE.id);
  const [newName, setNewName] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [requiresReload, setRequiresReload] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const locale = useLocale();
  const t = useT();
  const shownName = (profile: Profile) => profileDisplayName(profile, locale);

  /**
   * Whether `name` is taken only on screen: another profile is still stored
   * under a placeholder ("Me") that this page shows translated ("Já"). The
   * roster's own check compares stored names and would let a second "Já"
   * in beside it. In English what is shown is what is stored, so this never
   * answers yes there. Checked against the roster on screen: it is the one
   * whose names the visitor is reading.
   */
  const isShownNameTaken = (name: string, exceptId?: string) =>
    profiles.some((profile) => {
      const shown = shownName(profile);
      return (
        profile.id !== exceptId &&
        shown !== profile.name &&
        shown.toLocaleLowerCase() === name.toLocaleLowerCase()
      );
    });

  // Which row is in edit mode, and what has been typed into it. One pair rather
  // than per-row state because only one row can be edited at a time.
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  // Which row is asking "really?". Deleting a profile takes their watchlist,
  // ratings and ticks with it and there is no undo, so the bin icon only opens
  // this – the same inline step the lists page and the ranking use.
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const refreshProfiles = () => {
      setProfiles(getProfiles());
      setActiveId(getActiveProfileId());
      setHasLoaded(true);
    };
    refreshProfiles();
    return subscribeProfiles(refreshProfiles);
  }, []);

  async function select(profileId: string) {
    if (requiresReload || saving.current || profileId === activeId) return;

    saving.current = true;
    setIsSaving(true);
    try {
      const result = await switchProfileWithResult(profileId);
      if (!result.ok) {
        if (!result.rolledBack) {
          // Storage adopted a different owner before the switch failed. Read
          // that owner's data before offering a reload to finish recovery.
          refreshWatchlist();
          refreshWatched();
          refreshProgress();
          setRequiresReload(true);
          return;
        }
        toast.showToast(t("Could not switch profile", "Profil se nepodařilo přepnout"), "error");
        return;
      }

      // A full reload rather than router navigation: the contexts hold the old
      // profile's data in memory and only read storage when they mount. That
      // includes a profile another tab had already switched to before this
      // tab heard about it – the switch succeeds, and this page catches up.
      window.location.reload();
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (requiresReload || saving.current) return;

    const trimmed = newName.trim();
    if (!trimmed) return;

    if (isShownNameTaken(trimmed)) {
      toast.showToast(duplicateMessage(trimmed), "error");
      return;
    }

    saving.current = true;
    setIsSaving(true);
    try {
      const created = await createProfile(trimmed);
      if (!created) {
        // The two refusals worth naming. A generic "could not add" reads as a bug
        // when the real answer is "there is already a Tom".
        const currentProfiles = getProfiles();
        const isDuplicate = currentProfiles.some(
          (profile) =>
            profile.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
        );

        toast.showToast(
          currentProfiles.length >= MAX_PROFILES
            ? t(
                `One browser holds up to ${MAX_PROFILES} profiles`,
                `Jeden prohlížeč pojme nejvýš ${formatCount(MAX_PROFILES, locale, PROFILES)}`,
              )
            : isDuplicate
              ? duplicateMessage(trimmed)
              : t("Could not add that profile", "Profil se nepodařilo přidat"),
          "error",
        );
        return;
      }

      setProfiles(getProfiles());
      setNewName("");
      toast.showToast(
        t(
          `Added "${created.name}" – switch to start their list`,
          `Profil „${shownName(created)}“ je přidaný – přepněte na něj a začněte jeho seznam`,
        ),
        "success",
      );
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  function startRename(profile: Profile) {
    if (requiresReload || saving.current) return;
    setRenamingId(profile.id);
    setDraft(shownName(profile));
  }

  function duplicateMessage(name: string): string {
    return t(
      `There is already a profile called "${name}"`,
      `Profil „${name}“ už existuje`,
    );
  }

  async function commitRename(event: React.FormEvent, profile: Profile) {
    event.preventDefault();
    if (requiresReload || saving.current) return;

    const trimmed = draft.trim();
    // An unchanged name is a cancel, not a failure – it is what pressing Enter
    // straight after opening the field does. The field opens on the name as
    // shown, which for a placeholder is not the stored one.
    if (!trimmed || trimmed === profile.name || trimmed === shownName(profile)) {
      setRenamingId(null);
      return;
    }

    if (isShownNameTaken(trimmed, profile.id)) {
      toast.showToast(duplicateMessage(trimmed), "error");
      return;
    }

    saving.current = true;
    setIsSaving(true);
    try {
      if (!(await renameProfile(profile.id, trimmed))) {
        toast.showToast(
          getProfiles().some(
            (other) =>
              other.id !== profile.id &&
              other.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
          )
            ? duplicateMessage(trimmed)
            : t("Could not rename that profile", "Profil se nepodařilo přejmenovat"),
          "error",
        );
        return;
      }

      setProfiles(getProfiles());
      setRenamingId(null);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  async function remove(profile: Profile) {
    if (requiresReload || saving.current) return;
    setConfirmingDeleteId(null);

    saving.current = true;
    setIsSaving(true);
    try {
      if (!(await deleteProfile(profile.id))) {
        // The button is only rendered for a profile that is neither the default
        // nor the active one, so the usual refusal is the browser declining the
        // write – out of quota, or a private window storing nothing. Naming the
        // wrong one sends the visitor off to switch profiles for no reason.
        toast.showToast(
          profile.id === activeId
            ? t("Switch to another profile first", "Nejdřív přepněte na jiný profil")
            : t(
                `Could not delete "${profile.name}" – this browser refused to save the change`,
                `Profil „${shownName(profile)}“ se nepodařilo smazat – prohlížeč odmítl změnu uložit`,
              ),
          "error",
        );
        return;
      }

      setProfiles(getProfiles());
      toast.showToast(
        t(`Deleted "${profile.name}"`, `Profil „${shownName(profile)}“ je smazaný`),
        "success",
      );
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="profiles-heading"
      className="panel p-5 sm:p-7 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 lg:p-8"
    >
      <div className="mb-6 lg:mb-0">
        <h2
          id="profiles-heading"
          className="flex items-center gap-3 text-lg font-semibold text-fg lg:flex-col lg:items-start lg:gap-4"
        >
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent ring-1 ring-inset ring-line"
            aria-hidden="true"
          >
            <Users className="size-5" />
          </span>
          {t("Who is watching", "Kdo se dívá")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t(
            "One browser, separate watchlists. Everything personal – saved titles, episode ticks, ratings, lists, puzzle streak – belongs to whoever is active. Region and platform settings are shared.",
            "Jeden prohlížeč, oddělené seznamy. Vše osobní – uložené tituly, odškrtnuté epizody, hodnocení, vlastní seznamy, série v hádankách – patří tomu, kdo je právě aktivní. Nastavení regionu a streamovacích služeb je společné.",
          )}
        </p>
      </div>

      <div className="min-w-0 space-y-4 lg:pt-1">
        {requiresReload && (
          <div
            role="alert"
            className="space-y-3 rounded-2xl bg-danger-soft p-4 ring-1 ring-inset ring-danger/25"
          >
            <p className="flex items-center gap-2 font-semibold text-danger">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {t("Profile switch failed", "Přepnutí profilu se nezdařilo")}
            </p>
            <p className="text-sm leading-relaxed text-fg-muted">
              {t(
                "The active profile changed before the switch could finish. Reload to read the currently saved profile before switching again.",
                "Aktivní profil se změnil dřív, než se přepnutí stihlo dokončit. Než přepnete znovu, načtěte stránku, ať se načte aktuálně uložený profil.",
              )}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-danger btn-sm"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t("Reload saved data", "Znovu načíst uložená data")}
            </button>
          </div>
        )}

        {/* A pending save marks the controls aria-disabled rather than disabling
            the fieldset: native `disabled` blurred the button or field just used,
            and keyboard focus fell to the top of the page. The `saving` guard in
            every handler refuses a second action meanwhile, and the text fields
            go read-only so nothing typed is lost when a save resets them. Only
            a failed switch that needs a reload disables them outright. */}
        <fieldset
          disabled={requiresReload}
          aria-disabled={isSaving || undefined}
          aria-busy={isSaving}
          className="min-w-0 space-y-3 transition-opacity disabled:opacity-60 aria-disabled:opacity-60"
        >
          <legend className="sr-only">{t("Profile controls", "Správa profilů")}</legend>
          <ul className="space-y-2">
            {profiles.map((profile) => {
              const isActive = hasLoaded && profile.id === activeId;
              const isRenaming = renamingId === profile.id;
              const name = shownName(profile);

              return (
                <li key={profile.id}>
                  <div
                    className={cn(
                      "flex min-h-16 flex-wrap items-center gap-x-1 gap-y-2 rounded-2xl py-2 pl-2.5 pr-1.5 transition-colors",
                      isActive
                        ? "bg-accent/[0.07] ring-1 ring-inset ring-accent/30"
                        : "bg-white/[0.03] ring-1 ring-inset ring-line hover:bg-white/[0.05]",
                    )}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(event) => commitRename(event, profile)}
                        className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                      >
                        <span
                          className={cn(
                            "grid size-10 shrink-0 place-items-center rounded-full font-display text-lg",
                            avatarTint(profile.id),
                            isActive && "ring-2 ring-accent ring-offset-2 ring-offset-surface",
                          )}
                          aria-hidden="true"
                        >
                          {name.slice(0, 1).toUpperCase()}
                        </span>
                        <input
                          autoFocus
                          value={draft}
                          readOnly={isSaving}
                          maxLength={MAX_PROFILE_NAME_LENGTH}
                          onChange={(event) => setDraft(event.target.value)}
                          aria-label={t(`Rename ${profile.name}`, `Přejmenovat profil „${name}“`)}
                          className="field h-10 min-w-0 flex-1 basis-36"
                        />
                        <div className="flex gap-1">
                          <button type="submit" className="btn btn-secondary btn-sm h-10">
                            <Check className="size-4" aria-hidden="true" />
                            {t("Save", "Uložit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="btn btn-ghost btn-sm h-10"
                          >
                            {t("Cancel", "Zrušit")}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <button
                          onClick={() => select(profile.id)}
                          disabled={isActive}
                          className="group/switch mr-1 flex min-h-12 min-w-[8.5rem] flex-1 items-center gap-3 rounded-xl text-left disabled:cursor-default"
                        >
                          <span
                            className={cn(
                              "grid size-10 shrink-0 place-items-center rounded-full font-display text-lg transition-transform duration-300 ease-[var(--ease-out-expo)]",
                              avatarTint(profile.id),
                              isActive
                                ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
                                : "group-hover/switch:scale-105",
                            )}
                            aria-hidden="true"
                          >
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                          <span
                            className={cn(
                              "min-w-0 truncate font-medium",
                              isActive ? "text-fg" : "text-fg-muted group-hover/switch:text-fg",
                            )}
                          >
                            {name}
                          </span>
                          {isActive && (
                            <span className="tag shrink-0 bg-accent-soft text-accent">
                              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                              {t("active", "aktivní")}
                            </span>
                          )}
                        </button>

                        {/* Every profile, the default one included: "Me" is a
                            placeholder, and it is the row most people want to put
                            their own name on. */}
                        <button
                          onClick={() => startRename(profile)}
                          aria-label={t(`Rename ${profile.name}`, `Přejmenovat profil „${name}“`)}
                          className="btn btn-ghost btn-sm btn-icon size-10 shrink-0"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>

                        {profile.id !== DEFAULT_PROFILE.id &&
                          !isActive &&
                          (confirmingDeleteId === profile.id ? (
                            <span className="ml-auto flex shrink-0 animate-scale-in items-center gap-1">
                              <button
                                onClick={() => remove(profile)}
                                aria-label={t(
                                  `Yes, delete ${profile.name} and their data`,
                                  `Ano, smazat profil „${name}“ i s jeho daty`,
                                )}
                                className="btn btn-danger btn-sm h-10"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                                {t("Delete", "Smazat")}
                              </button>
                              <button
                                onClick={() => setConfirmingDeleteId(null)}
                                className="btn btn-ghost btn-sm h-10"
                              >
                                {t("Cancel", "Zrušit")}
                              </button>
                            </span>
                          ) : (
                            <button
                              onClick={() => setConfirmingDeleteId(profile.id)}
                              aria-label={t(
                                `Delete ${profile.name} and their data`,
                                `Smazat profil „${name}“ i s jeho daty`,
                              )}
                              className="btn btn-ghost btn-sm btn-icon size-10 shrink-0 hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {profiles.length < MAX_PROFILES && (
            <form
              onSubmit={add}
              className="flex items-center gap-2 rounded-2xl border border-dashed border-line-strong py-2 pl-2.5 pr-2 transition-colors focus-within:border-accent/50 hover:border-fg-subtle/50"
            >
              <span
                className="grid size-10 shrink-0 place-items-center rounded-full bg-white/[0.04] text-fg-subtle"
                aria-hidden="true"
              >
                <UserPlus className="size-[18px]" />
              </span>
              <label htmlFor="new-profile" className="sr-only">
                {t("New profile name", "Jméno nového profilu")}
              </label>
              <input
                id="new-profile"
                value={newName}
                readOnly={isSaving}
                maxLength={MAX_PROFILE_NAME_LENGTH}
                onChange={(event) => setNewName(event.target.value)}
                placeholder={t("Add someone…", "Přidat někoho…")}
                className="field h-10 min-w-0 flex-1"
              />
              <button type="submit" className="btn btn-secondary btn-sm h-10 shrink-0">
                <Plus className="size-4" aria-hidden="true" />
                {t("Add", "Přidat")}
              </button>
            </form>
          )}
        </fieldset>

        <p className="text-xs leading-relaxed text-fg-subtle">
          {t(
            "Each profile keeps its own lists, ratings and progress. Switching profiles updates every open tab in this browser. The backup on this page covers every profile.",
            "Každý profil má vlastní seznamy, hodnocení a rozkoukané seriály. Přepnutí profilu se projeví ve všech otevřených kartách tohoto prohlížeče. Záloha na této stránce zahrnuje všechny profily.",
          )}
        </p>
      </div>
    </section>
  );
}
