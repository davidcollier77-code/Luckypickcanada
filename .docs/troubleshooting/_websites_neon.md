# Neon Postgres

> Neon is a serverless backend platform for apps and agents: Lakebase Postgres for transactional data, authentication for user sign-in, a Data API for querying Postgres from the browser, S3-compatible object storage for files, long-running functions for APIs, agents, and webhooks, an AI gateway for LLMs, and realtime for syncing browser state with your database. Every service branches with your data for dev, test, and preview. Pricing: https://neon.com/pricing.md. Plans and limits: https://neon.com/docs/introduction/plans.md. Lakebase Postgres on Neon, from Databricks, includes autoscaling, instant restore, and scale-to-zero, and works with any language, framework, or ORM that supports Postgres.

**Get started.** The user needs a Neon account. If they cannot create one right now, [Claimable Neon](https://neon.com/auth.md) provisions a Postgres project without signup, and the user claims it later.

With an account, these commands install the Neon CLI, sign in, and run `neon init`, which installs the agent skills and creates or links a Neon project. Check with the user before running them:

```bash
npm i -g neon
# oauth signup - use --help for other auth options
neon login
# in the project folder init Neon
neon init
```

To add only the agent skills to this project, offer `npx neon@latest skills -y`.

Neon docs are available as markdown. Append `.md` to any doc URL or set `Accept: text/markdown`. This is the primary index. Sections with many pages show key pages and link to full sub-indexes.

## Common tasks

- [Need a Neon account and the user is not around: provision one now; they claim it later](https://neon.com/auth.md)
- [Pricing and plans](https://neon.com/pricing.md)
- [Customer case studies by use case, with results quoted from each story](https://neon.com/case-studies.md)
- [Example apps built on Neon, with live demos and source code, grouped by service](https://neon.com/examples.md)
- [Declare a whole backend in one file](https://neon.com/docs/reference/neon-ts.md)
- [Add users and authentication](https://neon.com/docs/auth/overview.md)
- [Explore the full platform: functions, object storage, AI Gateway, and more](https://neon.com/docs/get-started/backend-overview.md)
- [Build an AI software factory on Neon: architecture, coding agent examples, and a starter prompt for isolated Postgres branches](https://neon.com/software-factory.md)
- [Install the software factory template: turn GitHub issues and Sentry errors into pull requests and automate code review](https://neon.com/functions/templates/software-factory.md)
- [Choose a connection method (drivers, pooling, serverless)](https://neon.com/docs/connect/choose-connection.md)
- [Deploy on Vercel: pick an integration, or connect from the CLI](https://neon.com/docs/guides/vercel-overview.md)
- [Troubleshoot connection errors and timeouts](https://neon.com/docs/connect/connection-errors.md)
- [Neon API reference (projects, branches, databases, endpoints)](https://neon.com/docs/reference/api.md)
- [Neon CLI reference (neon commands, options, and usage)](https://neon.com/docs/cli.md)
- [Connect an agent to the Neon MCP server at https://mcp.neon.tech/mcp](https://neon.com/docs/ai/neon-mcp-server.md)
- [Search and read these docs over MCP at https://neon.com/docs/mcp (no auth)](https://neon.com/.well-known/mcp/docs-server-card.json)
- [Make a Postgres query live](https://neon.com/docs/realtime/overview.md)
- [Keep a UI in sync with Postgres](https://neon.com/docs/realtime/quickstart.md)
- [Add realtime without a second system or a sync engine](https://neon.com/docs/realtime/overview.md)
- [Replace a polling loop or refetch interval](https://neon.com/docs/realtime/examples/tanstack.md)
- [Build a fully reactive app on Postgres](https://neon.com/docs/realtime/examples/nextjs.md)
- [Send feedback to the Neon team (CLI, HTTP, or MCP)](https://neon.com/feedback.md)

## Introduction

Architecture, features, autoscaling, branching concepts, billing, and plans.

- [All 38 Introduction pages](https://neon.com/docs/introduction/llms.txt) — key pages below

- [The lakebase architecture](https://neon.com/docs/introduction/architecture-overview.md): Inside Lakebase Postgres: decoupled compute and durable storage
- [Plans and billing](https://neon.com/docs/introduction/about-billing.md): Learn about Neon's pricing plans and how to manage billing
- [Autoscaling](https://neon.com/docs/introduction/autoscaling.md): An introduction to Neon's autoscaling
- [Scale to Zero](https://neon.com/docs/introduction/scale-to-zero.md): Minimize costs by automatically scaling inactive databases to zero
- [Branching](https://neon.com/docs/introduction/branching.md): Branch your data the same way you branch your code
- [Neon Read Replicas](https://neon.com/docs/introduction/read-replicas.md): Scale your app, run ad-hoc queries, and provide read-only access without duplicating data

## Get Started

First-time setup: org/project creation, connection strings, driver installation, optional auth, and initial schema setup.

- [Build a full backend with Next.js and Neon](https://neon.com/docs/get-started/full-backend-quickstart.md): Postgres, Object Storage, and a Neon Function for AI, declared in one neon.ts
- [Built to scale](https://neon.com/docs/get-started/built-to-scale.md): Neon supports you from prototype to scale-up
- [Connecting Neon to your stack](https://neon.com/docs/get-started/connect-neon.md): Learn how to integrate Neon into your application
- [Database branching workflow primer](https://neon.com/docs/get-started/workflow-primer.md): An introduction to integrating Postgres branching into your development workflow
- [Getting ready for production](https://neon.com/docs/get-started/production-checklist.md): Guidelines to optimize price, performance, and reliability
- [How a Neon backend fits together](https://neon.com/docs/get-started/backend-overview.md): Postgres, Object Storage, Functions, the AI Gateway, Auth, and the Data API, declared in one neon.ts and branched together
- [Neon framework guides](https://neon.com/docs/get-started/frameworks.md): Find detailed instructions for connecting to Neon from various frameworks
- [Neon language guides](https://neon.com/docs/get-started/languages.md): Find detailed instructions for connecting to Neon from various languages
- [Neon ORM guides](https://neon.com/docs/get-started/orms.md): Find detailed instructions for connecting to Neon from various ORMs
- [Our DX Principles](https://neon.com/docs/get-started/dev-experience.md): Neon adapts to your workflow, not the other way around.
- [Query with Neon's SQL Editor](https://neon.com/docs/get-started/query-with-neon-sql-editor.md): Query your database from the Neon Console using the Neon SQL Editor
- [Tour the Neon Console](https://neon.com/docs/get-started/signing-up.md): Explore Neon's core Postgres database features: the SQL Editor, branching, the Tables page, and Managed Better Auth
- [Why Neon?](https://neon.com/docs/get-started/why-neon.md): The backend for apps and agents, by Databricks

## Connect

Drivers, connection strings, pooling, local dev tooling, and troubleshooting.

- [All 17 Connect pages](https://neon.com/docs/connect/llms.txt) — key pages below

- [Choosing your connection method](https://neon.com/docs/connect/choose-connection.md): Find the right driver and connection type for your deployment platform
- [Connect from any application](https://neon.com/docs/connect/connect-from-any-app.md): Learn how to connect to Neon from any application
- [Connection pooling](https://neon.com/docs/connect/connection-pooling.md): Learn how connection pooling works in Neon
- [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver.md): Connect to Neon from serverless environments over HTTP or WebSockets
- [neon.ts](https://neon.com/docs/reference/neon-ts.md): Configuration as code for your Neon project.
- [Connection errors](https://neon.com/docs/connect/connection-errors.md): Learn how to resolve connection errors

## Neon CLI

Install: `npm i -g neon`. Use this for terminal-first workflows, scripts, and CI/CD automation with `neon`.

- [All 51 Neon CLI pages](https://neon.com/docs/cli/llms.txt) — key pages below

- [Neon CLI](https://neon.com/docs/cli.md): The Neon command-line interface: every command, with options and examples
- [Neon CLI quickstart](https://neon.com/docs/cli/quickstart.md): Get set up with the Neon CLI in just a few steps
- [Neon CLI: Install and connect](https://neon.com/docs/cli/install.md): Install the Neon CLI and connect with web auth or API key
- [Neon CLI command: init](https://neon.com/docs/cli/init.md): Set up the current directory for Neon with agent tooling, a linked project, and an optional neon.ts config
- [Neon CLI command: login](https://neon.com/docs/cli/login.md): Authenticate to Neon via browser or API key and manage credentials
- [Neon CLI command: branches](https://neon.com/docs/cli/branches.md): List, create, rename, and delete branches; set default; run schema diff
- [Neon CLI command: connection-string](https://neon.com/docs/cli/connection-string.md): Get Postgres connection strings for branches and databases
- [Neon CLI command: deploy](https://neon.com/docs/cli/deploy.md): Apply a neon.ts policy to a branch

## AI & Agents

Agent Skills, MCP integrations, vector search, and tools for building AI-powered applications with Neon.

- [All 26 AI & Agents pages](https://neon.com/docs/ai/llms.txt) — key pages below

- [Neon MCP Server overview](https://neon.com/docs/ai/neon-mcp-server.md): Connect your AI assistant to Neon to manage projects, run queries, and make schema changes
- [Set up other agents and MCP clients](https://neon.com/docs/ai/connect-mcp-clients-to-neon.md): Install Neon's agent skills and the Neon MCP Server in Devin Desktop, Cline, Zed, Gemini CLI, Kiro, Kimi Code, and other agents
- [Agent Skills](https://neon.com/docs/ai/agent-skills.md): Teach your AI coding assistant how to work with Neon
- [Set up your AI agent for Neon](https://neon.com/docs/ai/agent-setup.md): Connect Neon to your coding agent or chat app
- [Lakebase Search](https://neon.com/docs/ai/lakebase-search.md): A search system built for agents, running inside your Postgres database
- [Database versioning with snapshots](https://neon.com/docs/ai/ai-database-versioning.md): How AI agents and codegen platforms implement database version control using snapshots and preview branches

## Auth

Managed authentication built on Better Auth that branches with your database.

- [All 31 Auth pages](https://neon.com/docs/auth/llms.txt) — key pages below

- [Managed Better Auth](https://neon.com/docs/auth/overview.md): Managed authentication that branches with your database
- [Use Managed Better Auth with Next.js (API methods)](https://neon.com/docs/auth/quick-start/nextjs-api-only.md): Build your own auth UI using SDK methods
- [Use Managed Better Auth with React (API methods)](https://neon.com/docs/auth/quick-start/react.md): Build your own auth UI
- [Set up OAuth](https://neon.com/docs/auth/guides/setup-oauth.md): Add Google, GitHub, Vercel, Microsoft, Apple, or Discord sign-in to your application
- [Auth production checklist](https://neon.com/docs/auth/production-checklist.md): Required configuration before launching with Managed Better Auth

## Neon Functions

Long-running serverless compute, close to your database.

- [All 23 Neon Functions pages](https://neon.com/docs/compute/llms.txt) — key pages below

- [Neon Functions](https://neon.com/docs/compute/functions/overview.md): Long-running serverless functions on your Neon branch, next to your data.
- [Get started with Neon Functions](https://neon.com/docs/compute/functions/get-started.md): Deploy your first Neon Function and call it over HTTP.
- [Deploy and manage Neon Functions](https://neon.com/docs/compute/functions/deploy.md): CLI and API reference for deploying and managing Neon Functions.
- [Neon Functions environment variables](https://neon.com/docs/compute/functions/environment-variables.md): Neon-injected variables, and how to set your own secrets and config variables.
- [Function Triggers](https://neon.com/docs/compute/functions/triggers/overview.md): Let Neon invoke a function for you.
- [Neon Functions runtime limits](https://neon.com/docs/compute/functions/reference/runtime-limits.md): Hard constraints for Neon Functions.

## Object Storage

S3-compatible object storage that branches with your projects.

- [Authorize user access to files](https://neon.com/docs/storage/user-files.md): Patterns for letting signed-in users upload, view, share, and delete files in Object Storage
- [Buckets](https://neon.com/docs/storage/buckets.md): Create and manage storage buckets
- [Get started with Object Storage](https://neon.com/docs/storage/get-started.md): Upload your first file in minutes
- [Neon Object Storage](https://neon.com/docs/storage/overview.md): Branch-aware object storage in the Neon backend
- [Object storage authentication](https://neon.com/docs/storage/authentication.md): How Neon credentials map to S3 access keys
- [Object storage logs](https://neon.com/docs/storage/logs.md): View, search, and download logs for a bucket
- [Object storage troubleshooting](https://neon.com/docs/storage/troubleshooting.md): Common errors and how to fix them
- [Objects](https://neon.com/docs/storage/objects.md): Upload, download, list, and delete files
- [S3 compatibility](https://neon.com/docs/storage/s3-compatibility.md): Which S3 operations Neon Object Storage supports
- [Use rclone with Neon Object Storage](https://neon.com/docs/storage/rclone.md): Sync files, migrate buckets, rehearse changes on branches, and mount storage locally

### Uploads

- [Import files from URLs and cloud services with Uppy Companion](https://neon.com/docs/storage/uploads/uppy-remote-sources.md): Have Companion fetch remote files and stream them into your Neon bucket
- [Recover Uppy uploads after a reload or crash](https://neon.com/docs/storage/uploads/uppy-golden-retriever.md): Use Golden Retriever to resume uploads to Neon in a new tab
- [Resumable uploads](https://neon.com/docs/storage/uploads/resumable-uploads.md): Upload large files that survive pauses, network drops, and page reloads
- [Resumable uploads with Uppy and a signing endpoint](https://neon.com/docs/storage/uploads/uppy-s3-multipart.md): Upload from the browser directly to Neon, with your backend presigning each request
- [Resumable uploads with Uppy and tus](https://neon.com/docs/storage/uploads/uppy-tus.md): Run a tus server that stores uploads in Neon Object Storage
- [Resumable uploads with Uppy Companion](https://neon.com/docs/storage/uploads/uppy-companion.md): Let Uppy Companion sign S3 multipart uploads to your Neon bucket
- [Sign Uppy uploads in the browser with short-lived credentials](https://neon.com/docs/storage/uploads/uppy-browser-signing.md): Use @uppy/aws-s3 getCredentials with an expiring Neon credential

## AI Gateway

Access frontier and open-source models through a single API. Requests need prepaid AI Gateway credits ($5 minimum, any plan), which a person buys in the Neon Console.

- [All 31 AI Gateway pages](https://neon.com/docs/ai-gateway/llms.txt) — key pages below

- [Neon AI Gateway](https://neon.com/docs/ai-gateway/overview.md): One API for open-weight and foundation models from OpenAI, Google, and more. Built into your Neon project.
- [Get started with Neon AI Gateway](https://neon.com/docs/ai-gateway/get-started.md): Make your first inference request in minutes
- [Model reference](https://neon.com/docs/ai-gateway/models.md): How to call models through AI Gateway, with the endpoints, limits, and rules that apply
- [Chat completions](https://neon.com/docs/ai-gateway/chat-completions.md): The OpenAI-compatible unified endpoint
- [Use coding agents with Neon AI Gateway](https://neon.com/docs/ai-gateway/coding-agents.md): Connect Claude Code, Codex CLI, OpenCode, and other coding agents to AI Gateway with one Neon credential.

## Data API

PostgREST-style REST interface for your Neon database.

- [All 10 Data API pages](https://neon.com/docs/data-api/llms.txt) — key pages below

- [Neon Data API](https://neon.com/docs/data-api/overview.md): A fully managed REST interface for your Neon database
- [Getting started with Neon Data API](https://neon.com/docs/data-api/get-started.md): Learn how to enable and use the Neon Data API
- [Access control & security](https://neon.com/docs/data-api/access-control.md): Understand how the Data API authenticates requests and enforces database permissions.
- [SQL to PostgREST Converter](https://neon.com/docs/data-api/sql-to-rest.md): Convert SQL queries to PostgREST API calls with real-time preview

## Realtime

Realtime reactivity on standard Postgres. Live SQL API makes any SQL query live (full support for joins, aggregates, ordering, extensions, UDFs). Plus end-to-end reactive DX: live queries and optimistic mutations as type-safe client primitives, on standard Neon Postgres.

- [All 29 Realtime pages](https://neon.com/docs/realtime/llms.txt) — key pages below

- [Neon Realtime](https://neon.com/docs/realtime/overview.md): Live queries that update your app's UI the moment your data changes.
- [Quickstart](https://neon.com/docs/realtime/quickstart.md): Get started with Realtime.
- [How it works](https://neon.com/docs/realtime/how-it-works.md)
- [Next.js example](https://neon.com/docs/realtime/examples/nextjs.md): Full-stack example app using Realtime with Next.js.
- [API](https://neon.com/docs/realtime/reference/api.md): Live SQL API endpoint reference

## Branching

Instant copy-on-write database environments for dev, CI, previews, and recovery.

- [Blog posts, docs, guides, and more](https://neon.com/branching/tooling-and-automation.md): A collection of tools and resources to implement branching workflows, snapshot-based promotion, automation via APIs, and integrations with GitHub, Vercel, and agents
- [Branching with the Neon API](https://neon.com/docs/guides/branching-neon-api.md): Learn how to create and delete branches with the Neon API
- [Branching with the Neon CLI](https://neon.com/docs/guides/branching-neon-cli.md): Create, list, delete, and reset branches with the Neon CLI, and try a schema change on a branch
- [Build versioning / checkpoints for your agent](https://neon.com/branching/branching-for-agents.md): Learn how to use branching in your agents or platforms. Manage databases per user or app and build versioning with snapshots that keep code and database state in sync
- [Create one branch per PR and per developer](https://neon.com/branching/branching-workflows-for-development.md): Build branching workflows for development: create one branch per developer, shared dev branches, or per-PR databases for safe, isolated, production-like testing
- [Create one branch per preview and per test run](https://neon.com/branching/ci-preview-workflows.md): Build branching workflows for CI and previews: spin up isolated branches per preview or test run, automate cleanup, and avoid shared test databases
- [Manage production and staging as branches](https://neon.com/branching/production-staging-workflows.md): Learn how to manage production and staging with database branching. Treat the production branch as the source, derive staging from it, and anonymize data for PII-safe workflows
- [Promote from dev to prod without conflict](https://neon.com/branching/advanced-branching-workflows.md): Build a snapshot-based promotion workflow for Postgres: replace production with a known-good dev version using database branches, snapshots, and instant restores
- [The building blocks](https://neon.com/branching/foundational-concepts.md): Learn how Neon projects, branches, and hierarchies work: fast copy-on-write branching, isolated compute per branch, and instant restore with snapshots
- [Traditional database workflows are broken](https://neon.com/branching/introduction.md): The stack has evolved, databases haven’t. See why copying databases doesn’t scale and how database branching enables fast environments for modern teams
- [Use branches to restore instantly](https://neon.com/branching/recovery-workflows.md): Learn how to use branching for recovery: use database branches to go back in time, recover lost data, debug migrations, and audit historical states safely
- [Use database branches as environments](https://neon.com/branching/rethinking-the-database.md): Rethink the database developer experience: database branching replaces instance copying with fast, isolated environments built on copy-on-write storage

## Manage

Projects, branches, computes, roles, databases, and organization settings.

- [All 27 Manage pages](https://neon.com/docs/manage/llms.txt) — key pages below

- [Manage projects](https://neon.com/docs/manage/projects.md): Learn how to manage Neon projects from the Neon Console or the Neon API.
- [Manage branches](https://neon.com/docs/manage/branches.md)
- [Manage computes](https://neon.com/docs/manage/computes.md)
- [Organizations](https://neon.com/docs/manage/organizations.md): Manage your projects and collaborate with team members
- [Manage databases](https://neon.com/docs/manage/databases.md)

## Guides

Step-by-step integration guides for frameworks, ORMs, auth providers, and deployment platforms.

- [All 170 Guides pages](https://neon.com/docs/guides/llms.txt) — key pages below

- [Connect a Next.js application to Neon](https://neon.com/docs/guides/nextjs.md): Connect a Next.js app to Lakebase Postgres on Neon, query it from a Server Component, a Server Action, and a Route Handler, develop on a branch, deploy, and add the rest of your backend
- [Connect from Prisma to Neon](https://neon.com/docs/guides/prisma.md): Create a Neon project, link it with neon link, and query Lakebase Postgres through Prisma 7 with the Neon driver adapter
- [Connect from Drizzle to Neon](https://neon.com/docs/guides/drizzle.md): Create a Node.js project, link it with neon link, and query Lakebase Postgres through Drizzle ORM with node-postgres
- [Neon integration guides](https://neon.com/docs/guides/integrations.md): Find setup instructions for connecting Neon to platforms and services.
- [Integrating Neon with Vercel](https://neon.com/docs/guides/vercel-overview.md): Choose the right connection path
- [Integrating with Neon](https://neon.com/docs/guides/platform-integration-overview.md): Choose the right integration path for your platform or application
- [Row-Level Security with Neon](https://neon.com/docs/guides/row-level-security.md): How Neon features use Postgres Row-Level Security

## Import

Migration guides by source, size, and downtime tolerance. Covers pg_dump, pgcopydb, logical replication, and provider-specific guides.

- [All 24 Import pages](https://neon.com/docs/import/llms.txt) — key pages below

- [Neon data migration guides](https://neon.com/docs/import/migrate-intro.md): Learn how to migrate data to Lakebase Postgres from different database providers and sources
- [Migrate data from Postgres with pg_dump and pg_restore](https://neon.com/docs/import/migrate-from-postgres.md)
- [Postgres sample data](https://neon.com/docs/import/import-sample-data.md): Import sample data for learning, testing, and exploring Neon
- [Import data from CSV](https://neon.com/docs/import/import-from-csv.md)
- [Import Data Assistant](https://neon.com/docs/import/import-data-assistant.md): Import a database under 10 GB to Neon using our automated import tool
- [Migrate from Supabase to Lakebase Postgres](https://neon.com/docs/import/migrate-from-supabase.md): Learn how to migrate your database from Supabase to Lakebase Postgres using pg_dump and pg_restore

## Workflows

Automate branching, data anonymization, and database provisioning in CI/CD pipelines and GitHub Actions.

- [Automate branching with GitHub Actions](https://neon.com/docs/guides/branching-github-actions.md): Create and delete branches with GitHub Actions
- [Claimable database integration guide](https://neon.com/docs/workflows/claimable-database-integration.md): Manage Neon projects for users with the project database claim API
- [Data anonymization](https://neon.com/docs/workflows/data-anonymization.md): Mask sensitive data in development branches using PostgreSQL Anonymizer
- [Data anonymization API reference](https://neon.com/docs/workflows/data-anonymization-api.md): API endpoints for managing anonymized branches and masking rules
- [Data anonymization with GitHub Actions](https://neon.com/docs/workflows/data-anonymization-github-actions.md): Automate anonymized branch creation in your CI/CD pipeline

## Reference

API reference, SDKs, Terraform provider, Postgres compatibility, and platform-level tooling.

- [@neon/config-runtime](https://neon.com/docs/reference/config-runtime.md): Programmatic API for running a neon.ts policy from your own scripts and CI.
- [@neon/verify](https://neon.com/docs/reference/verify.md): Postgres test helpers for races, statement counts, migration locks, and buffers read.
- [Claimable Neon](https://neon.com/docs/reference/claimable-neon.md): CLI, claim, and HTTP reference
- [Effect bindings for the Neon SDK](https://neon.com/docs/reference/effect-sdk.md): Use the Neon Management SDK with Effect v4 — every call an Effect, every paginated list a Stream, with tagged errors and interruption.
- [Get started with the Neon API](https://neon.com/docs/reference/api/get-started.md): Create an API key and make your first authenticated request.
- [Manage Neon with Terraform](https://neon.com/docs/reference/terraform.md): Define Neon projects, branches, computes, and backend resources as code with the official Neon Terraform provider
- [Managed Better Auth and Data API SDK](https://neon.com/docs/reference/javascript-sdk.md): Reference documentation for @neon/neon-js (authentication and Data API database queries)
- [Metrics and logs reference](https://neon.com/docs/reference/metrics-logs.md): Complete reference for all metrics and log fields exported by Neon
- [Migrate from @neondatabase/api-client to @neon/sdk](https://neon.com/docs/reference/migrate-api-client-to-sdk.md): Move Platform API automation from the legacy Axios client to the official fetch-based SDK
- [Migrate from kislerdm/neon to the Neon Terraform provider](https://neon.com/docs/reference/terraform-migrate.md): Move an existing configuration from the community provider to neondatabase/neon without recreating resources
- [Neon API](https://neon.com/docs/reference/api.md): Manage Neon projects, branches, and backend services over HTTP.
- [Neon API key concepts](https://neon.com/docs/reference/api/key-concepts.md): Asynchronous operations, rate limits, and pagination.
- [Neon Management SDK](https://neon.com/docs/reference/typescript-sdk.md): The official TypeScript SDK for the Neon API. Projects, branches, Postgres, storage, functions, and auth in one typed client.
- [Neon RSS feeds](https://neon.com/docs/reference/feeds.md): Stay updated with the latest news from Neon
- [Neon SDKs](https://neon.com/docs/reference/sdk.md)
- [Postgres compatibility](https://neon.com/docs/reference/compatibility.md): Learn about Neon as a managed Postgres service
- [Python SDK (Neon API)](https://neon.com/docs/reference/python-sdk.md): Programmatically manage Neon projects, branches, databases, and other platform resources
- [Neon API endpoint index](https://neon.com/docs/reference/api/llms.txt): Index of every Neon API endpoint, grouped by resource
- [Neon API OpenAPI Spec](https://neon.com/api_spec/release/v2.json): Machine-readable OpenAPI 3.0 specification for the Neon API

## PostgreSQL

Postgres functions, data types, query optimization, indexing strategies, version upgrades, and general Postgres usage with Neon.

- [All 66 PostgreSQL pages](https://neon.com/docs/postgresql/llms.txt) — key pages below

- [Postgres query reference](https://neon.com/docs/postgresql/query-reference.md): Find examples of commonly-used Postgres queries for basic to advanced operations
- [Optimize Postgres query performance](https://neon.com/docs/postgresql/query-performance.md): Learn about strategies for optimizing Postgres query performance
- [Postgres indexes](https://neon.com/docs/postgresql/index-types.md): Optimize query performance with indexes in Postgres

## Security

Compliance certifications (SOC 2 Type 1 and Type 2, SOC 3, ISO 27001, ISO 27701, GDPR, CCPA), acceptable use policies, HIPAA, and security reporting.

- [Acceptable Use Policy](https://neon.com/docs/security/acceptable-use-policy.md)
- [AI use in Neon](https://neon.com/docs/security/ai-use-in-neon.md): How Neon integrates AI into its platform
- [Compliance](https://neon.com/docs/security/compliance.md)
- [HIPAA Compliance](https://neon.com/docs/security/hipaa.md)
- [Security checklist](https://neon.com/docs/security/security-checklist.md): Lock down your Neon account, projects, and data before you go to production
- [Security overview](https://neon.com/docs/security/security-overview.md): The controls you use to secure your Neon account, projects, and data
- [Security reporting](https://neon.com/docs/security/security-reporting.md)

## Extensions

Postgres extensions supported by Neon, with install and usage instructions.

- [All 47 Extensions pages](https://neon.com/docs/extensions/llms.txt) — key pages below

- [Postgres extensions](https://neon.com/docs/extensions/pg-extensions.md)
- [The pg_stat_statements extension](https://neon.com/docs/extensions/pg_stat_statements.md): Track planning and execution statistics for all SQL statements
- [The pgvector extension](https://neon.com/docs/extensions/pgvector.md): Enable Postgres as a vector store with the pgvector extension
- [The pgcrypto extension](https://neon.com/docs/extensions/pgcrypto.md): Secure your data with cryptographic functions in Postgres

## Community

Contributor guides, component architecture, and documentation standards.

- [All 10 Community pages](https://neon.com/docs/community/llms.txt) — key pages below

- [Docs contribution guide](https://neon.com/docs/community/contribution-guide.md): Learn how to contribute to the Neon documentation
- [Getting Neon docs as Markdown](https://neon.com/docs/community/llms-markdown-guide.md): How to get our documentation as plain Markdown for LLMs, tools, and scripts

## Concepts

- [Branch your backend](https://neon.com/docs/concepts/branch-your-backend.md): How branching works across the backend
- [Credentials & access](https://neon.com/docs/concepts/credentials-access.md): How API keys, scoped credentials, permissions, and network controls govern access to your backend
- [The Neon object model](https://neon.com/docs/concepts/the-object-model.md): How the Neon backend is structured

## Legal

- [Neon Service Level Agreement](https://neon.com/docs/legal/sla.md)

## Postgres

### Backup Restore

- [Backups](https://neon.com/docs/postgres/backup-restore/backups.md): An overview of backup strategies for Lakebase Postgres
- [History window](https://neon.com/docs/postgres/backup-restore/history-window.md): Control how long Neon keeps change history for instant restore, Time Travel, and branching from past states
- [Instant restore](https://neon.com/docs/postgres/backup-restore/branch-restore.md): Learn how to revert changes or recover lost data using Neon's instant restore with Time Travel Assist
- [Time Travel](https://neon.com/docs/postgres/backup-restore/time-travel-assist.md): Learn how to query point-in-time connections against your data's history

## Serverless

- [Neon serverless driver configuration](https://neon.com/docs/serverless/serverless-driver-configuration.md): Result formats, fetch options, connection parameters, and transaction options for the Neon serverless driver

## Additional Resources

- [Changelog](https://neon.com/docs/changelog): Latest updates and releases
- [PostgreSQL Tutorial](https://neon.com/postgresql/tutorial): Comprehensive PostgreSQL tutorial and reference
- [Use cases](https://neon.com/use-cases.md): How teams use Neon: full-stack apps built with coding agents, branching workflows, bursty workloads, large databases, and AI agent platforms
- [Community Guides](https://neon.com/guides.md): Step-by-step tutorials for frameworks and tools
- [FAQs](https://neon.com/faqs): Short answers about building on Neon: Postgres, Auth, Object Storage, Functions, AI Gateway, pricing, and comparisons
- [Programs](https://neon.com/programs.md): The Agent Plan for AI agent platforms, and the open source program
- [Glossary](https://neon.com/docs/reference/glossary.md)
- [Sitemap](https://neon.com/docs/sitemap.md): Every docs page as Markdown links, grouped by the docs navigation
- [Embedded Postgres and backends for platforms](https://neon.com/platforms.md): Give every user of your product their own Postgres database or full backend: integration paths, quotas, and usage metrics
- [Blog](https://neon.com/blog.md): Engineering, product, and community posts from the Neon team
- [Enterprise case studies](https://neon.com/faqs/does-neon-have-enterprise-customers.md): Enterprises such as Retool, Procore, and PRADA Group run Neon's database, Lakebase Postgres, on Databricks
- [neondatabase/website](https://github.com/neondatabase/website): Source for neon.com and these docs, with AGENTS.md for coding agents
- [neondatabase/agent-skills](https://github.com/neondatabase/agent-skills): Source for the Neon agent skills, with AGENTS.md for coding agents
- [neondatabase/mcp-server-neon](https://github.com/neondatabase/mcp-server-neon): Source for the Neon MCP server, with AGENTS.md for coding agents
