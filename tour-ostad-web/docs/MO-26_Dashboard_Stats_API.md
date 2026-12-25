# MO-26 Dashboard Stats API

`GET /api/v1/admin/dashboard?months=3` returns role-protected dashboard KPIs, chart tables, operational attention counts, and upcoming departures. Supported reporting windows are `1`, `3`, `6`, and `12` months; the default is `3`.

## Financial definition

Dashboard revenue follows the reporting definition instead of trusting browser values:

- verified receipts: payments with `status = Verified`, grouped by `verifiedAt` in `Asia/Dhaka`;
- processed refunds: refunds with `status = Processed`, grouped by `processedAt`;
- net revenue: verified receipts minus processed refunds;
- pending, rejected, failed, and unverified payments are excluded from revenue.

All financial values are BDT values read from exact MongoDB numeric fields. `revenueSeries` is the data-table alternative for the revenue chart and contains a row for every month, including zero-value months.

## KPIs and departures

`kpis` contains period bookings, verified receipts, processed refunds, net revenue, pending payment verifications, pending cancellation requests, departures in the next seven days, open incidents, blocked tasks, and draft packages.

`departures` contains up to the first ten Published/Scheduled departures whose start time is within the next seven days. Each row includes its package title, start/end time, capacity, confirmed travellers, remaining seats, status, and safe public image fallback. `kpis.upcomingDepartures` remains the full matching count even when the display list is limited.

## Compatibility

The original frontend fields (`bookings`, `revenue`, `series`, `trends`, `paymentReviews`, `openIncidents`, `incidents`, `tasks`, `drafts`, and `departures`) remain available. New consumers should prefer `period`, `kpis`, and `revenueSeries`.

The response includes `updatedAt`; database failure returns the shared service error rather than a misleading zero result. The existing frontend/backend integration map is not modified by MO-26.
