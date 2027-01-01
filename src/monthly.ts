/**
 * The purchase log behind the monthly summary: one entry each time an item is
 * added or restocked, with what was paid if a price was given.
 */
export interface LogEntry {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  name?: string;
  /** Euros paid. */
  total?: number;
}

const STORAGE_KEY = 'pantry-log-purchases-v1';

export function isoDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function makeLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadLog(): LogEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as LogEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLog(log: readonly LogEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
  } catch {
    /* ignore */
  }
}

export interface MonthSummary {
  total: number;
  /** The entries that have a price. */
  purchases: LogEntry[];
}

/** Summarise one month, given as YYYY-MM. */
export function summarise(log: readonly LogEntry[], month: string): MonthSummary {
  const purchases = log.filter((entry) => entry.date.startsWith(month) && entry.total !== undefined);
  // Add up in cents so that totals don't drift.
  const cents = purchases.reduce((sum, entry) => sum + Math.round((entry.total ?? 0) * 100), 0);
  return { total: cents / 100, purchases };
}
