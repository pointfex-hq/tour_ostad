const test = require('node:test');
const assert = require('node:assert/strict');
const { plan, days } = require('../lib/custom-plan.ts');
const valid = {
  name: 'Test Guest',
  email: 'guest@example.test',
  mobile: '01700000000',
  destination: 'Sylhet',
  start: '2027-01-01',
  end: '2027-01-03',
  adults: 2,
  children: 0,
  infants: 0,
  budget: 20000,
  basis: 'Total group',
  group: 'Couple',
  stay: 'Standard',
  type: 'Adventure',
  transport: 'Bus',
  flexible: false,
};
test('inclusive calendar days cross month boundaries', () => {
  assert.equal(days('2028-02-28', '2028-03-01'), 3);
  assert.equal(days(valid.start, valid.start), 1);
});
test('accepts a complete request and rejects invalid dates, contacts, counts, budgets and privileged fields', () => {
  assert.ok(plan.safeParse(valid).success);
  for (const bad of [
    { adults: 0 },
    { children: 1.5 },
    { mobile: 'invalid' },
    { email: '' },
    { start: '2027-02-29' },
    { end: '2026-01-01' },
    { budget: -1 },
    { status: 'Closed' },
  ])
    assert.equal(plan.safeParse({ ...valid, ...bad }).success, false);
});
