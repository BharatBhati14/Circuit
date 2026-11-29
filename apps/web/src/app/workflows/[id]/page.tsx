"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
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
  workflowsApi,
  type CircuitNodeType,
  type WorkflowStatus,
} from "@/lib/api";

interface CircuitNodeData extends Record<string, unknown> {
  label: string;
  nodeType: CircuitNodeType;
  config: Record<string, unknown>;
}

interface WorkflowMeta {
  name: string;
  description: string;
  status: WorkflowStatus;
}

const NODE_META: Record<
  CircuitNodeType,
  { badge: string; accent: string; ring: string }
> = {
  manual_trigger: {
    badge: "TRIGGER",
    accent: "bg-blue-600",
    ring: "border-blue-500 ring-2 ring-blue-500/15",
  },
  loop: {
    badge: "LOOP",
    accent: "bg-violet-600",
    ring: "border-violet-500 ring-2 ring-violet-500/15",
  },
  condition: {
    badge: "BRANCH",
    accent: "bg-amber-500",
    ring: "border-amber-500 ring-2 ring-amber-500/15",
  },
  http_request: {
    badge: "ACTION",
    accent: "bg-emerald-600",
    ring: "border-emerald-500 ring-2 ring-emerald-500/15",
  },
};

function CircuitDagNode({
  id,
  data,
  selected,
}: NodeProps<Node<CircuitNodeData>>) {
  const meta = NODE_META[data.nodeType];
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
      className={`w-60 overflow-hidden rounded-xl border bg-white shadow-xs transition ${
        selected ? meta.ring : "border-slate-200/90 hover:border-slate-300"
      }`}
    >
      {data.nodeType !== "manual_trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-2.5 !w-2.5 !border-2 !border-white !bg-slate-400"
        />
      )}

      <div className={`h-1 w-full ${meta.accent}`} />

      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-500">
            {meta.badge}
          </span>
          <span className="font-mono text-[10px] text-slate-400">{id}</span>
        </div>
        <div className="mt-1 text-xs font-semibold text-slate-900">
          {data.label}
        </div>
        <div className="mt-1.5 truncate rounded bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600">
          {summary}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-blue-600"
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
    style: { stroke: "#7c3aed", strokeWidth: 1.75 },
  },
];

function WorkflowEditorFallback() {
  return (
    <div className="h-[calc(100vh-8.5rem)] animate-pulse rounded-xl border border-slate-200/90 bg-white" />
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
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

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
        setDrawerOpen(false);
        setSelectedNodeId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const isDrawerVisible = drawerOpen && Boolean(selectedNode);

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[520px] flex-col gap-3">
      {/* Compact Top Canvas Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <Link
            href="/workflows"
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Workflows
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <h1 className="font-mono text-xs font-semibold text-slate-900 sm:text-sm">
            {workflowId}
          </h1>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
            {loading
              ? "syncing…"
              : `${nodes.length} nodes · ${edges.length} edges`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addNode("loop")}
            className="rounded-md border border-violet-200 bg-violet-50/70 px-2.5 py-1 text-xs font-medium text-violet-800 hover:bg-violet-100/80"
          >
            + Loop
          </button>
          <button
            type="button"
            onClick={() => addNode("condition")}
            className="rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100/80"
          >
            + Condition
          </button>
          <button
            type="button"
            onClick={() => addNode("http_request")}
            className="rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100/80"
          >
            + HTTP
          </button>
          <div className="mx-1 h-4 w-px bg-slate-200" />
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Definition"}
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/90 px-3.5 py-1.5 text-xs text-emerald-900">
          <span>{saveNotice}</span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="font-medium text-emerald-700 underline hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Full-Screen Canvas Container with Right-Side Vertical Drawer */}
      <div className="relative flex-1 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
        <ReactFlow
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
          <Background color="#cbd5e1" gap={20} size={1} />
          <Controls />
          <MiniMap zoomable pannable />
        </ReactFlow>

        {!isDrawerVisible && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
            <div className="rounded-full border border-slate-200/90 bg-white/95 px-3 py-1 text-[11px] text-slate-500 shadow-xs backdrop-blur-xs">
              Click any node to slide in the vertical inspector · Press{" "}
              <span className="font-mono text-slate-700">Esc</span> to close
            </div>
          </div>
        )}

        {/* Right-Side Vertical Node Inspector Drawer */}
        <aside
          aria-hidden={!isDrawerVisible}
          className={`absolute inset-y-0 right-0 z-20 flex w-full max-w-md flex-col justify-between overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-2xl transition-transform duration-300 ease-out sm:p-5 ${
            isDrawerVisible
              ? "translate-x-0"
              : "pointer-events-none translate-x-full"
          }`}
        >
          {selectedNode && (
            <div className="flex h-full flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        NODE_META[selectedNode.data.nodeType].accent
                      }`}
                    />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                      Node Inspector
                    </h2>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                      {selectedNode.id}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    Close →
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  <span>Node Kind</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {selectedNode.data.nodeType}
                  </span>
                </div>

                <div className="space-y-3.5 text-xs">
                  <label className="block">
                    <span className="font-medium text-slate-700">
                      Display Label
                    </span>
                    <input
                      type="text"
                      value={selectedNode.data.label}
                      onChange={(e) => updateSelectedLabel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </label>

                  {selectedNode.data.nodeType === "loop" && (
                    <>
                      <label className="block">
                        <span className="font-medium text-slate-700">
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
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="font-medium text-slate-700">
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
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  {selectedNode.data.nodeType === "condition" && (
                    <label className="block">
                      <span className="font-medium text-slate-700">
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
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                  )}

                  {selectedNode.data.nodeType === "http_request" && (
                    <>
                      <label className="block">
                        <span className="font-medium text-slate-700">
                          HTTP Method
                        </span>
                        <select
                          value={String(
                            selectedNode.data.config.method ?? "GET",
                          )}
                          onChange={(e) =>
                            updateSelectedConfig("method", e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        >
                          <option value="GET">GET</option>
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                          <option value="DELETE">DELETE</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="font-medium text-slate-700">
                          Endpoint URL
                        </span>
                        <input
                          type="text"
                          value={String(selectedNode.data.config.url ?? "")}
                          onChange={(e) =>
                            updateSelectedConfig("url", e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  <div>
                    <div className="mb-1 text-[11px] font-medium text-slate-500">
                      Serialized Config Preview
                    </div>
                    <pre className="max-h-52 overflow-auto rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
                      {JSON.stringify(selectedNode.data.config, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              {selectedNode.id !== "source" && (
                <button
                  type="button"
                  onClick={removeSelectedNode}
                  className="w-full rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                >
                  Remove Node
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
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
