export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
};

export type EmailDeliveryResult = {
  providerMessageId: string | null;
};

/**
 * Provider boundary for O-07. A selected provider implements this interface;
 * queue and business services remain provider-neutral.
 */
export interface EmailSender {
  send(message: EmailMessage): Promise<EmailDeliveryResult>;
}

export class EmailDeliveryError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'EmailDeliveryError';
    this.code = code;
  }
}
