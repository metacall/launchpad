import { expect, test } from '@playwright/test';

test('inspect an exported function, correct invalid arguments, and execute it', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const func = { name: 'double', signature: { args: [{ name: 'value', type: { name: 'int' } }] } };
  const deployment = {
    prefix: 'demo',
    suffix: 'calculator',
    version: 'v1',
    status: 'ready',
    packages: { node: [{ name: 'math', scope: { funcs: [func] } }] },
    ports: [],
  };
  const calls: unknown[] = [];
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/__launchpad/config') {
      return route.fulfill({ json: { mode: 'local', faasUrl: origin } });
    }
    if (url.pathname === '/api/inspect') return route.fulfill({ json: [deployment] });
    if (url.pathname === '/demo/calculator/v1/call/double' && request.method() === 'POST') {
      calls.push(request.postDataJSON());
      return route.fulfill({ json: 14 });
    }
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} });
    return route.continue();
  });

  await page.goto('/deployments/calculator');
  await page.getByRole('button', { name: /double.*value/ }).click();
  const args = page.getByRole('textbox', { name: /arguments json array/i });
  const execute = page.getByRole('button', { name: 'Execute' });

  await args.fill('{"value":7}');
  await execute.click();
  await expect(page.getByText('Arguments must be a valid JSON array.')).toBeVisible();
  expect(calls).toHaveLength(0);

  await args.fill('[7]');
  await execute.click();
  await expect(page.getByText('14', { exact: true })).toBeVisible();
  await expect(page.getByText('Arguments must be a valid JSON array.')).toBeHidden();
  expect(calls).toEqual([[7]]);
});
