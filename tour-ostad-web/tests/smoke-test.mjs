import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const testDir = decodeURIComponent(new URL('..', import.meta.url).pathname);
// Windows file URLs look like /C:/path — strip the leading slash so
// path.resolve does not produce C:\C:\... (no plan code: drive-by fix,
// Sifat/Sakib please review).
const root = path.resolve(testDir.replace(/^\/([A-Za-z]:)/, '$1'));
const required = [
  'package.json', 'app/layout.tsx', 'app/page.tsx', 'app/catalog/page.tsx',
  'app/tours/[slug]/page.tsx', 'app/auth/login/page.tsx', 'app/auth/register/page.tsx',
  'app/account/page.tsx', 'app/checkout/[bookingId]/page.tsx', 'app/payment/[paymentId]/page.tsx',
  'app/admin/page.tsx', 'app/staff/page.tsx', 'components/site-shell.tsx',
  'components/tour-card.tsx', 'components/booking-flow.tsx', 'components/hero-search.tsx', 'components/language-provider.tsx', 'lib/api-client.ts',
  'lib/mock-data.ts', 'docs/Frontend_Backend_Integration.md', 'docs/Sifat_Implementation_Checklist.md', 'components/styled-dropdown.tsx',
  'components/admin-shell.tsx', 'components/checkpoint-manager.tsx', 'app/admin/bookings/page.tsx', 'app/admin/tours/page.tsx', 'app/admin/participants/page.tsx',
  'app/admin/cms/page.tsx', 'app/admin/staff/page.tsx', 'app/admin/reports/page.tsx', 'app/admin/settings/page.tsx',
  'app/staff/manifest/page.tsx', 'app/staff/checkpoints/page.tsx', 'app/staff/incidents/page.tsx',
  'app/api/v1/admin/staff/[staffId]/assignments/route.ts',
  'app/api/v1/staff/my-departures/[departureId]/itinerary/route.ts',
  'app/api/v1/staff/notifications/route.ts'
];
for (const file of required) assert.ok(fs.existsSync(path.join(root, file)), `Missing required file: ${file}`);
const apiClient = fs.readFileSync(path.join(root, 'lib/api-client.ts'), 'utf8');
const css = fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8');
const handoff = fs.readFileSync(path.join(root, 'docs/Frontend_Backend_Integration.md'), 'utf8');
for (const token of ['/api/v1', 'Idempotency-Key', 'PendingVerification', 'SSLCommerz']) assert.ok(apiClient.includes(token) || handoff.includes(token), `Missing integration token: ${token}`);
for (const token of ['@keyframes logo-float', '@keyframes rise-in', '@media(max-width:640px)', '.hero', '.tour-card']) assert.ok(css.includes(token), `Missing design token: ${token}`);
const heroSearch = fs.readFileSync(path.join(root, 'components/hero-search.tsx'), 'utf8');
const styledDropdown = fs.readFileSync(path.join(root, 'components/styled-dropdown.tsx'), 'utf8');
const languageProvider = fs.readFileSync(path.join(root, 'components/language-provider.tsx'), 'utf8');
for (const token of ['StyledDropdown']) assert.ok(heroSearch.includes(token), `Missing dropdown contract: ${token}`);
for (const token of ['dropdown-menu', 'aria-haspopup="listbox"']) assert.ok(styledDropdown.includes(token), `Missing dropdown contract: ${token}`);
for (const token of ['LanguageProvider', 'tour-ostad-language', 'বাংলা']) assert.ok(languageProvider.includes(token), `Missing language contract: ${token}`);
console.log(`Tour Ostad smoke test passed: ${required.length} required files and integration/design contracts verified.`);
