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
      return "bg-emerald-500/10 text-emerald-400 ring-1 ring-inset ring-emerald-500/30";
    case "FAILED":
      return "bg-rose-500/10 text-rose-400 ring-1 ring-inset ring-rose-500/30";
    case "RUNNING":
      return "bg-blue-500/10 text-blue-400 ring-1 ring-inset ring-blue-500/30";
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
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            Executions
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect workflow run status, step waterfalls, and node output
            payloads.
          </p>
        </div>

        <Link
          href="/workflows"
          className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
        >
          ← Back to Workflows
        </Link>
      </div>

      <div className="grid grid-cols-3 divide-x divide-slate-800/80 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-400">Completed</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
            {completedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-400">Failed</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-400">
            {failedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-400">
            Avg. Duration
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-100">
            {avgDurationMs} ms
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 rounded-lg bg-slate-950/90 p-0.5 ring-1 ring-inset ring-slate-800">
            {(["ALL", "COMPLETED", "FAILED", "RUNNING"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === tab
                    ? "bg-slate-800 text-slate-100 shadow-2xs"
                    : "text-slate-400 hover:text-slate-200"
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
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none sm:w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
            <tbody className="divide-y divide-slate-800/70">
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
                    className="transition-colors hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-100">
                      <Link
                        href={`/executions/${item.executionId}`}
                        className="hover:text-blue-400 hover:underline"
                      >
                        {item.executionId}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-slate-100">
                        {item.workflowName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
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
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-400">
                      {item.stepsCompleted}/{item.totalSteps}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-400">
                      {item.durationMs} ms
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {item.startedAt}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/executions/${item.executionId}`}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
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
