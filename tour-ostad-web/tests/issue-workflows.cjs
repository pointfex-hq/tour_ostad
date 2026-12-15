const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const baseURL = process.env.BASE_URL;
assert.equal(new URL(baseURL).hostname, '127.0.0.1');
async function verify() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ baseURL });
    for (const route of [
      'admin/dashboard',
      'admin/custom-tours',
      'staff/incidents',
    ])
      assert.equal((await page.request.get('/api/v1/' + route)).status(), 401);
    assert.equal(
      (
        await page.request.post('/api/v1/custom-tours', {
          data: { name: 'Invalid' },
        })
      ).status(),
      422,
    );
    page.setDefaultTimeout(5000);
    await page.route(/^https:\/\//, (r) => r.abort());
    const go = async (url) => {
      assert.equal((await page.goto(url)).status(), 200);
      await page.waitForTimeout(200);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
        url,
      );
    };
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 860 });
      for (const slug of [
        'sajek-slow-high',
        'saint-martin-blue',
        'sylhet-tea-trails',
      ]) {
        await go('/tours/' + slug);
        await page.locator('.trip-photos .gallery-nav-next').click();
        assert.match(
          await page.locator('.trip-photo-stage > img').getAttribute('src'),
          /trip-/,
        );
        await page.waitForFunction(
          () => document.querySelector('.trip-photo-stage > img').naturalWidth > 0,
        );
        await page.locator('.trip-guide summary').last().click();
        await page.locator('.trip-links a').first().click();
        await page.waitForURL('**#booking');
        await page.locator('.trip-links a').last().click();
        await page.waitForURL('**/custom-tour?**');
        await page.waitForFunction(
          () =>
            document.querySelector('[name=destination]')?.value ===
            new URL(location.href).searchParams.get('destination'),
        );
      }
      for (const route of [
        '/custom-tour',
        '/admin/custom-tours',
        '/staff',
        '/staff/checklist',
        '/staff/notifications',
        '/staff/profile',
        '/staff/itinerary',
        '/staff/incidents',
        '/staff/manifest',
        '/staff/checkpoints',
      ])
        await go(route);
      await go('/staff');
      if (width < 821) await page.locator('.staff-mobile-bar button').click();
      await page
        .locator('.staff-sidebar')
        .getByText('Departure checklist')
        .click();
      await page.waitForURL('**/staff/checklist');
      const task = page.locator('.field-list input').last();
      const previous = await task.isChecked();
      await task.click();
      await page.reload();
      await page.waitForTimeout(300);
      assert.notEqual(await task.isChecked(), previous);
      await task.click();
      console.log(
        'layout, gallery, booking anchors and staff checklist passed',
        width,
      );
    }
    const field = (key, value) =>
      page.locator('[name=' + key + ']').fill(value);
    await go('/custom-tour');
    for (const [key, value] of Object.entries({
      name: 'QA Traveller',
      email: 'test@example.test',
      mobile: '01700000000',
      destination: 'Sylhet',
      start: '2027-05-01',
      end: '2027-05-02',
      budget: '10000',
    }))
      await field(key, value);
    await page.getByText('Submit Custom Tour Request').click();
    await page.getByText(/Request received/).waitFor();
    await go('/admin/custom-tours');
    await page
      .locator('main .dash-main input[type=password]')
      .fill(process.env.ADMIN_WORKSPACE_KEY);
    await page.getByText('Load requests').click();
    await page
      .locator('summary')
      .filter({ hasText: 'QA Traveller' })
      .first()
      .click();
    await page.locator('.request-panel[open] .dropdown-trigger').click();
    await page.getByRole('option', { name: 'Contacted' }).click();
    await page.getByText('Status updated.').waitFor();
    await go('/staff/incidents');
    await field('access', process.env.STAFF_WORKSPACE_KEY);
    const title = 'QA vehicle delay ' + Date.now();
    await field('title', title);
    await field('details', 'Test report');
    await page
      .locator('input[type=file]')
      .setInputFiles('public/assets/Logo.png');
    await page.getByText('Submit incident report').click();
    await page.getByText('Report submitted.').waitFor();
    await go('/admin');
    await page.getByText('Analytics access', { exact: true }).click();
    await page
      .getByLabel('Admin access key')
      .fill(process.env.ADMIN_WORKSPACE_KEY);
    await page.getByText('Connect', { exact: true }).click();
    await page
      .locator('.metric strong')
      .filter({ hasText: '32,700' })
      .waitFor();
    await page.getByText('View all incidents and priority tasks').click();
    await page.getByText(title).first().waitFor();
    await page
      .locator('article')
      .filter({ hasText: title })
      .getByText('Resolve', { exact: true })
      .click();
    await page.getByText(title).first().waitFor({ state: 'hidden' });
    await page.locator('a.departure-row').first().click();
    await page.getByText('Departure summary').waitFor();
    await page.route('**/api/v1/traveller-stories', (r) =>
      r.fulfill({
        json: {
          data: {
            testimonials: [
              { name: 'Fixture A', quote: 'First test' },
              { name: 'Fixture B', quote: 'Second test' },
            ],
          },
        },
      }),
    );
    await go('/about');
    await page.getByText('Next', { exact: true }).click();
    await page.getByText('Second test').waitFor();
    console.log(
      'MongoDB submission, admin review, incident photo, dashboard, departure and carousel passed',
    );
  } finally {
    await browser.close();
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
