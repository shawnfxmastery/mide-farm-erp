const DAY_MS = 86_400_000;

/** Calendar-day difference; null means the hatch date is unknown or invalid. */
export function brooderAgeDays(hatchDate: string | null, recordDate: string): number | null {
  const parse = (value: string | null): number | null => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date.getTime();
  };
  const hatch = parse(hatchDate); const recorded = parse(recordDate);
  if (hatch === null || recorded === null || recorded < hatch) return null;
  return (recorded - hatch) / DAY_MS;
}
