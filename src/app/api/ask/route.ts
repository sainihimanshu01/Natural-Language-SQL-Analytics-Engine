import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { checkRateLimit, redactApiKey } from "@/lib/rateLimit";
import { validateReadOnlyQuery } from "@/lib/sqlGuard";

interface AskRequestBody {
  question?: string;
  schema?: Array<{ name: string; type: string }>;
  sampleRows?: Record<string, unknown>[];
  previousError?: {
    failedSql: string;
    errorMessage: string;
  };
}

interface AskResponsePayload {
  canAnswer: boolean;
  missingReason?: string;
  error?: string;
  sql: string;
  chartType: "bar" | "line" | "pie" | "metric";
  xKey: string;
  yKey: string;
  explanation: string;
}

function extractAndCleanSql(rawSql: string): string {
  const { cleanSql } = validateReadOnlyQuery(rawSql);
  let cleaned = cleanSql.replace(/[`"]/g, "").trim();

  // Strip extra leading prose before SELECT or WITH
  const startMatch = cleaned.match(/\b(SELECT|WITH)\b[\s\S]*/i);
  if (startMatch) {
    cleaned = startMatch[0].trim();
  }

  // Strip trailing semicolons
  cleaned = cleaned.replace(/;+\s*$/, "").trim();

  return cleaned;
}

function hasMultipleStatements(sql: string): boolean {
  // Remove single-quoted string literals before checking for internal semicolons
  const withoutStrings = sql.replace(/'(?:''|[^'])*'/g, "''");
  return withoutStrings.includes(";");
}

function isSafeReadOnlySql(sql: string): boolean {
  const trimmed = sql.trim();
  if (!trimmed) return false;
  if (hasMultipleStatements(trimmed)) return false;
  if (!validateReadOnlyQuery(trimmed).valid) return false;

  const upper = trimmed.toUpperCase();
  if (upper.startsWith("SELECT ")) {
    return true;
  }
  if (upper.startsWith("WITH ") && /\bSELECT\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Rate limit exceeded. Please wait a minute before asking another question.",
          errorType: "rate_limit",
        },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { "Retry-After": String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const body = (await req.json()) as AskRequestBody;
    const question = body.question?.trim();
    const schema = Array.isArray(body.schema) ? body.schema : [];
    const sampleRows = Array.isArray(body.sampleRows)
      ? body.sampleRows.slice(0, 3)
      : [];
    const previousError = body.previousError;

    if (!question) {
      return NextResponse.json(
        { error: "Missing required field: question", errorType: "api_error" },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        {
          error: "Question must be 500 characters or fewer.",
          errorType: "api_error",
        },
        { status: 400 }
      );
    }

    if (schema.length === 0) {
      return NextResponse.json(
        { error: "Missing required field: schema", errorType: "api_error" },
        { status: 400 }
      );
    }

    if (schema.length > 60) {
      return NextResponse.json(
        {
          error: "Schema exceeds the maximum limit of 60 columns.",
          errorType: "api_error",
        },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error: "GEMINI_API_KEY is missing in .env.local",
          errorType: "api_error",
        },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = [
      `Given table ? (AlaSQL in-memory table) with these exact columns: ${JSON.stringify(schema)} and sample rows: ${JSON.stringify(sampleRows)}, return JSON with canAnswer, missingReason, sql (a single read-only SELECT or WITH ... SELECT query querying FROM ?, using ONLY the exact snake_case column names above without quotes/backticks, and repeating aggregate expressions in ORDER BY instead of using aliases), chartType ('bar' | 'line' | 'pie' | 'metric'), xKey, yKey, and explanation.`,
      "Strict Rules:",
      "1. You are strictly a read-only analytics assistant. If the user asks to delete, drop, update, insert, or alter data/tables, do NOT generate write SQL; instead set error in the JSON response to explain that only read-only analysis is permitted.",
      "2. Use ONLY columns that exist in the provided schema. Never invent columns or silently substitute a different metric if the requested column is missing.",
      "3. If the dataset cannot answer the question because required columns or data are missing, set canAnswer to false, sql to '', and missingReason to a clear sentence naming what is missing.",
      "4. NEVER use DROP, DELETE, UPDATE, INSERT, ALTER, CREATE, TRUNCATE, REPLACE, ATTACH, EXEC, or MERGE.",
      "5. For date/month grouping in AlaSQL, use SUBSTRING(date_col, 1, 7) for YYYY-MM strings.",
      "6. Always use simple lowercase snake_case aliases without spaces, brackets, or quotes (e.g., AS total_revenue, AS avg_discount), and match xKey and yKey to those exact aliases.",
      "7. Never reference a SELECT alias inside ORDER BY; repeat the full aggregate expression (e.g., ORDER BY SUM(revenue) DESC) or use column position (ORDER BY 2 DESC).",
      "8. Always use single quotes for string literals (e.g., WHERE city = 'Chennai').",
      "9. For single-number KPI answers (1 row), set chartType to 'metric' and set yKey to the numeric metric alias.",
    ].join("\n");

    const userPrompt = JSON.stringify(
      {
        question,
        table: "?",
        schema,
        sampleRows,
        ...(previousError
          ? {
              retryContext: {
                instruction:
                  "Your previous AlaSQL query failed. Fix the SQL syntax or column names based on the exact AlaSQL error message and return a corrected SELECT query.",
                failedSql: previousError.failedSql,
                alasqlError: previousError.errorMessage,
              },
            }
          : {}),
      },
      null,
      2
    );

    console.log("[/api/ask] Question:", question);
    console.log("[/api/ask] System instruction:", systemInstruction);
    console.log("[/api/ask] User prompt:", userPrompt);

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            canAnswer: {
              type: Type.BOOLEAN,
              description:
                "True if the dataset schema has the required columns to answer the question; false otherwise.",
            },
            missingReason: {
              type: Type.STRING,
              description:
                "If canAnswer is false, explain clearly which column or data is missing.",
            },
            error: {
              type: Type.STRING,
              description:
                "If the user asks to delete, drop, update, insert, or alter data/tables, explain that only read-only analysis is permitted.",
            },
            sql: {
              type: Type.STRING,
              description:
                "A single valid AlaSQL-compatible SELECT or WITH ... SELECT query querying FROM ? (empty string if canAnswer is false).",
            },
            chartType: {
              type: Type.STRING,
              enum: ["bar", "line", "pie", "metric"],
              description: "One of bar, line, pie, or metric.",
            },
            xKey: {
              type: Type.STRING,
              description: "The exact column alias for the X-axis/category.",
            },
            yKey: {
              type: Type.STRING,
              description: "The exact column alias for the numeric metric.",
            },
            explanation: {
              type: Type.STRING,
              description:
                "A 1-sentence explanation of how the metric was calculated.",
            },
          },
          required: [
            "canAnswer",
            "sql",
            "chartType",
            "xKey",
            "yKey",
            "explanation",
          ],
        },
      },
    });

    const finishReason = response.candidates?.[0]?.finishReason ?? "UNKNOWN";
    const rawText = response.text?.trim() ?? "";

    console.log("[/api/ask] Finish reason:", finishReason);
    console.log("[/api/ask] Raw Gemini response:", rawText);

    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "Gemini returned an empty response. Please try rephrasing your question.",
          errorType: "empty_response",
        },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as AskResponsePayload;
    const readOnlyCheck = validateReadOnlyQuery(parsed.sql ?? "");
    const extractedSql = extractAndCleanSql(parsed.sql ?? "");
    console.log("[/api/ask] Extracted SQL:", extractedSql);

    if (parsed.error && parsed.error.trim().length > 0) {
      return NextResponse.json(
        {
          error: parsed.error.trim(),
          errorType: "security_blocked",
          attemptedSql: parsed.sql ?? "",
        },
        { status: 400 }
      );
    }

    if (!readOnlyCheck.valid) {
      return NextResponse.json(
        {
          error: readOnlyCheck.reason,
          errorType: "security_blocked",
          attemptedSql: parsed.sql ?? "",
        },
        { status: 400 }
      );
    }

    if (parsed.canAnswer === false) {
      return NextResponse.json(
        {
          error:
            parsed.missingReason ||
            "This dataset does not contain the columns needed to answer that question.",
          errorType: "cannot_answer",
        },
        { status: 422 }
      );
    }

    if (!extractedSql || !isSafeReadOnlySql(extractedSql)) {
      return NextResponse.json(
        {
          error:
            "AI did not return a valid read-only SELECT or WITH ... SELECT query.",
          errorType: "invalid_sql",
          attemptedSql: parsed.sql ?? "",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      sql: extractedSql,
      chartType: parsed.chartType,
      xKey: parsed.xKey ?? "",
      yKey: parsed.yKey ?? "",
      explanation: parsed.explanation ?? "",
    });
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const safeMessage = redactApiKey(rawMessage);
    console.error("/api/ask error:", safeMessage);
    const isRateLimit =
      /429|rate limit|quota|resource_exhausted/i.test(safeMessage);

    return NextResponse.json(
      {
        error: isRateLimit
          ? "Gemini API rate limit reached. Please wait a moment and try again."
          : safeMessage,
        errorType: isRateLimit ? "rate_limit" : "api_error",
      },
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
