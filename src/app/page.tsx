"use client";

import React, { useEffect, useState } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Workspace } from "@/components/Workspace";
import { getSampleDataset } from "@/lib/sampleData";
import {
  executeAlaSqlQuery,
  registerDatasetInAlaSql,
  runAnalyticsQuery,
  sanitizeAndValidateSelectSql,
} from "@/lib/sqlEngine";
import {
  READ_ONLY_BLOCKED_REASON,
  startsWithWriteSqlCommand,
  validateReadOnlyQuery,
} from "@/lib/sqlGuard";
import type { ChartType, Dataset, QueryResult } from "@/types/analytics";

interface AskApiResponse {
  sql?: string;
  chartType?: ChartType;
  xKey?: string;
  yKey?: string;
  explanation?: string;
  error?: string;
  errorType?:
    | "api_error"
    | "rate_limit"
    | "empty_response"
    | "invalid_sql"
    | "cannot_answer"
    | "security_blocked";
  attemptedSql?: string;
}

export default function HomePage() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [results, setResults] = useState<QueryResult[]>([]);
  const [isDark, setIsDark] = useState(true);
  const [isQuerying, setIsQuerying] = useState(false);
  const [executedSql, setExecutedSql] = useState<string>("");

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [isDark]);

  const handleDatasetLoaded = (nextDataset: Dataset) => {
    setDataset(nextDataset);
    registerDatasetInAlaSql(nextDataset);

    const initialPrompt =
      nextDataset.source === "sample"
        ? "Total revenue by city"
        : "SELECT * FROM ? LIMIT 15";
    const initialResult =
      nextDataset.source === "sample"
        ? runAnalyticsQuery(initialPrompt, nextDataset)
        : executeAlaSqlQuery(initialPrompt, nextDataset, {
            prompt: "Preview first 15 rows",
            chartType: "table",
          });
    setResults([initialResult]);
  };

  const handleLoadSample = () => {
    const sample = getSampleDataset();
    handleDatasetLoaded(sample);
  };

  const handleRunQuery = async (rawInput: string) => {
    const trimmedInput = rawInput.trim();
    if (!trimmedInput || !dataset) return;

    // Pre-API Guardrail: block raw write commands (DROP, DELETE, UPDATE, INSERT, ALTER, TRUNCATE) on the client
    if (startsWithWriteSqlCommand(trimmedInput)) {
      const check = validateReadOnlyQuery(trimmedInput);
      const blockedResult: QueryResult = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: trimmedInput,
        sql: trimmedInput,
        rows: [],
        columns: [],
        chartType: "table",
        executionMs: 0,
        error: check.reason || READ_ONLY_BLOCKED_REASON,
        errorType: "security_blocked",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setResults((prev) => [blockedResult, ...prev]);
      return;
    }

    // Branch A (Direct SQL mode): only if input starts with SELECT
    if (trimmedInput.toUpperCase().startsWith("SELECT")) {
      setExecutedSql(trimmedInput);
      const directRes = executeAlaSqlQuery(trimmedInput, dataset, {
        prompt: trimmedInput,
      });
      setResults((prev) => [directRes, ...prev]);
      return;
    }

    // Branch B (Natural Language AI mode): call /api/ask
    const prompt = trimmedInput;

    setIsQuerying(true);
    setExecutedSql("");
    let attemptedSql = "";
    try {
      const exactKeys =
        dataset.rows.length > 0
          ? Object.keys(dataset.rows[0])
          : dataset.columns.map((c) => c.name);
      const typeByKey = new Map(
        dataset.columns.map((c) => [c.name, c.type] as const)
      );
      const schemaForApi = exactKeys.map((key) => ({
        name: key,
        type: typeByKey.get(key) ?? "string",
      }));

      console.log("[/api/ask] Sending exact schema keys:", exactKeys);

      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          schema: schemaForApi,
          sampleRows: dataset.rows.slice(0, 3),
        }),
      });

      const result = (await response.json()) as AskApiResponse;
      const responseSql =
        typeof result.sql === "string" ? result.sql.trim() : "";

      if (!response.ok || result.error) {
        attemptedSql =
          typeof result.attemptedSql === "string"
            ? result.attemptedSql
            : responseSql;
        setExecutedSql(attemptedSql);
        const errorResult: QueryResult = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          prompt,
          sql: attemptedSql,
          rows: [],
          columns: [],
          chartType: "table",
          executionMs: 0,
          error:
            result.error || `API request failed with status ${response.status}`,
          errorType: result.errorType ?? "api_error",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setResults((prev) => [errorResult, ...prev]);
        return;
      }

      if (!responseSql) {
        setExecutedSql("");
        const missingSqlResult: QueryResult = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          prompt,
          sql: "",
          rows: [],
          columns: [],
          chartType: "table",
          executionMs: 0,
          error:
            "No SQL returned by /api/ask (check network response/console)",
          errorType: "empty_response",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setResults((prev) => [missingSqlResult, ...prev]);
        return;
      }

      setExecutedSql(responseSql);
      attemptedSql = responseSql;

      const cleanSql = sanitizeAndValidateSelectSql(responseSql);
      setExecutedSql(cleanSql);
      attemptedSql = cleanSql;

      let execResult = executeAlaSqlQuery(cleanSql, dataset, {
        prompt,
        chartType: result.chartType,
        xKey: result.xKey,
        yKey: result.yKey,
        explanation: result.explanation,
      });

      // Auto-retry once on AlaSQL execution/syntax error
      if (execResult.error) {
        console.warn(
          "[AlaSQL] Initial query failed, auto-retrying via /api/ask:",
          execResult.error
        );
        try {
          const retryResponse = await fetch("/api/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              question: prompt,
              schema: schemaForApi,
              sampleRows: dataset.rows.slice(0, 3),
              previousError: {
                failedSql: cleanSql,
                errorMessage: execResult.error,
              },
            }),
          });
          const retryPayload = (await retryResponse.json()) as AskApiResponse;
          const retrySql =
            typeof retryPayload.sql === "string"
              ? retryPayload.sql.trim()
              : "";

          if (retryResponse.ok && !retryPayload.error && retrySql) {
            const cleanRetrySql = sanitizeAndValidateSelectSql(retrySql);
            setExecutedSql(cleanRetrySql);
            attemptedSql = cleanRetrySql;

            execResult = {
              ...executeAlaSqlQuery(cleanRetrySql, dataset, {
                prompt,
                chartType: retryPayload.chartType,
                xKey: retryPayload.xKey,
                yKey: retryPayload.yKey,
                explanation: retryPayload.explanation,
              }),
              autoRetried: true,
            };
          }
        } catch (retryErr) {
          console.warn("[AlaSQL] Auto-retry request failed:", retryErr);
        }
      }

      const shouldSummarize = !execResult.error && execResult.rows.length > 0;
      const initialCard: QueryResult = shouldSummarize
        ? { ...execResult, isSummarizing: true }
        : execResult;

      setResults((prev) => [initialCard, ...prev]);

      if (shouldSummarize) {
        void (async () => {
          try {
            const sumRes = await fetch("/api/summarize", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                question: prompt,
                rows: execResult.rows.slice(0, 20),
              }),
            });
            const sumData = (await sumRes.json()) as { bullets?: string[] };
            const bullets = Array.isArray(sumData.bullets)
              ? sumData.bullets
              : [];
            setResults((prev) =>
              prev.map((item) =>
                item.id === execResult.id
                  ? { ...item, takeaways: bullets, isSummarizing: false }
                  : item
              )
            );
          } catch {
            setResults((prev) =>
              prev.map((item) =>
                item.id === execResult.id
                  ? { ...item, isSummarizing: false }
                  : item
              )
            );
          }
        })();
      }
    } catch (err) {
      const errorResult: QueryResult = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        sql: attemptedSql,
        rows: [],
        columns: [],
        chartType: "table",
        executionMs: 0,
        error:
          err instanceof Error
            ? err.message
            : "Network error while contacting /api/ask",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setResults((prev) => [errorResult, ...prev]);
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <div
      data-executed-sql={executedSql || undefined}
      className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <Sidebar
        dataset={dataset}
        onDatasetLoaded={handleDatasetLoaded}
        onLoadSample={handleLoadSample}
      />
      <Workspace
        dataset={dataset}
        results={results}
        isDark={isDark}
        isQuerying={isQuerying}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onRunQuery={(q) => void handleRunQuery(q)}
        onClearResults={() => setResults([])}
        onLoadSample={handleLoadSample}
      />
    </div>
  );
}
