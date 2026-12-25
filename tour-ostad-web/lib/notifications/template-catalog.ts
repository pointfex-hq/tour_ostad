export const NOTIFICATION_LANGUAGES = ['en', 'bn'] as const;
export type NotificationLanguage = (typeof NOTIFICATION_LANGUAGES)[number];

export const NOTIFICATION_TEMPLATE_KEYS = [
  'booking.submitted',
  'booking.confirmed',
  'booking.rejected',
  'payment.success',
  'payment.failure',
  'payment.pending',
  'cancellation.requested',
  'cancellation.approved',
  'refund.processed',
  'refund.rejected',
  'schedule.changed',
  'tour.reminder',
  'staff.task_assigned',
  'ops.incident_reported',
] as const;

export type NotificationTemplateKey = (typeof NOTIFICATION_TEMPLATE_KEYS)[number];
export type NotificationChannel = 'Email' | 'InApp' | 'SMS' | 'WhatsApp';

export type AppendixDInventoryItem = {
  event: string;
  purpose: string;
  proposedChannels: readonly NotificationChannel[];
  templateKeys: readonly NotificationTemplateKey[];
};

/**
 * SRS Appendix D inventory. SMS/WhatsApp entries remain metadata only until
 * O-07 selects and approves a provider; MO-23 does not silently enable them.
 */
export const APPENDIX_D_NOTIFICATION_INVENTORY: readonly AppendixDInventoryItem[] = [
  {
    event: 'Booking submitted',
    purpose: 'Acknowledge receipt and next steps.',
    proposedChannels: ['Email', 'SMS'],
    templateKeys: ['booking.submitted'],
  },
  {
    event: 'Booking confirmed / rejected',
    purpose: 'Communicate decision and payment instructions.',
    proposedChannels: ['Email', 'SMS'],
    templateKeys: ['booking.confirmed', 'booking.rejected'],
  },
  {
    event: 'Payment success / failure / pending',
    purpose: 'Communicate payment result and required action.',
    proposedChannels: ['Email', 'SMS'],
    templateKeys: ['payment.success', 'payment.failure', 'payment.pending'],
  },
  {
    event: 'Cancellation requested / approved',
    purpose: 'Communicate cancellation status and refund note.',
    proposedChannels: ['Email', 'SMS'],
    templateKeys: ['cancellation.requested', 'cancellation.approved'],
  },
  {
    event: 'Refund processed / rejected',
    purpose: 'Communicate the refund outcome, amount, and reference or next step.',
    proposedChannels: ['Email', 'SMS'],
    templateKeys: ['refund.processed', 'refund.rejected'],
  },
  {
    event: 'Schedule change',
    purpose: 'Inform affected customers of new dates/details.',
    proposedChannels: ['Email', 'SMS', 'WhatsApp'],
    templateKeys: ['schedule.changed'],
  },
  {
    event: 'Tour reminder',
    purpose: 'Remind participants before departure.',
    proposedChannels: ['SMS', 'WhatsApp'],
    templateKeys: ['tour.reminder'],
  },
  {
    event: 'Task assigned (internal)',
    purpose: 'Notify staff of new task and deadline.',
    proposedChannels: ['InApp', 'Email'],
    templateKeys: ['staff.task_assigned'],
  },
  {
    event: 'Incident reported (internal)',
    purpose: 'Alert managers of operational incidents.',
    proposedChannels: ['InApp', 'SMS'],
    templateKeys: ['ops.incident_reported'],
  },
] as const;

export type NotificationTemplate = {
  key: NotificationTemplateKey;
  channel: 'Email' | 'InApp';
  language: NotificationLanguage;
  subject: string | null;
  body: string;
};

type LocalizedCopy = Record<NotificationLanguage, { subject: string; body: string }>;

const emailCopy: Record<Exclude<NotificationTemplateKey, 'tour.reminder' | 'ops.incident_reported'>, LocalizedCopy> = {
  'booking.submitted': {
    en: {
      subject: 'Booking {{bookingReference}} received',
      body: 'We received your booking for {{tourName}}. We will update you after review. Reference: {{bookingReference}}.',
    },
    bn: {
      subject: 'বুকিং {{bookingReference}} গ্রহণ করা হয়েছে',
      body: '{{tourName}}-এর জন্য আপনার বুকিং গ্রহণ করা হয়েছে। পর্যালোচনার পর আমরা আপডেট জানাব। রেফারেন্স: {{bookingReference}}।',
    },
  },
  'booking.confirmed': {
    en: {
      subject: 'Booking {{bookingReference}} confirmed',
      body: 'Your booking for {{tourName}} is confirmed. Payment instructions: {{paymentInstructions}}.',
    },
    bn: {
      subject: 'বুকিং {{bookingReference}} নিশ্চিত হয়েছে',
      body: '{{tourName}}-এর জন্য আপনার বুকিং নিশ্চিত হয়েছে। পেমেন্ট নির্দেশনা: {{paymentInstructions}}।',
    },
  },
  'booking.rejected': {
    en: {
      subject: 'Booking {{bookingReference}} update',
      body: 'Your booking for {{tourName}} could not be confirmed. Next step: {{nextStep}}.',
    },
    bn: {
      subject: 'বুকিং {{bookingReference}} আপডেট',
      body: '{{tourName}}-এর জন্য আপনার বুকিং নিশ্চিত করা যায়নি। পরবর্তী পদক্ষেপ: {{nextStep}}।',
    },
  },
  'payment.success': {
    en: {
      subject: 'Payment received for {{bookingReference}}',
      body: 'We received {{amount}} for booking {{bookingReference}}. Transaction reference: {{transactionReference}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর পেমেন্ট পাওয়া গেছে',
      body: 'বুকিং {{bookingReference}}-এর জন্য {{amount}} পাওয়া গেছে। ট্রানজেকশন রেফারেন্স: {{transactionReference}}।',
    },
  },
  'payment.failure': {
    en: {
      subject: 'Payment failed for {{bookingReference}}',
      body: 'The payment for booking {{bookingReference}} was not completed. You may retry using: {{retryInstructions}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর পেমেন্ট ব্যর্থ হয়েছে',
      body: 'বুকিং {{bookingReference}}-এর পেমেন্ট সম্পন্ন হয়নি। পুনরায় চেষ্টা করুন: {{retryInstructions}}।',
    },
  },
  'payment.pending': {
    en: {
      subject: 'Payment pending for {{bookingReference}}',
      body: 'Your payment for booking {{bookingReference}} is pending verification. No further payment is needed now.',
    },
    bn: {
      subject: '{{bookingReference}}-এর পেমেন্ট যাচাইাধীন',
      body: 'বুকিং {{bookingReference}}-এর পেমেন্ট যাচাইাধীন আছে। এখন আর কোনো পেমেন্ট করার প্রয়োজন নেই।',
    },
  },
  'cancellation.requested': {
    en: {
      subject: 'Cancellation request received for {{bookingReference}}',
      body: 'We received your cancellation request. Refund note: {{refundNote}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর বাতিলের অনুরোধ পাওয়া গেছে',
      body: 'আপনার বাতিলের অনুরোধ পাওয়া গেছে। রিফান্ড নোট: {{refundNote}}।',
    },
  },
  'cancellation.approved': {
    en: {
      subject: 'Cancellation approved for {{bookingReference}}',
      body: 'Your cancellation is approved. Refund note: {{refundNote}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর বাতিল অনুমোদিত হয়েছে',
      body: 'আপনার বাতিলের অনুরোধ অনুমোদিত হয়েছে। রিফান্ড নোট: {{refundNote}}।',
    },
  },
  'refund.processed': {
    en: {
      subject: 'Refund processed for {{bookingReference}}',
      body: 'A refund of {{amount}} has been processed. Refund reference: {{refundReference}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর রিফান্ড সম্পন্ন হয়েছে',
      body: '{{amount}} রিফান্ড করা হয়েছে। রিফান্ড রেফারেন্স: {{refundReference}}।',
    },
  },
  'refund.rejected': {
    en: {
      subject: 'Refund update for {{bookingReference}}',
      body: 'The refund request for booking {{bookingReference}} was not approved. Next step: {{nextStep}}.',
    },
    bn: {
      subject: '{{bookingReference}}-এর রিফান্ড আপডেট',
      body: 'বুকিং {{bookingReference}}-এর রিফান্ড অনুরোধ অনুমোদিত হয়নি। পরবর্তী পদক্ষেপ: {{nextStep}}।',
    },
  },
  'schedule.changed': {
    en: {
      subject: 'Schedule changed for {{tourName}}',
      body: 'The schedule for {{tourName}} has changed. New details: {{scheduleDetails}}.',
    },
    bn: {
      subject: '{{tourName}}-এর সময়সূচি পরিবর্তন হয়েছে',
      body: '{{tourName}}-এর সময়সূচি পরিবর্তন হয়েছে। নতুন তথ্য: {{scheduleDetails}}।',
    },
  },
  'staff.task_assigned': {
    en: {
      subject: 'New task: {{taskTitle}}',
      body: 'You have been assigned {{taskTitle}}. Deadline: {{deadline}}.',
    },
    bn: {
      subject: 'নতুন কাজ: {{taskTitle}}',
      body: 'আপনাকে {{taskTitle}} কাজটি দেওয়া হয়েছে। শেষ সময়: {{deadline}}।',
    },
  },
};

export const BUILTIN_NOTIFICATION_TEMPLATES: readonly NotificationTemplate[] = Object.entries(emailCopy).flatMap(
  ([key, localized]) =>
    NOTIFICATION_LANGUAGES.map((language) => ({
      key: key as NotificationTemplateKey,
      channel: 'Email' as const,
      language,
      subject: localized[language].subject,
      body: localized[language].body,
    })),
);

export const CUSTOMER_IN_APP_NOTIFICATION_TEMPLATES: readonly NotificationTemplate[] = [
  ...Object.entries(emailCopy)
    .filter(([key]) => key !== 'staff.task_assigned')
    .flatMap(([key, localized]) =>
      NOTIFICATION_LANGUAGES.map((language) => ({
        key: key as NotificationTemplateKey,
        channel: 'InApp' as const,
        language,
        subject: null,
        body: localized[language].body,
      })),
    ),
  {
    key: 'tour.reminder',
    channel: 'InApp',
    language: 'en',
    subject: null,
    body: '{{tourName}} departs in {{daysBefore}} day(s) on {{departureDate}}. Booking: {{bookingReference}}. Meeting point: {{meetingPoint}}.',
  },
  {
    key: 'tour.reminder',
    channel: 'InApp',
    language: 'bn',
    subject: null,
    body: '{{tourName}} {{daysBefore}} দিন পর {{departureDate}} তারিখে যাত্রা করবে। বুকিং: {{bookingReference}}। মিলনস্থল: {{meetingPoint}}।',
  },
];

export const INTERNAL_NOTIFICATION_TEMPLATES: readonly NotificationTemplate[] = [
  {
    key: 'staff.task_assigned',
    channel: 'InApp',
    language: 'en',
    subject: null,
    body: 'New task: {{taskTitle}}. Deadline: {{deadline}}.',
  },
  {
    key: 'staff.task_assigned',
    channel: 'InApp',
    language: 'bn',
    subject: null,
    body: 'নতুন কাজ: {{taskTitle}}। শেষ সময়: {{deadline}}।',
  },
  {
    key: 'ops.incident_reported',
    channel: 'InApp',
    language: 'en',
    subject: null,
    body: 'Incident {{incidentReference}} reported for {{tourName}}. Severity: {{severity}}.',
  },
  {
    key: 'ops.incident_reported',
    channel: 'InApp',
    language: 'bn',
    subject: null,
    body: '{{tourName}}-এর জন্য {{incidentReference}} ঘটনা রিপোর্ট করা হয়েছে। গুরুত্ব: {{severity}}।',
  },
] as const;

export const SEED_NOTIFICATION_TEMPLATES: readonly NotificationTemplate[] = [
  ...BUILTIN_NOTIFICATION_TEMPLATES,
  ...CUSTOMER_IN_APP_NOTIFICATION_TEMPLATES,
  ...INTERNAL_NOTIFICATION_TEMPLATES,
];
