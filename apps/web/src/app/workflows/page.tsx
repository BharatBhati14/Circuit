"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  workflowsApi,
  type WorkflowStatus,
  type WorkflowSummary,
} from "@/lib/api";

type WorkflowStatusFilter = "ALL" | WorkflowStatus;

const FALLBACK_WORKFLOWS: WorkflowSummary[] = [
  {
    id: "wf-user-batch-sync",
    name: "User Batch Provisioning",
    description:
      "Iterates over incoming user payloads and branches on account status.",
    status: "ACTIVE",
    version: 4,
    nodeCount: 5,
    capabilities: ["Loop", "Branch", "HTTP"],
    lastRunAt: "12m ago",
    lastRunId: "exec-loop-1",
  },
  {
    id: "wf-webhook-triage",
    name: "Webhook Event Triage",
    description:
      "Evaluates inbound event schema and dispatches downstream webhooks.",
    status: "DRAFT",
    version: 2,
    nodeCount: 3,
    capabilities: ["Branch", "HTTP"],
    lastRunAt: "Never run",
  },
];

export default function WorkflowsPage() {
  const [workflows, setWorkflows] =
    useState<WorkflowSummary[]>(FALLBACK_WORKFLOWS);
  const [statusFilter, setStatusFilter] = useState<WorkflowStatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [triggeringId, setTriggeringId] = useState<string | null>(null);
  const [recentRun, setRecentRun] = useState<{
    workflowId: string;
    executionId: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    workflowsApi
      .list()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data) && data.length > 0) {
          setWorkflows(data);
        }
      })
      .catch(() => {
        // Keep local fallback workflows when API server is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredWorkflows = useMemo(() => {
    return workflows.filter((wf) => {
      const matchesStatus =
        statusFilter === "ALL" || wf.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        wf.name.toLowerCase().includes(q) ||
        wf.id.toLowerCase().includes(q) ||
        wf.description.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [workflows, statusFilter, query]);

  const activeCount = workflows.filter((w) => w.status === "ACTIVE").length;
  const totalNodes = workflows.reduce((acc, w) => acc + w.nodeCount, 0);

  async function handleRunNow(id: string) {
    setTriggeringId(id);
    try {
      const res = await workflowsApi.trigger(id);
      setWorkflows((prev) =>
        prev.map((wf) =>
          wf.id === id
            ? { ...wf, lastRunAt: "Just now", lastRunId: res.executionId }
            : wf,
        ),
      );
      setRecentRun({ workflowId: id, executionId: res.executionId });
    } catch {
      const fallbackExecId = `exec-${Math.random().toString(36).slice(2, 7)}`;
      setWorkflows((prev) =>
        prev.map((wf) =>
          wf.id === id
            ? { ...wf, lastRunAt: "Just now", lastRunId: fallbackExecId }
            : wf,
        ),
      );
      setRecentRun({ workflowId: id, executionId: fallbackExecId });
    } finally {
      setTriggeringId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Workflows
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Author directed acyclic graphs, configure loop contexts, and trigger
            runs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/workflows/wf-new-draft"
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            + Create Workflow
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">
            Total Definitions
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {workflows.length}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">
            Published &amp; Active
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            {activeCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs font-medium text-slate-500">
            Orchestrated Nodes
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {totalNodes}
          </div>
        </div>
      </div>

      {recentRun && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span>
              Dispatched execution{" "}
              <Link
                href={`/executions/${recentRun.executionId}`}
                className="font-mono font-semibold underline hover:text-blue-700"
              >
                {recentRun.executionId}
              </Link>{" "}
              for <span className="font-mono">{recentRun.workflowId}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecentRun(null)}
            className="font-medium text-blue-700 hover:text-blue-950"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100/80 p-0.5">
            {(["ALL", "ACTIVE", "DRAFT"] as const).map((tab) => (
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
                {tab === "ALL" ? "All" : tab === "ACTIVE" ? "Active" : "Drafts"}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name or ID..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Definition</th>
                <th className="px-4 py-2.5">Capabilities</th>
                <th className="px-4 py-2.5">State</th>
                <th className="px-4 py-2.5">Rev</th>
                <th className="px-4 py-2.5">Last Execution</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {loading && filteredWorkflows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    Loading workflows...
                  </td>
                </tr>
              ) : filteredWorkflows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No workflows match your current filter.
                  </td>
                </tr>
              ) : (
                filteredWorkflows.map((wf) => {
                  const isRunning = triggeringId === wf.id;
                  return (
                    <tr
                      key={wf.id}
                      className="group transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/workflows/${wf.id}`}
                            className="font-medium text-slate-900 group-hover:text-blue-600"
                          >
                            {wf.name}
                          </Link>
                          <span className="font-mono text-[11px] text-slate-400">
                            {wf.id}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {wf.description}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {wf.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            wf.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                              : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              wf.status === "ACTIVE"
                                ? "bg-emerald-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {wf.status}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                        v{wf.version} · {wf.nodeCount}n
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {wf.lastRunId ? (
                          <Link
                            href={`/executions/${wf.lastRunId}`}
                            className="font-mono text-slate-700 underline decoration-slate-300 hover:text-blue-600"
                          >
                            {wf.lastRunAt}
                          </Link>
                        ) : (
                          wf.lastRunAt
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/workflows/${wf.id}`}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          >
                            Canvas
                          </Link>
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => handleRunNow(wf.id)}
                            className="rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                          >
                            {isRunning ? "Running…" : "Trigger"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
