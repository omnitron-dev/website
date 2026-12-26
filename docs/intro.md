---
id: "intro"
slug: "/docs/intro"
sidebar_position: 1
title: Introduction
description: Choose a tutorial, inspect a running node, follow a deployment or find a public API.
---

# Get started with Omnitron

Build a TypeScript service, connect a client or run services on your own machines.
Start with the [quickstart](./getting-started/quickstart.md) to see a client call
`signals.read()` over HTTP. Run the example on your own machine with Node.js
and npm. No account, database, Docker or daemon is required.

## Choose a starting point {#choose-a-starting-point}

| I want to… | Start here | Check the result |
| --- | --- | --- |
| Install a package | [Package registry](./getting-started/package-registry.md) | Read a specific Titan version without signing in |
| Learn by building | [Application tutorial](./tutorial/index.md) | Call a service from a React client |
| Check a running node | [CLI status](./omnitron/cli.md#check-a-running-node) | Match the owner, build and child processes |
| Investigate a single stack | [Build a read-only command](./omnitron/cli.md#inspect-one-stack) | Compare application health with infrastructure readiness |
| Follow a release | [Deployment checks](./omnitron/cli.md#trace-a-deployment) | Verify the selected release and each running generation |
| Find a package or symbol | [API index](./reference/api-index.mdx) | Compare the import path and source with your build |
| Decide where to run the system | [Privacy and ownership](./foundations/privacy.md) | Identify each data store and external connection |

## The stack {#the-stack}

[Titan](./titan/overview.md) runs your service. [Netron](./titan/netron.md) connects it to a
browser client over HTTP or WebSocket.
[Prism](./frontend/prism/index.md) provides React components.
[Lumen](./lumen/overview.md) publishes documentation.

The [Omnitron supervisor](./omnitron/overview.md) is optional. It manages
processes and infrastructure through the CLI and Console.
[Explore a node](./omnitron/architecture.md) to trace a command through the backend,
owner and guardian.

## Contracts across the wire {#contracts-across-the-wire}

Sharing a TypeScript type catches mistakes when both sides compile against the same
contract. At runtime, [validate inputs](./titan/validation/overview.md),
[authenticate callers](./titan/netron/authentication.md) and
[version services](./titan/netron/services.md) that deploy independently.

## Add capabilities deliberately {#add-capabilities-deliberately}

Pick the next task from the [developer map](./getting-started/developer-map.md).
It pairs each guide with a concrete check. For lifecycle requirements and configuration
of individual packages, use the [Titan module map](./titan/modules/module-map.mdx).

## Read implementation status before adopting a design {#read-implementation-status-before-adopting-a-design}

A **Design RFC** describes a proposal. For example, the
[authorisation design](./auth/index.md) covers more than the supervisor's
[operator roles](./omnitron/auth-rbac.md). Check [compatibility](./reference/compatibility.md)
and [release notes](./community/changelog.md) for the version you run.

## Work from source {#work-from-source}

The [platform](https://github.com/omnitron-dev/omni) and
[documentation](https://github.com/omnitron-dev/website) have separate repositories.
The [contribution guide](./community/contributing.md) explains how to verify both.
