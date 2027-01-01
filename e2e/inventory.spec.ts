import { addItem, expect, row, test } from './fixtures';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('shows example items on a first visit, and clears them', async ({ page }) => {
  await expect(page.locator('.row')).toHaveCount(12);
  await expect(page.locator('#statTotal')).toHaveText('12');
  await expect(page.locator('#statLow')).toHaveText('3');
  await expect(page.locator('#statOut')).toHaveText('2');

  await page.getByRole('button', { name: 'Clear examples' }).click();
  await expect(page.getByText('Nothing here')).toBeVisible();

  await page.reload();
  await expect(page.locator('.row')).toHaveCount(0);
});

test('adds, adjusts and removes an item, and remembers it', async ({ page }) => {
  await page.getByRole('button', { name: 'Clear examples' }).click();
  await addItem(page, { name: 'Oats', qty: 2, unit: 'bags', threshold: 1 });

  const oats = row(page, 'Oats');
  await expect(oats.locator('.pill')).toHaveText('In stock');
  await oats.getByRole('button', { name: 'Decrease quantity' }).click();
  await expect(oats.locator('.pill')).toHaveText('Running low');
  await oats.getByRole('button', { name: 'Decrease quantity' }).click();
  await oats.getByRole('button', { name: 'Decrease quantity' }).click(); // stops at zero
  await expect(oats.locator('.qty')).toHaveText('0bags');
  await expect(oats.locator('.pill')).toHaveText('Out of stock');
  await oats.getByRole('button', { name: 'Increase quantity' }).click();

  await page.reload();
  await expect(oats.locator('.qty')).toHaveText('1bags');

  await oats.getByRole('button', { name: 'Remove Oats' }).click();
  await expect(page.locator('.row')).toHaveCount(0);
});

test('searches and filters the list', async ({ page }) => {
  await page.getByPlaceholder('Search items').fill('dal');
  await expect(page.locator('.row')).toHaveCount(3);
  await page.getByPlaceholder('Search items').fill('');

  await page.getByRole('button', { name: /^Out/ }).click();
  await expect(page.locator('.row .name')).toHaveText(['Garam masala', 'Cheese']);
  await page.getByRole('button', { name: /^Low/ }).click();
  await expect(page.locator('.row')).toHaveCount(3);
  await page.getByRole('button', { name: /^In stock/ }).click();
  await expect(page.locator('.row')).toHaveCount(7);
});

test('keeps a collapsed section collapsed', async ({ page }) => {
  await page.locator('.category-heading', { hasText: 'Daily essentials' }).click();
  await expect(row(page, 'Eggs')).toBeHidden();
  // The choice is saved on the "toggle" event, which fires just after closing.
  await page.waitForFunction(() => localStorage.getItem('pantry-log-collapsed-categories-v1')?.includes('daily'));
  await page.reload();
  await expect(row(page, 'Eggs')).toBeHidden();
  await expect(row(page, 'Basmati rice')).toBeVisible();
});

test('does not add an item without a name', async ({ page }) => {
  await page.locator('#openAdd').click();
  await page.getByRole('button', { name: 'Add to pantry' }).click();
  await expect(page.locator('#addDialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.row')).toHaveCount(12);
});

test('says when sync is not set up', async ({ page }) => {
  await page.getByRole('button', { name: 'Sync' }).click();
  await expect(page.getByText("isn't set up")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy invite link' })).toBeHidden();
});
