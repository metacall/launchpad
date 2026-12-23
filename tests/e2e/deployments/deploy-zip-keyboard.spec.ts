import { expect, test } from '@playwright/test';
import JSZip from 'jszip';

test('opens the Deploy ZIP picker from the keyboard', async ({ page }) => {
  await page.route('**/api/billing/list-subscriptions', route => route.fulfill({ json: [] }));
  await page.route('**/api/inspect', route => route.fulfill({ json: [] }));

  const zip = new JSZip();
  zip.file('index.js', 'module.exports = { add: (a, b) => a + b };');
  const buffer = await zip.generateAsync({ type: 'nodebuffer' });

  await page.goto('/deployments/new');
  await page.getByRole('button', { name: /Deploy Repository/ }).focus();
  await page.keyboard.press('Tab');

  const zipButton = page.getByRole('button', { name: 'Deploy ZIP', exact: true });
  await expect(zipButton).toBeFocused();

  const [picker] = await Promise.all([page.waitForEvent('filechooser'), zipButton.press('Enter')]);
  await picker.setFiles({ name: 'sample.zip', mimeType: 'application/zip', buffer });

  await expect(page.getByRole('heading', { name: 'Configure Deployment' })).toBeVisible();
  await expect(page.getByText('index.js', { exact: true })).toBeVisible();
});
