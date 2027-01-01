import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountFixture, stubDialogs } from './test/fixture';
import { Store } from './store';
import { initCheckinDialog, shoppingList } from './checkin';
import { byId } from './dom';

describe('daily check-in', () => {
  let store: Store;

  beforeEach(() => {
    localStorage.clear();
    mountFixture();
    stubDialogs();
    store = new Store();
    store.clearExamples();
    store.addItem({ name: 'Eggs', qty: 6, unit: 'pcs', threshold: 2, category: 'daily' });
    initCheckinDialog(store);
    byId('openCheckin').click();
  });

  it('is due until marked done', () => {
    expect(byId('openCheckin').dataset['due']).toBe('true');
    byId('checkinDone').click();
    expect(byId('openCheckin').dataset['due']).toBe('false');
  });

  it('puts a finished item on the shopping list', () => {
    byId('checkinUsed').querySelector<HTMLButtonElement>('[data-act="finish"]')!.click();
    expect(store.getState().items[0]?.qty).toBe(0);
    expect(byId('checkinList').textContent).toContain('Eggs (out of stock)');
    expect(shoppingList(store.getState().items)).toHaveLength(1);
  });

  it('hands shopping over to the bulk dialog', () => {
    const open = vi.fn();
    byId('openBulk').addEventListener('click', open);
    byId('checkinShopped').click();
    expect(open).toHaveBeenCalled();
  });

  it('restocks an existing item instead of duplicating it', () => {
    store.addItem({ name: ' eggs', qty: 12, unit: 'pcs', threshold: 1, category: 'bulk' });
    expect(store.getState().items).toHaveLength(1);
    expect(store.getState().items[0]).toMatchObject({ qty: 18, threshold: 2, category: 'daily' });
  });
});
