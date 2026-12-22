import { expect, test } from '@playwright/test';

test('keeps deployment details available when deletion fails and lets the user retry', async ({
  page,
  baseURL,
}) => {
  const appOrigin = new URL(baseURL ?? 'http://localhost:5173').origin;
  const deployment = {
    prefix: 'test-prefix',
    suffix: 'test-deployment',
    version: 'v1',
    status: 'ready',
    packages: {},
    ports: [],
  };
  const deleteRequests: unknown[] = [];

  // All FaaS requests use fixtures, including the delete on retry.
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== appOrigin) return route.abort();

    if (url.pathname === '/__launchpad/config') {
      return route.fulfill({ json: { mode: 'local', faasUrl: appOrigin } });
    }
    if (url.pathname === '/api/inspect') {
      return route.fulfill({ json: deleteRequests.length < 2 ? [deployment] : [] });
    }
    if (url.pathname === '/api/deploy/delete' && request.method() === 'POST') {
      deleteRequests.push(request.postDataJSON());
      return deleteRequests.length === 1
        ? route.fulfill({ status: 503, json: { message: 'Try again shortly' } })
        : route.fulfill({ json: 'deleted' });
    }
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} });
    return route.continue();
  });

  await page.goto(`/deployments/${deployment.suffix}`);
  const heading = page.getByRole('heading', { name: deployment.suffix });
  const deleteButton = page.getByRole('button', { name: 'Delete', exact: true });

  await expect(heading).toBeVisible();
  await deleteButton.click();
  await expect(page.getByText('Delete deployment?', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Delete deployment?', { exact: true })).toBeHidden();
  expect(deleteRequests).toHaveLength(0);

  await deleteButton.click();
  await deleteButton.first().click();
  await expect(page.getByText(/^Failed to delete deployment:/).first()).toBeVisible();
  await expect(heading).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deployment Not Found' })).toBeHidden();
  await expect(page.getByText('Delete deployment?', { exact: true })).toBeHidden();
  await expect(page).toHaveURL(`/deployments/${deployment.suffix}`);
  expect(deleteRequests).toHaveLength(1);

  await deleteButton.click();
  await deleteButton.first().click();
  await expect(page).toHaveURL('/');
  const { prefix, suffix, version } = deployment;
  expect(deleteRequests).toEqual([
    { prefix, suffix, version },
    { prefix, suffix, version },
  ]);
});
