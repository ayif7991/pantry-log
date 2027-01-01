import { addItem, expect, row, test } from './fixtures';
import type { Page } from '@playwright/test';

async function pantryCode(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Sync' }).click();
  await expect(page.locator('#syncStatusText')).toHaveText('Synced');
  const code = (await page.locator('#syncCode').textContent())!;
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  return code;
}

async function join(page: Page, code: string): Promise<void> {
  await page.getByRole('button', { name: 'Sync' }).click();
  await page.getByLabel('Pantry code').fill(code);
  await page.getByRole('button', { name: 'Join' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

async function freshDevice(page: Page): Promise<string> {
  const code = await pantryCode(page);
  await page.getByRole('button', { name: 'Clear examples' }).click();
  return code;
}

test('keeps a new item, its price and its log entry', async ({ newDevice, cloud }) => {
  const page = await newDevice();
  const code = await freshDevice(page);
  await addItem(page, { name: 'Milk', price: 2 });

  await expect(row(page, 'Milk')).toBeVisible();
  await expect.poll(() => cloud.docs.get(`pantries/${code}`)?.['log']).toHaveLength(1);
  expect(cloud.docs.get(`pantries/${code}`)?.['items']).toHaveLength(1);
});

test('shares changes between two devices in both directions', async ({ newDevice }) => {
  const phone = await newDevice();
  const code = await freshDevice(phone);
  await addItem(phone, { name: 'Milk', qty: 2, price: 2 });

  const laptop = await newDevice();
  await pantryCode(laptop);
  await join(laptop, code);
  await expect(row(laptop, 'Milk')).toBeVisible();
  await expect(laptop.locator('.row')).toHaveCount(1);

  await row(laptop, 'Milk').getByRole('button', { name: 'Increase quantity' }).click();
  await expect(row(phone, 'Milk').locator('.qty')).toHaveText('3pcs');

  await addItem(phone, { name: 'Bread', price: 1 });
  await expect(row(laptop, 'Bread')).toBeVisible();
  await laptop.locator('#openCheckin').click();
  await expect(laptop.locator('#summaryBody')).toContainText('Grocery spending: €3.00');
});

test('joins through an invite link, and stays on a pantry chosen later', async ({ newDevice }) => {
  const first = await newDevice();
  const firstCode = await freshDevice(first);
  await addItem(first, { name: 'Milk' });

  const second = await newDevice();
  const secondCode = await freshDevice(second);
  await addItem(second, { name: 'Bread' });

  const guest = await newDevice(`/#join=${firstCode}`);
  await expect(row(guest, 'Milk')).toBeVisible();

  await join(guest, secondCode);
  await expect(row(guest, 'Bread')).toBeVisible();
  await guest.reload();
  await expect(row(guest, 'Bread')).toBeVisible();
  expect(new URL(guest.url()).hash).toBe(`#join=${secondCode}`);
});

test('rejects a code that is not valid', async ({ newDevice }) => {
  const page = await newDevice();
  await page.getByRole('button', { name: 'Sync' }).click();
  await page.getByLabel('Pantry code').fill('AB');
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText('doesn’t look right')).toBeVisible();
});
