"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Hash,
  Layers,
  Sparkles,
  ToggleLeft,
  Type,
  UploadCloud,
} from "lucide-react";
import { parseCsvFile } from "@/lib/csv";
import type { ColumnType, Dataset } from "@/types/analytics";

interface SidebarProps {
  dataset: Dataset | null;
  onDatasetLoaded: (dataset: Dataset) => void;
  onLoadSample: () => void;
}

const TYPE_META: Record<
  ColumnType,
  { label: string; icon: React.ReactNode; badgeClass: string }
> = {
  number: {
    label: "number",
    icon: <Hash className="w-3 h-3" />,
    badgeClass:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  },
  string: {
    label: "string",
    icon: <Type className="w-3 h-3" />,
    badgeClass:
      "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  },
  date: {
    label: "date",
    icon: <Calendar className="w-3 h-3" />,
    badgeClass:
      "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20",
  },
  boolean: {
    label: "boolean",
    icon: <ToggleLeft className="w-3 h-3" />,
    badgeClass:
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  },
};

export function Sidebar({
  dataset,
  onDatasetLoaded,
  onLoadSample,
}: SidebarProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setUploadError("Please upload a valid .csv file.");
      return;
    }

    setUploadError(null);
    setIsParsing(true);
    try {
      const parsed = await parseCsvFile(file);
      onDatasetLoaded(parsed);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to parse CSV file."
      );
    } finally {
      setIsParsing(false);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  return (
    <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 flex flex-col lg:h-screen lg:sticky lg:top-0">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 dark:bg-indigo-500 text-white flex items-center justify-center shadow-sm shadow-indigo-500/30">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              PulseSQL
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              In-Browser Data Studio
            </p>
          </div>
        </div>
        {dataset && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            Ready
          </span>
        )}
      </div>

      {/* Data Management Controls */}
      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        {/* CSV Drag & Drop Uploader */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Data Source
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
              snake_case auto
            </span>
          </div>

          <label
            htmlFor="csv-upload-input"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            className={`group relative block rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
              isDragging
                ? "border-indigo-500 bg-indigo-500/10"
                : "border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500/70 bg-slate-50/70 dark:bg-slate-950/40"
            }`}
          >
            <input
              id="csv-upload-input"
              type="file"
              accept=".csv,text/csv,application/vnd.ms-excel"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleFile(file);
                }
                e.target.value = "";
              }}
            />
            <div className="mx-auto w-10 h-10 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              {isParsing
                ? "Parsing CSV..."
                : "Drop CSV file here or click to browse"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Auto-types numbers &amp; sanitizes headers
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-xs group-hover:border-indigo-400 dark:group-hover:border-indigo-500">
              <UploadCloud className="w-3.5 h-3.5 text-indigo-500" />
              Choose CSV File
            </span>
          </label>

          {uploadError && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Sample Dataset Loader */}
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            onLoadSample();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-sm shadow-indigo-600/20 transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Load Sample SaaS/Retail Dataset
        </button>

        {/* Compact Schema Preview Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white/70 dark:bg-slate-900/80">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                Schema Preview
              </span>
            </div>
            {dataset && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                {dataset.rowCount} rows · {dataset.columns.length} cols
              </span>
            )}
          </div>

          {!dataset ? (
            <div className="p-4 text-center">
              <FileSpreadsheet className="w-7 h-7 mx-auto text-slate-400 dark:text-slate-600 mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No dataset loaded yet. Upload a CSV or load the sample Indian
                e-commerce dataset.
              </p>
            </div>
          ) : (
            <div className="p-2.5">
              <div className="px-1.5 pb-2 mb-1.5 border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between text-[11px]">
                <span
                  className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[190px]"
                  title={dataset.name}
                >
                  {dataset.name}
                </span>
                <span className="font-mono text-slate-400 dark:text-slate-500">
                  table: dataset
                </span>
              </div>

              <ul className="space-y-1 max-h-[340px] overflow-y-auto pr-0.5">
                {dataset.columns.map((col) => {
                  const meta = TYPE_META[col.type];
                  const renamed = col.originalName !== col.name;
                  return (
                    <li
                      key={col.name}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 truncate"
                          title={
                            renamed
                              ? `Sanitized from "${col.originalName}"`
                              : col.name
                          }
                        >
                          {col.name}
                        </p>
                        {renamed && (
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                            from: {col.originalName}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                        >
                          {meta.icon}
                          {meta.label}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                            col.nullCount > 0
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                          title={`${col.nullCount} null values`}
                        >
                          {col.nullCount} null{col.nullCount === 1 ? "" : "s"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
