import Papa from "papaparse";
import type { ColumnSchema, ColumnType, Dataset } from "@/types/analytics";

/**
 * Sanitizes an arbitrary CSV column header into a SQL-safe lowercase snake_case identifier.
 */
export function sanitizeColumnName(
  raw: string,
  usedNames: Set<string>
): string {
  let cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");

  if (!cleaned) {
    cleaned = "column";
  }

  if (/^[0-9]/.test(cleaned)) {
    cleaned = `col_${cleaned}`;
  }

  let candidate = cleaned;
  let suffix = 2;
  while (usedNames.has(candidate)) {
    candidate = `${cleaned}_${suffix}`;
    suffix += 1;
  }

  usedNames.add(candidate);
  return candidate;
}

function isDateLike(value: string): boolean {
  if (!/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(value) && !/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
}

export function detectColumnStats(values: unknown[]): {
  type: ColumnType;
  nullCount: number;
  nonNullCount: number;
  sampleValues: (string | number | boolean | null)[];
} {
  let nullCount = 0;
  let numberCount = 0;
  let booleanCount = 0;
  let dateCount = 0;
  let stringCount = 0;
  const samples: (string | number | boolean | null)[] = [];

  for (const val of values) {
    if (val === null || val === undefined || val === "") {
      nullCount += 1;
      continue;
    }

    if (samples.length < 3) {
      if (
        typeof val === "string" ||
        typeof val === "number" ||
        typeof val === "boolean"
      ) {
        samples.push(val);
      } else {
        samples.push(String(val));
      }
    }

    if (typeof val === "number" && !Number.isNaN(val)) {
      numberCount += 1;
    } else if (typeof val === "boolean") {
      booleanCount += 1;
    } else if (typeof val === "string") {
      if (isDateLike(val.trim())) {
        dateCount += 1;
      } else {
        stringCount += 1;
      }
    } else {
      stringCount += 1;
    }
  }

  const nonNullCount = values.length - nullCount;
  let type: ColumnType = "string";

  if (nonNullCount > 0) {
    if (numberCount === nonNullCount) {
      type = "number";
    } else if (booleanCount === nonNullCount) {
      type = "boolean";
    } else if (dateCount === nonNullCount) {
      type = "date";
    } else if (numberCount > 0 && stringCount === 0 && dateCount === 0) {
      type = "number";
    }
  }

  return {
    type,
    nullCount,
    nonNullCount,
    sampleValues: samples,
  };
}

export function buildDatasetFromRows(
  name: string,
  rows: Record<string, unknown>[],
  source: "sample" | "csv",
  originalNameMap?: Record<string, string>
): Dataset {
  const keys = rows.length > 0 ? Object.keys(rows[0]) : [];
  if (rows.length > 0) {
    console.log("[CSV Sanitizer] Exact sanitized column keys:", keys);
  }
  const columns: ColumnSchema[] = keys.map((key) => {
    const colValues = rows.map((row) => row[key]);
    const stats = detectColumnStats(colValues);
    return {
      name: key,
      originalName: originalNameMap?.[key] ?? key,
      type: stats.type,
      nullCount: stats.nullCount,
      nonNullCount: stats.nonNullCount,
      sampleValues: stats.sampleValues,
    };
  });

  return {
    name,
    tableName: "dataset",
    rows,
    columns,
    rowCount: rows.length,
    source,
  };
}

export function parseCsvFile(file: File): Promise<Dataset> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          reject(new Error(results.errors[0].message || "Failed to parse CSV"));
          return;
        }

        const rawFields = results.meta.fields ?? [];
        if (rawFields.length === 0 && results.data.length === 0) {
          reject(new Error("The uploaded CSV file appears to be empty."));
          return;
        }

        const usedNames = new Set<string>();
        const headerMapping: Record<string, string> = {};
        const originalNameMap: Record<string, string> = {};

        for (const rawField of rawFields) {
          const sanitized = sanitizeColumnName(rawField, usedNames);
          headerMapping[rawField] = sanitized;
          originalNameMap[sanitized] = rawField;
        }

        const sanitizedRows = results.data.map((rawRow) => {
          const nextRow: Record<string, unknown> = {};
          for (const rawField of rawFields) {
            const sanitizedKey = headerMapping[rawField];
            const val = rawRow[rawField];
            nextRow[sanitizedKey] = val === undefined ? null : val;
          }
          return nextRow;
        });

        resolve(
          buildDatasetFromRows(file.name, sanitizedRows, "csv", originalNameMap)
        );
      },
      error: (err) => {
        reject(new Error(err.message || "Error reading CSV file"));
      },
    });
  });
}
