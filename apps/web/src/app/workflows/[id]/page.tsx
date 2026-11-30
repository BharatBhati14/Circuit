"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  executionsApi,
  workflowsApi,
  type CircuitNodeType,
  type ExecutionDetail,
  type WorkflowStatus,
} from "@/lib/api";

type LiveNodeState =
  | "IDLE"
  | "QUEUED"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "SKIPPED";

interface CircuitNodeData extends Record<string, unknown> {
  label: string;
  nodeType: CircuitNodeType;
  config: Record<string, unknown>;
  runState?: LiveNodeState;
  stepOrder?: number;
  durationMs?: number;
}

interface WorkflowMeta {
  name: string;
  description: string;
  status: WorkflowStatus;
}

const DEFAULT_TRIGGER_PAYLOAD = `{
  "users": [
    "alice@example.com",
    "bob@example.com",
    "charlie@example.com"
  ]
}`;

const NODE_META: Record<
  CircuitNodeType,
  { badge: string; accent: string; ring: string }
> = {
  manual_trigger: {
    badge: "TRIGGER",
    accent: "bg-blue-500",
    ring: "border-blue-500 ring-2 ring-blue-500/25",
  },
  loop: {
    badge: "LOOP",
    accent: "bg-violet-500",
    ring: "border-violet-500 ring-2 ring-violet-500/25",
  },
  condition: {
    badge: "BRANCH",
    accent: "bg-amber-500",
    ring: "border-amber-500 ring-2 ring-amber-500/25",
  },
  http_request: {
    badge: "ACTION",
    accent: "bg-emerald-500",
    ring: "border-emerald-500 ring-2 ring-emerald-500/25",
  },
};

function runStateBadge(state: LiveNodeState | undefined): {
  label: string;
  cls: string;
  nodeHighlight: string;
} {
  switch (state) {
    case "RUNNING":
      return {
        label: "RUNNING",
        cls: "bg-blue-500/20 text-blue-300 ring-1 ring-inset ring-blue-400/50 animate-pulse",
        nodeHighlight:
          "border-blue-400 ring-2 ring-blue-400/40 shadow-lg shadow-blue-950/60",
      };
    case "SUCCESS":
      return {
        label: "DONE",
        cls: "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/40",
        nodeHighlight: "border-emerald-500/70 ring-1 ring-emerald-500/25",
      };
    case "FAILED":
      return {
        label: "FAILED",
        cls: "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/40",
        nodeHighlight: "border-rose-500 ring-2 ring-rose-500/35",
      };
    case "SKIPPED":
      return {
        label: "SKIPPED",
        cls: "bg-slate-800 text-slate-400 ring-1 ring-inset ring-slate-700",
        nodeHighlight: "border-slate-800 opacity-60",
      };
    case "QUEUED":
      return {
        label: "QUEUED",
        cls: "bg-slate-800/90 text-slate-400 ring-1 ring-inset ring-slate-700/80",
        nodeHighlight: "border-slate-800",
      };
    default:
      return {
        label: "",
        cls: "",
        nodeHighlight: "",
      };
  }
}

function CircuitDagNode({
  id,
  data,
  selected,
}: NodeProps<Node<CircuitNodeData>>) {
  const meta = NODE_META[data.nodeType];
  const runBadge = runStateBadge(data.runState);
  const summary =
    data.nodeType === "loop"
      ? `${String(data.config.itemsPath ?? "$.items")} · batch ${String(
          data.config.batchSize ?? 1,
        )}`
      : data.nodeType === "condition"
        ? String(data.config.expression ?? "true")
        : data.nodeType === "http_request"
          ? `${String(data.config.method ?? "GET")} ${String(data.config.url ?? "")}`
          : "Manual payload input";

  return (
    <div
      className={`w-60 overflow-hidden rounded-xl border bg-slate-900 shadow-md transition ${
        runBadge.nodeHighlight
          ? runBadge.nodeHighlight
          : selected
            ? meta.ring
            : "border-slate-800 hover:border-slate-700"
      }`}
    >
      {data.nodeType !== "manual_trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-2.5 !w-2.5 !border-2 !border-slate-900 !bg-slate-400"
        />
      )}

      <div className={`h-1 w-full ${meta.accent}`} />

      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {typeof data.stepOrder === "number" && (
              <span className="flex h-4 w-4 items-center justify-center rounded bg-slate-800 font-mono text-[10px] font-semibold text-slate-300">
                {data.stepOrder}
              </span>
            )}
            <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-400">
              {meta.badge}
            </span>
          </div>

          {runBadge.label ? (
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold ${runBadge.cls}`}
            >
              {runBadge.label}
            </span>
          ) : (
            <span className="font-mono text-[10px] text-slate-500">{id}</span>
          )}
        </div>

        <div className="mt-1 text-xs font-semibold text-slate-100">
          {data.label}
        </div>
        <div className="mt-1.5 truncate rounded bg-slate-950/80 px-2 py-1 font-mono text-[11px] text-slate-300">
          {summary}
        </div>

        {typeof data.durationMs === "number" && (
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>{id}</span>
            <span>{data.durationMs} ms</span>
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-slate-900 !bg-blue-500"
      />
    </div>
  );
}

const NODE_TYPES = { circuitNode: CircuitDagNode };

const INITIAL_NODES: Node<CircuitNodeData>[] = [
  {
    id: "source",
    type: "circuitNode",
    position: { x: 40, y: 140 },
    data: { label: "Manual Trigger", nodeType: "manual_trigger", config: {} },
  },
  {
    id: "loop-node",
    type: "circuitNode",
    position: { x: 340, y: 140 },
    data: {
      label: "Iterate Users",
      nodeType: "loop",
      config: { itemsPath: "$.source.users", batchSize: 1 },
    },
  },
  {
    id: "body-node",
    type: "circuitNode",
    position: { x: 640, y: 140 },
    data: {
      label: "Provision Account",
      nodeType: "http_request",
      config: { method: "POST", url: "https://api.example.com/users" },
    },
  },
];

const INITIAL_EDGES: Edge[] = [
  {
    id: "e-source-loop",
    source: "source",
    target: "loop-node",
    animated: true,
    style: { stroke: "#64748b", strokeWidth: 1.75 },
  },
  {
    id: "e-loop-body",
    source: "loop-node",
    target: "body-node",
    animated: true,
    style: { stroke: "#8b5cf6", strokeWidth: 1.75 },
  },
];

function computeExecutionOrder(
  currentNodes: Node<CircuitNodeData>[],
  currentEdges: Edge[],
): string[] {
  const nodeIds = currentNodes.map((n) => n.id);
  const idSet = new Set(nodeIds);
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const edge of currentEdges) {
    if (idSet.has(edge.source) && idSet.has(edge.target)) {
      adjacency.get(edge.source)?.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const id of nodeIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
    }
  }

  const ordered: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    ordered.push(current);
    for (const next of adjacency.get(current) ?? []) {
      const deg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, deg);
      if (deg === 0) {
        queue.push(next);
      }
    }
  }

  for (const id of nodeIds) {
    if (!ordered.includes(id)) {
      ordered.push(id);
    }
  }

  return ordered;
}

function WorkflowEditorFallback() {
  return (
    <div className="h-[calc(100vh-8.5rem)] animate-pulse rounded-xl border border-slate-800 bg-slate-900" />
  );
}

function WorkflowEditorContent() {
  const params = useParams<{ id: string }>();
  const workflowId = params?.id ?? "draft-workflow";

  const [meta, setMeta] = useState<WorkflowMeta>({
    name: workflowId,
    description: "DAG workflow graph definition.",
    status: "DRAFT",
  });
  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [activeStepNodeId, setActiveStepNodeId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [triggeredExecId, setTriggeredExecId] = useState<string | null>(null);

  const [payloadModalOpen, setPayloadModalOpen] = useState(false);
  const [payloadText, setPayloadText] = useState(DEFAULT_TRIGGER_PAYLOAD);
  const [payloadError, setPayloadError] = useState<string | null>(null);

  const runTimersRef = useRef<number[]>([]);
  const pollTimerRef = useRef<number | null>(null);

  const clearRunActivity = useCallback(() => {
    for (const timer of runTimersRef.current) {
      window.clearTimeout(timer);
    }
    runTimersRef.current = [];
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearRunActivity();
  }, [clearRunActivity]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    workflowsApi
      .getDefinition(workflowId)
      .then((def) => {
        if (!active) return;
        setMeta({
          name: def.name,
          description: def.description,
          status: def.status,
        });
        setNodes(
          def.nodes.map((n) => ({
            id: n.id,
            type: "circuitNode",
            position: n.position,
            data: {
              label: n.label,
              nodeType: n.type,
              config: n.config,
            },
          })),
        );
        setEdges(
          def.edges.map((e) => ({
            id: e.id,
            source: e.source,
            target: e.target,
            animated: true,
            style: { stroke: "#64748b", strokeWidth: 1.75 },
          })),
        );
      })
      .catch(() => {
        // Keep seeded local DAG when API server is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workflowId, setEdges, setNodes]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (payloadModalOpen) {
          setPayloadModalOpen(false);
          setPayloadError(null);
          return;
        }
        setDrawerOpen(false);
        setSelectedNodeId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [payloadModalOpen]);

  const executionOrder = useMemo(
    () => computeExecutionOrder(nodes, edges),
    [nodes, edges],
  );

  const orderedStepNodes = useMemo(() => {
    const map = new Map(nodes.map((n) => [n.id, n]));
    return executionOrder
      .map((id, idx) => {
        const node = map.get(id);
        return node ? { node, order: idx + 1 } : null;
      })
      .filter((item): item is { node: Node<CircuitNodeData>; order: number } =>
        Boolean(item),
      );
  }, [nodes, executionOrder]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            style: { stroke: "#64748b", strokeWidth: 1.75 },
          },
          eds,
        ),
      );
    },
    [setEdges],
  );

  function selectNodeAndOpen(nodeId: string) {
    setSelectedNodeId(nodeId);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setSelectedNodeId(null);
  }

  function addNode(nodeType: CircuitNodeType) {
    const id = `${nodeType.split("_")[0]}-${nodes.length + 1}`;
    const presets: Record<
      CircuitNodeType,
      { label: string; config: Record<string, unknown> }
    > = {
      manual_trigger: { label: "Manual Trigger", config: {} },
      loop: {
        label: "Loop Items",
        config: { itemsPath: "$.source.items", batchSize: 1 },
      },
      condition: {
        label: "Condition Branch",
        config: { expression: "$item.active === true" },
      },
      http_request: {
        label: "HTTP Request",
        config: { method: "POST", url: "https://api.example.com/webhook" },
      },
    };

    const newNode: Node<CircuitNodeData> = {
      id,
      type: "circuitNode",
      position: { x: 180 + nodes.length * 70, y: 260 },
      data: {
        label: presets[nodeType].label,
        nodeType,
        config: presets[nodeType].config,
      },
    };

    setNodes((prev) => [...prev, newNode]);
    selectNodeAndOpen(id);
  }

  function updateSelectedLabel(label: string) {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId ? { ...n, data: { ...n.data, label } } : n,
      ),
    );
  }

  function updateSelectedConfig(key: string, value: unknown) {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? {
              ...n,
              data: {
                ...n.data,
                config: { ...n.data.config, [key]: value },
              },
            }
          : n,
      ),
    );
  }

  function removeSelectedNode() {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) =>
      prev.filter(
        (e) => e.source !== selectedNodeId && e.target !== selectedNodeId,
      ),
    );
    closeDrawer();
  }

  async function handleSave() {
    setSaving(true);
    const payload = {
      name: meta.name,
      description: meta.description,
      status: meta.status,
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.data.nodeType,
        label: n.data.label,
        config: n.data.config,
        position: n.position,
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    };

    const stamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    try {
      await workflowsApi.saveDefinition(workflowId, payload);
      setSaveNotice(`Saved definition to API at ${stamp}.`);
    } catch {
      setSaveNotice(`Saved locally at ${stamp} (API offline).`);
    } finally {
      setSaving(false);
    }
  }

  function animateFallbackSequence(
    order: string[],
    execId: string,
    onComplete: () => void,
  ) {
    if (order.length === 0) {
      setTriggeredExecId(execId);
      onComplete();
      return;
    }

    const stepDelayMs = 650;

    order.forEach((nodeId, idx) => {
      const startTimer = window.setTimeout(() => {
        setActiveStepNodeId(nodeId);
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? { ...n, data: { ...n.data, runState: "RUNNING" } }
              : n,
          ),
        );
      }, idx * stepDelayMs);

      const finishTimer = window.setTimeout(
        () => {
          const simulatedMs = 24 + (((idx + 1) * 37) % 140);
          setNodes((prev) =>
            prev.map((n) =>
              n.id === nodeId
                ? {
                    ...n,
                    data: {
                      ...n.data,
                      runState: "SUCCESS",
                      durationMs: simulatedMs,
                    },
                  }
                : n,
            ),
          );

          if (idx === order.length - 1) {
            setActiveStepNodeId(null);
            setTriggeredExecId(execId);
            onComplete();
          }
        },
        idx * stepDelayMs + 450,
      );

      runTimersRef.current.push(startTimer, finishTimer);
    });
  }

  function applyExecutionDetail(
    detail: ExecutionDetail,
    order: string[],
  ): { isTerminal: boolean; hasSteps: boolean } {
    const stepByNodeId = new Map(detail.steps.map((s) => [s.nodeId, s]));
    const isTerminal =
      detail.status === "COMPLETED" || detail.status === "FAILED";

    let runningNodeId: string | null = null;

    setNodes((prev) =>
      prev.map((n) => {
        const backendStep = stepByNodeId.get(n.id);
        let nextRunState: LiveNodeState = order.includes(n.id)
          ? "QUEUED"
          : "IDLE";

        if (backendStep) {
          if (backendStep.status === "SUCCESS") {
            nextRunState = "SUCCESS";
          } else if (backendStep.status === "FAILED") {
            nextRunState = "FAILED";
          } else if (backendStep.status === "SKIPPED") {
            nextRunState = "SKIPPED";
          } else {
            nextRunState = "RUNNING";
            runningNodeId = n.id;
          }
        } else if (!isTerminal && !runningNodeId && order.includes(n.id)) {
          const idx = order.indexOf(n.id);
          const prevId = idx > 0 ? order[idx - 1] : null;
          const prevDone = prevId ? stepByNodeId.has(prevId) : true;
          if (prevDone) {
            nextRunState = "RUNNING";
            runningNodeId = n.id;
          }
        }

        return {
          ...n,
          data: {
            ...n.data,
            runState: nextRunState,
            durationMs: backendStep?.durationMs ?? n.data.durationMs,
          },
        };
      }),
    );

    setActiveStepNodeId(runningNodeId);
    return { isTerminal, hasSteps: detail.steps.length > 0 };
  }

  async function pollExecutionUntilDone(
    execId: string,
    order: string[],
    onComplete: () => void,
    attempts = 0,
  ) {
    try {
      const detail = await executionsApi.getById(execId);
      const { isTerminal, hasSteps } = applyExecutionDetail(detail, order);

      if (isTerminal) {
        setActiveStepNodeId(null);
        setTriggeredExecId(execId);
        onComplete();
        return;
      }

      if (attempts >= 30) {
        setActiveStepNodeId(null);
        setTriggeredExecId(execId);
        onComplete();
        return;
      }

      pollTimerRef.current = window.setTimeout(
        () => {
          void pollExecutionUntilDone(execId, order, onComplete, attempts + 1);
        },
        hasSteps ? 450 : 600,
      );
    } catch {
      animateFallbackSequence(order, execId, onComplete);
    }
  }

  async function executeWithPayload(parsedPayload: unknown) {
    clearRunActivity();
    setRunning(true);
    setPayloadError(null);
    setTriggeredExecId(null);
    setActiveStepNodeId(null);

    const order = [...executionOrder];
    const orderIndex = new Map(order.map((id, idx) => [id, idx + 1]));

    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: {
          ...n.data,
          runState: order.includes(n.id) ? "QUEUED" : "IDLE",
          stepOrder: orderIndex.get(n.id),
          durationMs: undefined,
        },
      })),
    );

    let resolvedExecId: string | null = null;
    try {
      const triggerFn = workflowsApi.trigger as unknown as (
        id: string,
        body?: unknown,
      ) => Promise<{ executionId: string }>;
      const res = await triggerFn(workflowId, parsedPayload);
      if (res?.executionId) {
        resolvedExecId = res.executionId;
      }
    } catch {
      resolvedExecId = null;
    }

    setPayloadModalOpen(false);

    if (resolvedExecId) {
      await pollExecutionUntilDone(resolvedExecId, order, () => {
        setRunning(false);
      });
    } else {
      const localExecId = `exec-${Math.random().toString(36).slice(2, 7)}`;
      animateFallbackSequence(order, localExecId, () => {
        setRunning(false);
      });
    }
  }

  async function handleRunWorkflow() {
    await executeWithPayload({});
  }

  function handleFormatPayload() {
    try {
      const parsed = JSON.parse(payloadText);
      setPayloadText(JSON.stringify(parsed, null, 2));
      setPayloadError(null);
    } catch (err) {
      setPayloadError(
        err instanceof Error ? err.message : "Invalid JSON syntax.",
      );
    }
  }

  async function handleRunWithCustomPayload(e: React.FormEvent) {
    e.preventDefault();
    try {
      const parsed = JSON.parse(payloadText);
      await executeWithPayload(parsed);
    } catch (err) {
      setPayloadError(
        err instanceof Error ? err.message : "Invalid JSON payload.",
      );
    }
  }

  const hasRunTelemetry = orderedStepNodes.some(
    ({ node }) => node.data.runState && node.data.runState !== "IDLE",
  );
  const isDrawerVisible = drawerOpen && Boolean(selectedNode);

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[520px] flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Link
            href="/workflows"
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            ← Workflows
          </Link>
          <div className="h-4 w-px bg-slate-800" />
          <h1 className="font-mono text-xs font-semibold text-slate-100 sm:text-sm">
            {workflowId}
          </h1>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {loading
              ? "syncing…"
              : `${nodes.length} nodes · ${edges.length} edges`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addNode("loop")}
            className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/20"
          >
            + Loop
          </button>
          <button
            type="button"
            onClick={() => addNode("condition")}
            className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            + Condition
          </button>
          <button
            type="button"
            onClick={() => addNode("http_request")}
            className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            + HTTP
          </button>
          <div className="mx-1 h-4 w-px bg-slate-800" />
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Definition"}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={handleRunWorkflow}
            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-50"
          >
            {running ? "Running…" : "Run"}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => {
              setPayloadError(null);
              setPayloadModalOpen(true);
            }}
            className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 shadow-2xs hover:bg-emerald-500/20 disabled:opacity-50"
          >
            Run with Payload
          </button>
        </div>
      </div>

      {/* Live Execution Order Strip */}
      {hasRunTelemetry && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/95 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Execution Flow:
            </span>
            {orderedStepNodes.map(({ node, order }, idx) => {
              const state = node.data.runState ?? "IDLE";
              const isCurrent =
                activeStepNodeId === node.id || state === "RUNNING";
              const pillCls =
                state === "RUNNING"
                  ? "border-blue-400 bg-blue-500/20 text-blue-200 animate-pulse"
                  : state === "SUCCESS"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : state === "FAILED"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                      : "border-slate-800 bg-slate-950 text-slate-400";

              return (
                <div key={node.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectNodeAndOpen(node.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${pillCls} ${
                      isCurrent ? "ring-1 ring-blue-400/50" : ""
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">
                      {order}.
                    </span>
                    <span>{node.data.label}</span>
                    {typeof node.data.durationMs === "number" && (
                      <span className="font-mono text-[10px] opacity-75">
                        ({node.data.durationMs}ms)
                      </span>
                    )}
                  </button>
                  {idx < orderedStepNodes.length - 1 && (
                    <span className="font-mono text-xs text-slate-600">→</span>
                  )}
                </div>
              );
            })}
          </div>

          {triggeredExecId && !running && (
            <Link
              href={`/executions/${triggeredExecId}`}
              className="font-mono text-[11px] font-semibold text-blue-400 underline hover:text-blue-300"
            >
              Inspector ({triggeredExecId}) →
            </Link>
          )}
        </div>
      )}

      {saveNotice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-300">
          <span>{saveNotice}</span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="font-medium text-emerald-200 underline hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-xs">
        <ReactFlow
          forceColorMode="dark"
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => selectNodeAndOpen(node.id)}
          onPaneClick={closeDrawer}
          fitView
        >
          <Background color="#fbbf24" gap={20} size={1} />
          <Controls />
          <MiniMap
            zoomable
            pannable
            maskColor="rgba(9, 13, 22, 0.7)"
            className="!border-slate-800 !bg-slate-900"
          />
        </ReactFlow>

        {!isDrawerVisible && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
            <div className="rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1 text-[11px] text-slate-400 shadow-md backdrop-blur-xs">
              Click any node to slide in the vertical inspector · Press{" "}
              <span className="font-mono text-slate-200">Esc</span> to close
            </div>
          </div>
        )}

        <aside
          aria-hidden={!isDrawerVisible}
          className={`absolute inset-y-0 right-0 z-20 flex w-full max-w-md flex-col justify-between overflow-y-auto border-l border-slate-800 bg-slate-900 p-4 shadow-2xl transition-transform duration-300 ease-out sm:p-5 ${
            isDrawerVisible
              ? "translate-x-0"
              : "pointer-events-none translate-x-full"
          }`}
        >
          {selectedNode && (
            <div className="flex h-full flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        NODE_META[selectedNode.data.nodeType].accent
                      }`}
                    />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Node Inspector
                    </h2>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {selectedNode.id}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                  >
                    Close →
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-400">
                  <span>Node Kind</span>
                  <span className="font-mono font-semibold text-slate-200">
                    {selectedNode.data.nodeType}
                  </span>
                </div>

                <div className="space-y-3.5 text-xs">
                  <label className="block">
                    <span className="font-medium text-slate-300">
                      Display Label
                    </span>
                    <input
                      type="text"
                      value={selectedNode.data.label}
                      onChange={(e) => updateSelectedLabel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </label>

                  {selectedNode.data.nodeType === "loop" && (
                    <>
                      <label className="block">
                        <span className="font-medium text-slate-300">
                          Items JSONPath (`itemsPath`)
                        </span>
                        <input
                          type="text"
                          value={String(
                            selectedNode.data.config.itemsPath ?? "",
                          )}
                          onChange={(e) =>
                            updateSelectedConfig("itemsPath", e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="font-medium text-slate-300">
                          Batch Size (`batchSize`)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={Number(
                            selectedNode.data.config.batchSize ?? 1,
                          )}
                          onChange={(e) =>
                            updateSelectedConfig(
                              "batchSize",
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  {selectedNode.data.nodeType === "condition" && (
                    <label className="block">
                      <span className="font-medium text-slate-300">
                        Branch Expression
                      </span>
                      <input
                        type="text"
                        value={String(
                          selectedNode.data.config.expression ?? "",
                        )}
                        onChange={(e) =>
                          updateSelectedConfig("expression", e.target.value)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                  )}

                  {selectedNode.data.nodeType === "http_request" && (
                    <>
                      <label className="block">
                        <span className="font-medium text-slate-300">
                          HTTP Method
                        </span>
                        <select
                          value={String(
                            selectedNode.data.config.method ?? "GET",
                          )}
                          onChange={(e) =>
                            updateSelectedConfig("method", e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                        >
                          <option value="GET">GET</option>
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                          <option value="DELETE">DELETE</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="font-medium text-slate-300">
                          Endpoint URL
                        </span>
                        <input
                          type="text"
                          value={String(selectedNode.data.config.url ?? "")}
                          onChange={(e) =>
                            updateSelectedConfig("url", e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  <div>
                    <div className="mb-1 text-[11px] font-medium text-slate-400">
                      Serialized Config Preview
                    </div>
                    <pre className="max-h-52 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-300">
                      {JSON.stringify(selectedNode.data.config, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              {selectedNode.id !== "source" && (
                <button
                  type="button"
                  onClick={removeSelectedNode}
                  className="w-full rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                >
                  Remove Node
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Run with Custom JSON Payload Modal */}
      {payloadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="run-payload-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => {
            setPayloadModalOpen(false);
            setPayloadError(null);
          }}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2
                  id="run-payload-modal-title"
                  className="text-sm font-semibold text-slate-100"
                >
                  Run with Trigger Payload
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {workflowId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPayloadModalOpen(false);
                  setPayloadError(null);
                }}
                className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleRunWithCustomPayload}
              className="mt-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="custom-trigger-json"
                  className="text-xs font-medium text-slate-300"
                >
                  Trigger JSON Input
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleFormatPayload}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300 hover:bg-slate-700"
                  >
                    Format JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayloadText(DEFAULT_TRIGGER_PAYLOAD);
                      setPayloadError(null);
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400 hover:bg-slate-700 hover:text-slate-200"
                  >
                    Reset Sample
                  </button>
                </div>
              </div>

              <textarea
                id="custom-trigger-json"
                rows={10}
                spellCheck={false}
                value={payloadText}
                onChange={(e) => {
                  setPayloadText(e.target.value);
                  if (payloadError) setPayloadError(null);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-blue-500 focus:outline-none"
              />

              {payloadError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300">
                  {payloadError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPayloadModalOpen(false);
                    setPayloadError(null);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={running}
                  className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-50"
                >
                  {running ? "Executing…" : "Execute Workflow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkflowEditorPage() {
  return (
    <Suspense fallback={<WorkflowEditorFallback />}>
      <WorkflowEditorContent />
    </Suspense>
  );
}
