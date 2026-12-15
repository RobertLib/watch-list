/**
 * Whether a key press belongs to a deck of cards (`/rate`, `/pick`), which
 * listen on the window so their shortcuts work without clicking first.
 *
 * Only while nothing else has the keyboard: focus on the page itself, or
 * inside the card. Arrows are how a carousel scrolls, a menu moves and a
 * slider slides – a ← meant for the recommendations under the cards must not
 * take back the last answer. Not a held key either: auto-repeat would answer
 * card after card faster than anyone can read them. And not with a modifier,
 * which makes it the browser's.
 */
export function isCardShortcut(event: KeyboardEvent, card: Element | null): boolean {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return false;
  const target = event.target;
  if (target === document.body || target === document.documentElement) return true;
  return target instanceof Node && card !== null && card.contains(target);
}

/**
 * Put focus back into a card that was just replaced by the next one: on the
 * control that answered (`data-control`), so Enter can answer again, or on the
 * card's heading (`data-focus-heading`, `tabIndex={-1}`) when that control is
 * not there. Without it the answer button disappears with its card and focus
 * falls to the top of the page.
 */
export function focusCard(card: Element | null, control: string) {
  if (!card) return;
  const target =
    card.querySelector<HTMLElement>(`[data-control="${control}"]:not([disabled])`) ??
    card.querySelector<HTMLElement>("[data-focus-heading]");
  target?.focus({ preventScroll: true });
}

/** Which control of a card has focus now, to find its twin on the next card. */
export function focusedControl(card: Element | null): string {
  const active = document.activeElement;
  if (active instanceof HTMLElement && card?.contains(active)) return active.dataset.control ?? "heading";
  return "heading";
}
