import nodemailer from 'nodemailer';
import type { Db } from 'mongodb';
import { getEnv } from '../server/env';
import { decryptEmailCredential, parseEmailCredentialEncryptionKey } from './email-credentials';
import { EmailDeliveryError, type EmailMessage, type EmailSender } from './email-sender';
import { findEmailSettings } from './email-settings';
import { processQueuedEmails } from './notification-service';

export function classifySmtpFailure(error: unknown): EmailDeliveryError {
  const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    ? error.code
    : null;
  const responseCode = error && typeof error === 'object' && 'responseCode' in error &&
    typeof error.responseCode === 'number'
    ? error.responseCode
    : null;

  if (code === 'EAUTH' || responseCode === 534 || responseCode === 535) {
    return new EmailDeliveryError(
      'SMTP_AUTH_FAILED',
      'Gmail rejected the sender credentials. Enable 2-Step Verification, generate a Gmail App Password for this sender, and save that App Password here.',
    );
  }

  if (['ECONNECTION', 'ECONNREFUSED', 'ESOCKET', 'ETIMEDOUT', 'ENOTFOUND'].includes(code ?? '')) {
    return new EmailDeliveryError(
      'SMTP_CONNECTION_FAILED',
      'Could not connect to Gmail SMTP. Check outbound SMTP access and try again.',
    );
  }

  return new EmailDeliveryError(
    'SMTP_DELIVERY_FAILED',
    'SMTP delivery failed. Verify the Gmail sender and app password.',
  );
}

export class GmailEmailSender implements EmailSender {
  constructor(private readonly db: Db) {}

  async send(message: EmailMessage): Promise<{ providerMessageId: string | null }> {
    const settings = await findEmailSettings(this.db);
    const key = parseEmailCredentialEncryptionKey(getEnv().emailCredentialEncryptionKey);
    if (!settings || !key) {
      throw new EmailDeliveryError('SMTP_NOT_CONFIGURED', 'Email delivery is not configured.');
    }

    let appPassword: string;
    try {
      appPassword = decryptEmailCredential(settings.encryptedAppPassword, key).replace(/\s+/g, '');
    } catch {
      throw new EmailDeliveryError(
        'CREDENTIAL_DECRYPTION_FAILED',
        'Stored email credentials cannot be decrypted. Check the email encryption key.',
      );
    }

    const transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: settings.senderEmail, pass: appPassword },
    });

    try {
      const result = await transport.sendMail({
        from: settings.senderEmail,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
      return { providerMessageId: result.messageId || null };
    } catch (error) {
      throw classifySmtpFailure(error);
    } finally {
      transport.close();
    }
  }
}

export async function deliverQueuedEmails(
  db: Db,
  limit = 25,
): Promise<{ sent: number; failed: number; skipped: boolean }> {
  const settings = await findEmailSettings(db);
  const key = parseEmailCredentialEncryptionKey(getEnv().emailCredentialEncryptionKey);
  if (!settings || !key) return { sent: 0, failed: 0, skipped: true };

  return {
    ...(await processQueuedEmails(db, new GmailEmailSender(db), { limit })),
    skipped: false,
  };
}

export async function sendTestEmail(db: Db, to: string): Promise<void> {
  const sender = new GmailEmailSender(db);
  await sender.send({
    to,
    subject: 'Tour Ostad email configuration test',
    text: 'This is a test email from your Tour Ostad admin settings.',
    idempotencyKey: `admin-email-test:${Date.now()}`,
  });
}
