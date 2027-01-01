import type { Store, AppState, NewItemInput } from './store';
import type { PantryItem } from './types';
import { statusOf, statusLabel } from './status';
import { byId, h } from './dom';
import type { LogEntry } from './monthly';
import { isoDate, summarise } from './monthly';

const DONE_KEY = 'pantry-log:last-checkin';

/** Units where "use one" makes sense; weights and volumes only get "Finished". */
const COUNTABLE = new Set(['pcs', 'jars', 'cans', 'bags', 'boxes']);

const euro = (n: number) => `€${n.toFixed(2)}`;

function priceNote(item: PantryItem): string {
  return item.price === undefined ? '' : ` · ${euro(item.price)}`;
}

/** Local calendar date, so "today" rolls over at the user's midnight. */
export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

/** The check-in covers everyday shopping only, not things brought back from India. */
function checkinItems(items: readonly PantryItem[]): PantryItem[] {
  return items.filter((item) => item.category !== 'india');
}

export function shoppingList(items: readonly PantryItem[]): PantryItem[] {
  return checkinItems(items).filter((item) => statusOf(item) !== 'good');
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

  const month = byId<HTMLSelectElement>('summaryMonth');
  const summary = byId('summaryBody');

  // A list of months, because not every browser has a month picker.
  const paintMonths = (state: Readonly<AppState>): void => {
    const now = new Date();
    const current = isoDate(now).slice(0, 7);
    const last = isoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
    const months = [...new Set([current, last, ...state.log.map((entry) => entry.date.slice(0, 7))])].sort().reverse();
    const chosen = month.value;
    month.replaceChildren(
      ...months.map((key) => {
        const label = new Date(`${key}-01T00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
        return h('option', { value: key }, [label]);
      }),
    );
    month.value = months.includes(chosen) ? chosen : current;
  };

  const paintSummary = (state: Readonly<AppState>): void => {
    paintMonths(state);
    const { total, purchases } = summarise(state.log, month.value);
    const [year = 0, mon = 1] = month.value.split('-').map(Number);
    const before = isoDate(new Date(year, mon - 2, 1)).slice(0, 7);
    summary.replaceChildren(
      h('p', { class: 'hint' }, [`Grocery spending: ${euro(total)}`]),
      h('p', { class: 'hint' }, [`Month before: ${euro(summarise(state.log, before).total)}`]),
      ...purchases.map((p) =>
        h('div', { class: 'checkin-row', 'data-id': p.id }, [
          h('span', { class: 'checkin-name' }, [`${p.date} · ${p.name} · ${euro(p.total ?? 0)}`]),
          h('button', { type: 'button', class: 'btn-plain' }, ['Remove']),
        ]),
      ),
    );
  };

  const historyFile = byId<HTMLInputElement>('historyFile');
  byId('importHistory').addEventListener('click', () => historyFile.click());
  historyFile.addEventListener('change', () => {
    const file = historyFile.files?.[0];
    historyFile.value = '';
    if (!file) return;
    void file.text().then((text) => {
      try {
        const data = JSON.parse(text) as { items: NewItemInput[]; purchases: LogEntry[] };
        if (!Array.isArray(data.items) || !Array.isArray(data.purchases)) throw new Error('wrong file');
        store.importHistory(data.items, data.purchases);
      } catch {
        summary.prepend(h('p', { class: 'hint' }, ['That file could not be imported.']));
      }
    });
  });

  month.addEventListener('change', () => paintSummary(store.getState()));
  summary.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    const id = button?.closest<HTMLElement>('.checkin-row')?.dataset['id'];
    if (id) store.removeLogEntry(id);
  });

  const markDue = (): void => {
    openBtn.dataset['due'] = String(localStorage.getItem(DONE_KEY) !== todayKey());
  };

  const paint = (state: Readonly<AppState>): void => {
    const inStock = checkinItems(state.items).filter((item) => item.qty > 0);
    used.replaceChildren(
      ...inStock.map((item) => {
        const buttons = [h('button', { type: 'button', class: 'btn-plain', 'data-act': 'finish' }, ['Finished'])];
        if (COUNTABLE.has(item.unit)) {
          buttons.unshift(h('button', { type: 'button', class: 'btn-plain', 'data-act': 'one' }, ['−1']));
        }
        return h('div', { class: 'checkin-row', 'data-id': item.id }, [
          h('span', { class: 'checkin-name' }, [`${item.name} · ${item.qty} ${item.unit}${priceNote(item)}`]),
          ...buttons,
        ]);
      }),
    );

    const toBuy = shoppingList(state.items);
    list.replaceChildren(
      ...(toBuy.length === 0
        ? [h('li', {}, ['Nothing to buy right now.'])]
        : toBuy.map((item) => h('li', {}, [`${item.name} (${statusLabel(statusOf(item)).toLowerCase()})${priceNote(item)}`]))),
    );
    copy.disabled = toBuy.length === 0;
    copy.textContent = 'Copy list';
    paintSummary(state);
  };

  openBtn.addEventListener('click', () => {
    month.value = '';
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
