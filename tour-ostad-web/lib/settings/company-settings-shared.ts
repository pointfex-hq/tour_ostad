export type CompanySettings = {
  companyName: string;
  brandName: string;
  brandLogoUrl: string;
  supportEmail: string;
  supportPhone: string;
  holdDurationMinutes: number;
  currency: 'BDT';
  timezone: 'Asia/Dhaka';
};

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'Tour Ostad Bangladesh',
  brandName: 'Tour Ostad',
  brandLogoUrl: '',
  supportEmail: 'hello@tourostad.com',
  supportPhone: '+880 1711-000888',
  holdDurationMinutes: 15,
  currency: 'BDT',
  timezone: 'Asia/Dhaka',
};

export function resolveHoldDurationMinutes(value: unknown): number {
  if (value === undefined || value === null) return DEFAULT_COMPANY_SETTINGS.holdDurationMinutes;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 5 || value > 60) {
    throw new Error('Stored seat hold duration is invalid.');
  }
  return value;
}
