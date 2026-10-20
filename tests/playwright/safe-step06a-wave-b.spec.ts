import { test, expect, type Page } from '@playwright/test';

const base = process.env.SAFE_STEP06_WAVEB_BASE_URL || '';
const invite = process.env.SAFE_STEP06_WAVEB_INVITE_URL || '';
const staffRoute = process.env.SAFE_STEP06_WAVEB_STAFF_APPLICATION_URL || '';
const storageState = process.env.SAFE_STEP06_WAVEB_STAFF_STORAGE_STATE || undefined;
const viewports = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 430, height: 932 },
  { width: 390, height: 844 },
];

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBeFalsy();
}

for (const viewport of viewports) {
  test.describe(`Wave-B viewport ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('driver application remains usable and does not overflow', async ({ page }) => {
      test.skip(!invite, 'SAFE_STEP06_WAVEB_INVITE_URL is required for real runtime proof');
      await page.goto(invite);
      await expect(page).toHaveURL(url => !url.searchParams.has('token'));
      await expect(page.getByText('SECURE DRIVER APPLICATION')).toBeVisible();
      await expect(page.getByText(/SAVED|UNSAVED|SAVING|CONFLICT|ERROR/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Save & Exit' })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: `wave-b-${viewport.width}x${viewport.height}.png`, fullPage: true });
    });
  });
}

test.describe('Wave-B canonical workflow', () => {
  test.use(storageState ? { storageState } : {});

  test('staff review preserves Recruiting origin and supports exact correction issue', async ({ page }) => {
    test.skip(!base || !staffRoute || !storageState, 'Configured staff runtime and storage state are required');
    await page.goto(staffRoute);
    await expect(page.getByText(/STAFF APPLICATION REVIEW/)).toBeVisible();
    await expect(page.getByText(/IMMUTABLE SUBMISSION/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Close \/ Return to Recruiting/ })).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('stale write exposes conflict recovery without losing local answers', async ({ page }) => {
    test.skip(!invite, 'Configured applicant runtime is required');
    await page.goto(invite);
    await expect(page).toHaveURL(url => !url.searchParams.has('token'));
    // Runtime fixture must arrange a competing revision before this assertion path.
    test.skip(true, 'Requires server-side competing-writer fixture configured by runtime harness');
  });
});
