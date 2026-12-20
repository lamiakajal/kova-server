/** Returns the last `count` calendar months as `YYYY-MM`, oldest first, ending with the current month. */
export function lastMonths(count: number, now = new Date()): string[] {
  const months: string[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    months.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

/** First instant of the oldest month in the range, used as the lower bound for trend queries. */
export function startOfRange(count: number, now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1), 1));
}

interface MonthRow {
  _id: string;
  [key: string]: unknown;
}

/** Makes sure every month in the range has a row, so charts never skip months with no activity. */
export function fillMonths<T extends string>(
  rows: MonthRow[],
  months: string[],
  fields: T[],
): ({ month: string } & Record<T, number>)[] {
  const byMonth = new Map(rows.map((row) => [row._id, row]));

  return months.map((month) => {
    const row = byMonth.get(month);
    const entry = { month } as { month: string } & Record<T, number>;
    for (const field of fields) {
      entry[field] = Number(row?.[field] ?? 0) as never;
    }
    return entry;
  });
}

/** Converts `[{ _id: 'approved', count: 3 }]` into `{ approved: 3 }`. */
export function countsByKey(rows: { _id: unknown; count: number }[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const row of rows) result[String(row._id)] = row.count;
  return result;
}
