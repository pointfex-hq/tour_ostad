const DAY_MS = 86_400_000;

export function inclusiveCalendarDays(startDate: string, endDate: string): number {
  return (
    (Date.parse(`${endDate}T00:00:00.000Z`) -
      Date.parse(`${startDate}T00:00:00.000Z`)) /
      DAY_MS
  ) + 1;
}

export function tripEndDate(startDate: string, durationDays: number): string {
  const endDate = new Date(`${startDate}T00:00:00.000Z`);
  endDate.setUTCDate(endDate.getUTCDate() + durationDays - 1);
  return endDate.toISOString().slice(0, 10);
}
