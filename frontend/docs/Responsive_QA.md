# Frontend verification for issue 19

On December 9, 2026, the combined frontend changes for issues 1–10 ran locally in mock mode with Node 22.22.0 and Google Chrome 159.0.8154.58. TypeScript, the existing smoke test and the production build passed.

| Viewport | Routes returning HTTP 200 | Routes without document overflow | Interaction checks |
|---|---:|---:|---|
| 360 × 900 | 28 | 28 | Passed |
| 768 × 900 | 28 | 28 | Passed |
| 1440 × 900 | 28 | 28 | Passed |

The script checks hero search submission, mismatched registration passwords, switching Our Story to Bangla and back, custom inquiry focus, catalog search, navigation to the booking anchor, password visibility and separation of public and admin navigation. It exercises emulated screen widths in desktop Chrome. A hidden mobile language selector found during this run was fixed in PR 29.

Run the combined frontend, install playwright-core in the test environment and run `BASE_URL=http://localhost:3000 node tests/responsive.cjs` with Google Chrome installed. The script records About screenshots beside the test.

Issue 19 still requires a backend-integrated staging run with staff and administrator accounts, real session handling, sandbox booking/payment transactions, and package and checkpoint persistence across sessions.
