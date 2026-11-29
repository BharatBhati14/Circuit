"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  executionsApi,
  type ExecutionStatus,
  type ExecutionSummary,
} from "@/lib/api";

const FALLBACK_EXECUTIONS: ExecutionSummary[] = [
  {
    executionId: "exec-loop-1",
    workflowId: "wf-user-batch-sync",
    workflowName: "User Batch Provisioning",
    workflowVersion: 4,
    status: "COMPLETED",
    durationMs: 148,
    stepsCompleted: 3,
    totalSteps: 3,
    startedAt: "12m ago",
  },
  {
    executionId: "exec-triage-9a2",
    workflowId: "wf-webhook-triage",
    workflowName: "Webhook Event Triage",
    workflowVersion: 2,
    status: "FAILED",
    durationMs: 64,
    stepsCompleted: 1,
    totalSteps: 3,
    startedAt: "1h ago",
  },
];

function statusBadge(status: ExecutionStatus): string {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20";
    case "FAILED":
      return "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20";
    case "RUNNING":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20";
  }
}

export default function ExecutionsPage() {
  const [executions, setExecutions] =
    useState<ExecutionSummary[]>(FALLBACK_EXECUTIONS);
  const [statusFilter, setStatusFilter] = useState<"ALL" | ExecutionStatus>(
    "ALL",
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    executionsApi
      .list()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data) && data.length > 0) {
          setExecutions(data);
        }
      })
      .catch(() => {
        // Keep local fallback executions when API server is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return executions.filter((item) => {
      const matchesStatus =
        statusFilter === "ALL" || item.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.executionId.toLowerCase().includes(q) ||
        item.workflowId.toLowerCase().includes(q) ||
        item.workflowName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [executions, statusFilter, query]);

  const completedCount = executions.filter(
    (e) => e.status === "COMPLETED",
  ).length;
  const failedCount = executions.filter((e) => e.status === "FAILED").length;
  const avgDurationMs = useMemo(() => {
    if (executions.length === 0) return 0;
    const sum = executions.reduce((acc, item) => acc + item.durationMs, 0);
    return Math.round(sum / executions.length);
  }, [executions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Executions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect workflow run status, step waterfalls, and node output
            payloads.
          </p>
        </div>

        <Link
          href="/workflows"
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          ← Back to Workflows
        </Link>
      </div>

      <div className="grid grid-cols-3 divide-x divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">Completed</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            {completedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">Failed</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-700">
            {failedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">
            Avg. Duration
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {avgDurationMs} ms
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100/80 p-0.5">
            {(["ALL", "COMPLETED", "FAILED", "RUNNING"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === tab
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "ALL" ? "All" : tab}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search execution or workflow..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Execution ID</th>
                <th className="px-4 py-2.5">Workflow</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Steps</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5">Started</th>
                <th className="px-4 py-2.5 text-right">Inspector</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {loading && filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    Loading executions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No executions match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.executionId}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900">
                      <Link
                        href={`/executions/${item.executionId}`}
                        className="hover:text-blue-600 hover:underline"
                      >
                        {item.executionId}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-slate-900">
                        {item.workflowName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {item.workflowId} · v{item.workflowVersion}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadge(
                          item.status,
                        )}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                      {item.stepsCompleted}/{item.totalSteps}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                      {item.durationMs} ms
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {item.startedAt}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/executions/${item.executionId}`}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
