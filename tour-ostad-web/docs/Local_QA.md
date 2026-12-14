# Tour Ostad local verification · 14 December 2026

Combined frontend for #5, #9 and #58–61 on Node 22.22.0 with a disposable seeded MongoDB database. All checks below ran locally. No production data or payments were used.

| Chrome 159.0.8154.58 on Linux | 360 px | 768 px | 1440 px |
| --- | --- | --- | --- |
| 28 routes at 900 px height | Pass | Pass | Pass |
| Gallery, booking link, itinerary, planner prefill and checklist reload at 860 px height | Pass | Pass | Pass |

These are simulated viewport widths. Evidence includes [staff](qa-staff.jpg), [planner](qa-planner.jpg) and [tour](qa-tour.jpg).

- Type generation, TypeScript, production build, 34-file smoke check, 68 database tests and two planner tests passed.
- Chrome submitted a custom request and an admin changed its status to Contacted. A staff incident with an image was resolved in the dashboard. The seeded dashboard showed three bookings and ৳32,700.
- Restricted endpoints rejected missing keys with HTTP 401. Invalid planner submission returned HTTP 422.
- The review carousel used intercepted fixture data only. Publishing customer material requires genuine approved records with consent.
- The mobile navigation switch was difficult to access during the first pass. The updated navigation passed the viewport rerun.

## Reproduction

Use a fresh local seed for each run. These tests write data. Set ADMIN_WORKSPACE_KEY and STAFF_WORKSPACE_KEY to distinct temporary values in the server and test shells. Use the project MongoDB configuration for the disposable database. Install Chrome and make playwright-core available to Node.

```sh
npm run typecheck
npm test
node --experimental-strip-types --test tests/custom-plan.test.cjs
npm run build
npm start -- -H 127.0.0.1 -p 3500
```

In another shell run `BASE_URL=http://127.0.0.1:3500 node tests/issue-workflows.cjs` after integrating the feature branches.

## Remaining release checks for #19

Repeat on staging after the backend merge using customer, staff and admin accounts. Record real device/browser versions and screenshots for booking, payment, package management, staff and admin workflows. Verify session permissions and payment sandbox outcomes before closing #19.
