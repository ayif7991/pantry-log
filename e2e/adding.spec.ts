import { addItem, expect, file, row, test } from './fixtures';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Clear examples' }).click();
});

test('adds several typed items, with quantities and prices', async ({ page }) => {
  await page.locator('#openBulk').click();
  await page.getByLabel('Items').fill('rice 2 kg €4,50, eggs x12\nmilk 1 l');
  await expect(page.locator('.bulk-chip')).toHaveCount(3);
  await page.getByRole('button', { name: 'Add 3 items' }).click();

  await expect(row(page, 'rice').locator('.qty')).toHaveText('2kg');
  await expect(row(page, 'rice').getByRole('spinbutton')).toHaveValue('4.50');
  await expect(row(page, 'eggs').locator('.qty')).toHaveText('12pcs');
});

test('tops up an item that is already there', async ({ page }) => {
  await addItem(page, { name: 'Milk', qty: 1, unit: 'l' });
  await addItem(page, { name: ' milk', qty: 2, unit: 'l' });
  await expect(page.locator('.row')).toHaveCount(1);
  await expect(row(page, 'Milk').locator('.qty')).toHaveText('3l');
});

test('reads a receipt photo into the list', async ({ page }) => {
  await page.locator('#openBulk').click();
  await page.locator('#receiptFile').setInputFiles(file('receipt.png', 'MILK 1.78\nBREAD 2.10\nTOTAL 3.88'));
  await expect(page.getByText('Found 2 lines')).toBeVisible();
  await page.getByRole('button', { name: 'Add 2 items' }).click();
  await expect(row(page, 'Milk').getByRole('spinbutton')).toHaveValue('1.78');
  await expect(row(page, 'Bread')).toBeVisible();
});

test('reads the name from a product photo', async ({ page }) => {
  await page.locator('#openAdd').click();
  await page.locator('#productFile').setInputFiles(file('product.png', '60|VOLLE MELK\n10|netto gewicht 1 l'));
  await expect(page.getByLabel('Item name')).toHaveValue('Volle Melk');
});
