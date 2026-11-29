export type WorkflowStatus = "ACTIVE" | "DRAFT";
export type CircuitNodeType =
  | "manual_trigger"
  | "loop"
  | "condition"
  | "http_request";
export type ExecutionStatus = "RUNNING" | "COMPLETED" | "FAILED";
export type NodeRunStatus = "SUCCESS" | "FAILED" | "SKIPPED";
export type WorkflowCapability = "Loop" | "Branch" | "HTTP";

export interface WorkflowSummary {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  version: number;
  nodeCount: number;
  capabilities: WorkflowCapability[];
  lastRunAt: string;
  lastRunId?: string;
}

export interface WorkflowNodeDefinition {
  id: string;
  type: CircuitNodeType;
  label: string;
  config: Record<string, unknown>;
  position: { x: number; y: number };
}

export interface WorkflowEdgeDefinition {
  id: string;
  source: string;
  target: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  version: number;
  nodes: WorkflowNodeDefinition[];
  edges: WorkflowEdgeDefinition[];
}

export interface ExecutionSummary {
  executionId: string;
  workflowId: string;
  workflowName: string;
  workflowVersion: number;
  status: ExecutionStatus;
  durationMs: number;
  stepsCompleted: number;
  totalSteps: number;
  startedAt: string;
}

export interface ExecutionStepDetail {
  nodeId: string;
  label: string;
  nodeType: CircuitNodeType;
  status: NodeRunStatus;
  durationMs: number;
  startedAt: string;
  finishedAt: string;
  output: unknown;
  error?: string;
}

export interface ExecutionDetail {
  executionId: string;
  workflowId: string;
  workflowName: string;
  workflowVersion: number;
  status: ExecutionStatus;
  totalDurationMs: number;
  steps: ExecutionStepDetail[];
}

export interface TriggerExecutionResponse {
  executionId: string;
  workflowId: string;
  status: ExecutionStatus;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_CIRCUIT_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000";

export class ApiClientError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.payload = payload;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw new ApiClientError(
      `API request failed (${response.status} ${response.statusText}) for ${path}`,
      response.status,
      body,
    );
  }

  return body as T;
}

export const workflowsApi = {
  list(): Promise<WorkflowSummary[]> {
    return requestJson<WorkflowSummary[]>("/api/workflows");
  },

  getDefinition(id: string): Promise<WorkflowDefinition> {
    return requestJson<WorkflowDefinition>(
      `/api/workflows/${encodeURIComponent(id)}`,
    );
  },

  saveDefinition(
    id: string,
    payload: Pick<
      WorkflowDefinition,
      "name" | "description" | "status" | "nodes" | "edges"
    >,
  ): Promise<WorkflowDefinition> {
    return requestJson<WorkflowDefinition>(
      `/api/workflows/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    );
  },

  trigger(
    id: string,
    inputPayload?: Record<string, unknown>,
  ): Promise<TriggerExecutionResponse> {
    return requestJson<TriggerExecutionResponse>(
      `/api/workflows/${encodeURIComponent(id)}/execute`,
      {
        method: "POST",
        body: JSON.stringify({ input: inputPayload ?? {} }),
      },
    );
  },
};

export const executionsApi = {
  list(): Promise<ExecutionSummary[]> {
    return requestJson<ExecutionSummary[]>("/api/executions");
  },

  getById(executionId: string): Promise<ExecutionDetail> {
    return requestJson<ExecutionDetail>(
      `/api/executions/${encodeURIComponent(executionId)}`,
    );
  },
};
