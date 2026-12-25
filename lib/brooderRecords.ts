export type BrooderDailyRecord = {
  date: string;
  mortality: number;
  feedType: string;
  feedBags: number | null;
  medication: string;
  medicationDetails: string;
  notes: string;
};

/** Validate supervisor input without touching the existing layer flock. */
export function validateBrooderRecord(record: BrooderDailyRecord, arrivalDate: string, availableBirds: number): string | null {
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!validDate(arrivalDate) || !validDate(record.date) || record.date < arrivalDate) return "Enter a date on or after the chicks arrived.";
  if (!Number.isSafeInteger(availableBirds) || availableBirds < 0) return "The available bird count is invalid.";
  if (!Number.isSafeInteger(record.mortality) || record.mortality < 0 || record.mortality > availableBirds) return "Mortality must be a whole number no greater than the birds available.";
  if (record.feedBags !== null && (!Number.isFinite(record.feedBags) || record.feedBags <= 0 || !record.feedType.trim())) return "Enter a feed type and a positive number of bags.";
  if (record.feedBags === null && record.feedType.trim()) return "Enter the number of bags used.";
  if (!record.medication.trim() && record.medicationDetails.trim()) return "Enter the medication name with its details.";
  if (record.mortality === 0 && record.feedBags === null && !record.medication.trim() && !record.notes.trim()) return "Enter at least one brooder update.";
  return null;
}
