import type { Store, AppState } from './store';
import type { PantryItem } from './types';
import { statusOf, statusLabel } from './status';
import { byId, h } from './dom';

const DONE_KEY = 'pantry-log:last-checkin';

/** Units where "use one" makes sense; weights and volumes only get "Finished". */
const COUNTABLE = new Set(['pcs', 'jars', 'cans', 'bags', 'boxes']);

/** Local calendar date, so "today" rolls over at the user's midnight. */
export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function shoppingList(items: readonly PantryItem[]): PantryItem[] {
  return items.filter((item) => statusOf(item) !== 'good');
}

/**
 * The daily check-in: did you shop, what got used up, and what to buy next.
 * The header button is marked until today's check-in is done.
 */
export function initCheckinDialog(store: Store): void {
  const openBtn = byId<HTMLButtonElement>('openCheckin');
  const dialog = byId<HTMLDialogElement>('checkinDialog');
  const used = byId('checkinUsed');
  const list = byId('checkinList');
  const copy = byId<HTMLButtonElement>('copyList');

  const markDue = (): void => {
    openBtn.dataset['due'] = String(localStorage.getItem(DONE_KEY) !== todayKey());
  };

  const paint = (state: Readonly<AppState>): void => {
    const inStock = state.items.filter((item) => item.qty > 0);
    used.replaceChildren(
      ...inStock.map((item) => {
        const buttons = [h('button', { type: 'button', class: 'btn-plain', 'data-act': 'finish' }, ['Finished'])];
        if (COUNTABLE.has(item.unit)) {
          buttons.unshift(h('button', { type: 'button', class: 'btn-plain', 'data-act': 'one' }, ['−1']));
        }
        return h('div', { class: 'checkin-row', 'data-id': item.id }, [
          h('span', { class: 'checkin-name' }, [`${item.name} · ${item.qty} ${item.unit}`]),
          ...buttons,
        ]);
      }),
    );

    const toBuy = shoppingList(state.items);
    list.replaceChildren(
      ...(toBuy.length === 0
        ? [h('li', {}, ['Nothing to buy right now.'])]
        : toBuy.map((item) => h('li', {}, [`${item.name} (${statusLabel(statusOf(item)).toLowerCase()})`]))),
    );
    copy.disabled = toBuy.length === 0;
    copy.textContent = 'Copy list';
  };

  openBtn.addEventListener('click', () => {
    paint(store.getState());
    dialog.showModal();
  });

  store.subscribe((state) => {
    if (dialog.open) paint(state);
  });

  used.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    const id = button?.closest<HTMLElement>('.checkin-row')?.dataset['id'];
    const item = store.getState().items.find((it) => it.id === id);
    if (!button || !item) return;
    store.changeQty(item.id, button.dataset['act'] === 'finish' ? -item.qty : -1);
  });

  // "I went shopping" hands over to the existing scan / paste dialog.
  byId('checkinShopped').addEventListener('click', () => {
    dialog.close();
    byId('openBulk').click();
  });

  copy.addEventListener('click', () => {
    const text = shoppingList(store.getState().items)
      .map((item) => item.name)
      .join('\n');
    void navigator.clipboard?.writeText(text).then(() => {
      copy.textContent = 'Copied';
    });
  });

  byId('checkinDone').addEventListener('click', () => {
    localStorage.setItem(DONE_KEY, todayKey());
    markDue();
    dialog.close();
  });
  byId('closeCheckin').addEventListener('click', () => dialog.close());

  markDue();
  // A tab left open overnight should show the reminder again.
  document.addEventListener('visibilitychange', markDue);
}
