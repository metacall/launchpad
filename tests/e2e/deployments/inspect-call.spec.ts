import { expect, test, type Page } from '@playwright/test';

const deployment = {
  prefix: 'team',
  suffix: 'calculator',
  version: 'v2',
  status: 'ready',
  ports: [],
  packages: {
    node: [
      {
        name: 'math.js',
        scope: {
          funcs: [
            { name: 'add', signature: { args: [{ name: 'a' }, { name: 'b' }] } },
            { name: 'ping', signature: { args: [] } },
          ],
        },
      },
    ],
  },
};

async function openDeployment(page: Page, baseURL: string | undefined, suffix = deployment.suffix) {
  const origin = new URL(baseURL ?? 'http://localhost:5173').origin;
  const calls: { path: string; method: string; body: string | null }[] = [];

  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/__launchpad/config') {
      return route.fulfill({ json: { mode: 'local', faasUrl: origin } });
    }
    if (url.pathname === '/api/inspect') return route.fulfill({ json: [deployment] });
    if (url.pathname.includes('/call/')) {
      calls.push({ path: url.pathname, method: request.method(), body: request.postData() });
      if (url.pathname.endsWith('/ping')) return route.fulfill({ body: 'pong' });
      return calls.length === 1
        ? route.fulfill({ status: 503, body: 'Worker unavailable' })
        : route.fulfill({ json: { sum: 7 } });
    }
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} });
    return route.continue();
  });
  await page.goto(`/deployments/${suffix}`);
  return calls;
}

test('validates arguments locally and retries a failed function call with the same inputs', async ({
  page,
  baseURL,
}) => {
  const calls = await openDeployment(page, baseURL);
  await page.getByRole('button', { name: /add\s*\(/ }).click();
  const args = page.getByRole('textbox');
  const execute = page.getByRole('button', { name: 'Execute' });
  await args.fill('{"a":3,"b":4}');
  await execute.click();
  await expect(page.getByText('Arguments must be a valid JSON array.')).toBeVisible();
  expect(calls).toHaveLength(0);

  await args.fill('[3, 4]');
  await execute.click();
  const error = page.getByText(/Worker unavailable/);
  await expect(error).toBeVisible();
  await expect(args).toHaveValue('[3, 4]');
  await execute.click();
  await expect(page.getByText(/"sum": 7/)).toBeVisible();
  await expect(error).toBeHidden();
  const expected = { path: '/team/calculator/v2/call/add', method: 'POST', body: '[3,4]' };
  expect(calls).toEqual([expected, expected]);
});

test('executes a zero-argument function with a bodyless GET', async ({ page, baseURL }) => {
  const calls = await openDeployment(page, baseURL);
  await page.getByRole('button', { name: /ping\s*\(/ }).click();
  await page.getByRole('button', { name: 'Execute' }).click();
  await expect(page.getByText('"pong"')).toBeVisible();
  expect(calls).toEqual([{ path: '/team/calculator/v2/call/ping', method: 'GET', body: null }]);
});

test('does not offer execution when inspection cannot find the requested deployment', async ({
  page,
  baseURL,
}) => {
  const calls = await openDeployment(page, baseURL, 'missing');
  await expect(page.getByRole('alert').getByText('Deployment Not Found')).toBeVisible();
  await expect(page.getByText('Exported Functions')).toBeHidden();
  expect(calls).toHaveLength(0);
});
