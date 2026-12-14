export type ColumnType = "number" | "string" | "boolean" | "date";

export interface ColumnSchema {
  name: string;
  originalName: string;
  type: ColumnType;
  nullCount: number;
  nonNullCount: number;
  sampleValues: (string | number | boolean | null)[];
}

export interface Dataset {
  name: string;
  tableName: string;
  rows: Record<string, unknown>[];
  columns: ColumnSchema[];
  rowCount: number;
  source: "sample" | "csv";
}

export type ChartType = "bar" | "line" | "pie" | "metric" | "kpi" | "table";

export interface QueryResult {
  id: string;
  prompt: string;
  sql: string;
  rows: Record<string, unknown>[];
  columns: string[];
  chartType: ChartType;
  labelKey?: string;
  valueKey?: string;
  explanation?: string;
  takeaways?: string[];
  isSummarizing?: boolean;
  autoRetried?: boolean;
  errorType?:
    | "api_error"
    | "rate_limit"
    | "empty_response"
    | "invalid_sql"
    | "cannot_answer"
    | "security_blocked";
  executionMs: number;
  error?: string;
  timestamp: string;
}
