const LAGOS_OFFSET_MS = 60 * 60 * 1000; // Lagos is UTC+1 all year, with no daylight saving
const DAY_MS = 24 * 60 * 60 * 1000;

export const RANGE_KEYS = ["week", "7d", "month", "30d"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export const RANGE_LABELS: Record<RangeKey, string> = {
  week: "This week",
  "7d": "Last 7 days",
  month: "This month",
  "30d": "Last 30 days",
};

export type DateRange = {
  key: RangeKey;
  label: string;
  start: Date;
  end: Date;
  previousStart: Date;
};

export function parseRange(value: string | null | undefined): RangeKey {
  return RANGE_KEYS.find((key) => key === value) ?? "week";
}

export function getRange(key: RangeKey, now: Date = new Date()): DateRange {
  const local = new Date(now.getTime() + LAGOS_OFFSET_MS);
  let start: Date;

  if (key === "week") {
    const sinceMonday = (local.getUTCDay() + 6) % 7;
    start = new Date(
      Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - sinceMonday) -
        LAGOS_OFFSET_MS
    );
  } else if (key === "month") {
    start = new Date(
      Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - LAGOS_OFFSET_MS
    );
  } else {
    const days = key === "7d" ? 7 : 30;
    start = new Date(now.getTime() - days * DAY_MS);
  }

  const length = now.getTime() - start.getTime();
  return {
    key,
    label: RANGE_LABELS[key],
    start,
    end: now,
    previousStart: new Date(start.getTime() - length),
  };
}

export function daysAgo(days: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

export function formatLagos(date: Date): string {
  return new Date(date.getTime() + LAGOS_OFFSET_MS)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}