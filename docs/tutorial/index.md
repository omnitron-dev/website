---
id: "tutorial/index"
slug: "/docs/tutorial"
sidebar_position: 1
title: Overview
description: A 6-step tutorial — from empty folder to deployed app.
---

# Tutorial — from zero to deployed

Build on the [first HTTP call](../getting-started/quickstart.md#inside-the-call).
Each step adds one layer and includes a check before you move on. Use the
same Omnitron SDK release throughout the workspace. These examples target 0.4.41.

By the end you'll have:
- A Titan backend with auth + database.
- A React + Prism + netron-react frontend.
- Tests across unit / integration / E2E.
- A single-host Docker Compose deployment.

## The steps {#the-steps}

| Step | What you build | Time |
| ---- | -------------- | ---- |
| [1. Scaffold](./01-scaffold.md) | Empty monorepo → first Titan app saying hello | 10 min |
| [2. Service](./02-service.md) | A typed RPC service backed by a real database | 20 min |
| [3. Auth](./03-auth.md) | JWT sign-in, sessions, role-gated methods | 25 min |
| [4. Frontend](./04-frontend.md) | React + Prism + netron-react UI calling your service | 30 min |
| [5. Tests](./05-tests.md) | Unit / module / integration / E2E coverage | 25 min |
| [6. Deploy](./06-deploy.md) | Docker Compose stack to a server | 30 min |

Total: ~2.5 hours from cold start.

## Conventions {#conventions}

- Start each step at the workspace root. Create the parent directories
  for the files shown and replace any placeholders marked `<like this>`.
- Each step starts from where the previous one ended.
- The final code lives at `apps/api/` + `apps/web/` in your
  monorepo.

## Prerequisites {#prerequisites}

- [Node.js for the service and supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 with [project registry routing](../getting-started/package-registry.md#pnpm)
- Docker for local PostgreSQL and the deployment step
- The `psql` client for the SQL files in steps 2 and 3
- A code editor (VS Code recommended for TypeScript)

## What this tutorial assumes you know {#what-this-tutorial-assumes-you-know}

- TypeScript at the level of "I've shipped a real app".
- React at the level of "useState + useEffect".
- A bit of SQL.
- Git basics.

What you **don't** need:

- DI experience (we'll introduce as needed).
- RPC frameworks (Netron will explain itself).
- Decorators (TypeScript-level, picked up by example).

## When you're done {#when-youre-done}

You'll know how to:
- Define a Titan service and expose it over Netron.
- Use the DI container effectively.
- Wire authentication + RLS.
- Build a React UI with end-to-end types.
- Test at every layer.
- Ship to production.

Then deepen with the [reference docs](../intro.md) — every
module, every API, every recipe.
