import { expect, test, type Page } from '@playwright/test';
import { installMockBridge } from './fixtures/mock-bridge';

test.use({ serviceWorkers: 'block' });

const base = () => process.env.COMPANION_URL || 'http://127.0.0.1:4173';
const sizes: Array<[number, number]> = [[1440, 900], [2560, 1440], [3840, 2160]];
const areas: Array<{ area: string; ready: (page: Page) => Promise<void> }> = [
  { area: 'writing', ready: page => expect(page.locator('article.writing-prose')).toContainText('station clock struck midnight') },
  { area: 'worldbuild', ready: page => expect(page.getByText('Mara Quill').first()).toBeVisible() },
  { area: 'memory', ready: page => expect(page.getByText('World premise').first()).toBeVisible() },
  { area: 'files', ready: page => expect(page.getByText('ashgrove-map.png').first()).toBeVisible() },
  { area: 'configuration', ready: page => expect(page.getByText('Profiles & Workflows').first()).toBeVisible() },
];

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() !== 'error') return;
    // Missing media (404) is intentionally mocked.
    if (/Failed to load resource/.test(msg.text())) return;
    errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(String(err)));
  return errors;
}

async function noOverflow(page: Page) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
}

async function notShellOrLoading(page: Page) {
  await expect(page.getByText(/available in desktop Kallamo/i)).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: /^Loading/ })).toHaveCount(0);
}

for (const { area, ready } of areas) {
  for (const [width, height] of sizes) {
    test(`desktop ${area} ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const errors = trackErrors(page);
      await installMockBridge(page, { area });
      await page.goto(`${base()}/workspaces/w1/${area}`);
      await ready(page);
      await notShellOrLoading(page);
      await page.waitForTimeout(400);
      await noOverflow(page);
      await page.screenshot({ path: `test-results/desk-${area}-${width}.png` });
      expect(errors).toEqual([]);
    });
  }
}

for (const [width, height] of sizes) {
  test(`desktop library ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = trackErrors(page);
    await installMockBridge(page, { workspaceCount: 12 });
    await page.goto(`${base()}/workspaces`);
    await expect(page.getByText('Ashgrove Chronicles').first()).toBeVisible();
    await page.waitForTimeout(400);
    await noOverflow(page);
    await page.screenshot({ path: `test-results/desk-library-${width}.png` });
    expect(errors).toEqual([]);
  });

  test(`desktop roleplay scene ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = trackErrors(page);
    await installMockBridge(page);
    await page.goto(`${base()}/workspaces/w1/roleplay`);
    const composer = page.getByRole('textbox', { name: 'Message' });
    await expect(composer).toBeVisible();
    // Roleplay rail auto-docks on wide desktop (>=1400px) with vitals, clock, and Scene/Inventory tabs.
    const rail = page.getByRole('complementary', { name: 'Scene and changes' });
    await expect(rail).toBeVisible();
    await expect(rail.getByText('18 / 24')).toBeVisible();
    await composer.fill('Checking while scene is docked');
    await expect(composer).toHaveValue('Checking while scene is docked');
    await noOverflow(page);
    await page.screenshot({ path: `test-results/desk-roleplay-scene-${width}.png` });
    // Inventory tab toggles equipped items cleanly.
    await rail.getByRole('tab', { name: /Inventory/ }).click();
    await expect(rail.getByText('Brass Lantern')).toBeVisible();
    await rail.getByRole('button', { name: 'Equip', exact: true }).click();
    await expect(rail.getByRole('button', { name: 'Unequip' })).toHaveCount(2);
    expect(errors).toEqual([]);
  });
}

test('desktop top pill bar, writing chapters sidebar, worldbuild split pane, Ctrl+F find, mode override, and 4K icon alignment', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = trackErrors(page);
  await installMockBridge(page, { area: 'writing' });
  await page.goto(`${base()}/workspaces/w1/writing`);

  // Official Kallamo top expanding pill bar is visible and Writing chapters sidebar is docked.
  const nav = page.getByRole('navigation', { name: 'Workspace areas' });
  await expect(nav).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Chapters and folders' })).toBeVisible();

  // Switch to Worldbuild from the top pill bar in one click.
  await nav.getByRole('button', { name: 'Worldbuild' }).click();
  await expect(page.getByText('Mara Quill').first()).toBeVisible();

  // Clicking an entity opens the split detail pane beside the entity grid.
  await page.getByRole('button', { name: /Mara Quill/ }).first().click();
  await expect(page.getByRole('region', { name: 'Entity sheet' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Warden Ashgrove/ }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/desk-worldbuild-split-1440.png' });

  // Switch to Roleplay and test Ctrl+F in-chat search.
  await nav.getByRole('button', { name: 'Roleplay' }).click();
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await page.keyboard.press('Control+f');
  const findBox = page.getByRole('searchbox', { name: 'Find in conversation' });
  await expect(findBox).toBeVisible();
  await findBox.fill('bridge');
  await expect(page.getByText('1 / 2')).toBeVisible();
  await findBox.press('Escape');
  await expect(findBox).toHaveCount(0);

  // Manual Display mode override in Companion Settings switches between Desktop and Mobile UIs.
  await page.getByRole('button', { name: 'Connection settings' }).click();
  const settings = page.getByRole('dialog', { name: /Companion connection settings/i });
  await settings.getByRole('button', { name: 'Mobile', exact: true }).click();
  await settings.getByRole('button', { name: 'Close connection settings' }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace areas' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Connection settings' }).click();
  await settings.getByRole('button', { name: 'Auto', exact: true }).click();
  await settings.getByRole('button', { name: 'Close connection settings' }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace areas' })).toBeVisible();

  // Verify 4K search icon sits cleanly left of placeholder text (no overlap).
  await page.setViewportSize({ width: 3840, height: 2160 });
  await nav.getByRole('button', { name: 'Memory' }).click();
  await expect(page.getByText('World premise').first()).toBeVisible();
  const searchBox = page.getByRole('searchbox', { name: 'Search memory' });
  const iconRight = await searchBox.locator('xpath=..').locator('svg').first().evaluate(el => el.getBoundingClientRect().right);
  const textStart = await searchBox.evaluate(el => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft));
  expect(iconRight).toBeLessThanOrEqual(textStart - 2);
  expect(errors).toEqual([]);
});

test('forced desktop mode on narrow mobile viewport remains escapable via scrollable title bar and settings', async ({ page }) => {
  await page.setViewportSize({ width: 408, height: 894 });
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('kallamo.companion.viewMode.v1', 'desktop');
  });
  await installMockBridge(page, { area: 'roleplay' });
  await page.goto(`${base()}/workspaces/w1/roleplay`);

  // Desktop workspace header scrolls horizontally on narrow viewports, and TitleBar keeps Settings reachable.
  const wsHead = page.locator('.ws-head').first();
  await expect(wsHead).toBeVisible();
  const headerMetrics = await wsHead.evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  expect(headerMetrics.sw).toBeGreaterThan(headerMetrics.cw);

  // User can scroll to and open Connection settings to switch back to Mobile mode cleanly.
  const settingsBtn = page.getByRole('button', { name: 'Connection settings' });
  await settingsBtn.scrollIntoViewIfNeeded();
  await settingsBtn.click();
  const settings = page.getByRole('dialog', { name: /Companion connection settings/i });
  await expect(settings).toBeVisible();
  await settings.getByRole('button', { name: 'Mobile', exact: true }).click();
  await settings.getByRole('button', { name: 'Close connection settings' }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace areas' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('desktop library, writing 3-pane inspector, configuration split, and global interface settings', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = trackErrors(page);
  await installMockBridge(page, { area: 'writing' });
  await page.goto(`${base()}/workspaces/w1/writing`);

  // Writing Desk 3-pane inspector docks on wide desktop when opening AI Assist / Notes / Directives.
  await page.getByRole('button', { name: /AI Assist/i }).click();
  const inspector = page.getByRole('complementary', { name: 'Writing inspector' });
  await expect(inspector).toBeVisible();
  await page.screenshot({ path: 'test-results/desk-writing-3pane-1440.png' });

  // Configuration opens as a desktop left-sidebar + right-pane split.
  await page.getByRole('button', { name: 'Configuration', exact: true }).click();
  const configNav = page.getByRole('complementary', { name: 'Configuration sections' });
  await expect(configNav).toBeVisible();
  await configNav.getByRole('button', { name: /Context & Memory/i }).click();
  await expect(page.getByText('Max API payload')).toBeVisible();
  await page.screenshot({ path: 'test-results/desk-config-split-1440.png' });

  // Open Desktop Library from TitleBar and verify Profiles (connection/model switcher), Workflows, Variables.
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible();
  await expect(page.getByText('Narrator (Claude Sonnet)').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/desk-library-screen-1440.png' });
  await page.getByRole('tab', { name: /Workflows/i }).click();
  await expect(page.getByText('Draft → Critique → Polish').first()).toBeVisible();
  await page.getByRole('tab', { name: /Variables/i }).click();
  await expect(page.getByText('Mara Quill').first()).toBeVisible();

  // Global Kallamo interface settings are editable in desktop Companion Settings (with zero <input>/<select>).
  await page.getByRole('button', { name: 'Connection settings' }).click();
  const settings = page.getByRole('dialog', { name: /Companion connection settings/i });
  await expect(settings.locator('input, select')).toHaveCount(0);
  await settings.getByRole('button', { name: 'Document', exact: true }).click();
  await expect(settings.getByRole('button', { name: 'Document', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await settings.getByRole('button', { name: 'Accent Violet' }).click();
  await expect(settings.getByRole('button', { name: 'Accent Violet' })).toHaveAttribute('aria-pressed', 'true');
  await settings.getByRole('button', { name: 'Close connection settings' }).click();
  expect(errors).toEqual([]);
});
