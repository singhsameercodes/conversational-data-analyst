const DESTRUCTIVE_SQL_PATTERN =
  /\b(drop\s+table|drop\s+database|delete\s+from|truncate\s+table|alter\s+table|insert\s+into|update\s+\w+\s+set|attach\s+database|pragma\s+|;\s*drop|;\s*delete)\b/i;

export function detectUnsafeSqlAttempt(input: string): boolean {
  return DESTRUCTIVE_SQL_PATTERN.test(input);
}

export function clampLimit(limit: number | undefined, fallback = 10, max = 50): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(limit)));
}
