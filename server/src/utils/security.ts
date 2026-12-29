const DESTRUCTIVE_SQL_PATTERN =
  /(\bdrop\s+(?:\/\*[\s\S]*?\*\/\s*)?(table|database|index|view|trigger)\b|\bcreate\s+(table|database|index|view|trigger)\b|\bdelete\s+from\b|\btruncate\s+(table\b|\w+)|\balter\s+table\b|\binsert\s+into\b|\breplace\s+into\b|\bupdate\s+\w+\s+set\b|\battach\s+database\b|\bdetach\s+database\b|\bpragma\s+\w+|\bunion\s+(all\s+)?select\b|\bsqlite_master\b|\bsqlite_schema\b|\bload_extension\s*\(|\bvacuum\b|\breindex\b|;\s*(drop|delete|insert|update|alter|create|pragma|attach|detach|select|truncate|--)\b)/i;

const COMMENT_BYPASS_SQL_PATTERN =
  /\b(drop|delete|truncate|alter|insert|update|create|union)\s*\/\*[\s\S]*?\*\/\s*(table|from|into|set|select|database|index|view)\b/i;

export function detectUnsafeSqlAttempt(input: string): boolean {
  return DESTRUCTIVE_SQL_PATTERN.test(input) || COMMENT_BYPASS_SQL_PATTERN.test(input);
}

export function clampLimit(limit: number | undefined, fallback = 10, max = 50): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(limit)));
}
