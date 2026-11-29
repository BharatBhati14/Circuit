"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type NodeRunStatus = "SUCCESS" | "FAILED" | "SKIPPED";
type ExecutionStatus = "RUNNING" | "COMPLETED" | "FAILED";

interface NodeStepRecord {
  nodeId: string;
  label: string;
  nodeType: "manual_trigger" | "loop" | "condition" | "http_request";
  status: NodeRunStatus;
  durationMs: number;
  startedAt: string;
  finishedAt: string;
  output: unknown;
  error?: string;
}

interface ExecutionDetail {
  executionId: string;
  workflowId: string;
  workflowName: string;
  workflowVersion: number;
  status: ExecutionStatus;
  totalDurationMs: number;
  steps: NodeStepRecord[];
}

const SAMPLE_EXECUTION: ExecutionDetail = {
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
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20";
    case "FAILED":
      return "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20";
    case "SKIPPED":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20";
    case "RUNNING":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20";
  }
}

function latencyBarColor(status: NodeRunStatus): string {
  switch (status) {
    case "SUCCESS":
      return "bg-blue-600";
    case "FAILED":
      return "bg-rose-600";
    case "SKIPPED":
      return "bg-slate-300";
  }
}

export default function ExecutionInspectorPage() {
  const params = useParams<{ id: string }>();
  const executionId = params?.id ?? SAMPLE_EXECUTION.executionId;

  // Replace with GET /api/executions/:id
  const execution: ExecutionDetail = {
    ...SAMPLE_EXECUTION,
    executionId,
  };

  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    execution.steps[2]?.nodeId ?? execution.steps[0]?.nodeId ?? "",
  );
  const [statusFilter, setStatusFilter] = useState<"ALL" | NodeRunStatus>(
    "ALL",
  );
  const [copied, setCopied] = useState(false);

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
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/workflows"
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              ← Workflows
            </Link>
            <h1 className="font-mono text-base font-semibold text-slate-900">
              {execution.executionId}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                execution.status,
              )}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
              {execution.status}
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Workflow:{" "}
            <Link
              href={`/workflows/${execution.workflowId}`}
              className="font-medium text-blue-600 hover:underline"
            >
              {execution.workflowName}
            </Link>{" "}
            <span className="font-mono text-slate-400">
              (v{execution.workflowVersion} · {execution.totalDurationMs} ms
              total)
            </span>
          </p>
        </div>

        <Link
          href={`/workflows/${execution.workflowId}`}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Inspect DAG
        </Link>
      </div>

      {/* Timeline + Payload Drawer */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* Step Timeline with Relative Latency Bars */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Execution &amp; Latency Waterfall
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100/80 p-0.5">
              {(["ALL", "SUCCESS", "FAILED", "SKIPPED"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    statusFilter === tab
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab === "ALL" ? "All" : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {visibleSteps.map((step, index) => {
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
                      ? "border-blue-400 bg-blue-50/40 ring-1 ring-blue-500/15"
                      : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                        {index + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {step.label}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {step.nodeId}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {step.nodeType} · {step.startedAt} → {step.finishedAt}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs tabular-nums text-slate-600">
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

                  {/* Relative Latency Bar */}
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full rounded-full transition-all ${latencyBarColor(
                          step.status,
                        )}`}
                      />
                    </div>
                    <span className="w-9 text-right font-mono text-[10px] tabular-nums text-slate-400">
                      {widthPct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Output Payload Inspector */}
        <aside className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Node Output Payload
            </h2>

            {selectedStep && (
              <button
                type="button"
                onClick={handleCopyJson}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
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
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span className="font-mono font-semibold text-slate-800">
                  {selectedStep.nodeId}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {selectedStep.durationMs} ms
                </span>
              </div>

              {selectedStep.error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 font-mono text-xs text-rose-800">
                  {selectedStep.error}
                </div>
              )}

              <pre className="max-h-105 overflow-auto rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 font-mono text-[11px] leading-relaxed text-slate-800">
                {formattedOutput}
              </pre>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
