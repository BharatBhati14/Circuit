"use client";

import { useCallback, useMemo, useState } from "react";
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

type CircuitNodeType = "manual_trigger" | "loop" | "condition" | "http_request";

interface CircuitNodeData extends Record<string, unknown> {
  label: string;
  nodeType: CircuitNodeType;
  config: Record<string, unknown>;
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
          className="h-2.5! w-2.5! border-2! border-white! bg-slate-400!"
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
        className="h-2.5! w-2.5! border-2! border-white! bg-blue-600!"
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

export default function WorkflowEditorPage() {
  const params = useParams<{ id: string }>();
  const workflowId = params?.id ?? "draft-workflow";

  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    "loop-node",
  );
  const [savedAt, setSavedAt] = useState<string | null>(null);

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
      position: { x: 180 + nodes.length * 70, y: 290 },
      data: {
        label: presets[nodeType].label,
        nodeType,
        config: presets[nodeType].config,
      },
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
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
    setSelectedNodeId(null);
  }

  function handleSave() {
    setSavedAt(
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    );
  }

  return (
    <div className="space-y-4">
      {/* Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex items-center gap-3">
          <Link
            href="/workflows"
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Workflows
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-sm font-semibold text-slate-900">
                {workflowId}
              </h1>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                {nodes.length} nodes · {edges.length} edges
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addNode("loop")}
            className="rounded-md border border-violet-200 bg-violet-50/70 px-2.5 py-1.5 text-xs font-medium text-violet-800 hover:bg-violet-100/80"
          >
            + Loop
          </button>
          <button
            type="button"
            onClick={() => addNode("condition")}
            className="rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100/80"
          >
            + Condition
          </button>
          <button
            type="button"
            onClick={() => addNode("http_request")}
            className="rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100/80"
          >
            + HTTP
          </button>
          <div className="mx-1 h-4 w-px bg-slate-200" />
          {savedAt && (
            <span className="px-1.5 font-mono text-[11px] text-emerald-700">
              Saved {savedAt}
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700"
          >
            Save Definition
          </button>
        </div>
      </div>

      {/* Canvas + Inspector Split */}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="h-140 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
          >
            <Background color="#cbd5e1" gap={20} size={1} />
            <Controls />
            <MiniMap zoomable pannable />
          </ReactFlow>
        </div>

        <aside className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Node Inspector
              </h2>
              {selectedNode && (
                <span className="font-mono text-[11px] text-slate-400">
                  {selectedNode.id}
                </span>
              )}
            </div>

            {!selectedNode ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Click any node on the canvas to configure its contract fields.
              </div>
            ) : (
              <div className="mt-4 space-y-3.5 text-xs">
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
                        value={String(selectedNode.data.config.itemsPath ?? "")}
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
                        value={Number(selectedNode.data.config.batchSize ?? 1)}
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
                      value={String(selectedNode.data.config.expression ?? "")}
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
                        value={String(selectedNode.data.config.method ?? "GET")}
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

                <div className="pt-2">
                  <div className="mb-1 text-[11px] font-medium text-slate-500">
                    Serialized Config Preview
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
                    {JSON.stringify(selectedNode.data.config, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {selectedNode && selectedNode.id !== "source" && (
            <button
              type="button"
              onClick={removeSelectedNode}
              className="mt-4 w-full rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100/80"
            >
              Remove Node
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
