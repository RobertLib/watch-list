"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "@/i18n/Link";
import { ArrowRight, Check, ListChecks, ListPlus, Plus } from "lucide-react";
import { toast } from "@/components/Toast";
import {
  addToCollection,
  createCollection,
  getCollectionsSnapshot,
  getServerCollectionsSnapshot,
  isInCollection,
  MAX_COLLECTION_NAME_LENGTH,
  MAX_COLLECTION_ITEMS,
  MAX_COLLECTIONS,
  notifyCollectionsChanged,
  removeFromCollection,
  saveCollections,
  subscribeToCollections,
  type CollectionItem,
} from "@/lib/collections";
import { cn } from "@/lib/utils";
import { storageRefusedMessage } from "@/lib/media-list";
import { DEFAULT_PROFILE_ID, getActiveProfileId, subscribeProfiles } from "@/lib/profiles";
import { withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm } from "@/i18n/format";

const getServerProfileId = () => DEFAULT_PROFILE_ID;

/**
 * Put a title on one of the visitor's named lists.
 *
 * Sits next to the watchlist bookmark on a detail page. The bookmark means "I mean to
 * watch this"; this means "this belongs with those other ones", which is a
 * different thought and the one that produces lists worth sharing.
 */
export function AddToListButton({
  item,
  className,
}: {
  item: CollectionItem;
  className?: string;
}) {
  const profileId = useSyncExternalStore(
    subscribeProfiles,
    getActiveProfileId,
    getServerProfileId,
  );
  return <ProfileAddToListButton key={profileId} item={item} className={className} profileId={profileId} />;
}

function ProfileAddToListButton({ item, className, profileId }: {
  item: CollectionItem;
  className?: string;
  profileId: string;
}) {
  const collections = useSyncExternalStore(
    subscribeToCollections,
    getCollectionsSnapshot,
    getServerCollectionsSnapshot,
  );
  const locale = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const mounted = useRef(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Dismissed by clicking away or pressing Escape, like every other panel here.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      // Escape during IME composition cancels the composition, not the picker.
      if (event.key !== "Escape" || event.isComposing) return;
      // Spent on the picker, so the header's Escape (search, menu) stands down.
      event.preventDefault();
      if (panelRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus();
      }
      setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const memberOf = collections.filter((collection) =>
    isInCollection(collection, item.id, item.mediaType),
  ).length;

  useLayoutEffect(() => {
    if (!open) return;

    function positionPanel() {
      const container = containerRef.current;
      const panel = panelRef.current;
      if (!container || !panel) return;

      // Detail actions can wrap with this button near either viewport edge.
      // Keep the whole picker, including its create control, within reach.
      const margin = 16;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const anchor = container.getBoundingClientRect();
      const width = panel.getBoundingClientRect().width;
      const left = Math.max(
        margin,
        Math.min(anchor.left, viewportWidth - margin - width),
      );
      panel.style.left = `${left - anchor.left}px`;
    }

    positionPanel();
    window.addEventListener("resize", positionPanel);
    return () => window.removeEventListener("resize", positionPanel);
  }, [open, memberOf]);

  const storageRefused = storageRefusedMessage(locale);
  const invalidName = t(
    "Enter a list name with visible characters",
    "Zadejte název seznamu, který obsahuje viditelné znaky",
  );

  function isCurrentProfile() {
    try {
      if (profileId === getActiveProfileId({ strict: true })) return true;
    } catch {
      toast.showToast(
        t(
          "Could not check your active profile. Reload the page and try again.",
          "Aktivní profil se nepodařilo ověřit. Načtěte stránku znovu a zkuste to ještě jednou.",
        ),
        "error",
      );
      return false;
    }

    setOpen(false);
    setNewName("");
    toast.showToast(
      t(
        "Your active profile changed. Reopen the list picker and try again.",
        "Aktivní profil se mezitím změnil. Otevřete výběr seznamů znovu a zkuste to ještě jednou.",
      ),
      "info",
    );
    return false;
  }

  async function mutate(operation: () => void) {
    if (saving.current || !isCurrentProfile()) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const handled = await withProfileRosterLock(() => {
        if (!mounted.current || !isCurrentProfile()) return true;
        withProfileStorage(profileId, operation);
        return true;
      }, false);
      if (!handled && mounted.current) toast.showToast(storageRefused, "error");
    } finally {
      saving.current = false;
      if (mounted.current) setIsSaving(false);
    }
  }

  async function toggle(collectionId: string, wasMember: boolean) {
    // Read only after obtaining the shared lock; keep the clicked checkbox's
    // intended state even if another tab changed its membership while we waited.
    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      const collection = latest.find((entry) => entry.id === collectionId);
      if (!collection) {
        toast.showToast(
          t(
            "That list is no longer available. Reopen the list picker and try again.",
            "Tento seznam už neexistuje. Otevřete výběr seznamů znovu a zkuste to ještě jednou.",
          ),
          "info",
        );
        return;
      }
      if (
        !wasMember &&
        !isInCollection(collection, item.id, item.mediaType) &&
        collection.items.length >= MAX_COLLECTION_ITEMS
      ) {
        notifyCollectionsChanged();
        toast.showToast(
          t(
            `"${collection.name}" is full (${MAX_COLLECTION_ITEMS} titles). Remove a title before adding another.`,
            `Seznam „${collection.name}“ je plný (${formatCount(MAX_COLLECTION_ITEMS, locale, {
              en: ["title", "titles"],
              cs: ["titul", "tituly", "titulů"],
            })}). Než přidáte další, nějaký titul odeberte.`,
          ),
          "error",
        );
        return;
      }
      const saved = saveCollections(
        wasMember
          ? removeFromCollection(
              latest,
              collectionId,
              item.id,
              item.mediaType,
            )
          : addToCollection(latest, collectionId, item),
      );
      if (!saved) toast.showToast(storageRefused, "error");
    });
  }

  async function createAndAdd(event: React.FormEvent) {
    event.preventDefault();
    if (saving.current || !isCurrentProfile()) return;

    const trimmed = newName.trim();
    if (!trimmed) {
      toast.showToast(invalidName, "error");
      return;
    }

    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      if (latest.length >= MAX_COLLECTIONS) {
        toast.showToast(
          t(
            "That is the most lists one browser can hold",
            "Víc seznamů se do jednoho prohlížeče nevejde",
          ),
          "error",
        );
        return;
      }

      const withNew = createCollection(latest, trimmed, [item]);
      // Sanitizing a name can leave it empty even after trim (for example U+200B).
      // A refused creation returns the original lists; never treat one as new.
      if (withNew === latest) {
        toast.showToast(invalidName, "error");
        return;
      }
      if (!saveCollections(withNew)) {
        toast.showToast(storageRefused, "error");
        return;
      }

      setNewName("");
      toast.showToast(
        t(`Added to "${withNew[0].name}"`, `Přidáno do seznamu „${withNew[0].name}“`),
        "success",
      );
    });
  }

  return (
    <div className={cn("relative", className)} ref={containerRef}>
      <button
        ref={triggerRef}
        onClick={() => setOpen(!open)}
        // A disclosure, like Share: expanded or not, and which panel it opens.
        // `aria-haspopup="true"` announced a menu, and the panel is not one –
        // no menu role, no arrow keys – so a screen reader promised behaviour
        // that was not there.
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        // Icon-only on a phone, where the action row has no room for every
        // label; the words stay in the button's name there, just not on screen.
        className="btn btn-secondary btn-lg max-sm:w-[3.25rem] max-sm:px-0"
      >
        {memberOf > 0 ? (
          <ListChecks className="size-5 text-accent" aria-hidden="true" />
        ) : (
          <ListPlus className="size-5" aria-hidden="true" />
        )}
        <span className="max-sm:sr-only">
          {memberOf > 0
            ? t(
                `On ${memberOf} list${memberOf === 1 ? "" : "s"}`,
                // "do" rather than "v": the preposition before a figure would
                // otherwise have to follow how the number is read (v 1, ve 2).
                `Uloženo do ${memberOf} ${pluralForm(memberOf, locale, {
                  en: ["list", "lists"],
                  cs: ["seznamu", "seznamů", "seznamů"],
                })}`,
              )
            : t("Add to list", "Přidat do seznamu")}
        </span>
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="popover absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-32px)] origin-top-left animate-scale-in space-y-2 p-2"
        >
          {collections.length > 0 && (
            <ul className="max-h-60 space-y-0.5 overflow-y-auto">
              {collections.map((collection) => {
                const isMember = isInCollection(
                  collection,
                  item.id,
                  item.mediaType,
                );

                return (
                  <li key={collection.id}>
                    <button
                      onClick={() => toggle(collection.id, isMember)}
                      // Not native `disabled`: browsers blur a disabled button,
                      // so ticking a list by keyboard dropped focus out of the
                      // open picker. `mutate` refuses a second write instead.
                      aria-disabled={isSaving}
                      aria-busy={isSaving}
                      aria-pressed={isMember}
                      className="flex min-h-10 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm text-fg transition-colors -outline-offset-2 hover:bg-white/[0.06] aria-disabled:cursor-wait"
                    >
                      <span
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-md transition-colors",
                          isMember
                            ? "bg-accent text-accent-ink"
                            : "ring-1 ring-inset ring-line-strong",
                        )}
                        aria-hidden="true"
                      >
                        {isMember && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {collection.name}
                      </span>
                      <span className="tabular shrink-0 text-xs text-fg-subtle">
                        {collection.items.length}
                        {collection.items.length >= MAX_COLLECTION_ITEMS &&
                          t(" · full", " · plný")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <form
            onSubmit={createAndAdd}
            className={cn(
              "flex gap-2",
              collections.length > 0 && "border-t border-line pt-2",
            )}
          >
            <label htmlFor={`new-list-${item.id}`} className="sr-only">
              {t("New list name", "Název nového seznamu")}
            </label>
            <input
              id={`new-list-${item.id}`}
              value={newName}
              // Read-only rather than disabled while saving, for the same
              // reason as the buttons: Enter in this box must not lose focus.
              readOnly={isSaving}
              aria-busy={isSaving}
              maxLength={MAX_COLLECTION_NAME_LENGTH}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={t("New list…", "Nový seznam…")}
              className="field h-10 min-w-0 flex-1 text-sm"
            />
            <button
              type="submit"
              aria-disabled={isSaving}
              aria-busy={isSaving}
              aria-label={t(
                "Create list and add this title",
                "Vytvořit seznam a přidat do něj tento titul",
              )}
              className="btn btn-icon h-10 shrink-0 bg-accent-soft text-accent ring-1 ring-inset ring-accent/30 hover:bg-accent/25 aria-disabled:cursor-wait"
            >
              <Plus className="size-[18px]" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </form>

          <Link
            href="/lists"
            prefetch={false}
            className="flex h-9 items-center justify-between rounded-xl px-2.5 text-xs font-medium text-fg-subtle transition-colors hover:bg-white/[0.06] hover:text-fg"
          >
            {t("Manage your lists", "Spravovat seznamy")}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
