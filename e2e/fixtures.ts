import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

export const NOW = new Date('2027-03-15T12:00:00');

type Doc = Record<string, unknown>;

/** The fake cloud: one set of documents shared by every device in a test. */
export class Cloud {
  readonly docs = new Map<string, Doc>();
  private readonly pages = new Set<Page>();

  async connect(context: BrowserContext): Promise<void> {
    await context.exposeBinding('cloudGet', (_source, path: string) => this.docs.get(path) ?? null);
    await context.exposeBinding('cloudSet', async (source, path: string, value: Doc, merge: boolean) => {
      const data = { ...(merge ? this.docs.get(path) : {}), ...value };
      this.docs.set(path, data);
      for (const page of this.pages) {
        if (page === source.page || page.isClosed()) continue;
        await page.evaluate((detail) => window.dispatchEvent(new CustomEvent('cloud', { detail })), { path, data });
      }
    });
    context.on('page', (page) => this.pages.add(page));
  }
}

/** Block the internet, fix the date, and fail the test on any page error. */
async function prepare(context: BrowserContext, errors: string[]): Promise<void> {
  await context.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await context.clock.setFixedTime(NOW);
  context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
}

interface Fixtures {
  cloud: Cloud;
  /** Open the app on a new device with its own storage. */
  newDevice: (url?: string) => Promise<Page>;
  pageErrors: string[];
}

export const test = base.extend<Fixtures>({
  cloud: async ({}, use) => use(new Cloud()),
  pageErrors: [
    async ({}, use) => {
      const errors: string[] = [];
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  context: async ({ context, pageErrors }, use) => {
    await prepare(context, pageErrors);
    await use(context);
  },
  newDevice: async ({ browser, baseURL, cloud, pageErrors }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (url = '/') => {
      const context = await browser.newContext({ baseURL: baseURL! });
      contexts.push(context);
      await prepare(context, pageErrors);
      await cloud.connect(context);
      const page = await context.newPage();
      await page.goto(url);
      return page;
    });
    for (const context of contexts) await context.close();
  },
});

export { expect };

export const row = (page: Page, name: string) =>
  page.locator('.row').filter({ has: page.getByText(name, { exact: true }) });

export async function addItem(
  page: Page,
  item: { name: string; qty?: number; unit?: string; threshold?: number; price?: number; section?: string },
): Promise<void> {
  await page.locator('#openAdd').click();
  const form = page.locator('#addDialog');
  await form.getByLabel('Item name').fill(item.name);
  await form.getByLabel('Quantity').fill(String(item.qty ?? 1));
  await form.getByLabel('Unit').selectOption(item.unit ?? 'pcs');
  await form.getByLabel('Low-stock warning').fill(String(item.threshold ?? 1));
  if (item.price !== undefined) await form.getByLabel('Price paid').fill(String(item.price));
  await form.getByLabel('Section').selectOption({ label: item.section ?? 'Daily essentials' });
  await form.getByRole('button', { name: 'Add to pantry' }).click();
}

export const file = (name: string, content: string) => ({
  name,
  mimeType: name.endsWith('.json') ? 'application/json' : 'image/png',
  buffer: Buffer.from(content),
});
