"use client";

import React, { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import {
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Hash,
  Info,
  LineChart,
  Loader2,
  Moon,
  PieChart,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Table2,
  Terminal,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { ChartRenderer, DataTableView } from "@/components/ChartRenderer";
import { getSuggestedQuestions } from "@/lib/sqlEngine";
import type { ChartType, Dataset, QueryResult } from "@/types/analytics";

interface WorkspaceProps {
  dataset: Dataset | null;
  results: QueryResult[];
  isDark: boolean;
  isQuerying: boolean;
  onToggleTheme: () => void;
  onRunQuery: (prompt: string) => void;
  onClearResults: () => void;
  onLoadSample: () => void;
}

const CHART_SWITCH_OPTIONS: {
  type: ChartType;
  label: string;
  icon: React.ReactNode;
}[] = [
  { type: "bar", label: "Bar", icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { type: "line", label: "Line", icon: <LineChart className="w-3.5 h-3.5" /> },
  { type: "pie", label: "Pie", icon: <PieChart className="w-3.5 h-3.5" /> },
  { type: "metric", label: "KPI", icon: <Hash className="w-3.5 h-3.5" /> },
];

export function Workspace({
  dataset,
  results,
  isDark,
  isQuerying,
  onToggleTheme,
  onRunQuery,
  onClearResults,
  onLoadSample,
}: WorkspaceProps) {
  const [input, setInput] = useState("");
  const [chartOverrides, setChartOverrides] = useState<
    Record<string, ChartType>
  >({});
  const [activeBottomTabs, setActiveBottomTabs] = useState<
    Record<string, "table" | "sql">
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  useEffect(() => {
    if (!isInfoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsInfoOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isInfoOpen]);

  const suggestions = useMemo(
    () => (dataset ? getSuggestedQuestions(dataset) : []),
    [dataset]
  );

  const totalNulls = useMemo(
    () =>
      dataset
        ? dataset.columns.reduce((sum, col) => sum + col.nullCount, 0)
        : 0,
    [dataset]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !dataset) return;
    onRunQuery(trimmed);
    setInput("");
  };

  const handleCopySql = async (id: string, sql: string) => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const handleDownloadCsv = (res: QueryResult) => {
    if (res.rows.length === 0) return;
    const csvContent = Papa.unparse(res.rows);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `query-results-${res.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="flex-1 min-w-0 flex flex-col min-h-screen">
      {/* Top Workspace Header */}
      <header className="sticky top-0 z-20 px-6 py-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
            Analytics Q&amp;A &amp; Visualizations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {dataset
              ? `Querying "${dataset.name}" via AlaSQL · ${dataset.rowCount} rows loaded`
              : "Upload a CSV or load the sample dataset from the sidebar to begin"}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsInfoOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">How It Works</span>
          </button>
          {results.length > 0 && (
            <button
              type="button"
              onClick={onClearResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
                Dark
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
        {!dataset ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-10 text-center max-w-xl mx-auto mt-10">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Ready to analyze your data
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              Drag and drop any CSV file in the left sidebar, or load the
              50-row Indian e-commerce dataset to start asking questions and
              generating SQL charts.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <label
                htmlFor="csv-upload-input"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-indigo-500" />
                Upload CSV File
              </label>
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Load Sample SaaS/Retail Dataset
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Dataset Summary Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Rows
                </p>
                <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {dataset.rowCount.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Columns
                </p>
                <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {dataset.columns.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Numeric Fields
                </p>
                <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {dataset.columns.filter((c) => c.type === "number").length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Nulls
                </p>
                <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {totalNulls}
                </p>
              </div>
            </section>

            {/* Q&A / SQL Input Bar */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm">
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Terminal className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder='Ask a question (e.g. "Total revenue by city") or write SQL (SELECT ... FROM dataset)'
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!input.trim() || isQuerying}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:pointer-events-none px-5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
                >
                  {isQuerying ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Ask AI
                    </>
                  )}
                </button>
              </form>

              {/* Quick Ask Chips */}
              {suggestions.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mr-1">
                    Try:
                  </span>
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isQuerying}
                      onClick={() => onRunQuery(q)}
                      className="rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:text-indigo-600 dark:hover:text-indigo-300 disabled:opacity-50 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Query Results & Charts */}
            <section className="space-y-4">
              {results.map((res) => {
                const activeChart = chartOverrides[res.id] ?? res.chartType;
                const canShowCharts = Boolean(res.labelKey && res.valueKey);
                const bottomTab = activeBottomTabs[res.id] ?? "table";

                return (
                  <article
                    key={res.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-sm"
                  >
                    {/* Card Header */}
                    <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {res.prompt}
                        </h3>
                        {res.explanation && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {res.explanation}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {res.rows.length} row
                            {res.rows.length === 1 ? "" : "s"} ·{" "}
                            {res.executionMs} ms · {res.timestamp}
                          </span>
                          {res.autoRetried && !res.error && (
                            <span className="rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 px-2 py-0.5 text-[10px]">
                              Auto-recovered
                            </span>
                          )}
                        </p>
                      </div>

                      {!res.error && res.rows.length > 0 && (
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-0.5">
                          {CHART_SWITCH_OPTIONS.map((opt) => {
                            const disabled =
                              opt.type !== "metric" && !canShowCharts;
                            const isActive =
                              activeChart === opt.type ||
                              (opt.type === "metric" && activeChart === "kpi");
                            return (
                              <button
                                key={opt.type}
                                type="button"
                                disabled={disabled}
                                onClick={() =>
                                  setChartOverrides((prev) => ({
                                    ...prev,
                                    [res.id]: opt.type,
                                  }))
                                }
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  isActive
                                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-xs"
                                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                } disabled:opacity-35 disabled:pointer-events-none cursor-pointer`}
                              >
                                {opt.icon}
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Body */}
                    <div className="p-5 space-y-5">
                      {res.error ? (
                        res.errorType === "security_blocked" ? (
                          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2 text-xs text-amber-800 dark:text-amber-200">
                            <div className="flex items-center gap-2 font-semibold">
                              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>Security Notice — Read-Only Mode</span>
                            </div>
                            <p className="leading-relaxed">{res.error}</p>
                            {res.sql && (
                              <div className="rounded-lg bg-amber-950/10 dark:bg-slate-950/70 border border-amber-500/25 p-2.5 font-mono text-[11px] overflow-x-auto">
                                <span className="text-amber-600 dark:text-amber-400 select-none">
                                  Blocked Statement:{" "}
                                </span>
                                {res.sql}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-2 text-xs text-rose-700 dark:text-rose-300">
                            <p className="font-semibold">
                              {res.errorType === "rate_limit"
                                ? "Rate Limit Reached"
                                : res.errorType === "cannot_answer"
                                  ? "Dataset Cannot Answer Question"
                                  : res.errorType === "empty_response"
                                    ? "Empty AI Response"
                                    : res.errorType === "invalid_sql"
                                      ? "Invalid SQL Returned"
                                      : "Query Execution Error"}
                              : {res.error}
                            </p>
                            {res.sql && (
                              <div className="rounded-lg bg-rose-950/10 dark:bg-slate-950/70 border border-rose-500/20 p-2.5 font-mono text-[11px] overflow-x-auto">
                                <span className="text-rose-500 dark:text-rose-400 select-none">
                                  Attempted SQL:{" "}
                                </span>
                                {res.sql}
                              </div>
                            )}
                          </div>
                        )
                      ) : (
                        <>
                          {/* Executive Takeaway */}
                          {(res.isSummarizing ||
                            (res.takeaways && res.takeaways.length > 0)) && (
                            <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 dark:bg-indigo-500/10 p-4">
                              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">
                                <Sparkles className="w-3.5 h-3.5" />
                                Executive Takeaway
                              </div>
                              {res.isSummarizing ? (
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                                  Synthesizing insights from query results...
                                </div>
                              ) : (
                                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                                  {res.takeaways?.map((bullet, bIdx) => (
                                    <li key={bIdx}>{bullet}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {/* Recharts Visualization */}
                          <ChartRenderer
                            rows={res.rows}
                            columns={res.columns}
                            chartType={activeChart}
                            labelKey={res.labelKey}
                            valueKey={res.valueKey}
                          />

                          {/* Bottom Tabs: Data Table & Executed SQL */}
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveBottomTabs((prev) => ({
                                      ...prev,
                                      [res.id]: "table",
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                    bottomTab === "table"
                                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                  }`}
                                >
                                  <Table2 className="w-3.5 h-3.5" />
                                  Data Table
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveBottomTabs((prev) => ({
                                      ...prev,
                                      [res.id]: "sql",
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                    bottomTab === "sql"
                                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                  }`}
                                >
                                  <Code2 className="w-3.5 h-3.5" />
                                  Executed SQL
                                </button>
                              </div>

                              {bottomTab === "table" && res.rows.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleDownloadCsv(res)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5 text-indigo-500" />
                                  Download CSV
                                </button>
                              )}
                            </div>

                            {bottomTab === "table" ? (
                              <DataTableView
                                rows={res.rows}
                                columns={res.columns}
                                labelKey={res.labelKey}
                                valueKey={res.valueKey}
                              />
                            ) : (
                              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Verified via In-Browser SQL Execution
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopySql(res.id, res.sql)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                  >
                                    {copiedId === res.id ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-500" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        Copy
                                      </>
                                    )}
                                  </button>
                                </div>
                                <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words overflow-x-auto">
                                  {res.sql}
                                </pre>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </div>

      {/* How It Works & Validation Modal */}
      {isInfoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-it-works-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setIsInfoOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-500" />
                <h2
                  id="how-it-works-title"
                  className="text-sm font-semibold text-slate-900 dark:text-white"
                >
                  How It Works &amp; Validation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsInfoOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-h-[75vh] overflow-y-auto">
              <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 dark:bg-indigo-500/10 p-4 space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  1. Why Separate LLM Reasoning from SQL Execution?
                </h3>
                <p>
                  LLMs are great at understanding intent, but notoriously
                  unreliable at mental arithmetic over large tables. PulseSQL
                  uses Gemini (<code className="font-mono">gemini-2.5-flash</code>)
                  only to translate your question into a structured{" "}
                  <code className="font-mono">SELECT ... FROM ?</code> query. All
                  sums, averages, groupings, and filters are computed
                  deterministically in your browser by AlaSQL—eliminating math
                  hallucinations while keeping raw CSV rows private.
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  2. Edge Cases Handled
                </h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      Dirty CSV Headers:
                    </span>{" "}
                    PapaParse auto-types numbers and skips blank lines, while
                    column names are sanitized to SQL-safe lowercase{" "}
                    <code className="font-mono">snake_case</code> and
                    deduplicated before schema inspection.
                  </li>
                  <li>
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      Null &amp; NaN Values:
                    </span>{" "}
                    The schema profiler tracks per-column null counts, and the
                    results table safely renders <code className="font-mono">0</code>{" "}
                    for missing/NaN numeric metrics and{" "}
                    <code className="font-mono">N/A</code> for missing text cells.
                  </li>
                  <li>
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      Read-Only SQL Sanitization:
                    </span>{" "}
                    Generated SQL is stripped of markdown fences and strictly
                    validated to start with <code className="font-mono">SELECT</code>{" "}
                    with zero <code className="font-mono">DROP</code>,{" "}
                    <code className="font-mono">DELETE</code>,{" "}
                    <code className="font-mono">UPDATE</code>,{" "}
                    <code className="font-mono">INSERT</code>, or{" "}
                    <code className="font-mono">ALTER</code> statements.
                  </li>
                  <li>
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      Automatic Error Recovery:
                    </span>{" "}
                    If AlaSQL throws a syntax or column error, the failed SQL
                    and exact AlaSQL error message are automatically sent back
                    to <code className="font-mono">/api/ask</code> once to
                    self-correct before surfacing an error.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
