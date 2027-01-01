import { addItem, expect, file, NOW, row, test } from './fixtures';

const checkin = '#openCheckin';

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Clear examples' }).click();
});

test('records what was used and builds a shopping list', async ({ page }) => {
  await addItem(page, { name: 'Eggs', qty: 6, threshold: 2 });
  await addItem(page, { name: 'Haldi', qty: 10, unit: 'g', threshold: 50, section: 'From India' });
  await page.locator(checkin).click();

  await expect(page.locator('#checkinList')).toHaveText('Nothing to buy right now.');
  await expect(page.locator('#checkinUsed')).not.toContainText('Haldi');
  await page.locator('#checkinUsed').getByRole('button', { name: 'Finished' }).click();
  await expect(page.locator('#checkinList li')).toHaveText(['Eggs (out of stock)']);

  await page.getByRole('button', { name: 'Copy list' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Eggs');
});

test('is due once a day', async ({ page, context }) => {
  await expect(page.locator(checkin)).toHaveAttribute('data-due', 'true');
  await page.locator(checkin).click();
  await page.getByRole('button', { name: 'Done for today' }).click();
  await page.reload();
  await expect(page.locator(checkin)).toHaveAttribute('data-due', 'false');

  await context.clock.setFixedTime(new Date(NOW.getTime() + 24 * 60 * 60 * 1000));
  await page.reload();
  await expect(page.locator(checkin)).toHaveAttribute('data-due', 'true');
});

test('hands over to the scan dialog after shopping', async ({ page }) => {
  await page.locator(checkin).click();
  await page.getByRole('button', { name: 'Yes, add what I bought' }).click();
  await expect(page.locator('#checkinDialog')).toBeHidden();
  await expect(page.locator('#bulkDialog')).toBeVisible();
});

test('totals spending by month, and removes an entry', async ({ page }) => {
  await addItem(page, { name: 'Milk', price: 1.5 });
  await addItem(page, { name: 'Bread', price: 2 });
  await row(page, 'Bread').getByRole('spinbutton').fill('2.25'); // correct the price
  await row(page, 'Bread').getByRole('spinbutton').press('Enter');
  await page.locator(checkin).click();
  await expect(page.locator('#summaryBody')).toContainText('Grocery spending: €3.75');

  await page.locator('#summaryBody .checkin-row').filter({ hasText: 'Milk' }).getByRole('button').click();
  await expect(page.locator('#summaryBody')).toContainText('Grocery spending: €2.25');
});

test('imports past receipts only once', async ({ page }) => {
  const history = JSON.stringify({
    items: [{ name: 'Coffee', qty: 1, unit: 'bags', threshold: 1, category: 'daily' }],
    purchases: [{ id: 'h1', date: '2027-02-10', name: 'Coffee', total: 5.99 }],
  });
  await page.locator(checkin).click();
  await page.locator('#historyFile').setInputFiles(file('history.json', history));
  await page.locator('#historyFile').setInputFiles(file('history.json', history));

  await page.getByLabel('Month').selectOption('2027-02');
  await expect(page.locator('#summaryBody')).toContainText('Grocery spending: €5.99');
  await expect(row(page, 'Coffee')).toHaveCount(1);

  await page.locator('#historyFile').setInputFiles(file('history.json', 'not json'));
  await expect(page.getByText('could not be imported')).toBeVisible();
});
