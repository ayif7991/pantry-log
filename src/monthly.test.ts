import { beforeEach, describe, expect, it } from 'vitest';
import { summarise } from './monthly';
import { parseBulkInput } from './parseBulk';
import { extractItemLines } from './receiptScan';
import { Store } from './store';

describe('monthly spending', () => {
  beforeEach(() => localStorage.clear());

  const milk = { name: 'Milk', qty: 1, unit: 'l', threshold: 1, category: 'daily' } as const;
  const spent = (store: Store) => summarise(store.getState().log, store.getState().log[0]!.date.slice(0, 7)).total;

  it('adds up what was paid, but not items from India', () => {
    const store = new Store();
    store.clearExamples();
    store.addItems([{ ...milk, price: 0.1 }]);
    store.addItems([{ ...milk, price: 0.2 }, { ...milk, name: 'Haldi', category: 'india', price: 5 }]);
    expect(spent(store)).toBe(0.3);
  });

  it('replaces the price logged today when it is corrected', () => {
    const store = new Store();
    store.clearExamples();
    store.addItem(milk);
    const id = store.getState().items[0]!.id;
    store.setPrice(id, 2);
    store.setPrice(id, 1.5);
    expect(spent(store)).toBe(1.5);
  });

  it('imports past purchases only once', () => {
    const store = new Store();
    store.clearExamples();
    const past = [{ id: 'hist-1', date: '2026-12-01', name: 'Milk', total: 1.64 }];
    store.importHistory([milk], past);
    store.importHistory([milk], past);
    expect(store.getState().items).toHaveLength(1);
    expect(summarise(store.getState().log, '2026-12').total).toBe(1.64);
  });

  it('reads prices from typed and scanned lines', () => {
    expect(parseBulkInput('milk 2 l €1,78, eggs')).toMatchObject([
      { name: 'milk', qty: 2, unit: 'l', price: 1.78 },
      { name: 'eggs' },
    ]);
    expect(extractItemLines('PISTACHIOS 2 x 3.14   6.28', true)).toEqual(['Pistachios x2 €6.28']);
  });
});
