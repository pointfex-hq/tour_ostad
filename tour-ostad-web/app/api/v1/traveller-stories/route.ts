import { runPublicReadRoute } from '@/lib/server/public-read-route';
export function GET(request: Request) {
  return runPublicReadRoute(request, 'traveller-stories', async (db) => {
    const [reviews, completedTours, destinations, counts] = await Promise.all([
      db
        .collection('reviews')
        .find(
          { status: 'Approved', publicDisplayConsent: true },
          {
            projection: {
              body: 1,
              rating: 1,
              displayName: 1,
              location: 1,
              approvedPortraitUrl: 1,
            },
          },
        )
        .sort({ moderatedAt: -1 })
        .limit(20)
        .toArray(),
      db.collection('departures').countDocuments({ status: 'Completed' }),
      db
        .collection('packages')
        .distinct('destination', { status: 'Published' }),
      db
        .collection('bookings')
        .aggregate([
          { $match: { status: 'Completed' } },
          {
            $group: {
              _id: null,
              total: {
                $sum: {
                  $add: [
                    '$participantCounts.adult',
                    '$participantCounts.child',
                    '$participantCounts.infant',
                  ],
                },
              },
            },
          },
        ])
        .toArray(),
    ]);
    return {
      testimonials: reviews.map((r) => ({
        name: r.displayName || 'Traveller',
        location: r.location,
        quote: r.body,
        rating: r.rating,
        portrait: r.approvedPortraitUrl,
      })),
      completedTours,
      destinations: destinations.length,
      travellers: counts[0]?.total || 0,
    };
  });
}
