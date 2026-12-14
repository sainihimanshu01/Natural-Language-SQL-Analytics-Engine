import alasql from "alasql";
import { validateReadOnlyQuery } from "@/lib/sqlGuard";
import type { ChartType, ColumnSchema, Dataset, QueryResult } from "@/types/analytics";

function escapeSqlString(value: string): string {
  return value.replace(/'/g, "''");
}

/**
 * Registers the active dataset in AlaSQL under `dataset` (and `sales` alias).
 */
export function registerDatasetInAlaSql(dataset: Dataset): void {
  if (typeof window === "undefined") return;

  const clonedRows = dataset.rows.map((row) => ({ ...row }));

  alasql("DROP TABLE IF EXISTS dataset");
  alasql("CREATE TABLE dataset");
  alasql.tables.dataset.data = clonedRows;

  alasql("DROP TABLE IF EXISTS sales");
  alasql("CREATE TABLE sales");
  alasql.tables.sales.data = clonedRows;
}

/**
 * Detects whether the user input is already a SQL statement.
 */
export function isRawSql(input: string): boolean {
  const trimmed = input.trim().toUpperCase();
  return trimmed.startsWith("SELECT ");
}

/**
 * Translates a natural language analytics question into an AlaSQL query
 * using the active dataset's sanitized snake_case schema.
 */
export function translateNaturalLanguageToSql(
  question: string,
  dataset: Dataset
): { sql: string; preferredChart?: ChartType } {
  const trimmed = question.trim();
  if (isRawSql(trimmed)) {
    return { sql: trimmed };
  }

  const lower = trimmed.toLowerCase();
  const cols = dataset.columns;
  const numericCols = cols.filter((c) => c.type === "number");
  const dateCols = cols.filter((c) => c.type === "date");
  const stringCols = cols.filter((c) => c.type === "string");

  // Pick primary metric column
  let metricCol: ColumnSchema | undefined = numericCols.find((c) =>
    lower.includes(c.name.replace(/_/g, " ")) || lower.includes(c.name)
  );
  if (!metricCol) {
    if (lower.includes("discount")) {
      metricCol = numericCols.find((c) => c.name.includes("discount"));
    } else if (lower.includes("revenue") || lower.includes("sales") || lower.includes("amount") || lower.includes("price")) {
      metricCol =
        numericCols.find((c) => c.name.includes("revenue") || c.name.includes("sales") || c.name.includes("amount")) ??
        numericCols[0];
    } else {
      metricCol = numericCols[0];
    }
  }

  // Pick aggregation function
  let aggFn: "SUM" | "AVG" | "COUNT" | "MAX" | "MIN" = "SUM";
  if (lower.includes("average") || lower.includes("avg") || lower.includes("mean")) {
    aggFn = "AVG";
  } else if (lower.includes("count") || lower.includes("how many") || lower.includes("number of orders") || lower.includes("orders")) {
    aggFn = lower.includes("revenue") || lower.includes("sales") ? "SUM" : "COUNT";
  } else if (lower.includes("max") || lower.includes("highest") || lower.includes("largest")) {
    aggFn = "MAX";
  } else if (lower.includes("min") || lower.includes("lowest") || lower.includes("smallest")) {
    aggFn = "MIN";
  }

  // Detect chart preference
  let preferredChart: ChartType | undefined;
  if (lower.includes("pie") || lower.includes("share") || lower.includes("breakdown") || lower.includes("distribution")) {
    preferredChart = "pie";
  } else if (lower.includes("trend") || lower.includes("over time") || lower.includes("monthly") || lower.includes("line")) {
    preferredChart = "line";
  }

  // Detect group-by column
  let groupCol: ColumnSchema | undefined;
  for (const col of [...stringCols, ...dateCols]) {
    const spaced = col.name.replace(/_/g, " ");
    if (
      lower.includes(`by ${spaced}`) ||
      lower.includes(`by ${col.name}`) ||
      lower.includes(`per ${spaced}`) ||
      lower.includes(`each ${spaced}`) ||
      lower.includes(spaced)
    ) {
      groupCol = col;
      break;
    }
  }

  // Handle segment shorthand
  if (!groupCol && lower.includes("segment")) {
    groupCol = cols.find((c) => c.name.includes("segment"));
  }

  // Handle monthly / date trend grouping
  const isTrendQuery =
    lower.includes("month") ||
    lower.includes("trend") ||
    lower.includes("over time") ||
    lower.includes("daily");

  // Detect simple WHERE filters from sample/known values
  const whereClauses: string[] = [];
  for (const col of stringCols) {
    const distinctVals = Array.from(
      new Set(
        dataset.rows
          .map((r) => r[col.name])
          .filter((v): v is string => typeof v === "string" && v.trim().length > 1)
      )
    );
    for (const val of distinctVals) {
      if (lower.includes(val.toLowerCase()) && !lower.includes(`by ${col.name.replace(/_/g, " ")}`)) {
        whereClauses.push(`${col.name} = '${escapeSqlString(val)}'`);
        break;
      }
    }
  }

  const whereSql = whereClauses.length > 0 ? ` WHERE ${whereClauses.join(" AND ")}` : "";

  // Limit extraction (e.g. "top 5")
  const topMatch = lower.match(/top\s+(\d+)/);
  const limitSql = topMatch ? ` LIMIT ${parseInt(topMatch[1], 10)}` : "";

  // Trend over time
  if (isTrendQuery && dateCols.length > 0 && metricCol) {
    const dateCol = dateCols[0].name;
    const alias = `${aggFn.toLowerCase()}_${metricCol.name}`;
    const expr =
      aggFn === "COUNT"
        ? `COUNT(*) AS total_orders`
        : `ROUND(${aggFn}(${metricCol.name}), 2) AS ${alias}`;
    const orderExpr =
      lower.includes("month") || lower.includes("trend") || lower.includes("over time")
        ? `SUBSTRING(${dateCol}, 1, 7)`
        : dateCol;
    const labelAlias =
      lower.includes("month") || lower.includes("trend") || lower.includes("over time")
        ? "month"
        : dateCol;

    return {
      sql: `SELECT ${orderExpr} AS ${labelAlias}, ${expr} FROM dataset${whereSql} GROUP BY ${orderExpr} ORDER BY ${labelAlias} ASC${limitSql}`,
      preferredChart: preferredChart ?? "line",
    };
  }

  // Grouped aggregation
  if (groupCol && metricCol) {
    const alias =
      aggFn === "COUNT"
        ? "total_count"
        : `${aggFn.toLowerCase()}_${metricCol.name}`;
    const selectMetric =
      aggFn === "COUNT"
        ? `COUNT(*) AS total_count`
        : `ROUND(${aggFn}(${metricCol.name}), 2) AS ${alias}`;
    const sortDir = lower.includes("lowest") || lower.includes("bottom") ? "ASC" : "DESC";

    return {
      sql: `SELECT ${groupCol.name}, ${selectMetric}, COUNT(*) AS orders FROM dataset${whereSql} GROUP BY ${groupCol.name} ORDER BY ${alias} ${sortDir}${limitSql}`,
      preferredChart: preferredChart ?? "bar",
    };
  }

  // Single KPI summary
  if (
    metricCol &&
    (lower.includes("total") ||
      lower.includes("average") ||
      lower.includes("avg") ||
      lower.includes("sum") ||
      lower.includes("how many"))
  ) {
    const alias =
      aggFn === "COUNT"
        ? "total_rows"
        : `${aggFn.toLowerCase()}_${metricCol.name}`;
    const selectExpr =
      aggFn === "COUNT"
        ? `COUNT(*) AS total_rows`
        : `ROUND(${aggFn}(${metricCol.name}), 2) AS ${alias}`;
    return {
      sql: `SELECT ${selectExpr}, COUNT(*) AS total_orders FROM dataset${whereSql}`,
      preferredChart: "kpi",
    };
  }

  // Show rows / preview / fallback
  if (lower.includes("show") || lower.includes("all") || lower.includes("list") || lower.includes("top")) {
    const orderBy = metricCol ? ` ORDER BY ${metricCol.name} DESC` : "";
    return {
      sql: `SELECT * FROM dataset${whereSql}${orderBy}${limitSql || " LIMIT 20"}`,
      preferredChart: "table",
    };
  }

  // Default smart summary if a string & numeric column exist
  if (stringCols.length > 0 && metricCol) {
    const defaultGroup = stringCols[0].name;
    return {
      sql: `SELECT ${defaultGroup}, ROUND(SUM(${metricCol.name}), 2) AS total_${metricCol.name}, COUNT(*) AS orders FROM dataset${whereSql} GROUP BY ${defaultGroup} ORDER BY total_${metricCol.name} DESC`,
      preferredChart: "bar",
    };
  }

  return {
    sql: `SELECT * FROM dataset${whereSql} LIMIT 20`,
    preferredChart: "table",
  };
}

function inferChartConfig(
  rows: Record<string, unknown>[],
  columns: string[],
  preferredChart?: ChartType
): { chartType: ChartType; labelKey?: string; valueKey?: string } {
  if (rows.length === 0 || columns.length === 0) {
    return { chartType: "table" };
  }

  const numericCols = columns.filter((col) =>
    rows.some((r) => typeof r[col] === "number" && !Number.isNaN(r[col]))
  );
  const labelCols = columns.filter((col) => !numericCols.includes(col));

  if (rows.length === 1 && numericCols.length >= 1) {
    return {
      chartType: "kpi",
      valueKey: numericCols[0],
      labelKey: labelCols[0],
    };
  }

  if (labelCols.length >= 1 && numericCols.length >= 1 && rows.length <= 24) {
    const labelKey = labelCols[0];
    const valueKey = numericCols[0];

    if (preferredChart) {
      return { chartType: preferredChart, labelKey, valueKey };
    }

    const looksLikeDate =
      labelKey.includes("date") ||
      labelKey.includes("month") ||
      rows.every((r) => /^\d{4}-\d{2}/.test(String(r[labelKey] ?? "")));

    return {
      chartType: looksLikeDate ? "line" : "bar",
      labelKey,
      valueKey,
    };
  }

  return {
    chartType: "table",
    labelKey: labelCols[0],
    valueKey: numericCols[0],
  };
}

/**
 * Executes a natural-language question or raw SQL query against the active dataset in AlaSQL.
 */
export function runAnalyticsQuery(
  prompt: string,
  dataset: Dataset
): QueryResult {
  const start = performance.now();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const { sql, preferredChart } = translateNaturalLanguageToSql(prompt, dataset);

  try {
    registerDatasetInAlaSql(dataset);
    const rawResult = alasql(sql);
    const rows: Record<string, unknown>[] = Array.isArray(rawResult)
      ? rawResult
      : [];
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    const { chartType, labelKey, valueKey } = inferChartConfig(
      rows,
      columns,
      preferredChart
    );

    return {
      id,
      prompt,
      sql,
      rows,
      columns,
      chartType,
      labelKey,
      valueKey,
      executionMs: Math.round((performance.now() - start) * 10) / 10,
      timestamp,
    };
  } catch (err) {
    return {
      id,
      prompt,
      sql,
      rows: [],
      columns: [],
      chartType: "table",
      executionMs: Math.round((performance.now() - start) * 10) / 10,
      error: err instanceof Error ? err.message : "Failed to execute SQL query",
      timestamp,
    };
  }
}

function hasMultipleSqlStatements(sql: string): boolean {
  const withoutStrings = sql.replace(/'(?:''|[^'])*'/g, "''");
  return withoutStrings.includes(";");
}

/**
 * Extracts SQL from markdown fences/extra text, removes accidental backticks/double-quotes
 * around identifiers, strips trailing semicolons, and enforces read-only SELECT or WITH ... SELECT.
 */
export function sanitizeAndValidateSelectSql(rawSql: string): string {
  const readOnly = validateReadOnlyQuery(rawSql);
  if (!readOnly.valid) {
    throw new Error(readOnly.reason);
  }

  let cleanSql = readOnly.cleanSql.replace(/[`"]/g, "").trim();

  // Strip any leading prose before SELECT or WITH
  const startMatch = cleanSql.match(/\b(SELECT|WITH)\b[\s\S]*/i);
  if (startMatch) {
    cleanSql = startMatch[0].trim();
  }

  // Strip trailing semicolons
  cleanSql = cleanSql.replace(/;+\s*$/, "").trim();

  const upper = cleanSql.toUpperCase();
  const isSelect = upper.startsWith("SELECT ");
  const isWithSelect =
    upper.startsWith("WITH ") && /\bSELECT\b/i.test(cleanSql);

  if ((!isSelect && !isWithSelect) || hasMultipleSqlStatements(cleanSql)) {
    throw new Error("AI did not return a valid SELECT query");
  }

  return cleanSql;
}

/**
 * Executes an AlaSQL query (typically `SELECT ... FROM ? ...` from `/api/ask`)
 * directly against the parsed CSV array `alasql(cleanSql, [data])` inside a try/catch.
 */
export function executeAlaSqlQuery(
  sql: string,
  dataset: Dataset,
  meta: {
    prompt: string;
    chartType?: ChartType;
    xKey?: string;
    yKey?: string;
    explanation?: string;
  }
): QueryResult {
  const start = performance.now();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  let cleanSql = sql.trim();

  try {
    cleanSql = sanitizeAndValidateSelectSql(sql);
    const dataKeys =
      dataset.rows.length > 0 ? Object.keys(dataset.rows[0]) : [];
    console.log("[AlaSQL] Exact data[0] keys:", dataKeys);
    console.log("[AlaSQL] Executing SQL:", cleanSql);

    const usesPlaceholder =
      /\bFROM\s+\?/i.test(cleanSql) || /\bJOIN\s+\?/i.test(cleanSql);
    let rawResult: unknown;

    if (usesPlaceholder) {
      rawResult = alasql(cleanSql, [dataset.rows]);
    } else {
      registerDatasetInAlaSql(dataset);
      rawResult = alasql(cleanSql);
    }

    const rows: Record<string, unknown>[] = Array.isArray(rawResult)
      ? rawResult
      : [];
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    if (meta.xKey && columns.length > 0 && !columns.includes(meta.xKey)) {
      console.warn(
        `[AlaSQL] xKey "${meta.xKey}" not found in result columns:`,
        columns
      );
    }
    if (meta.yKey && columns.length > 0 && !columns.includes(meta.yKey)) {
      console.warn(
        `[AlaSQL] yKey "${meta.yKey}" not found in result columns:`,
        columns
      );
    }
    const inferred = inferChartConfig(rows, columns, meta.chartType);

    const chartType = meta.chartType ?? inferred.chartType;
    const labelKey =
      meta.xKey && columns.includes(meta.xKey) ? meta.xKey : inferred.labelKey;
    const valueKey =
      meta.yKey && columns.includes(meta.yKey) ? meta.yKey : inferred.valueKey;

    return {
      id,
      prompt: meta.prompt,
      sql: cleanSql,
      rows,
      columns,
      chartType,
      labelKey,
      valueKey,
      explanation: meta.explanation,
      executionMs: Math.round((performance.now() - start) * 10) / 10,
      timestamp,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to execute SQL query";
    const isSecurityBlocked = message.startsWith("Read-Only Mode:");
    return {
      id,
      prompt: meta.prompt,
      sql: cleanSql,
      rows: [],
      columns: [],
      chartType: "table",
      explanation: meta.explanation,
      executionMs: Math.round((performance.now() - start) * 10) / 10,
      error: message,
      errorType: isSecurityBlocked ? "security_blocked" : "invalid_sql",
      timestamp,
    };
  }
}

export function getSuggestedQuestions(dataset: Dataset): string[] {
  const names = new Set(dataset.columns.map((c) => c.name));
  if (
    names.has("city") &&
    names.has("revenue") &&
    names.has("category") &&
    names.has("discount_pct")
  ) {
    return [
      "Total revenue by city",
      "Which category has the highest average discount?",
      "Monthly revenue trend",
    ];
  }

  const firstString = dataset.columns.find((c) => c.type === "string")?.name;
  const firstNum = dataset.columns.find((c) => c.type === "number")?.name;
  const firstDate = dataset.columns.find((c) => c.type === "date")?.name;

  const suggestions: string[] = [];
  if (firstString && firstNum) {
    suggestions.push(
      `Total ${firstNum.replace(/_/g, " ")} by ${firstString.replace(/_/g, " ")}`
    );
  }
  if (firstDate && firstNum) {
    suggestions.push(`Monthly ${firstNum.replace(/_/g, " ")} trend`);
  }
  if (firstNum) {
    suggestions.push(`Average ${firstNum.replace(/_/g, " ")}`);
  }
  const fallbacks = [
    "Show top 10 rows",
    "Count total rows",
    "Preview first 25 rows",
  ];
  for (const fallback of fallbacks) {
    if (suggestions.length >= 3) break;
    if (!suggestions.includes(fallback)) {
      suggestions.push(fallback);
    }
  }
  return suggestions.slice(0, 3);
}
