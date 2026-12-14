const DESTRUCTIVE_SQL_REGEX =
  /\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|CREATE|REPLACE|ATTACH|EXEC|MERGE)\b/i;

const STARTS_WITH_WRITE_COMMAND_REGEX =
  /^(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE)\b/i;

export const READ_ONLY_BLOCKED_REASON =
  "Read-Only Mode: Destructive or data-modifying actions (DROP, DELETE, UPDATE, INSERT, ALTER) are blocked. You can only query and analyze data using SELECT questions.";

export function stripMarkdownFences(text: string): string {
  let cleaned = text.trim();
  const fenceMatch = cleaned.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }
  return cleaned.replace(/```/g, "").trim();
}

export function startsWithWriteSqlCommand(text: string): boolean {
  const cleaned = stripMarkdownFences(text);
  return STARTS_WITH_WRITE_COMMAND_REGEX.test(cleaned);
}

export function validateReadOnlyQuery(text: string): {
  valid: boolean;
  reason?: string;
  cleanSql: string;
} {
  const cleanSql = stripMarkdownFences(text);

  if (DESTRUCTIVE_SQL_REGEX.test(cleanSql)) {
    return {
      valid: false,
      reason: READ_ONLY_BLOCKED_REASON,
      cleanSql,
    };
  }

  return {
    valid: true,
    cleanSql,
  };
}
