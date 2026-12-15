// Run with playwright-core installed and a running frontend at BASE_URL.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://127.0.0.1:3000';
const routes = [
  '/',
  '/custom-tour',
  '/about',
  '/tours/saint-martin-blue',
  '/tours/sylhet-tea-trails',
  '/staff/checklist',
  '/staff/itinerary',
  '/staff/notifications',
  '/staff/profile',
  '/admin/custom-tours',
  '/admin/departures/demo',
  '/catalog',
  '/contact',
  '/auth/login',
  '/auth/register',
  '/auth/verify',
  '/auth/reset-password',
  '/account',
  '/bookings',
  '/guest-lookup',
  '/checkout/demo',
  '/payment/demo',
  '/faq',
  '/terms',
  '/tours/sajek-slow-high',
  '/staff',
  '/staff/checkpoints',
  '/staff/incidents',
  '/staff/manifest',
  '/admin',
  '/admin/bookings',
  '/admin/tours',
  '/admin/settings',
  '/admin/staff',
  '/admin/cms',
  '/admin/participants',
  '/admin/reports',
];
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    console.log('Chrome', browser.version());
    const page = await browser.newPage();
    await page.route(/^https:\/\//, (route) => route.abort());
    for (const width of [320, 360, 390, 768, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of routes) {
        const response = await page.goto(base + path);
        assert.equal(response.status(), 200, path);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow > 1) {
          console.error(path, width, overflow);
          process.exitCode = 1;
        }
      }
      if ([320, 390, 768].includes(width)) {
        await page.goto(base + '/');
        await page.locator('.language').click();
        await page.locator('html[lang=bn]').waitFor();
        for (const path of routes.filter(
          (path) => !/^\/(admin|staff)/.test(path),
        )) {
          await page.goto(base + path);
          await page.locator('html[lang=bn]').waitFor({ timeout: 5000 });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (overflow > 1) {
            console.error('Bangla', path, width, overflow);
            process.exitCode = 1;
          }
        }
        await page.goto(base + '/');
        await page.locator('html[lang=bn]').waitFor();
        await page.locator('.language').click();
        await page.locator('html[lang=en]').waitFor();
        console.log('Bangla overflow checks passed', width);
      }
      await page.goto(base + '/');
      assert.equal(await page.locator('.hero-backdrop img').count(), 1);
      await page.locator('.search-submit').click();
      await page.waitForURL('**/catalog?**');
      await page.goto(base + '/auth/register');
      await page.locator('[name=name]').fill('QA Traveller');
      await page.locator('[name=mobile]').fill('01700000000');
      await page.locator('[name=email]').fill('qa@example.test');
      await page.locator('[name=password]').fill('QA-example-1234');
      await page.locator('[name=confirmPassword]').fill('wrong');
      await page.getByRole('button', { name: 'Create my account' }).click();
      await page.getByText('Passwords must match.').waitFor();
      await page.goto(base + '/about');
      await page.locator('.language').click();
      await page.getByRole('heading', { name: /স্থানীয়দের চোখে/ }).waitFor();
      await page.locator('.language').click();
      await page.getByRole('heading', { name: /Local knowledge/ }).waitFor();
      if (process.env.QA_SCREENSHOTS) {
        await page.screenshot({
          path: require('node:path').join(
            process.env.QA_SCREENSHOTS,
            'about-' + width + '.jpg',
          ),
        });
      }
      await page.goto(base + '/contact');
      await page.getByRole('link', { name: /plan custom tour/i }).click();
      await page.waitForURL('**/custom-tour');
      await page.goto(base + '/catalog?q=Sylhet');
      await page.waitForFunction(
        () => document.querySelectorAll('.tour-card').length === 1,
      );
      await page.getByRole('link', { name: /book tour/i }).click();
      await page.waitForURL('**/sylhet-tea-trails#booking');
      await page.goto(base + '/auth/login');
      await page.getByRole('button', { name: 'Show password' }).click();
      assert.equal(
        await page.locator('[name=password]').getAttribute('type'),
        'text',
      );
      await page.goto(base + '/admin/tours');
      assert.equal(await page.locator('.site-header,.footer').count(), 0);
      console.log(
        width,
        'checked',
        routes.length,
        'routes and interaction checks',
      );
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
