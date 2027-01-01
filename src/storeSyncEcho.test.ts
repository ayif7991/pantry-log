import { beforeEach, describe, expect, it, vi } from 'vitest';

// A fake Firestore that, like the real one, shows each write to the local
// listener straight away. It runs the real remoteSync, unlike storeSync.test.ts.
const db = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  listener: null as null | ((snapshot: unknown) => void),
}));

vi.mock('./firebaseClient', () => ({ isSyncConfigured: true, getFirestoreDb: async () => ({}) }));
vi.mock('firebase/firestore', () => {
  const emit = () => db.listener?.({ data: () => db.data });
  return {
    doc: () => ({}),
    serverTimestamp: () => 0,
    onSnapshot: (_ref: unknown, listener: (snapshot: unknown) => void) => {
      db.listener = listener;
      emit();
      return () => {};
    },
    setDoc: async (_ref: unknown, value: object, options?: { merge: boolean }) => {
      db.data = JSON.parse(JSON.stringify({ ...(options?.merge && db.data), ...value }));
      emit();
    },
  };
});

import { Store } from './store';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const milk = { name: 'Milk', qty: 1, unit: 'l', threshold: 1, category: 'daily', price: 2 } as const;

describe('Store with sync: its own writes', () => {
  let store: Store;

  beforeEach(async () => {
    localStorage.clear();
    db.data = { items: [], log: [] };
    store = new Store();
    await settle();
  });

  it('keeps an added item and its log entry', async () => {
    store.addItem(milk);
    await settle();
    expect(store.getState().items.map((item) => item.name)).toEqual(['Milk']);
    expect(store.getState().log).toHaveLength(1);
    expect(db.data['items']).toHaveLength(1);
    expect(db.data['log']).toHaveLength(1);
  });

  it('keeps a removed log entry removed', async () => {
    store.addItem(milk);
    await settle();
    store.removeLogEntry(store.getState().log[0]!.id);
    await settle();
    expect(store.getState().log).toEqual([]);
    expect(db.data['log']).toEqual([]);
    expect(store.getState().items).toHaveLength(1);
  });
});
