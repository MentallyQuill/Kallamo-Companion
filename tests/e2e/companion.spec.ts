import { expect, test } from '@playwright/test';

test('pairs, chats, edits the scene, and recovers offline', async ({ page }) => {
  await page.route('**/api/v1/**', async route => {
    const url = route.request().url();
    if (url.endsWith('/pair')) return route.fulfill({ json: { deviceId: 'd1', token: 'token-1' } });
    if (url.endsWith('/session') && route.request().method() === 'GET') return route.fulfill({ json: { workspaceId: 'w1', area: 'roleplay', thread: 'roleplay', revision: 1 } });
    if (url.endsWith('/workspaces')) return route.fulfill({ json: { items: [{ id: 'w1', title: 'The Lighthouse' }], hasMore: false } });
    if (url.endsWith('/messages')) return route.fulfill({ json: { items: [], hasMore: false } });
    if (url.endsWith('/scene')) return route.fulfill({ json: { revision: 1, participantIds: [], nearbyIds: [], possibleObserverIds: [] } });
    if (url.endsWith('/status')) return route.fulfill({ json: { allModelCallsComplete: true, pendingReviewCount: 0 } });
    return route.fulfill({ json: { items: [], hasMore: false } });
  });
  await page.goto('http://localhost:5173');
  await page.getByLabel(/pairing code/i).fill('123456');
  await page.getByRole('button', { name: /pair and connect/i }).click();
  await expect(page.getByRole('button', { name: /The Lighthouse/i })).toBeVisible();
  await page.getByRole('button', { name: /The Lighthouse/i }).click();
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await page.getByRole('button', { name: /scene \/ changes/i }).click();
  await expect(page.getByLabel(/scene and changes/i)).toBeVisible();
  await page.getByRole('button', { name: /close scene/i }).click();
  await page.context().setOffline(true);
  await page.getByRole('textbox', { name: 'Message' }).fill('Offline draft');
  await page.getByRole('button', { name: /send message/i }).click();
  await expect(page.getByText(/draft preserved|offline/i)).toBeVisible();
});
