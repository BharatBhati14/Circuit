"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  executionsApi,
  type ExecutionDetail,
  type ExecutionStatus,
  type NodeRunStatus,
} from "@/lib/api";

const FALLBACK_EXECUTION: ExecutionDetail = {
  executionId: "exec-loop-1",
  workflowId: "wf-user-batch-sync",
  workflowName: "User Batch Provisioning",
  workflowVersion: 4,
  status: "COMPLETED",
  totalDurationMs: 148,
  steps: [
    {
      nodeId: "source",
      label: "Manual Trigger",
      nodeType: "manual_trigger",
      status: "SUCCESS",
      durationMs: 4,
      startedAt: "16:40:01.010",
      finishedAt: "16:40:01.014",
      output: { users: ["alice", "bob", "charlie"] },
    },
    {
      nodeId: "loop-node",
      label: "Iterate Users",
      nodeType: "loop",
      status: "SUCCESS",
      durationMs: 12,
      startedAt: "16:40:01.015",
      finishedAt: "16:40:01.027",
      output: { items: ["alice", "bob", "charlie"], count: 3, batchSize: 1 },
    },
    {
      nodeId: "body-node",
      label: "Provision Account",
      nodeType: "http_request",
      status: "SUCCESS",
      durationMs: 132,
      startedAt: "16:40:01.028",
      finishedAt: "16:40:01.160",
      output: { provisioned: 3, status: 200 },
    },
  ],
};

function statusStyle(status: NodeRunStatus | ExecutionStatus): string {
  switch (status) {
    case "SUCCESS":
    case "COMPLETED":
      return "bg-emerald-500/10 text-emerald-400 ring-1 ring-inset ring-emerald-500/30";
    case "FAILED":
      return "bg-rose-500/10 text-rose-400 ring-1 ring-inset ring-rose-500/30";
    case "SKIPPED":
      return "bg-slate-800 text-slate-300 ring-1 ring-inset ring-slate-700";
    case "RUNNING":
      return "bg-blue-500/10 text-blue-400 ring-1 ring-inset ring-blue-500/30";
  }
}

function latencyBarColor(status: NodeRunStatus): string {
  switch (status) {
    case "SUCCESS":
      return "bg-blue-500";
    case "FAILED":
      return "bg-rose-500";
    case "SKIPPED":
      return "bg-slate-600";
  }
}

function ExecutionInspectorFallback() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-900 p-5" />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="h-80 animate-pulse rounded-xl border border-slate-800 bg-slate-900 p-4" />
        <div className="h-80 animate-pulse rounded-xl border border-slate-800 bg-slate-900 p-4" />
      </div>
    </div>
  );
}

function ExecutionInspectorContent() {
  const params = useParams<{ id: string }>();
  const executionId = params?.id ?? FALLBACK_EXECUTION.executionId;

  const [execution, setExecution] = useState<ExecutionDetail>({
    ...FALLBACK_EXECUTION,
    executionId,
  });
  const [loading, setLoading] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    FALLBACK_EXECUTION.steps[2]?.nodeId ??
      FALLBACK_EXECUTION.steps[0]?.nodeId ??
      "",
  );
  const [statusFilter, setStatusFilter] = useState<"ALL" | NodeRunStatus>(
    "ALL",
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setExecution((prev) => ({ ...prev, executionId }));

    executionsApi
      .getById(executionId)
      .then((data) => {
        if (!active) return;
        setExecution(data);
        if (data.steps.length > 0) {
          setSelectedNodeId((current) =>
            data.steps.some((s) => s.nodeId === current)
              ? current
              : data.steps[0].nodeId,
          );
        }
      })
      .catch(() => {
        // Keep local fallback execution detail when API server is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [executionId]);

  const maxDurationMs = useMemo(() => {
    const peak = Math.max(...execution.steps.map((s) => s.durationMs), 1);
    return Math.max(peak, execution.totalDurationMs || peak);
  }, [execution.steps, execution.totalDurationMs]);

  const visibleSteps = useMemo(
    () =>
      execution.steps.filter((step) =>
        statusFilter === "ALL" ? true : step.status === statusFilter,
      ),
    [execution.steps, statusFilter],
  );

  const selectedStep = useMemo(
    () =>
      execution.steps.find((step) => step.nodeId === selectedNodeId) ??
      execution.steps[0] ??
      null,
    [execution.steps, selectedNodeId],
  );

  const formattedOutput = useMemo(
    () => (selectedStep ? JSON.stringify(selectedStep.output, null, 2) : ""),
    [selectedStep],
  );

  async function handleCopyJson() {
    if (!formattedOutput) return;
    try {
      await navigator.clipboard.writeText(formattedOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/executions"
              className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              ← Executions
            </Link>
            <h1 className="font-mono text-base font-semibold text-slate-100">
              {execution.executionId}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                execution.status,
              )}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
              {execution.status}
            </span>
            {loading && (
              <span className="font-mono text-[11px] text-slate-500">
                syncing…
              </span>
            )}
          </div>

          <p className="text-xs text-slate-400">
            Workflow:{" "}
            <Link
              href={`/workflows/${execution.workflowId}`}
              className="font-medium text-blue-400 hover:underline"
            >
              {execution.workflowName}
            </Link>{" "}
            <span className="font-mono text-slate-500">
              (v{execution.workflowVersion} · {execution.totalDurationMs} ms
              total)
            </span>
          </p>
        </div>

        <Link
          href={`/workflows/${execution.workflowId}`}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
        >
          Inspect DAG
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Execution &amp; Latency Waterfall
            </h2>

            <div className="flex items-center gap-1 rounded-lg bg-slate-950/90 p-0.5 ring-1 ring-inset ring-slate-800">
              {(["ALL", "SUCCESS", "FAILED", "SKIPPED"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    statusFilter === tab
                      ? "bg-slate-800 text-slate-100 shadow-2xs"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab === "ALL" ? "All" : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {visibleSteps.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                No steps match the {statusFilter} filter.
              </div>
            ) : (
              visibleSteps.map((step, index) => {
                const isSelected = selectedStep?.nodeId === step.nodeId;
                const widthPct = Math.max(
                  4,
                  Math.min(
                    100,
                    Math.round((step.durationMs / maxDurationMs) * 100),
                  ),
                );

                return (
                  <button
                    key={step.nodeId}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(step.nodeId);
                      setCopied(false);
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      isSelected
                        ? "border-blue-500/70 bg-blue-500/10 ring-1 ring-blue-500/20"
                        : "border-slate-800 bg-slate-950/50 hover:border-slate-700 hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-[11px] font-semibold tabular-nums text-slate-300">
                          {index + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-100">
                              {step.label}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {step.nodeId}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {step.nodeType} · {step.startedAt} →{" "}
                            {step.finishedAt}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs tabular-nums text-slate-300">
                          {step.durationMs} ms
                        </span>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyle(
                            step.status,
                          )}`}
                        >
                          {step.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full transition-all ${latencyBarColor(
                            step.status,
                          )}`}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[10px] tabular-nums text-slate-500">
                        {widthPct}%
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <aside className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Node Output Payload
            </h2>

            {selectedStep && (
              <button
                type="button"
                onClick={handleCopyJson}
                className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
              >
                {copied ? "Copied JSON" : "Copy JSON"}
              </button>
            )}
          </div>

          {!selectedStep ? (
            <p className="py-12 text-center text-xs text-slate-500">
              Select a step to inspect its output.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                <span className="font-mono font-semibold text-slate-200">
                  {selectedStep.nodeId}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {selectedStep.durationMs} ms
                </span>
              </div>

              {selectedStep.error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
                  {selectedStep.error}
                </div>
              )}

              <pre className="max-h-[420px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                {formattedOutput}
              </pre>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function ExecutionInspectorPage() {
  return (
    <Suspense fallback={<ExecutionInspectorFallback />}>
      <ExecutionInspectorContent />
    </Suspense>
  );
}
