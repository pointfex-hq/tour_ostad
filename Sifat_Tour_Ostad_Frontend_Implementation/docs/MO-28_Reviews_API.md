# MO-28 Reviews and Ratings API

MO-28 implements completed-booking review eligibility, moderation, public package reviews, and rating aggregates.

## Endpoints

- `POST /api/v1/bookings/:bookingId/review` creates one `Pending` review for the authenticated owner of a `Completed` booking.
- `GET /api/v1/packages/:packageId/reviews` returns only `Published` reviews plus published-only average/count metadata.
- `GET /api/v1/admin/reviews` lists the moderation queue with status, package, rating, and pagination filters.
- `PATCH /api/v1/admin/reviews/:reviewId/moderation` publishes or hides a review. Hiding requires a reason.
- `POST /api/v1/admin/reviews/:reviewId/respond` adds a public admin reply to a published review.

## Rules

- Booking ownership and `Completed` status are checked server-side.
- The unique booking index enforces one review per booking under concurrency.
- Guest review eligibility is not enabled because the SRS leaves it TBD.
- Rating is an integer from 1 to 5; HTML is rejected from customer and admin copy.
- Customer rating and review text are never rewritten by moderation.
- Only published reviews affect the public average and count.
- Public responses exclude booking IDs, user IDs, moderation reasons, and private customer fields.
- Optional media must belong to the customer and be both approved and public; MO-08 owns upload/storage.
- Submission, moderation, responses, and denied access are audited without logging review text.

Until RH-08 supplies verified session/RBAC middleware, customer/admin routes use the repository's interim actor-header contract. Live eligibility and concurrency verification require MongoDB with completed-booking fixtures.
