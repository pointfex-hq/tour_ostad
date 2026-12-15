const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3000';
assert.equal(new URL(baseURL).hostname, '127.0.0.1');

async function check(browser, width, height) {
  const page = await browser.newPage({
    baseURL,
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(5000);
  await page.route(/^https:\/\//, (r) => r.abort());
  const tap = (selector) => page.locator(selector).first().tap();
  async function fit(selector) {
    const issues = await page.locator(selector).evaluateAll((nodes) =>
      nodes
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width && (rect.left < -1 || rect.right > innerWidth + 1);
        })
        .map((el) => el.outerHTML.slice(0, 90)),
    );
    assert.deepEqual(
      issues,
      [],
      width + ' ' + page.url() + ' ' + JSON.stringify(issues),
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page.goto('/');
  await tap('.menu-button');
  await fit('.mobile-nav a');
  const lastLink = page.locator('.mobile-nav a').last();
  await lastLink.scrollIntoViewIfNeeded();
  const box = await lastLink.boundingBox();
  assert.ok(
    box && box.y >= 0 && box.y + box.height <= height + 1,
    'Last mobile link is reachable',
  );
  await tap('.menu-button');
  for (const trigger of await page
    .locator('.search-box .dropdown-trigger')
    .all()) {
    await trigger.tap();
    await page.getByRole('listbox').waitFor();
    await fit('.dropdown-menu,.dropdown-trigger');
    await page.getByRole('option').last().tap();
  }
  await tap('.language');
  await page.locator('html[lang=bn]').waitFor();
  await fit('.hero-actions a,.search-box button');
  await tap('.language');
  await page.goto('/admin/tours');
  await tap('.workspace-bar > button');
  await page.locator('.side-nav').waitFor();
  await fit('.side-nav a');
  await tap('.workspace-bar > button');
  await tap('.admin-toolbar button');
  await page.locator('.admin-form').waitFor();
  await fit('.admin-form input,.admin-form button,.admin-table .text-link');
  await tap('.workspace-bar summary');
  await fit('.profile-links > *');
  await page.goto('/staff');
  await tap('.staff-mobile-bar button');
  await tap('.staff-sidebar a[href="/staff/checkpoints"]');
  await page.waitForURL('**/staff/checkpoints');
  const form = page.locator('.checkpoint-add-form');
  const time = form.locator('input[type=time]');
  await time.waitFor();
  const gap = await form.evaluate(
    (el) =>
      el.querySelector('button').getBoundingClientRect().top -
      el.querySelector('input[type=time]').getBoundingClientRect().bottom,
  );
  assert.ok(gap >= 10, 'Checkpoint button gap ' + gap);
  await form.getByLabel('Checkpoint name').fill('QA stop');
  await form.getByLabel('Location').fill('Meeting point');
  await time.fill('13:25');
  await form.locator('button').tap();
  const added = page.locator('.checkpoint-item').filter({ hasText: 'QA stop' });
  await added.getByRole('button', { name: 'Mark done' }).tap();
  await added.getByText('Reopen').waitFor();
  await fit('.checkpoint-item button,.checkpoint-add-form input');
  await page.goto('/admin/tours');
  await page
    .locator('.checkpoint-item.done')
    .filter({ hasText: 'QA stop' })
    .waitFor();
  await page.close();
  console.log('Touch workflows passed', width, height);
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [812, 375],
    ])
      await check(browser, width, height);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
