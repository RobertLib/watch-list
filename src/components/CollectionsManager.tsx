"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { ListPlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ShareListButton } from "@/components/ShareListButton";
import { toast } from "@/components/Toast";
import {
  createCollection,
  deleteCollection,
  getCollectionsSnapshot,
  getServerCollectionsSnapshot,
  isInCollection,
  MAX_COLLECTION_NAME_LENGTH,
  MAX_COLLECTIONS,
  notifyCollectionsChanged,
  removeFromCollection,
  renameCollection,
  saveCollections,
  subscribeToCollections,
  toSharedRefs,
  type Collection,
  type CollectionItem,
} from "@/lib/collections";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn, createSlug, mediaItemKey } from "@/lib/utils";
import { mediaHref } from "@/lib/routes";
import { storageRefusedMessage } from "@/lib/media-list";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useHydrated } from "@/hooks/useHydrated";
import { withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";

/** Cancel queued actions when their card or rendered profile disappears. */
function useCollectionMutation(profileId: string, checkProfile: () => boolean) {
  const locale = useLocale();
  const refusedMessage = storageRefusedMessage(locale);
  const mounted = useRef(true);
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function mutate(operation: () => void) {
    if (saving.current || !checkProfile()) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const handled = await withProfileRosterLock(() => {
        if (!mounted.current || !checkProfile()) return true;
        withProfileStorage(profileId, operation);
        return true;
      }, false);
      if (!handled && mounted.current) toast.showToast(refusedMessage, "error");
    } finally {
      saving.current = false;
      if (mounted.current) setIsSaving(false);
    }
  }

  function saveCollectionChanges(collections: Collection[]): boolean {
    const saved = saveCollections(collections);
    if (!saved) toast.showToast(refusedMessage, "error");
    return saved;
  }

  return { mutate, isSaving, saveCollectionChanges };
}

/**
 * Named lists, and everything that can be done to them.
 *
 * The watchlist can only ever answer one question. These answer the others – and
 * unlike the watchlist, a named list is worth sending somebody, which is why the
 * share button sits on every one of them.
 */
export function CollectionsManager() {
  const { profileId, checkProfile } = useProfileGuard("list");

  // A profile switch must discard drafts, confirmations and share panels even
  // when imported backups gave both profiles identical lists and list IDs.
  return <ProfileCollectionsManager key={profileId} profileId={profileId} checkProfile={checkProfile} />;
}

function ProfileCollectionsManager({ profileId, checkProfile }: {
  profileId: string;
  checkProfile: () => boolean;
}) {
  const collections = useSyncExternalStore(
    subscribeToCollections,
    getCollectionsSnapshot,
    getServerCollectionsSnapshot,
  );
  // The prerendered page has no storage, so its snapshot is always empty. Until
  // the browser has read the real one, "No lists yet" would be a claim made to
  // everyone – including visitors with a dozen lists – so it waits.
  const hydrated = useHydrated();

  const t = useT();
  const [newName, setNewName] = useState("");
  const { mutate, isSaving, saveCollectionChanges } = useCollectionMutation(profileId, checkProfile);
  const invalidName = t(
    "Enter a list name with visible characters",
    "Zadejte název seznamu, který obsahuje viditelné znaky",
  );

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (isSaving || !checkProfile()) return;

    const trimmed = newName.trim();
    if (!trimmed) {
      toast.showToast(invalidName, "error");
      return;
    }

    // Read the live snapshot under the shared lock so a queued restore or edit
    // completes before we derive and save this change.
    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      if (latest.length >= MAX_COLLECTIONS) {
        notifyCollectionsChanged();
        toast.showToast(
          t(
            `That is the most lists one browser can hold`,
            "Víc seznamů se do jednoho prohlížeče nevejde",
          ),
          "error",
        );
        return;
      }

      const withNew = createCollection(latest, trimmed);
      if (withNew === latest) {
        toast.showToast(invalidName, "error");
        return;
      }
      if (!saveCollectionChanges(withNew)) return;
      setNewName("");
      toast.showToast(
        t(`Created "${withNew[0].name}"`, `Seznam „${withNew[0].name}“ je vytvořený`),
        "success",
      );
    });
  }

  return (
    <div className="space-y-10">
      <form onSubmit={create} className="panel p-5 sm:p-6">
        <label htmlFor="new-list" className="mb-3 block text-lg font-semibold text-fg">
          {t("New list", "Nový seznam")}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="new-list"
            type="text"
            value={newName}
            // Read-only rather than disabled while saving: browsers blur a
            // disabled field, so pressing Enter here used to drop focus.
            readOnly={isSaving}
            maxLength={MAX_COLLECTION_NAME_LENGTH}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={t("Films to show my dad", "Filmy, které ukážu tátovi")}
            className="field min-w-0 flex-1"
          />
          <button
            type="submit"
            aria-disabled={isSaving}
            aria-busy={isSaving}
            className="btn btn-primary aria-disabled:cursor-wait"
          >
            <Plus className="size-[18px]" aria-hidden="true" />
            {t("Create", "Vytvořit")}
          </button>
        </div>
      </form>

      {!hydrated ? (
        // The spinner's announcement only; on screen, cards in outline.
        <div>
          <LoadingSpinner className="sr-only" />
          <div className="space-y-4" aria-hidden="true">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="panel flex gap-5 p-5 sm:p-6">
                <div className="skeleton h-24 w-16 shrink-0 rounded-lg" />
                <div className="flex-1 pt-1">
                  <div className="skeleton h-6 w-48 max-w-full rounded-full" />
                  <div className="skeleton mt-3 h-3.5 w-20 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : collections.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-4">
          {collections.map((collection) => (
            <li key={collection.id}>
              <CollectionCard collection={collection} profileId={profileId} checkProfile={checkProfile} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CollectionCard({
  collection,
  profileId,
  checkProfile,
}: {
  collection: Collection;
  profileId: string;
  checkProfile: () => boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const [isRenaming, setIsRenaming] = useState(false);
  const [draft, setDraft] = useState(collection.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { mutate, isSaving, saveCollectionChanges } = useCollectionMutation(profileId, checkProfile);
  const listGone = t("That list is no longer available", "Tento seznam už neexistuje");
  const renameButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  // Leaving the rename form or the delete confirmation unmounts the control
  // that was just pressed, which would leave focus on the page body. Where it
  // should go once the swap has rendered – set only when that control actually
  // held focus, so a click that never focused it does not move anything.
  const focusAfterSwap = useRef<React.RefObject<HTMLButtonElement | null> | null>(null);
  useEffect(() => {
    focusAfterSwap.current?.current?.focus();
    focusAfterSwap.current = null;
  }, [isRenaming, confirmingDelete]);

  function focusAfterRender(
    pressed: HTMLElement,
    target: React.RefObject<HTMLButtonElement | null>,
  ) {
    // `pressed` may be the rename form, submitted from its input or Save.
    if (pressed.contains(document.activeElement)) focusAfterSwap.current = target;
  }

  function startRename() {
    if (isSaving || !checkProfile()) return;
    const current = withProfileStorage(profileId, () =>
      getCollectionsSnapshot().find((entry) => entry.id === collection.id),
    );
    if (!current) {
      notifyCollectionsChanged();
      toast.showToast(listGone, "info");
      return;
    }
    // A rename in another tab may have arrived since this card mounted.
    setDraft(current.name);
    setIsRenaming(true);
  }

  async function commitRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      const current = latest.find((entry) => entry.id === collection.id);
      if (!current) {
        notifyCollectionsChanged();
        toast.showToast(listGone, "info");
        return;
      }
      const renamed = renameCollection(latest, collection.id, draft);
      if (renamed === latest) {
        toast.showToast(
          t(
            "Enter a list name with visible characters",
            "Zadejte název seznamu, který obsahuje viditelné znaky",
          ),
          "error",
        );
        return;
      }
      if (renamed.find((entry) => entry.id === collection.id)?.name === current.name) {
        notifyCollectionsChanged();
        focusAfterRender(form, renameButtonRef);
        setIsRenaming(false);
        return;
      }
      if (!saveCollectionChanges(renamed)) return;
      focusAfterRender(form, renameButtonRef);
      setIsRenaming(false);
    });
  }

  async function commitDelete() {
    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      if (!latest.some((entry) => entry.id === collection.id)) {
        notifyCollectionsChanged();
        return;
      }
      saveCollectionChanges(deleteCollection(latest, collection.id));
    });
  }

  async function removeItem(itemId: number, mediaType: CollectionItem["mediaType"]) {
    await mutate(() => {
      const latest = getCollectionsSnapshot({ strict: true });
      const current = latest.find((entry) => entry.id === collection.id);
      if (!current || !isInCollection(current, itemId, mediaType)) {
        notifyCollectionsChanged();
        return;
      }
      saveCollectionChanges(
        removeFromCollection(latest, collection.id, itemId, mediaType),
      );
    });
  }

  return (
    <div className="panel p-4 transition-colors hover:border-line-strong sm:p-6">
      <div className="flex items-start gap-4 sm:gap-5">
        <CoverStack items={collection.items} />

        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {isRenaming ? (
            <form onSubmit={commitRename} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <input
                autoFocus
                value={draft}
                // Read-only, not disabled, while saving: browsers blur a
                // disabled field. The same goes for every button on this card,
                // which say they are busy with `aria-disabled` and refuse a
                // second action in their handlers instead.
                readOnly={isSaving}
                maxLength={MAX_COLLECTION_NAME_LENGTH}
                onChange={(event) => setDraft(event.target.value)}
                aria-label={t("List name", "Název seznamu")}
                className="field h-10 min-w-0 flex-1 basis-48"
              />
              <button
                type="submit"
                aria-disabled={isSaving}
                aria-busy={isSaving}
                className="btn btn-secondary btn-sm h-10 aria-disabled:cursor-wait"
              >
                {t("Save", "Uložit")}
              </button>
              <button
                type="button"
                aria-disabled={isSaving}
                onClick={(event) => {
                  if (isSaving) return;
                  focusAfterRender(event.currentTarget, renameButtonRef);
                  setDraft(collection.name);
                  setIsRenaming(false);
                }}
                className="btn btn-ghost btn-sm h-10 aria-disabled:cursor-wait"
              >
                {t("Cancel", "Zrušit")}
              </button>
            </form>
          ) : (
            <div className="min-w-0 pt-0.5">
              <h2 className="break-words font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:text-[1.75rem]">
                {collection.name}
              </h2>
              <p className="mt-1 text-sm text-fg-subtle tabular">
                {locale === "cs" ? (
                  formatCount(collection.items.length, locale, {
                    en: ["title", "titles"],
                    cs: ["titul", "tituly", "titulů"],
                  })
                ) : (
                  <>
                    {collection.items.length} title
                    {collection.items.length === 1 ? "" : "s"}
                  </>
                )}
              </p>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1">
            {collection.items.length > 0 && (
              <ShareListButton
                items={toSharedRefs(collection)}
                defaultTitle={collection.name}
              />
            )}
            <button
              ref={renameButtonRef}
              onClick={startRename}
              aria-disabled={isSaving}
              aria-label={t(`Rename ${collection.name}`, `Přejmenovat ${collection.name}`)}
              title={t("Rename", "Přejmenovat")}
              className="btn btn-ghost btn-icon h-10 aria-disabled:cursor-wait"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
            {confirmingDelete ? (
              <span className="flex animate-fade-in items-center gap-1">
                <button
                  onClick={commitDelete}
                  aria-disabled={isSaving}
                  aria-busy={isSaving}
                  className="btn btn-danger btn-sm aria-disabled:cursor-wait"
                >
                  {t("Delete", "Smazat")}
                </button>
                <button
                  ref={cancelDeleteRef}
                  onClick={(event) => {
                    if (isSaving) return;
                    focusAfterRender(event.currentTarget, deleteButtonRef);
                    setConfirmingDelete(false);
                  }}
                  aria-disabled={isSaving}
                  className="btn btn-ghost btn-sm aria-disabled:cursor-wait"
                >
                  {t("Cancel", "Zrušit")}
                </button>
              </span>
            ) : (
              <button
                ref={deleteButtonRef}
                aria-disabled={isSaving}
                onClick={(event) => {
                  if (isSaving || !checkProfile()) return;
                  // Onto the safe answer, so a second Enter cannot delete.
                  focusAfterRender(event.currentTarget, cancelDeleteRef);
                  setConfirmingDelete(true);
                }}
                aria-label={t(`Delete ${collection.name}`, `Smazat ${collection.name}`)}
                title={t("Delete", "Smazat")}
                className="btn btn-ghost btn-icon h-10 hover:bg-danger-soft hover:text-danger aria-disabled:cursor-wait"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-line pt-5">
        {collection.items.length === 0 ? (
          <p className="text-sm leading-relaxed text-fg-subtle">
            {locale === "cs" ? (
              <>
                Zatím prázdný. Tituly přidáte na stránce kteréhokoli filmu nebo
                seriálu tlačítkem „Přidat do seznamu“.
              </>
            ) : (
              <>
                Empty for now. Add titles from any film or series page with the
                &ldquo;Add to list&rdquo; button.
              </>
            )}
          </p>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] sm:gap-3">
            {collection.items.map((item) => (
              <li
                key={mediaItemKey(item.id, item.mediaType)}
                className="group relative"
              >
                <Link
                  href={mediaHref(item.mediaType, createSlug(item.title, item.id))}
                  prefetch={false}
                  className="block overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-white/[0.06] transition-shadow hover:ring-line-strong"
                  title={item.title}
                >
                  <div className="relative aspect-[2/3]">
                    {item.posterPath && (
                      <Image
                        src={getImageUrl(item.posterPath, "w185")}
                        alt={item.title}
                        fill
                        className="object-cover"
                      />
                    )}
                  </div>
                </Link>
                <button
                  onClick={() => removeItem(item.id, item.mediaType)}
                  aria-disabled={isSaving}
                  aria-busy={isSaving}
                  aria-label={t(
                    `Remove ${item.title} from ${collection.name}`,
                    `Odebrat ${item.title} ze seznamu ${collection.name}`,
                  )}
                  // Revealed on hover only where there is hover. On a touch
                  // screen it used to be invisible yet still tappable, so a tap
                  // near a poster's corner removed the title without warning.
                  // The `after` layer widens what a finger can hit past the
                  // small round button it draws.
                  className="absolute -right-2 -top-2 z-10 grid size-7 place-items-center rounded-full bg-canvas/85 text-fg-muted ring-1 ring-inset ring-line-strong backdrop-blur-md transition-[opacity,color,background-color] opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus:opacity-100 after:absolute after:-inset-1.5 after:content-[''] hover:bg-danger hover:text-canvas aria-disabled:cursor-wait"
                >
                  <X className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * The list's cover: its first three posters stacked like a deck, the first in
 * front. Decoration – the same posters are listed, with their names, below.
 */
function CoverStack({ items }: { items: CollectionItem[] }) {
  const posters = items.filter((item) => item.posterPath).slice(0, 3);

  return (
    <div className="relative h-24 w-[5.75rem] shrink-0" aria-hidden="true">
      {posters.length === 0 ? (
        <div className="grid h-24 w-16 place-items-center rounded-lg bg-surface-2 text-fg-subtle ring-1 ring-inset ring-line">
          <ListPlus className="size-6" />
        </div>
      ) : (
        posters.map((item, index) => (
          <div
            key={mediaItemKey(item.id, item.mediaType)}
            className={cn(
              "absolute top-0 h-24 w-16 origin-right overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-white/10",
              index === 0 && "left-0 z-30 shadow-[var(--shadow-card)]",
              index === 1 && "left-3.5 z-20 scale-[0.9] opacity-70",
              index === 2 && "left-7 z-10 scale-[0.8] opacity-45",
            )}
          >
            <Image
              src={getImageUrl(item.posterPath, "w185")}
              alt=""
              fill
              className="object-cover"
              sizes="64px"
            />
          </div>
        ))
      )}
    </div>
  );
}

function EmptyState() {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="flex flex-col items-center rounded-[1.25rem] border border-dashed border-line-strong px-6 py-14 text-center sm:py-16">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <ListPlus className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-fg">
        {t("No lists yet", "Zatím žádné seznamy")}
      </h2>
      <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-fg-muted">
        {locale === "cs" ? (
          <>
            Seznam ke zhlédnutí odpovídá jen na jednu otázku. Vlastní seznamy
            na všechny ostatní – „horory na říjen“, „co ukázat tátovi“, „to
            nejlepší z letoška“ – a každý se dá sdílet odkazem.
          </>
        ) : (
          <>
            A watchlist answers one question. These answer the rest – &ldquo;the
            horror run for October&rdquo;, &ldquo;what to show my dad&rdquo;,
            &ldquo;best of this year&rdquo; – and each one shares as a link.
          </>
        )}
      </p>
    </div>
  );
}
