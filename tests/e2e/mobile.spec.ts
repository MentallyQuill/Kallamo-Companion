import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 408, height: 894 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });

async function loadChat(page: Page, sceneData = false) {
  const base = process.env.COMPANION_URL || 'http://127.0.0.1:4173';
  const workspace = { id: 'w1', title: 'The Last Train Home', experienceMode: 'roleplay' };
  const session = { workspaceId: 'w1', area: 'roleplay', thread: 'roleplay', revision: 1 };
  const sent: any[] = [];
  let scene = { revision: 1, canChangePlayer: true, locationId: 'l1', participantIds: ['a', 'b'], nearbyIds: [], possibleObserverIds: [] };
  let preferences: Record<string, unknown> = {
    fontFamily: 'sans', fontSize: 'medium', layout: 'bubbles', accentColor: '#FBCB2D',
    coloredDialogue: true, dialogueMarkers: ['quotes'], dialogueColor: '#d38100',
  };
  await page.addInitScript(() => {
    localStorage.setItem('kallamo.companion.connection', JSON.stringify({
      host: location.hostname, port: Number(location.port), protocol: 'http', token: 'test-only',
    }));
    // Hold SSE open, so the test can exercise the connected composer.
    const original = window.fetch;
    const streams = new Set<ReadableStreamDefaultController>();
    window.addEventListener('test-stream-count', () => {
      document.documentElement.dataset.streams = String(streams.size);
    });
    window.addEventListener('test-frame', event => {
      const frame = new TextEncoder().encode('data: ' + JSON.stringify((event as CustomEvent).detail) + '\n\n');
      streams.forEach(controller => controller.enqueue(frame));
    });
    window.addEventListener('test-preferences', () => {
      const frame = new TextEncoder().encode('event: preferences.changed\ndata: {"workspaceId":"__bridge__","data":{}}\n\n');
      streams.forEach(controller => controller.enqueue(frame));
    });
    window.fetch = (url, options) => String(url).endsWith('/api/v1/events')
      ? Promise.resolve(new Response(new ReadableStream({ start(controller) {
          streams.add(controller);
          controller.enqueue(new TextEncoder().encode('event: resync\ndata: {"epoch":"test","data":{"reason":"snapshot_required"}}\n\n'));
          options?.signal?.addEventListener('abort', () => streams.delete(controller));
        } }), { headers: { 'Content-Type': 'text/event-stream' } }))
      : original(url, options);
  });
  await page.route('**/api/**', route => {
    if (route.request().url().endsWith('/api/v1/draft')) {
      const body = route.request().postDataJSON();
      return route.fulfill({ json: { enabled: true, epoch: 'test', revision: '0', ...(body.compact ? { accepted: true } : {}) } });
    }
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const json = (value: unknown) => route.fulfill({ json: value });
    if (path.endsWith('/session')) return json(session);
    if (path.endsWith('/preferences')) return json({ interface: preferences });
    if (sceneData) {
      if (path.endsWith('/scene')) {
        if (req.method() === 'PATCH') {
          const patch = req.postDataJSON().patch;
          scene = { ...scene, ...patch, revision: scene.revision + 1 };
          if (patch.playerEntityId) scene.participantIds = [...new Set([patch.playerEntityId, ...scene.participantIds])];
          return json({ scene });
        }
        return json(scene);
      }
      if (path.endsWith('/characters')) return json({ items: [
        { id: 'a', canonicalName: 'Hermione Granger' }, { id: 'b', canonicalName: 'Samantha Carter' },
        { id: 'c', canonicalName: 'Daniel Jackson', aliases: ['Danny'] },
      ] });
      if (path.endsWith('/locations')) return json({ items: [
        { id: 'l1', canonicalName: "Hermione’s Assigned Room on Level Twenty-Three" }, { id: 'l2', canonicalName: 'Briefing room' },
      ] });
      if (path.includes('/media/url/')) return route.fulfill({ status: 404, json: {} });
      if (path.endsWith('/status')) return json({ generation: 'complete', storyPass: 'stalled', scenePass: 'complete', attentionRequired: true, pendingReviewCount: 1 });
      if (path.endsWith('/turns')) return json({ items: [
        { key: '70', turnNumber: 70, changes: [] },
        { key: '69', turnNumber: 69, changes: [] },
        { key: '68', turnNumber: 68, changes: [] },
        { key: '67', turnNumber: 67, changes: [{ id: 'loc', kind: 'scene', status: 'applied', detail: { locationId: 'l2', participantIds: ['b'] } }] },
        { key: 'manual', manual: true, changes: [{ id: 'x', kind: 'inventory', status: 'applied' }, { id: 'y', kind: 'resource', status: 'applied' }] },
        { key: '66', turnNumber: 66, changes: [{ id: 'n', kind: 'narrative', status: 'pending', summary: 'A new arrival' }] },
        ...['condition', 'inventory', 'skill', 'entity', 'progress'].map((kind, i) => ({ key: String(65 - i), turnNumber: 65 - i, changes: [{ id: kind, kind, status: 'applied' }] })),
      ] });
    }
    if (path.endsWith('/workspaces')) return json({ items: [workspace] });
    if (path.endsWith('/w1')) return json(workspace);
    if (path.endsWith('/targets')) return json([{ id: 'a', name: 'Narrator · Long context writing profile' }]);
    if (path.endsWith('/messages')) {
      if (req.method() === 'POST') {
        sent.push(req.postDataJSON());
        return json({ messageId: 'sent' });
      }
      return json({ items: [
        { id: '1', role: 'user', content: 'Which way is the station?' },
        { id: '2', role: 'ai', aiName: 'Narrator', content: [
          '```js\nconst train = "Express";\n\nreturn train;\n```',
          '— Only a moment. — She paused. — Just one.',
          '«Listen.»',
          'The station clock struck midnight. Across the river, a single light moved through the dark.',
          '"Which way?"',
          '“Just across the **bridge**,” she said.',
          'He tucked the ticket into his coat. From somewhere beyond the warehouses came the low whistle of a train.',
          '“We should *run*.”',
        ].join('\n\n') },
      ] });
    }
    return json({ items: [] });
  });
  await page.goto(base + '/workspaces/w1/roleplay');
  await expect(page.getByText('Narrator', { exact: true })).toBeVisible();
  return { sent, change: async (next: Record<string, unknown>) => {
    preferences = next;
    await page.evaluate(() => window.dispatchEvent(new Event('test-preferences')));
  } };
}

test('chat stays usable above browser controls and a software keyboard', async ({ page }) => {
  const { sent } = await loadChat(page);
  const input = page.getByRole('textbox', { name: 'Message' });
  const send = page.getByRole('button', { name: 'Send message' });
  await expect(input).toBeVisible();
  async function resizeVisibleArea(height: number, top = 0) {
    await page.evaluate(({ height, top }) => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { configurable: true, value: height },
        offsetTop: { configurable: true, value: top },
      });
      viewport.dispatchEvent(new Event('resize'));
      viewport.dispatchEvent(new Event('scroll'));
    }, { height, top });
    for (const control of [input, send]) {
      await expect.poll(() => control.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const viewport = window.visualViewport!;
        return rect.y >= viewport.offsetTop && rect.bottom <= viewport.offsetTop + viewport.height
          && rect.left >= 0 && rect.right <= viewport.width && rect.height >= 40;
      }), { timeout: 2000 }).toBe(true);
    }
  }
  await resizeVisibleArea(730);
  await expect(page.locator('pre .hljs-keyword').first()).toHaveText('const');
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
  if (process.env.COMPANION_SCREENSHOT) await page.screenshot({ path: 'test-results/phone.png', clip: { x: 0, y: 0, width: 408, height: 730 } });
  await input.tap();
  await resizeVisibleArea(325, 24);
  await input.fill('We can still make the train.');
  await expect(input).toBeFocused();
  await expect(send).toBeEnabled();
  await send.tap();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ content: 'We can still make the train.', targetId: 'a', thread: 'roleplay' });
  await input.fill('A long draft. '.repeat(80));
  await resizeVisibleArea(275);
  await resizeVisibleArea(730);
  await expect(input).toHaveValue('A long draft. '.repeat(80));
  await page.setViewportSize({ width: 320, height: 568 });
  await resizeVisibleArea(242);
  await page.setViewportSize({ width: 740, height: 360 });
  await resizeVisibleArea(190);
  await page.setViewportSize({ width: 408, height: 894 });
  await resizeVisibleArea(730);
  await page.getByRole('button', { name: /workspace options/i }).tap();
  await expect(page.getByRole('group', { name: 'Experience mode' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chat' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(input).toBeVisible();
});

test.describe('Android browser toolbar', () => {
  // At first paint Brave can report 797px even though its toolbar covers
  // the last 64px. No viewport event occurs before the first interaction.
  test.use({
    screen: { width: 408, height: 898 }, viewport: { width: 408, height: 797 },
    userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/155.0.0.0 Mobile Safari/537.36',
  });

  test('keeps the unfocused composer above Brave controls and recovers after keyboard dismissal', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'brave', { value: { isBrave: async () => true } });
      // Playwright's setViewportSize also shrinks screen.height. The phone's
      // physical display stays the same when the keyboard or toolbar moves.
      Object.defineProperty(window.screen, 'height', { configurable: true, value: 898 });
    });
    await loadChat(page);
    const input = page.getByRole('textbox', { name: 'Message' });
    const composer = page.locator('.ws-composer');
    const send = page.getByRole('button', { name: 'Send message' });
    const expectDocked = async (bottom: number) => {
      await expect.poll(() => composer.evaluate(el => el.getBoundingClientRect().bottom), { timeout: 2000 })
        .toBeLessThanOrEqual(bottom);
      await expect.poll(() => send.evaluate(el => el.getBoundingClientRect().bottom))
        .toBeGreaterThanOrEqual(bottom - 28);
    };
    await expect(input).not.toBeFocused();
    await expectDocked(733);
    if (process.env.COMPANION_SCREENSHOT) {
      await expect(page.locator('pre .hljs-keyword').first()).toHaveText('const');
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: 'test-results/brave-before-tap.png', clip: { x: 0, y: 0, width: 408, height: 733 } });
    }
    await input.tap();
    await page.setViewportSize({ width: 408, height: 330 });
    await input.fill('Still visible');
    await expectDocked(330);
    await page.setViewportSize({ width: 408, height: 797 });
    await expect(input).toBeFocused();
    await expectDocked(733);
    await input.blur();
    await expectDocked(733);
    // Once Brave subtracts its own toolbar, avoid a second gap.
    await page.setViewportSize({ width: 408, height: 733 });
    await expectDocked(733);
    await expect(input).toHaveValue('Still visible');
  });

  test('does not subtract a Brave toolbar in Chrome', async ({ page }) => {
    await loadChat(page);
    await expect.poll(() => page.locator('.ws-composer').evaluate(el => el.getBoundingClientRect().bottom))
      .toBeGreaterThan(775);
  });

  test('scene sidebar fits five meaningful entries, edits the cast and exposes every turn', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'brave', { value: { isBrave: async () => true } });
    });
    await loadChat(page, true);
    await page.getByRole('button', { name: 'Scene / Changes' }).tap();
    const panel = page.getByRole('dialog', { name: 'Scene and changes' });
    await expect(panel.getByText('Hermione Granger', { exact: true })).toBeVisible();
    await expect(panel.getByText('Portrait unavailable')).toHaveCount(0);
    await expect(panel.getByText('Turn —')).toHaveCount(0);
    await expect(panel.getByText('Turn 69')).toHaveCount(0);
    await expect(panel.getByText('Your edits')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await panel.getByText('Turn 64').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(733);
    if (process.env.COMPANION_SCREENSHOT) await page.screenshot({ path: 'test-results/scene.png', clip: { x: 0, y: 0, width: 408, height: 733 } });
    await panel.getByRole('button', { name: /Turn 67/ }).tap();
    await expect(panel.getByText(/Briefing room[\s\S]*In scene[\s\S]*Samantha Carter/)).toBeVisible();
    if (process.env.COMPANION_SCREENSHOT) await page.screenshot({ path: 'test-results/scene-detail.png', clip: { x: 0, y: 0, width: 408, height: 733 } });
    await panel.getByRole('button', { name: 'All turns' }).tap();
    await expect(panel.getByText('Turn 69')).toBeVisible();
    await panel.getByRole('button', { name: /Show 6 more/ }).tap();
    await expect(panel.getByText('Turn 61')).toBeVisible();
    await panel.getByRole('button', { name: /Narrative State needs attention/ }).tap();
    await expect(panel.getByText('stalled', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Current location' }).tap();
    await panel.getByLabel('Search locations').fill('Briefing');
    await panel.getByRole('button', { name: 'Set location to Briefing room' }).tap();
    await expect(panel.getByRole('button', { name: 'Current location' })).toContainText('Briefing room');
    await panel.getByRole('button', { name: 'Actions for Samantha Carter' }).tap();
    await page.getByRole('menuitem', { name: 'Move nearby' }).tap();
    await expect(panel.getByText('Nearby', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Add character' }).tap();
    await panel.getByLabel('Search characters').fill('Danny');
    await panel.getByRole('button', { name: 'Add Daniel Jackson' }).tap();
    await panel.getByRole('button', { name: 'Actions for Daniel Jackson' }).tap();
    await page.getByRole('menuitem', { name: 'Remove from scene' }).tap();
    await expect(panel.getByText('Daniel Jackson')).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    if (process.env.COMPANION_SCREENSHOT) await page.screenshot({ path: 'test-results/scene-narrow.png' });
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await panel.locator('section[aria-label="Scene and changes content"] > div').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await panel.getByRole('button', { name: 'Close scene' }).tap();
    await expect(panel).toHaveCount(0);
  });
});

test('desktop preferences recolor existing messages, including emphasis, without a reload', async ({ page }) => {
  const { change } = await loadChat(page);
  const quote = page.locator('[data-mark="quotes"]');
  const dash = page.locator('[data-mark="dash"]');
  const french = page.locator('[data-mark="guillemets"]');
  await expect(quote).toHaveCount(3);
  await expect(dash).toHaveCount(2);
  await expect(page.locator('pre .dialogue')).toHaveCount(0);
  await expect(page.locator('pre .hljs-keyword').first()).toHaveText('const');
  await expect(page.locator('.code-line-numbers')).toBeHidden();
  await expect(quote.first()).toHaveCSS('color', 'rgb(211, 129, 0)');
  await expect(quote.locator('strong')).toHaveCSS('color', 'rgb(211, 129, 0)');
  await expect(quote.locator('em')).toHaveCSS('color', 'rgb(211, 129, 0)');
  await expect(dash.first()).toHaveCSS('color', 'rgb(209, 213, 219)');
  await expect(quote.first()).toHaveCSS('font-size', '15.75px');
  await change({ coloredDialogue: true, dialogueMarkers: ['dash', 'guillemets'], dialogueColor: '#123ABC',
    fontFamily: 'monospace', fontSize: 'large', layout: 'document', codeTheme: 'tokyo-night-dark', lineNumbers: true });
  await expect(quote.first()).toHaveCSS('color', 'rgb(209, 213, 219)');
  await expect(dash.first()).toHaveCSS('color', 'rgb(18, 58, 188)');
  await expect(french).toHaveCSS('color', 'rgb(18, 58, 188)');
  await expect(french).toHaveCSS('font-size', '17.5px');
  await expect(french).toHaveCSS('font-family', /JetBrains Mono/);
  await expect(page.locator('html')).toHaveAttribute('data-layout', 'document');
  await expect(page.locator('.code-line-numbers')).toBeVisible();
  await expect(page.locator('.hljs')).toHaveCSS('background-color', 'rgb(26, 27, 38)');
  await change({ coloredDialogue: true });
  await expect(quote.first()).toHaveCSS('color', 'rgb(249, 226, 154)');
  await change({ coloredDialogue: false });
  await expect(quote.first()).toHaveCSS('color', 'rgb(209, 213, 219)');
  await expect(dash.first()).toHaveCSS('color', 'rgb(209, 213, 219)');
});

test('shares one stream and only refreshes the visible scene, once per event burst', async ({ page }) => {
  const requests: URL[] = [];
  page.on('request', req => { if (req.url().includes('/api/')) requests.push(new URL(req.url())); });
  await loadChat(page, true);
  const count = async () => page.evaluate(() => {
    window.dispatchEvent(new Event('test-stream-count'));
    return document.documentElement.dataset.streams;
  });
  const scenes = () => requests.filter(url => url.pathname.endsWith('/turns'));
  expect(await count()).toBe('1');
  for (const path of ['/session', '/preferences', '/workspaces', '/messages', '/status', '/targets']) {
    expect(requests.filter(url => url.pathname.endsWith(path)), path).toHaveLength(1);
  }
  expect(scenes()).toHaveLength(0);
  await page.evaluate(() => {
    const emit = (type: string, data: object) => window.dispatchEvent(new CustomEvent('test-frame', {
      detail: { type, workspaceId: 'w1', runId: 'test-run', data: { thread: 'roleplay', ...data } },
    }));
    emit('generation.started', { source: 'desktop' });
    emit('generation.token', { contentDelta: 'A live ' });
    emit('generation.token', { contentDelta: 'reply' });
    emit('scene.changed', {});
  });
  await expect(page.getByText('A live reply')).toBeVisible();
  expect(scenes()).toHaveLength(0);
  await page.getByRole('button', { name: /scene \/ changes/i }).click();
  await expect(page.getByText('Hermione Granger', { exact: true }).first()).toBeVisible();
  expect(scenes()).toHaveLength(1);
  expect(scenes()[0].searchParams.get('limit')).toBe('50');
  await page.evaluate(() => {
    for (const type of ['changes.changed', 'scene.changed', 'narrative.status']) {
      window.dispatchEvent(new CustomEvent('test-frame', { detail: { type, workspaceId: 'w1', data: {} } }));
    }
  });
  await expect.poll(() => scenes().length).toBe(2);
  await page.getByRole('button', { name: 'Close scene' }).click();
  expect(await count()).toBe('1');
});

test('ellipsis stays reachable and dismisses without changing context', async ({ page }) => {
  const writes: string[] = [];
  page.on('request', r => {
    if (r.method() === 'GET') return;
    if (r.url().endsWith('/api/v1/draft')) {
      const body = r.postDataJSON();
      if (!('text' in body || 'change' in body || 'enabled' in body)) return;
    }
    writes.push(r.url());
  });
  await loadChat(page);
  await page.setViewportSize({width: 360, height: 680});
  const trigger = page.getByLabel('More actions').last();
  const menu = page.getByRole('menu');
  const thread = page.locator('.conversation > div').first();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('pre .hljs-keyword').first()).toHaveText('const');
  await trigger.scrollIntoViewIfNeeded();
  const initial = await thread.evaluate(el => el.scrollTop);
  for (const method of ['repeat','outside','Escape','Back']) {
    await trigger.tap();
    await expect(menu).toBeVisible();
    expect(await trigger.evaluate(el => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    })).toBe(true);
    const rect = (await menu.boundingBox())!;
    expect(rect.y).toBeGreaterThanOrEqual(7);
    expect(rect.y + rect.height).toBeLessThanOrEqual(673);
    if (method === 'repeat') await trigger.tap();
    if (method === 'outside') await page.touchscreen.tap(350, 400);
    if (method === 'Escape') await page.keyboard.press('Escape');
    if (method === 'Back') await page.goBack();
    await expect(menu).toHaveCount(0);
    await expect(trigger).toBeVisible();
    expect(await thread.evaluate(el => el.scrollTop)).toBe(initial);
  }
  expect(writes).toEqual([]);
});

test('switching menus and opening confirmation consumes only one Back', async ({ page }) => {
  await loadChat(page);
  await page.route('**/messages?*', route => route.fulfill({json:{items:[
    {id:'a',role:'ai',content:'First'},
    {id:'b',role:'user',content:'Second'},
  ],messageRevision:0}}));
  await page.reload();
  const buttons = page.getByLabel('More actions');
  await buttons.first().tap();
  await expect(page.getByRole('menu')).toContainText('2 messages');
  await buttons.last().tap();
  await expect(page.getByRole('menu')).toContainText('1 message');
  await page.getByRole('menuitem',{name:/Delete message/}).tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(buttons.last()).toBeVisible();
});

test('failed move preview never enables a move', async ({page}) => {
  await loadChat(page);
  await page.route('**/messages/move/plan', route => route.fulfill({status:503,json:{error:{message:'Preview offline'}}}));
  await page.getByLabel('More actions').last().tap();
  await page.getByRole('menuitem',{name:'Only this message'}).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button',{name:'Move messages'})).toBeDisabled({timeout:1000});
  await expect(dialog.getByRole('alert')).toContainText('Preview offline');
});

test('double activation sends one revert with the reviewed revision and range', async ({page}) => {
  await loadChat(page);
  const commands: any[] = [];
  await page.route('**/messages/1/revert', async route => {
    commands.push(route.request().postDataJSON());
    await route.fulfill({json:{success:true,revision:1}});
  });
  await page.getByLabel('More actions').first().tap();
  await page.getByRole('menuitem',{name:/Revert roleplay/}).tap();
  await page.getByRole('button',{name:'Revert here'}).evaluate((b: HTMLButtonElement) => { b.click(); b.click(); });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(commands).toEqual([expect.objectContaining({expectedRevision:0,expectedAffectedIds:['2'],idempotencyKey:expect.any(String)})]);
});

for (const target of ['chat','roleplay']) test('delayed deep link selects only '+target, async ({page}) => {
  await loadChat(page);
  const previous = target === 'roleplay' ? 'chat' : 'roleplay';
  const reads: string[] = [];
  const gate = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<void>();
  await page.route('**/api/v1/session',async route=>{
    if (route.request().method()==='GET') return route.fulfill({json:{workspaceId:'w1',area:previous,thread:previous,revision:2}});
    pending.resolve();
    await gate.promise;
    return route.fulfill({json:{...route.request().postDataJSON(),revision:3}});
  });
  await page.route('**/messages?*',route=>{
    const thread = new URL(route.request().url()).searchParams.get('thread')!;
    reads.push(thread);
    return route.fulfill({json:{items:[{id:'sample',role:'user',content:'Thread '+thread}]}});
  });
  await page.goto('/workspaces/w1/'+target);
  await pending.promise;
  try {
    await page.waitForTimeout(750);
    await expect(page.getByRole('status').filter({hasText:'Loading workspace'})).toBeVisible({timeout:1000});
    await expect(page.getByLabel('Message',{exact:true})).toHaveCount(0);
  } finally { gate.resolve(); }
  await expect(page.getByText('Thread '+target)).toBeVisible();
  expect(reads).toEqual([target]);
});

test('reading position survives pagination and a foreground refresh', async ({page}) => {
  await loadChat(page);
  const history = Array.from({length:22},(_,i)=>({id:String(i),role:'user',content:'Reading marker '+i}));
  const reads: string[] = [];
  await page.route('**/messages?*',route=>{
    const query = new URL(route.request().url()).searchParams;
    reads.push(query.get('thread')!);
    return route.fulfill({json:query.has('before') ? {items:history.slice(0,10),messageRevision:1}
      : {items:history.slice(10),messageRevision:1,hasMore:true,nextCursor:'10'}});
  });
  await page.reload();
  const marker = page.locator('[data-message-id="10"]');
  const thread = page.locator('.conversation > div').first();
  await marker.waitFor();
  await thread.evaluate(e=>e.scrollTop=0);
  const top = (await marker.boundingBox())!.y;
  await page.getByText('Show earlier messages').tap();
  await expect(page.locator('[data-message-id="0"]')).toHaveCount(1);
  await expect.poll(async()=>Math.abs((await marker.boundingBox())!.y-top)).toBeLessThan(2);
  reads.length = 0;
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new CustomEvent('test-frame', { detail: {
      type: 'resync', epoch: 'resumed', data: { reason: 'snapshot_required' },
    } }));
  });
  await expect.poll(()=>reads.length).toBeGreaterThan(0);
  await expect(page.getByText('Reconnecting to Kallamo…')).toHaveCount(0);
  expect(reads).toEqual(['roleplay']);
  expect(Math.abs((await marker.boundingBox())!.y-top)).toBeLessThan(2);
  await expect(page.locator('[data-message-id="0"]')).toHaveCount(1);
});

test('conversation opens before the library finishes and events refresh only one summary', async ({page}) => {
  await loadChat(page);
  const gate = Promise.withResolvers<void>();
  const pages: number[] = [];
  let summaries = 0;
  await page.route('**/api/v1/workspaces/w1', route => {
    summaries++;
    return route.fulfill({json:{id:'w1',title:'Updated',experienceMode:'roleplay'}});
  });
  await page.route(/\/api\/v1\/workspaces(\?.*)?$/, async route => {
    const start = Number(new URL(route.request().url()).searchParams.get('cursor'));
    pages.push(start);
    if (start > 0) await gate.promise;
    const items = Array.from({length:Math.min(50,251-start)},(_,i)=>({id:'w'+(start+i+1),title:'Story '+(start+i+1)}));
    return route.fulfill({json:{items,hasMore:start+50<251,nextCursor:String(start+50)}});
  });
  await page.reload();
  try { await expect(page.getByText('Narrator',{exact:true})).toBeVisible({timeout:1300}); }
  finally { gate.resolve(); }
  await expect.poll(()=>pages.length).toBe(6);
  const before = summaries;
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('test-frame',{detail:{type:'workspace.changed',workspaceId:'w1',data:{}}})));
  await expect.poll(()=>summaries,{timeout:1500}).toBe(before+1);
  expect(pages).toHaveLength(6);
});

test('target and history failures preserve readable messages and have separate retry states', async ({page}) => {
  await loadChat(page);
  const fail = (route: import('@playwright/test').Route) => route.fulfill({status:503,json:{error:{message:'Temporarily unavailable'}}});
  await page.route('**/targets', fail);
  await page.reload();
  await expect(page.getByText('Which way is the station?')).toBeVisible({timeout:1200});
  await page.unroute('**/targets',fail);
  await page.getByRole('button',{name:'Retry reply targets'}).tap();
  await expect(page.getByLabel('Reply target')).toHaveCount(1);
  await page.route('**/messages?*',fail);
  await page.reload();
  await expect(page.getByRole('button',{name:'Retry history'})).toBeVisible();
  await expect(page.getByText(/No messages yet/)).toHaveCount(0);
});

test('Enter keeps an active generation and an unfinished draft',async({page})=>{
  const {sent} = await loadChat(page);
  const cancels: string[] = [];
  page.on('request', r=>{if(r.url().endsWith('/cancel')) cancels.push(r.url())});
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('test-frame',{detail:{
    type:'generation.started',workspaceId:'w1',runId:'live',data:{thread:'roleplay'},
  }})));
  const input=page.getByLabel('Message',{exact:true});
  await input.fill('Next turn');
  await input.press('Enter');
  await expect(input).toHaveValue('Next turn\n',{timeout:1000});
  await expect(page.getByLabel('Stop generating')).toBeEnabled();
  expect(cancels).toHaveLength(0);
  expect(sent).toHaveLength(0);
});

test('diagnostics retry beside the speaker and failed AI edits keep text',async({page})=>{
  await loadChat(page);
  await page.route('**/messages?*', route=>route.fulfill({json:{items:[
    {id:'a',role:'ai',aiName:'Narrator',content:'Old text',debugNotice:{omitted:true}},
    {id:'b',role:'user',content:'Excluded',excluded:true}
  ]}}));
  let attempts=0;
  await page.route('**/messages/a/diagnostics',route=>++attempts===1 ? route.fulfill({status:503,json:{}}) : route.fulfill({json:{debugNotice:{tokens:123}}}));
  await page.route('**/messages/a',route=>route.fulfill({status:503,json:{error:{message:'Save failed'}}}));
  await page.reload();
  await expect(page.locator('.message-author').getByLabel('Details')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('kallamo.companion.diagnostics.enabled', 'true'));
  await page.reload();
  await page.locator('.message-author').getByLabel('Details').tap({timeout:1500});
  await page.getByRole('button',{name:'Retry details'}).tap();
  await expect(page.getByText('Tokens')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Restore to context'})).toBeVisible();
  await page.getByRole('button',{name:'Edit AI message a'}).tap();
  const editor=page.getByRole('textbox',{name:'Edit AI message a'});
  await editor.fill('Edited text');
  await page.getByRole('dialog').getByRole('button',{name:'Save'}).tap();
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Couldn’t save changes. Try again.');
  await expect(editor).toHaveValue('Edited text');
  await expect(editor).toBeEditable();
  await page.route('**/messages/a', route => route.fulfill({ json: { revision: 2 } }));
  await editor.fill('Edited again');
  const retry = page.waitForRequest(request => request.url().endsWith('/messages/a'));
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).tap();
  expect((await retry).postDataJSON().content).toBe('Edited again');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('newer move selection wins and a mismatched preview cannot be submitted', async ({page}) => {
  await loadChat(page);
  const delayed = Promise.withResolvers<void>();
  const requested = Promise.withResolvers<void>();
  let attempts = 0;
  await page.route('**/messages/move/plan',async route=>{
    const index = ++attempts;
    if (index===1) { requested.resolve(); await delayed.promise; }
    await route.fulfill({json:{messageIds:route.request().postDataJSON().messageIds,toThread:index===3?'roleplay':'chat'}});
  });
  await page.getByLabel('More actions').last().tap();
  await page.getByRole('menuitem',{name:/Choose messages/}).tap();
  await requested.promise;
  const dialog = page.getByRole('dialog');
  const first = dialog.getByRole('checkbox').first();
  await first.check();
  await expect(dialog).toContainText('2 messages will move');
  delayed.resolve();
  await first.uncheck();
  await expect(dialog.getByRole('alert')).toBeVisible({timeout:1000});
  await expect(dialog.getByRole('button',{name:'Move messages'})).toBeDisabled();
});

test('uncertain revert retries with one key and a saved command with a failed reload closes', async ({page}) => {
  await loadChat(page);
  const commands = [];
  await page.route('**/messages/1/revert',async route=>{
    commands.push(route.request().postDataJSON());
    if (commands.length===1) return route.abort();
    await page.route('**/messages?*', r=>r.fulfill({status:503,json:{}}));
    await route.fulfill({json:{success:true,revision:1}});
  });
  await page.getByLabel('More actions').first().tap();
  await page.getByRole('menuitem',{name:/Revert roleplay/}).tap();
  const confirm = page.getByRole('button',{name:'Revert here'});
  await confirm.tap();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await confirm.tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(commands).toHaveLength(2);
  expect(commands[0]).toEqual(commands[1]);
  await expect(page.getByText(/Saved. Reload/)).toBeVisible();
});

test('Chat menu handles wrapped controls and disappears with its message', async ({page}) => {
  await loadChat(page);
  await page.setViewportSize({width:320,height:568});
  await page.route('**/api/v1/session',route=>route.fulfill({json:{workspaceId:'w1',thread:'chat',area:'chat',revision:3}}));
  let items = [{id:'a',role:'ai',content:'Sample',alternatives:{list:['a','b','c','d'],activeIndex:1}}];
  await page.route('**/messages?*',route=>route.fulfill({json:{items}}));
  await page.goto('/workspaces/w1/chat');
  await expect(page.getByLabel('Previous reply')).toBeVisible();
  await page.getByLabel('More actions').tap();
  await expect(page.getByRole('menu')).toContainText(/Move to Roleplay/i);
  items = [];
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('test-frame',{detail:{
    type:'messages.changed',workspaceId:'w1',data:{thread:'chat'}
  }})));
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('a desktop append invalidates a revision-zero revert before confirmation',async ({page})=>{
  await loadChat(page);
  let commands = 0;
  await page.route('**/messages/1/revert',r=>{commands++;return r.fulfill({json:{}})});
  await page.getByLabel('More actions').first().tap();
  await page.getByRole('menuitem',{name:/Revert roleplay/}).tap();
  await page.route('**/messages?*',r=>r.fulfill({json:{items:[
    {id:'1',role:'user',content:'Start'},{id:'2',role:'ai',content:'Old'},{id:'3',role:'user',content:'Desktop append'}
  ],messageRevision:1}}));
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('test-frame',{detail:{
    type:'messages.changed',workspaceId:'w1',data:{thread:'roleplay',revision:1}
  }})));
  await expect(page.getByRole('button',{name:'Revert here'})).toBeDisabled();
  await expect(page.getByText('Desktop append')).toBeVisible();
  expect(commands).toBe(0);
});

test('user edits preserve the draft and reading position without sending', async ({ page }) => {
  const { sent } = await loadChat(page);
  const items = Array.from({ length: 24 }, (_, i) => ({ id: String(i), role: 'user', content: 'Original ' + i }));
  const updates: string[] = [];
  await page.route('**/messages?*', route => route.fulfill({ json: { items } }));
  const releaseSave = Promise.withResolvers<void>();
  await page.route('**/messages/12', async route => {
    await releaseSave.promise;
    const { content } = route.request().postDataJSON();
    updates.push(content);
    items[12].content = content;
    return route.fulfill({ json: { revision: 2 } });
  });
  await page.reload();
  const draft = page.locator('.ws-composer textarea');
  await draft.fill('Unsent reply');
  const edit = page.getByRole('button', { name: 'Edit message 12', exact: true });
  await edit.scrollIntoViewIfNeeded();
  const position = () => edit.evaluate(el => el.getBoundingClientRect().top);
  const before = await position();
  await edit.tap();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('textbox');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Original 12');
  await expect(field).toHaveCSS('resize', 'none');
  const save = dialog.getByText('Save');
  await expect(save).toBeDisabled();
  await field.fill('   ');
  await expect(save).toBeDisabled();
  await field.press('Enter');
  await expect(field).toHaveValue('   \n');
  await field.fill('Long paragraph\n'.repeat(150));
  await page.setViewportSize({ width: 408, height: 480 });
  await expect(dialog.getByText('Save')).toBeInViewport();
  expect(await field.evaluate(el => el.scrollHeight > el.clientHeight)).toBeTruthy();
  await dialog.getByText('Cancel').tap();
  await page.setViewportSize({ width: 408, height: 894 });
  await expect(draft).toHaveValue('Unsent reply');
  await edit.tap();
  await expect(field).toHaveValue('Original 12');
  await field.fill('"Quoted dialogue with enough words to wrap across multiple lines and prove the backdrop breaks identically to the textarea."\n\nSecond paragraph with "more speech" here.');
  const aligned = await dialog.evaluate(el => {
    const b = el.querySelector('.message-editor-backdrop');
    const t = el.querySelector('.message-editor-input');
    return { bH: b.scrollHeight, tH: t.scrollHeight, bW: b.clientWidth, tW: t.clientWidth, bWrap: getComputedStyle(b).textWrapStyle, tWrap: getComputedStyle(t).textWrapStyle };
  });
  expect(aligned.bH).toBe(aligned.tH);
  expect(aligned.bW).toBe(aligned.tW);
  expect(aligned.bWrap).toBe(aligned.tWrap);
  await field.fill('"Quoted" *Edited* 12');
  await expect(dialog.locator('.message-editor-backdrop .dialogue[data-mark="quotes"]')).toHaveCSS('color', 'rgb(211, 129, 0)');
  await save.tap();
  await expect(save).toBeDisabled();
  await expect(dialog.getByRole('status')).toHaveText('Applying to workspace…');
  await expect(field).not.toBeEditable();
  releaseSave.resolve();
  await expect(dialog).toHaveCount(0);
  await expect(draft).toHaveValue('Unsent reply');
  expect(updates).toEqual(['"Quoted" *Edited* 12']);
  expect(sent).toHaveLength(0);
  await expect.poll(position).toBeCloseTo(before, 0);
});

test('Play as switches control by alias and releases it without removing cast members', async ({ page }) => {
  await loadChat(page, true);
  await page.getByRole('button', { name: 'Scene / Changes' }).tap();
  const cast = page.getByRole('region', { name: 'Scene cast' });
  const toggle = cast.getByRole('button', { name: 'Play as', exact: true });
  const patches: unknown[] = [];
  page.on('request', request => {
    if (request.method() === 'PATCH' && request.url().endsWith('/scene')) patches.push(request.postDataJSON().patch);
  });
  await toggle.tap();
  await cast.getByRole('button', { name: 'Play as Hermione Granger' }).tap();
  await expect(cast.getByText('Playing', { exact: true })).toBeVisible();
  await expect(toggle).toHaveCount(0);
  await cast.getByLabel('Actions for Hermione Granger').tap();
  await expect(page.getByRole('menuitem')).toHaveText(['Change player', 'Remove player control']);
  await page.getByRole('menuitem', { name: 'Change player' }).tap();
  await cast.getByLabel('Search characters').fill('Danny');
  await cast.getByRole('button', { name: 'Play as Daniel Jackson' }).tap();
  await expect(cast.getByLabel('Actions for Hermione Granger')).toBeVisible();
  await expect(cast.getByText('Daniel Jackson', { exact: true })).toBeVisible();
  await cast.getByLabel('Actions for Daniel Jackson').tap();
  await page.getByRole('menuitem', { name: 'Remove player control' }).tap();
  await expect(toggle).toBeVisible();
  await expect(cast.getByText('Playing', { exact: true })).toHaveCount(0);
  await expect(cast.getByLabel('Actions for Hermione Granger')).toBeVisible();
  expect(patches).toEqual([{ playerEntityId: 'a' }, { playerEntityId: 'c' }, { playerEntityId: null }]);
});

test('cast menus show only transitions and dismiss without leaving Scene', async ({ page }) => {
  await loadChat(page, true);
  await page.getByRole('button', { name: 'Scene / Changes' }).tap();
  const trigger = page.getByRole('button', { name: 'Actions for Samantha Carter' });
  const actions = page.getByRole('menuitem');
  const y = () => trigger.evaluate(el => el.getBoundingClientRect().top);
  await expect(trigger).toBeVisible();
  const before = await y();
  await trigger.tap();
  await expect(actions).toHaveText(['Play as', 'Move nearby', 'Make observer', 'Remove from scene']);
  expect(await y()).toBeCloseTo(before, 0);
  await page.keyboard.press('Escape');
  await expect(actions).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.tap();
  await trigger.tap();
  await expect(actions).toHaveCount(0);
  await trigger.tap();
  await page.goBack();
  await expect(actions).toHaveCount(0);
  await trigger.tap();
  await actions.nth(1).tap();
  await expect(page.getByText('Nearby', { exact: true })).toBeVisible();
  await trigger.tap();
  await expect(actions).toHaveText(['Play as', 'Bring into scene', 'Make observer', 'Remove from scene']);
  await actions.nth(2).tap();
  await expect(page.getByText('Observer', { exact: true })).toBeVisible();
  await trigger.tap();
  await expect(actions).toHaveText(['Play as', 'Bring into scene', 'Move nearby', 'Remove from scene']);
  await actions.first().tap();
  await expect(page.getByText('Playing', { exact: true })).toBeVisible();
});

test('scene edits keep the cast on failure, block double writes and follow desktop changes', async ({ page }) => {
  await loadChat(page, true);
  let writes = 0;
  const held = Promise.withResolvers<void>();
  let desktop = false;
  await page.route('**/scene', async route => {
    if (route.request().method() === 'PATCH' && ++writes === 1) {
      await held.promise;
      return route.fulfill({ status: 503, json: { error: { message: 'Scene unavailable' } } });
    }
    if (desktop) return route.fulfill({ json: { revision: 10, canChangePlayer: true, playerEntityId: 'b', participantIds: ['b'] } });
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Scene / Changes' }).tap();
  const trigger = page.getByRole('button', { name: 'Actions for Hermione Granger' });
  const play = page.getByRole('menuitem', { name: 'Play as' });
  await trigger.tap();
  await play.tap();
  await expect(trigger).toBeDisabled();
  expect(writes).toBe(1);
  held.resolve();
  await expect(page.getByRole('alert')).toContainText('Scene unavailable');
  await trigger.tap();
  await play.tap();
  await expect(page.getByText('Playing', { exact: true })).toBeVisible();
  await expect(trigger).toBeEnabled();
  await trigger.tap();
  desktop = true;
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('test-frame', {
    detail: { type: 'scene.changed', workspaceId: 'w1', data: { source: 'desktop' } },
  })));
  await expect(trigger).toHaveCount(0);
  await expect(page.getByRole('menuitem')).toHaveCount(0);
  await expect(page.getByText('Playing', { exact: true })).toHaveCount(1);
  expect(writes).toBe(2);
});

test('large roster filters proposals and preserves names and picker order', async ({ page }) => {
  await loadChat(page, true);
  await page.route('**/characters*', route => route.fulfill({ json: { items: [
    { id: 'z', canonicalName: 'A proposal', status: 'proposed' },
    { id: 'a', canonicalName: 'Zelda' }, { id: 'b', canonicalName: 'Betty' },
    ...Array.from({ length: 100 }, (_, i) => ({ id: 'extra' + i, canonicalName: 'Actor ' + i })),
  ] } }));
  await page.getByRole('button', { name: 'Scene / Changes' }).tap();
  await page.getByRole('button', { name: 'Play as', exact: true }).tap();
  const choices = page.getByRole('button', { name: /^Play as / });
  await expect(choices).toHaveCount(102);
  await expect(choices.first()).toHaveAccessibleName('Play as Betty');
  await expect(choices.nth(1)).toHaveAccessibleName('Play as Zelda');
  await page.getByLabel('Search characters').fill('unavailable actor');
  await expect(page.getByText('No matching characters.')).toBeVisible();
});

test('older bridges expose presence only and preserve authored names', async ({ page }) => {
  await loadChat(page, true);
  const name = 'Tess ' + String.fromCodePoint(0x1f319);
  await page.route('**/characters*', route => route.fulfill({ json: { items: [
    { id: 'a', canonicalName: name }, { id: 'b', canonicalName: 'Ada' },
  ] } }));
  await page.route('**/scene', route => route.fulfill({ json: { revision: 1, playerEntityId: 'a', participantIds: ['b'] } }));
  await page.getByRole('button', { name: 'Scene / Changes' }).tap();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByLabel('Actions for ' + name)).toHaveCount(0);
  await page.getByLabel('Actions for Ada').tap();
  await expect(page.getByRole('menuitem')).toHaveText(['Move nearby', 'Make observer', 'Remove from scene']);
  await page.getByText(name, { exact: true }).tap();
  await expect(page.getByRole('menuitem')).toHaveCount(0);
});

test('empty scene can assign a player and proposed actors cannot take control', async ({ page }) => {
  await loadChat(page, true);
  const name = 'An unusually long character name '.repeat(4).trim();
  await page.route('**/characters*', route => route.fulfill({ json: { items: [
    { id: 'a', canonicalName: name }, { id: 'b', canonicalName: 'Pending', status: 'proposed' },
  ] } }));
  let empty = true;
  await page.route('**/scene', route => route.fulfill({ json: {
    revision: 1, canChangePlayer: true, participantIds: empty ? [] : ['b'],
  } }));
  const openScene = page.getByRole('button', { name: 'Scene / Changes' });
  await openScene.tap();
  await expect(page.getByText('No characters in this scene.')).toBeVisible();
  await page.getByRole('button', { name: 'Play as', exact: true }).tap();
  const choice = page.getByRole('button', { name: 'Play as ' + name });
  await expect(choice).toBeVisible();
  expect(await choice.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Close scene' }).tap();
  empty = false;
  await openScene.tap();
  await page.getByLabel('Actions for Pending').tap();
  await expect(page.getByRole('menuitem')).toHaveText(['Move nearby', 'Make observer', 'Remove from scene']);
});

async function appearance(page: Page) {
  await page.getByRole('button', { name: 'Connection settings', exact: true }).tap();
  await page.getByRole('button', { name: 'Appearance', exact: true }).tap();
  const sheet = page.getByRole('region', { name: 'Appearance' });
  await expect(sheet).toBeVisible();
  return sheet;
}

test('appearance previews independent sizes, applies locally and reverses reset', async ({ page }) => {
  await loadChat(page);
  const draft = page.locator('.ws-composer textarea');
  await draft.fill('Unsent');
  const prose = page.locator('.message-content p').first();
  const sheet = await appearance(page);
  if (process.env.COMPANION_SCREENSHOT) await page.screenshot({ path: 'test-results/appearance.png' });
  await expect(draft).toBeHidden();
  const plus = sheet.getByLabel('Increase interface size');
  const position = await plus.boundingBox();
  await plus.tap();
  await expect(prose).toHaveCSS('font-size', '15.75px');
  expect(await plus.boundingBox()).toEqual(position);
  await sheet.getByLabel('Increase message size').tap();
  await expect(prose).toHaveCSS('font-size', '17px');
  await sheet.getByLabel('Increase line height').tap();
  await expect(prose).toHaveCSS('line-height', '29px');
  await sheet.getByLabel('Decrease message width').tap();
  await expect(page.locator('.ws-head')).toHaveAttribute('inert', '');
  const saved = () => page.evaluate(() => localStorage.getItem('kallamo.companion.appearance.v1'));
  expect(await saved()).toBeNull();
  await sheet.getByText('Apply').tap();
  await expect(draft).toHaveValue('Unsent');
  expect(JSON.parse((await saved())!)).toMatchObject({ interfacePx: 19, messagePx: 17, lineHeightPx: 29 });
  await page.reload();
  await expect(prose).toHaveCSS('font-size', '17px');
  await appearance(page);
  await sheet.getByText('Reset').tap();
  await expect(prose).toHaveCSS('font-size', '15.75px');
  await sheet.getByText('Cancel').tap();
  await expect(prose).toHaveCSS('font-size', '17px');
  await appearance(page);
  await sheet.getByText('Reset').tap();
  await sheet.getByText('Apply').tap();
  expect(await saved()).toBeNull();
});

test('appearance holds, stops and fits narrow and landscape screens', async ({ page }) => {
  await loadChat(page);
  await page.setViewportSize({ width: 320, height: 568 });
  const sheet = await appearance(page);
  const plus = sheet.getByLabel('Increase message size');
  const box = (await plus.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  await page.mouse.move(box.x + 18, box.y + 20);
  await page.mouse.down();
  await expect.poll(async () => parseInt(await sheet.getByLabel('Message size value').innerText())).toBeGreaterThanOrEqual(19);
  await page.mouse.up();
  const stopped = await sheet.innerText();
  await page.waitForTimeout(300);
  expect(await sheet.innerText()).toBe(stopped);
  for (const [width, height] of [[320, 568], [640, 320]]) {
    await page.setViewportSize({ width, height });
    await expect(sheet.getByText('Cancel')).toBeInViewport();
    expect(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    expect(await page.locator('.conversation').evaluate(el => el.clientHeight)).toBeGreaterThan(40);
  }
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('.ws-composer')).toBeVisible();
});

test('workspace switches discard the open picker, aliases, portraits and prior pages', async ({ page }) => {
  await loadChat(page, true);
  const requests: string[] = [];
  await page.route('**/workspaces/w2', route => route.fulfill({ json: { id: 'w2', title: 'Second' } }));
  await page.route('**/workspaces/*/characters*', route => {
    const url = new URL(route.request().url());
    requests.push(url.pathname);
    const second = url.pathname.includes('/w2/');
    const who = second ? 'Bea' : 'Ada';
    const workspaceId = second ? 'w2' : 'w1';
    const data = url.searchParams.get('cursor')
      ? { items: [{ id: 'new', workspaceId, canonicalName: 'Traveler', aliases: [who] },
          { id: 'bad', workspaceId: 'w3', canonicalName: 'Foreign' }] }
      : { items: [{ id: 'a', canonicalName: who }], hasMore: true, nextCursor: 'next' };
    return route.fulfill({ json: data });
  });
  const portraits: string[] = [];
  await page.route('**/media/url/*', route => {
    portraits.push(decodeURIComponent(route.request().url()));
    return route.fulfill({ status: 404, json: {} });
  });
  const open = page.getByRole('button', { name: 'Scene / Changes' });
  const add = page.getByLabel('Add character', { exact: true });
  const search = page.getByLabel('Search characters');
  await open.tap();
  await expect(page.getByText('Ada', { exact: true })).toBeVisible();
  await add.tap();
  await search.fill('Ada');
  await expect(page.getByLabel('Add Traveler')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('test-frame', { detail: {
    type: 'session.changed', data: { workspaceId: 'w2', area: 'roleplay', thread: 'roleplay', revision: 10 },
  } })));
  await expect(page).toHaveURL(/w2\/roleplay/);
  await expect(search).toHaveCount(0);
  await open.tap();
  await expect(page.getByText('Bea', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Play as', exact: true }).tap();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Foreign', { exact: true })).toHaveCount(0);
  await search.fill('Ada');
  await expect(page.getByText('No matching characters.')).toBeVisible();
  await search.fill('Bea');
  await expect(page.getByLabel('Play as Traveler')).toBeVisible();
  await expect.poll(() => portraits.some(value => value.endsWith('portrait:w2:new'))).toBeTruthy();
  expect(requests.filter(url => url.includes('/w2/'))).toHaveLength(2);
  const patch = page.waitForRequest(req => req.method() === 'PATCH');
  await page.getByLabel('Play as Traveler').tap();
  expect((await patch).url()).toContain('/workspaces/w2/scene');
});

test('appearance handles blocked storage and keeps desktop changes independent', async ({page}) => {
  const { change } = await loadChat(page);
  const sheet = await appearance(page);
  await sheet.getByLabel('Decrease interface size').press('Enter');
  await change({ fontSize: 'large', layout: 'document' });
  await expect(sheet.getByLabel('Interface size value')).toHaveText('17 px');
  await expect(sheet.getByLabel('Message size value')).toHaveText('18 px');
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name.endsWith('appearance.v1')) throw new Error('blocked');
      write.call(this, name, value);
    };
  });
  await sheet.getByText('Apply').tap();
  await expect(sheet.getByRole('alert')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('.message-content p').first()).toHaveCSS('font-size', '17.5px');
});

test('mixed size limits preserve the visible paragraph and keep all actions reachable', async ({page}) => {
  await loadChat(page);
  const content = Array.from({ length: 80 }, (_, i) => 'Paragraph ' + i + ' with a long word ' + 'a'.repeat(40)).join('\n\n');
  await page.route('**/messages?*', route => route.fulfill({ json: { items: [{ id: 'm', role: 'ai', aiName: 'Narrator', content }] } }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  const paragraph = page.locator('.message-content p').nth(37);
  await paragraph.evaluate(el => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(100);
  const sheet = await appearance(page);
  const top = () => paragraph.evaluate(el => el.getBoundingClientRect().top - el.closest('.conversation')!.getBoundingClientRect().top);
  const before = await top();
  const adjust = async (label: string) => {
    const button = sheet.getByLabel(label, { exact: true });
    for (let i = 0; i < 25 && await button.isEnabled(); i++) await button.press('Enter');
    await expect(button).toBeDisabled();
  };
  await adjust('Decrease interface size');
  await adjust('Increase message size');
  await adjust('Decrease message width');
  await expect(paragraph).toHaveCSS('font-size', '32px');
  await expect(sheet.getByLabel('Message width value')).toHaveText('220 px');
  expect(Math.abs(await top() - before)).toBeLessThan(5);
  await adjust('Increase interface size');
  await adjust('Decrease message size');
  await expect(paragraph).toHaveCSS('font-size', '12px');
  const tallHead = (await page.locator('.ws-head').boundingBox())!.height;
  const tallGear = (await page.locator('.ws-head [aria-label="Connection settings"] svg').boundingBox())!.width;
  await adjust('Decrease interface size');
  const compactHead = (await page.locator('.ws-head').boundingBox())!.height;
  const compactGear = (await page.locator('.ws-head [aria-label="Connection settings"] svg').boundingBox())!.width;
  expect(compactHead).toBeLessThan(tallHead);
  expect(compactGear).toBeLessThan(tallGear);
  await expect(sheet.getByText('Apply')).toBeInViewport();
  expect(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await sheet.getByText('Apply').tap();
  await expect(page.locator('.ws-composer textarea')).toHaveCSS('font-size', '16px');
  await expect(page.getByLabel('Connection settings', { exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Edit AI message m', exact: true }).tap();
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveCSS('font-size', '12px');
  await page.getByRole('dialog').getByText('Cancel').tap();
});

test('profile picker opens beside the trigger without focusing search', async ({ page }) => {
  await loadChat(page);
  const trigger = page.getByRole('button', { name: 'Reply target' });
  await trigger.tap();
  const picker = page.getByRole('dialog', { name: 'Choose reply profile' });
  await expect(picker).toBeVisible();
  const search = picker.getByLabel('Search profiles');
  await expect(search).not.toBeFocused();
  expect((await picker.boundingBox())!.y).toBeLessThan((await trigger.boundingBox())!.y);
  await search.fill('absent');
  await expect(picker.getByText('No matching profiles.')).toBeVisible();
  await search.fill('narrator');
  await picker.getByRole('button', { name: /Select Narrator/ }).tap();
  await expect(picker).toBeHidden();
});

test('long reply keeps reading position and holds the new reply cue for five seconds', async ({ page }) => {
  await loadChat(page);
  const content = 'The station was quiet and the train was late. '.repeat(180);
  await page.route('**/messages?*', route => route.fulfill({ json: { items: [
    { id: '3', role: 'ai', content },
  ] } }));
  await page.evaluate(contentDelta => {
    const emit = (type: string, data: object) => window.dispatchEvent(new CustomEvent('test-frame', {
      detail: { type, workspaceId: 'w1', runId: 'long', data: { thread: 'roleplay', ...data } },
    }));
    emit('generation.started', { source: 'desktop' });
    emit('generation.token', { contentDelta });
  }, content);
  const prose = page.locator('[data-generation-bubble] .message-content');
  await expect(prose).toBeVisible();
  await prose.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await expect.poll(async () => (await prose.boundingBox())!.y).toBeLessThan(-200);
  const top = (await prose.boundingBox())!.y;
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('test-frame', {
    detail: { type: 'generation.completed', workspaceId: 'w1', runId: 'long', data: { thread: 'roleplay', messageId: '3' } },
  })));
  const cue = page.getByRole('button', { name: 'Scroll to new reply' });
  await expect(cue).toBeVisible();
  const saved = page.locator('[data-message-id="3"] .message-content');
  expect(Math.abs((await saved.boundingBox())!.y - top)).toBeLessThan(3);
  const timing = await cue.evaluate(el => el.parentElement!.getAnimations().map(a => a.effect!.getTiming()));
  expect(timing.map(t => t.duration)).toEqual([250, 500]);
  expect(timing[1].delay - Number(timing[0].duration)).toBe(5000);
  await expect(cue).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(cue).toHaveCSS('border-top-width', '0px');
  await expect(cue).toHaveCSS('box-shadow', 'none');
  for (const scale of [1, 1.125, 1.25]) {
    await page.evaluate(value => {
      document.documentElement.style.setProperty('--interface-font-scale', String(value));
      document.documentElement.style.setProperty('--reading-font', '24px');
    }, scale);
    await expect(cue).toHaveCSS('font-size', `${13 * scale}px`);
    expect((await cue.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect((await cue.locator('svg').boundingBox())!.width).toBeCloseTo(13 * scale * 1.35, 1);
  }
  if (process.env.COMPANION_SCREENSHOT) {
    await cue.evaluate(el => el.parentElement!.getAnimations().find(a => a.effect?.getTiming().delay === 0)?.finished);
    await page.screenshot({ path: 'test-results/new-reply.png' });
  }
  await expect(cue).toHaveCount(0, { timeout: 7500 });
});
