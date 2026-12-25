import { getDatabase } from '../lib/db/get-database';
import { queueDueTourReminders } from '../lib/notifications/notification-triggers';

async function main() {
  const result = await queueDueTourReminders(await getDatabase());
  console.log(JSON.stringify({ task: 'MO-24 tour reminders', ...result }));
}

main().catch(() => {
  console.error('MO-24 reminder queue failed.');
  process.exitCode = 1;
});
