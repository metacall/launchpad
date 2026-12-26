/**
 * mobile.spec.ts
 *
 * Responsive regression tests for small screens (issue #68).
 *
 * Runs WITH pre-seeded auth storageState (from global-setup.ts).
 * API calls are intercepted to return controlled fixture data.
 *
 * Touch-target exceptions (WCAG 2.5.8):
 * - Links inside a sentence (for example "documentation" on /deployments/new and
 *   the Terms links on /signup) keep their text size, so they are not checked here.
 * - The signup terms checkbox is 16px, but it sits inside a label that gives it a
 *   44x44 hit area on small screens.
 */

import { test, expect, type Page } from '@playwright/test';

const MOBILE_WIDTHS = [320, 375, 480];
const MIN_TARGET = 44;

const MOCK_DEPLOYMENTS = [
  {
    prefix: 'metacall',
    suffix: 'my-hello-world-with-a-really-long-deployment-name',
    version: 'v1',
    status: 'ready',
    packages: {},
    ports: [],
  },
  {
    prefix: 'metacall',
    suffix: 'test-api-v2',
    version: 'v1',
    status: 'create',
    packages: {},
    ports: [],
  },
];

async function mockAPI(page: Page) {
  const body = JSON.stringify(MOCK_DEPLOYMENTS);
  await page.route('**/api/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body }),
  );
  await page.route('**/dashboard.metacall.io/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body }),
  );
}

/** Content inside <main> must not be wider than <main> itself. */
async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page
    .locator('main')
    .evaluate(el => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  expect(scrollWidth, 'page content overflows horizontally').toBeLessThanOrEqual(clientWidth);
}

/** Every visible button on the page must be at least 44x44 CSS pixels. */
async function expectButtonsMeetTouchTarget(page: Page) {
  const tooSmall = await page.evaluate(min => {
    return Array.from(document.querySelectorAll('button'))
      .map(el => {
        const r = el.getBoundingClientRect();
        const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
        return { label, w: Math.round(r.width), h: Math.round(r.height) };
      })
      .filter(b => b.w > 0 && b.h > 0 && (b.w < min || b.h < min));
  }, MIN_TARGET);
  expect(tooSmall, 'buttons smaller than 44x44').toEqual([]);
}

for (const width of MOBILE_WIDTHS) {
  test.describe(`Mobile layout at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of ['/', '/deployments', '/deployments/new', '/settings', '/plans']) {
      test(`${path} has no horizontal overflow`, async ({ page }) => {
        await mockAPI(page);
        await page.goto(path);
        await page.locator('main').waitFor();
        await page.waitForLoadState('networkidle');

        await expectNoHorizontalOverflow(page);
      });
    }

    test('deployments table keeps row actions on screen', async ({ page }) => {
      await mockAPI(page);
      await page.goto('/deployments');

      const deleteButton = page.getByTitle('Delete Deployment').first();
      await expect(deleteButton).toBeVisible({ timeout: 10_000 });

      const box = await deleteButton.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      await expect(page.getByTitle('View Details').first()).toBeInViewport();
    });

    test('deployments page buttons are at least 44x44', async ({ page }) => {
      await mockAPI(page);
      await page.goto('/deployments');
      await expect(page.getByTitle('Delete Deployment').first()).toBeVisible({ timeout: 10_000 });

      await expectButtonsMeetTouchTarget(page);
    });

    test('settings page buttons are at least 44x44', async ({ page }) => {
      await mockAPI(page);
      await page.goto('/settings');
      await expect(page.getByRole('button', { name: /delete account/i })).toBeVisible();

      await expectButtonsMeetTouchTarget(page);
    });

    test('mobile menu closes after navigating', async ({ page }) => {
      await mockAPI(page);
      await page.goto('/');

      await page.getByRole('button', { name: 'Toggle menu' }).click();
      const settingsLink = page.getByRole('button', { name: 'Settings' });
      await expect(settingsLink).toBeVisible();

      await settingsLink.click();
      await expect(page).toHaveURL('/settings');
      await expect(page.getByRole('button', { name: 'Settings' })).toHaveCount(0);
    });

    test('floating chat panel fits inside the viewport', async ({ page }) => {
      await mockAPI(page);
      await page.goto('/');

      await page.getByRole('button', { name: 'Toggle Chat' }).click();
      const panel = page
        .getByText('MetaCall Team Support')
        .locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
      await expect(panel).toBeVisible();

      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    });
  });
}

test.describe('Desktop layout is unchanged', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('deployments table still shows its header row on desktop', async ({ page }) => {
    await mockAPI(page);
    await page.goto('/deployments');

    await expect(page.getByRole('columnheader', { name: /endpoint/i })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole('columnheader', { name: /actions/i })).toBeVisible();
  });
});
