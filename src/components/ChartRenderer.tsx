"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartType } from "@/types/analytics";

interface ChartRendererProps {
  rows: Record<string, unknown>[];
  columns: string[];
  chartType: ChartType;
  labelKey?: string;
  valueKey?: string;
}

const PALETTE = [
  "#6366f1", // indigo
  "#06b6d4", // cyan
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#14b8a6", // teal
  "#f97316", // orange
];

function isCurrencyCol(columnName?: string): boolean {
  const col = (columnName ?? "").toLowerCase();
  return (
    col.includes("revenue") ||
    col.includes("sales") ||
    col.includes("amount") ||
    col.includes("price")
  );
}

function isPercentCol(columnName?: string): boolean {
  const col = (columnName ?? "").toLowerCase();
  return (
    col.includes("pct") ||
    col.includes("percent") ||
    col.includes("discount")
  );
}

function isNumericLikeCol(columnName?: string): boolean {
  const col = (columnName ?? "").toLowerCase();
  return (
    isCurrencyCol(col) ||
    isPercentCol(col) ||
    col.includes("count") ||
    col.includes("total") ||
    col.includes("avg") ||
    col.includes("sum")
  );
}

export function formatMetricValue(val: unknown, columnName?: string): string {
  if (typeof val === "number" && Number.isNaN(val)) {
    return "0";
  }

  if (val === null || val === undefined || val === "") {
    return isNumericLikeCol(columnName) ? "0" : "N/A";
  }

  if (typeof val === "number") {
    const formatted = new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 2,
    }).format(val);

    if (isCurrencyCol(columnName)) {
      return `₹${formatted}`;
    }
    if (isPercentCol(columnName)) {
      return `${formatted}%`;
    }
    return formatted;
  }

  return String(val);
}

export function formatCompactAxisValue(
  val: unknown,
  columnName?: string
): string {
  const num = Number(val);
  if (Number.isNaN(num)) return String(val ?? "");

  const abs = Math.abs(num);
  let compact: string;
  if (abs >= 1_000_000) {
    compact = `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  } else if (abs >= 1_000) {
    compact = `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  } else {
    compact = String(Math.round(num * 100) / 100);
  }

  if (isCurrencyCol(columnName)) return `₹${compact}`;
  if (isPercentCol(columnName)) return `${compact}%`;
  return compact;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: unknown;
    color?: string;
  }>;
  label?: string;
  valueKey?: string;
}

function CustomTooltip({
  active,
  payload,
  label,
  valueKey,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3.5 py-2.5 shadow-lg backdrop-blur-sm">
      {label !== undefined && label !== "" && (
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
          {label}
        </p>
      )}
      <p className="text-xs font-mono font-semibold text-slate-900 dark:text-white flex items-center gap-2">
        {entry.color && (
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: entry.color }}
          />
        )}
        <span>{entry.name ?? valueKey}:</span>
        <span>{formatMetricValue(entry.value, valueKey ?? entry.name)}</span>
      </p>
    </div>
  );
}

export function DataTableView({
  rows,
  columns,
  labelKey,
  valueKey,
}: {
  rows: Record<string, unknown>[];
  columns: string[];
  labelKey?: string;
  valueKey?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Query returned 0 rows.
      </div>
    );
  }

  const missingAlias =
    valueKey && columns.length > 0 && !columns.includes(valueKey)
      ? valueKey
      : labelKey && columns.length > 0 && !columns.includes(labelKey)
        ? labelKey
        : null;

  return (
    <div className="space-y-2">
      {missingAlias && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300 font-mono">
          Note: Expected SQL alias &quot;{missingAlias}&quot; did not match
          returned columns ({columns.join(", ")}).
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[340px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            <tr>
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-3 py-2 font-mono font-semibold whitespace-nowrap"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {rows.slice(0, 100).map((row, rIdx) => (
              <tr
                key={rIdx}
                className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col}
                    className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-200 font-mono"
                  >
                    {formatMetricValue(row[col], col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ChartRenderer({
  rows,
  columns,
  chartType,
  labelKey,
  valueKey,
}: ChartRendererProps) {
  if (rows.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
        Query returned 0 rows.
      </div>
    );
  }

  // KPI / Metric Big-Number Card
  if ((chartType === "kpi" || chartType === "metric") && rows.length >= 1) {
    const summaryRow = rows[0];
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {columns.map((col) => {
          const fullFormatted = formatMetricValue(summaryRow[col], col);
          const compact =
            typeof summaryRow[col] === "number" &&
            Math.abs(summaryRow[col] as number) >= 1000
              ? formatCompactAxisValue(summaryRow[col], col)
              : null;
          return (
            <div
              key={col}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4"
            >
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {col.replace(/_/g, " ")}
              </p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white font-mono">
                  {fullFormatted}
                </p>
                {compact && (
                  <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                    ({compact})
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Prepare Recharts data
  const xField = labelKey || columns[0];
  const yField =
    valueKey ||
    columns.find((c) => c !== xField) ||
    columns[0];

  const chartData = rows.slice(0, 24).map((r) => ({
    ...r,
    [xField]: String(r[xField] ?? "N/A"),
    [yField]: Number.isNaN(Number(r[yField])) ? 0 : Number(r[yField] ?? 0),
  }));

  // BarChart (Recharts)
  if (chartType === "bar" && xField && yField) {
    return (
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148, 163, 184, 0.2)"
              vertical={false}
            />
            <XAxis
              dataKey={xField}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.25)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatCompactAxisValue(v, yField)}
            />
            <Tooltip content={<CustomTooltip valueKey={yField} />} />
            <Bar dataKey={yField} radius={[6, 6, 0, 0]} maxBarSize={56}>
              {chartData.map((_, idx) => (
                <Cell
                  key={`bar-${idx}`}
                  fill={PALETTE[idx % PALETTE.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // LineChart (Recharts)
  if (chartType === "line" && xField && yField) {
    return (
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148, 163, 184, 0.2)"
              vertical={false}
            />
            <XAxis
              dataKey={xField}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "rgba(148, 163, 184, 0.25)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatCompactAxisValue(v, yField)}
            />
            <Tooltip content={<CustomTooltip valueKey={yField} />} />
            <Line
              type="monotone"
              dataKey={yField}
              stroke="#6366f1"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#6366f1", strokeWidth: 2, stroke: "#fff" }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // PieChart (Recharts)
  if (chartType === "pie" && xField && yField) {
    const pieData = chartData.slice(0, 8);
    return (
      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              dataKey={yField}
              nameKey={xField}
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={94}
              paddingAngle={3}
            >
              {pieData.map((_, idx) => (
                <Cell
                  key={`pie-${idx}`}
                  fill={PALETTE[idx % PALETTE.length]}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip valueKey={yField} />} />
            <Legend
              wrapperStyle={{ fontSize: "12px" }}
              formatter={(value) => (
                <span className="text-slate-600 dark:text-slate-300">
                  {value}
                </span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <DataTableView
      rows={rows}
      columns={columns}
      labelKey={labelKey}
      valueKey={valueKey}
    />
  );
}
