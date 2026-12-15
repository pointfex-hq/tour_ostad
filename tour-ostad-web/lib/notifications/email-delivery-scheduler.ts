import { after } from 'next/server';
import type { Db } from 'mongodb';
import { deliverQueuedEmails } from './gmail-email-sender';

export function scheduleQueuedEmailDelivery(db: Db): void {
  after(async () => {
    try {
      const result = await deliverQueuedEmails(db, 25);
      if (result.failed > 0) {
        console.warn(`[email-delivery] ${result.failed} queued message(s) failed.`);
      }
    } catch {
      console.error('[email-delivery] after-response queue processing failed.');
    }
  });
}
