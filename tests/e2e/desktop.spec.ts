import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });

const base = () => process.env.COMPANION_URL || 'http://127.0.0.1:4173';

async function mock(page: Page, area = 'roleplay') {
  const workspace = { id: 'w1', title: 'The Last Train Home', experienceMode: 'roleplay' };
  const session = { workspaceId: 'w1', area, thread: area, revision: 1 };
  await page.addInitScript(() => {
    localStorage.setItem('kallamo.companion.connection', JSON.stringify({
      host: location.hostname, port: Number(location.port), protocol: 'http', token: 'test-only',
    }));
    const original = window.fetch;
    window.fetch = (url, options) => String(url).endsWith('/api/v1/events')
      ? Promise.resolve(new Response(new ReadableStream({ start(c) {
          c.enqueue(new TextEncoder().encode('event: resync\ndata: {"epoch":"test","data":{"reason":"snapshot_required"}}\n\n'));
          options?.signal?.addEventListener('abort', () => { try { c.close(); } catch { /* closed */ } });
        } }), { headers: { 'Content-Type': 'text/event-stream' } }))
      : original(url, options);
  });
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    const json = (value: unknown) => route.fulfill({ json: value });
    if (path.endsWith('/session')) return json(session);
    if (path.endsWith('/preferences')) return json({ interface: { fontFamily: 'sans', fontSize: 'medium', layout: 'bubbles', accentColor: '#FBCB2D' } });
    if (path.endsWith('/workspaces')) return json({ items: [workspace] });
    if (path.endsWith('/w1')) return json(workspace);
    if (path.endsWith('/targets')) return json([{ id: 'a', name: 'Narrator' }]);
    if (path.includes('/media/url/')) return route.fulfill({ status: 404, json: {} });
    if (path.endsWith('/messages')) return json({ items: [
      { id: '1', role: 'user', content: 'Which way is the station?' },
      { id: '2', role: 'ai', aiName: 'Narrator', content: 'The station clock struck midnight. Across the river, a single light moved through the dark.\n\n"Which way?"\n\n“Just across the **bridge**,” she said.\n\n' + 'He tucked the ticket into his coat. From somewhere beyond the warehouses came the low whistle of a train. '.repeat(4) },
    ] });
    return json({ items: [] });
  });
}

for (const [width, height] of [[1440, 900], [1920, 1080], [1024, 768]]) {
  test(`desktop ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await mock(page);
    await page.goto(base() + '/workspaces/w1/roleplay');
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
    await page.screenshot({ path: `test-results/desktop-chat-${width}.png` });
    await page.goto(base() + '/');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/desktop-picker-${width}.png` });
  });
}

test('desktop connection screen', async ({ page }) => {
  await page.goto(base() + '/');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/desktop-connect.png' });
});


for (const area of ['writing', 'worldbuild', 'memory', 'files', 'configuration']) {
  test('desktop area ' + area, async ({ page }) => {
    await mock(page, area);
    await page.goto(base() + '/workspaces/w1/' + area);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/desktop-area-' + area + '.png' });
  });
}

test('desktop overlays', async ({ page }) => {
  await mock(page);
  await page.goto(base() + '/workspaces/w1/roleplay');
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await page.getByRole('button', { name: 'Connection settings' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/desktop-ov-settings.png' });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Scene/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/desktop-ov-scene.png' });
});

test('desktop Enter sends and Shift+Enter adds a line', async ({ page }) => {
  const sent: any[] = [];
  await mock(page);
  await page.route('**/messages', route => {
    if (route.request().method() === 'POST') { sent.push(route.request().postDataJSON()); return route.fulfill({ json: { messageId: 'sent' } }); }
    return route.fallback();
  });
  await page.goto(base() + '/workspaces/w1/roleplay');
  const input = page.getByRole('textbox', { name: 'Message' });
  await input.fill('First line');
  await input.press('Shift+Enter');
  await input.pressSequentially('Second line');
  await expect(input).toHaveValue('First line\nSecond line');
  expect(sent).toHaveLength(0);
  await input.press('Enter');
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].content).toBe('First line\nSecond line');
});
