# Circuit

### Build. Connect. Automate.

**Circuit is a developer-first, multi-tenant workflow automation platform powered by a distributed DAG execution engine.**

![Workflow Builder](/apps/web/public/workflow-builder.png)

Design complex workflows visually, connect applications and services, automate repetitive operations, and execute tasks reliably through a scalable workflow infrastructure.

Circuit combines the flexibility of visual automation platforms with the execution reliability and architectural principles of modern distributed systems.

---

<p align="center">

**Visual Workflow Builder · DAG Execution Engine · Distributed Workers · Developer-First Integrations**

</p>

---

## Table of Contents

- [Overview](#overview)
- [Why Circuit?](#why-circuit)
- [Features](#features)
- [How It Works](#how-it-works)
- [System Architecture](#system-architecture)
- [Screenshots](#screenshots)
- [Workflow Execution Engine](#workflow-execution-engine)
- [Built-in Nodes](#built-in-nodes)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Database Setup](#database-setup)
- [Running Circuit](#running-circuit)
- [Testing](#testing)
- [API Documentation](#api-documentation)
- [Security](#security)
- [Deployment](#deployment)
- [Engineering Highlights](#engineering-highlights)
- [Contributing](#contributing)

---

## Overview

Modern businesses rely on multiple applications, APIs, and services to perform everyday operations.

Connecting these systems manually creates repetitive work, fragmented processes, and unnecessary operational overhead.

Circuit addresses this problem by providing a unified environment for designing, executing, and monitoring automated workflows.

A workflow in Circuit consists of interconnected nodes representing individual operations. These nodes form a Directed Acyclic Graph (DAG), allowing the execution engine to determine dependencies, execute independent tasks concurrently, and coordinate complex automation processes.

Whether it is synchronizing data between services, processing incoming webhooks, automating business operations, or orchestrating API integrations, Circuit provides the infrastructure to build and execute these workflows.

## Why Circuit?

Circuit is designed around three fundamental ideas:

**1. Visual simplicity**

Build complex automation workflows through an intuitive node-based interface without manually writing orchestration logic.

**2. Reliable execution**

Execute workflows through a dedicated DAG engine with dependency scheduling, concurrency management, retry policies, cancellation, and failure handling.

**3. Developer flexibility**

Extend the platform through modular node executors, custom integrations, APIs, expressions, and programmable workflow components.

---

## Features

### Visual Workflow Builder

- Interactive node-based workflow editor.
- Drag-and-drop node placement.
- Visual connection management.
- Workflow configuration panels.
- Workflow validation before execution.
- Workflow publishing and versioning.
- Execution status visualization.

### Powerful Workflow Engine

- Directed Acyclic Graph execution.
- Topological sorting using Kahn's Algorithm.
- Dependency-aware scheduling.
- Parallel execution of independent nodes.
- Configurable concurrency limits.
- Structured node execution results.
- Workflow cancellation and timeout handling.

### Multiple Trigger Mechanisms

- Manual workflow execution.
- Webhook-based triggers.
- Scheduled execution through cron expressions.
- Event-driven workflow initiation.

### Execution Reliability

- Automatic retry policies.
- Failure propagation.
- Node-level execution states.
- Workflow cancellation.
- Execution recovery.
- Idempotency safeguards.
- Persistent execution history.

### Integrations

- HTTP request execution.
- Configurable request headers and payloads.
- Authentication and credential management.
- Reusable integration architecture.
- Custom node executor support.

### Monitoring and Observability

- Workflow execution history.
- Individual node execution logs.
- Input and output inspection.
- Execution duration tracking.
- Error reporting.
- Workflow-level execution status.
- Operational metrics.

### Multi-Tenant Architecture

- Organization and workspace isolation.
- Role-based access control.
- Tenant-scoped workflow resources.
- Secure credential storage.
- Controlled access to execution data.

---

## How It Works

Circuit transforms a workflow definition into an executable dependency graph.

### Example Workflow

Consider an automation that receives a customer registration event, retrieves customer information, transforms the data, evaluates a condition, and performs an action.

```text
          Webhook Trigger
                 |
                 v
          HTTP Request
                 |
                 v
          Data Transform
                 |
                 v
             Condition
             /       \
            v         v
       Send Email   Update CRM
```

Each node represents an independent operation, while the connections define execution dependencies.

### Execution Lifecycle

1. **Trigger:** A manual request, webhook event, or scheduled event initiates the workflow.
2. **Validation:** The engine validates the workflow structure and node configurations.
3. **Planning:** The graph planner generates a valid topological execution plan.
4. **Scheduling:** The dependency scheduler identifies nodes eligible for execution.
5. **Execution:** Workers execute eligible nodes through the executor registry.
6. **Propagation:** Successful outputs become available to downstream nodes.
7. **Failure handling:** Failed operations follow configured retry and failure policies.
8. **Persistence:** Execution states, results, and logs are stored for inspection and recovery.
9. **Completion:** The workflow reaches its final execution state.

---

## System Architecture

Circuit follows a modular monorepo architecture that separates the frontend, backend, execution infrastructure, and reusable packages.

### High-Level Architecture

```text
                       CIRCUIT PLATFORM
                              |
          +-------------------+-------------------+
          |                   |                   |
      Frontend             Backend             Workers
      Next.js              Fastify           Node.js
          |                   |                   |
          |              API Gateway              |
          |                   |                   |
          |                   |                   |
          |            Workflow Service           |
          |                   |                   |
          +-------------------+-------------------+
                              |
                     Workflow Execution
                           Engine
                              |
                 +------------+------------+
                 |            |            |
             Validation   DAG Planner   Scheduler
                 |            |            |
                 +------------+------------+
                              |
                       Executor Registry
                              |
                 +------------+------------+
                 |            |            |
              HTTP       Transform      Condition
              Request    Executor       Executor
                              |
                       Execution Queue
                              |
                            Redis
                              |
                       Worker Pool
                              |
                         PostgreSQL
                              |
                    Execution Persistence
```

*This is the logical architecture of the completed platform; individual services may communicate through APIs, queues, or shared persistence interfaces.*

### Core Components

| Component | Responsibility |
|---|---|
| Web Application | Workflow creation and monitoring |
| API Application | Authentication and business logic |
| Workflow Engine | Workflow orchestration and execution |
| Graph Planner | DAG validation and execution planning |
| Dependency Scheduler | Dependency tracking and scheduling |
| Executor Registry | Node executor management |
| Worker Service | Background execution |
| PostgreSQL | Persistent application and execution data |
| Redis / BullMQ | Distributed job coordination |

---

## Screenshots

### Workflow Builder
![Workflow Builder](/apps/web/public/workflow-builder.png)

### Execution Monitoring

![Executions Monitoring](/apps/web/public/executions-monitoring.png)

### Node Configuration

![HTTP Node](/apps/web/public/http-node.png)

### Workflows

![Workflows](/apps/web/public/workflows.png)

---

## Workflow Execution Engine

The execution engine is the core of Circuit.

It is responsible for translating workflow definitions into reliable execution operations.

### DAG-Based Scheduling

Circuit represents workflows as Directed Acyclic Graphs.

A DAG consists of:

- Nodes representing operations.
- Directed edges representing dependencies.
- Execution states representing node progress.

The graph planner uses **Kahn's Algorithm** to perform topological sorting and detect cyclic dependencies.

This ensures that nodes execute only after their dependencies are satisfied.

### Parallel Execution

Independent nodes can execute concurrently.

For example:

```text
             Start
            /     \
           v       v
        Task A   Task B
           |       |
           v       v
        Task C   Task D
            \     /
             v   v
             Task E
```

Tasks A and B can run simultaneously. Tasks C and D can also run concurrently once their respective dependencies complete.

Task E waits for both branches.

### Concurrency Control

Circuit supports configurable concurrency limits to prevent excessive resource consumption.

The scheduler determines which nodes are ready, while the execution runner controls how many nodes execute simultaneously.

### Failure Propagation

Workflow execution distinguishes between:

- Successful nodes.
- Failed nodes.
- Cancelled nodes.
- Skipped nodes.
- Pending nodes.
- Running nodes.

Failures are handled according to workflow execution policies. Dependent nodes can be skipped when their prerequisites fail, while independent branches may continue.

### Cancellation

Cancellation is propagated through `AbortSignal` and `AbortController`.

The engine prevents pending nodes from starting, signals active executors to stop where supported, and records the appropriate cancellation state.

### Distributed Execution

Circuit uses a queue-backed worker architecture to separate workflow orchestration from background execution.

The distributed execution layer supports:

- Queue-based job dispatch.
- Multiple workers.
- Controlled concurrency.
- Execution coordination.
- Persistent state management.
- Recovery mechanisms.

---

## Built-in Nodes

Circuit provides a modular executor architecture that supports extensible workflow operations.

| Node | Description |
|---|---|
| Manual Trigger | Starts a workflow manually |
| Webhook Trigger | Starts a workflow from an incoming HTTP event |
| Schedule Trigger | Executes workflows on a configured schedule |
| HTTP Request | Makes external HTTP requests |
| Data Transform | Maps and transforms workflow data |
| Condition | Evaluates conditional expressions |
| Delay | Pauses execution for a configured duration |

### Custom Node Development

Circuit's executor registry provides a standardized extension point for implementing new node types.

A custom executor implements the shared `NodeExecutor` interface and defines its execution behavior.

This allows developers to extend the platform without modifying the core scheduling algorithm.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Type-safe application development |
| Node.js | Backend and worker runtime |
| pnpm | Package management |
| Turborepo | Monorepo orchestration |
| Next.js | Frontend application |
| Tailwind CSS | UI styling |
| Fastify | Backend API |
| PostgreSQL | Relational database |
| Drizzle ORM | Database access and schema management |
| Redis | Queue infrastructure |
| BullMQ | Distributed job processing |
| Zod | Runtime schema validation |
| Vitest | Unit and integration testing |
| Docker | Containerization |

---

## Project Structure

```text
circuit/
│
├── apps/
│   ├── api/
│   ├── worker/
│   └── web/
│
├── packages/
│   ├── contracts/
│   ├── engine/
│   ├── database/
│   └── config/
│
├── docker/
├── docs/
├── scripts/
│
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── docker-compose.yml
└── README.md
```

---

## Getting Started

### Prerequisites

Ensure the following tools are installed:

- Node.js 22+
- pnpm 12+
- Git
- PostgreSQL
- Redis
- Docker and Docker Compose

### 1. Clone the Repository

```bash
git clone https://github.com/BharatBhati14/Circuit.git
cd Circuit
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Create the required environment files using the provided example files.

```bash
cp .env.example .env
```

Adjust the configuration for your local environment.

### 4. Start Infrastructure

Start PostgreSQL and Redis using Docker Compose:

```bash
docker compose up -d
```

### 5. Run Database Migrations

```bash
pnpm db:migrate
```

### 6. Build the Monorepo

```bash
pnpm build
```

### 7. Start Development

```bash
pnpm dev
```

The exact commands and required environment files should match the final repository scripts.

---

## Environment Configuration

Circuit uses environment variables for application configuration and infrastructure connections.

Example configuration:

```env
NODE_ENV=development

DATABASE_URL=postgresql://postgres:password@localhost:5432/circuit

REDIS_URL=redis://localhost:6379

API_PORT=4000

WEB_URL=http://localhost:3000
```

---

## Database Setup

Circuit uses PostgreSQL for persistent application and workflow data.

The database stores information such as:

- Workflow definitions.
- Workflow versions.
- Credentials and integrations.
- Workflow executions.
- Node execution records.
- Execution logs.

Drizzle ORM provides schema management and database access.

Database migrations are used to evolve the schema safely across application versions.

---

## Running Circuit

### Development

```bash
pnpm dev
```

### Production Build

```bash
pnpm build
```

### Production Start

```bash
pnpm start
```

### Type Checking

```bash
pnpm typecheck
```

### Tests

```bash
pnpm test
```

### Formatting and Linting

```bash
pnpm lint
pnpm format
```

---

## Testing

Circuit uses automated testing to verify execution correctness and platform reliability.

### Engine Tests

Important test areas include:

- DAG planning and cycle detection.
- Workflow validation.
- Node configuration validation.
- Executor registration.
- HTTP request security.
- Data transformation.
- Conditional evaluation.
- Delay cancellation.
- Dependency scheduling.
- Parallel execution.
- Concurrency limits.
- Failure propagation.
- Retry behavior.
- Workflow cancellation.

### Integration Tests

Integration tests validate the interaction between:

- API and database.
- Workflow engine and worker.
- Redis queues and background processing.
- Workflow persistence and execution history.
- Authentication and tenant isolation.

### End-to-End Tests

End-to-end tests validate complete user workflows, from visual workflow creation to execution and result inspection.

---

## API Documentation

Circuit exposes APIs for managing workflows, executions, credentials, and integrations.

The API is organized around resource-oriented endpoints.

Example endpoint structure:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/workflows` | List workflows |
| POST | `/api/v1/workflows` | Create workflow |
| GET | `/api/v1/workflows/:id` | Retrieve workflow |
| PATCH | `/api/v1/workflows/:id` | Update workflow |
| DELETE | `/api/v1/workflows/:id` | Delete workflow |
| POST | `/api/v1/workflows/:id/publish` | Publish workflow |
| POST | `/api/v1/workflows/:id/execute` | Start workflow execution |
| GET | `/api/v1/executions/:id` | Retrieve execution details |
| POST | `/api/v1/executions/:id/cancel` | Cancel execution |
| POST | `/api/v1/webhooks/:id` | Trigger workflow through webhook |

API reference documentation is available through the project's API documentation interface.

---

## Security

Security is a core consideration throughout Circuit's architecture.

### Network Security

- HTTP and HTTPS validation.
- Public IP address validation.
- DNS resolution checks.
- SSRF protection.
- Controlled redirect handling.
- Request timeouts.


---

## Deployment

Circuit supports containerized deployment.

A typical production deployment includes:

```text
                  Reverse Proxy
                       |
             +---------+---------+
             |                   |
          Frontend             API
             |                   |
             |              PostgreSQL
             |                   |
             |                 Redis
             |                   |
             +---------------- Worker Pool
```

### Production Considerations

- Deploy API and worker services independently.
- Use managed PostgreSQL and Redis where appropriate.
- Store secrets in a secure secrets manager.
- Configure persistent database storage.
- Enable structured logging and monitoring.
- Configure health checks.
- Use HTTPS.
- Configure backup and recovery policies.
- Scale worker instances according to workload.
- Monitor queue depth, execution latency, and failure rates.

---

## Engineering Highlights

Circuit is designed as more than a visual automation interface. Its execution infrastructure focuses on several important computer science and software engineering concepts.

| Concept | Application |
|---|---|
| Graph Theory | Workflow representation using DAGs |
| Kahn's Algorithm | Topological sorting and cycle detection |
| Concurrent Programming | Parallel node execution |
| Scheduling Algorithms | Dependency-aware task scheduling |
| Distributed Systems | Queue-backed worker execution |
| Fault Tolerance | Retry and failure handling |
| Network Security | SSRF protection and DNS validation |
| Type Systems | Shared TypeScript contracts |
| Multi-Tenancy | Organization and workspace isolation |

These foundations make Circuit extensible while maintaining a clear separation between workflow definition, orchestration, and execution.

---

## Contributing

Contributions are welcome.

To contribute:

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Add or update tests.
5. Run type checking and the test suite.
6. Submit a pull request with a clear description.

Please follow the project's coding conventions and architectural guidelines.


---

## Acknowledgements

Circuit is inspired by the engineering approaches and workflow automation concepts found in modern automation and orchestration platforms, including n8n, Zapier, and Temporal.

---

<p align="center">

**Circuit**

*Build. Connect. Automate.*

</p>
