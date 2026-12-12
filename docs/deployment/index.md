---
id: "deployment/index"
slug: "/docs/deployment"
sidebar_position: 1
title: Deployment
description: Preview a stack change, verify the release on each process and plan a return that preserves new writes.
---

# Deploy a release

For an existing Omnitron stack, identify the installed release and preview the next
one before stopping anything. For a first installation, [choose a target](#choose-your-path)
and [register the project and stack](../omnitron/projects.md).

## Inspect an existing stack {#inspect-a-stack}

In these examples, `example` is the project and `test` is the stack. Substitute
the names registered on your controller. These commands only read state.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Evidence | What it tells you | Next check |
| --- | --- | --- |
| Release catalog | Which builds are available | Open the manifest with `omnitron release show` and the release ID |
| Selected release | Which build the controller intends to run | Compare the node, manifest and actual application generations |
| Process health | Which dependencies respond now | Exercise the user-facing route through the normal gateway |

An incomplete `release status` exits with code `2`. Resolve missing evidence before
using the result in automation. The [CLI reference](../omnitron/cli.md#releases)
also covers inspection of installed archives.

## Preview the change {#preview-the-change}

Choose a [qualified release](../omnitron/releases.md#deploy-a-qualified-release).
Set `RELEASE_ID` in your shell to its exact catalog ID. A Git commit alone cannot identify
the target runtime, manifest or successful build checks.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

If the controller needs to fetch an archive, use **Fetch and verify** in Console or
`omnitron stack prepare-release` with the same project, stack and release ID.
Preparation can write to the catalog. Repeat the checks after it completes.

Review the recipient, release, infrastructure, migration history and return path.
Where a deployment review is required, use the exact action returned by the
controller. Recheck a changed selection or expired review before applying it.
See [start and stop rules](../omnitron/cli.md#stack-management).

## Follow the launch {#follow-the-launch}

Open the project's **Deployments** view in Console and select the target stack.
Keep the same activity open across retries. From a terminal, inspect the transfer
and the running applications separately.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

If the connection drops, [inspect the receiver's evidence](../omnitron/releases.md#remote-start-evidence)
before retrying. When every intended generation is running, verify the release ID,
manifest and readiness on the recipient. Then test a real request through the gateway.
A completed transfer alone only establishes delivery.

## Choose your path {#choose-your-path}

| Target | Start here |
| --- | --- |
| A Linux host or VM | [Run with systemd](./bare-metal.md) |
| A container on a single host | [Docker Compose](./docker.md) |
| A cluster using an external scheduler | [Kubernetes](./kubernetes.md) |
| A managed application platform | [PaaS](./paas.md) |

Choose one owner for each process. If the external platform supervises a service
directly, use its rollout and rollback controls for that service.

## Operational checklist {#cross-cutting-concerns}

### What you ship {#what-you-ship}

Keep the qualified archives, manifest, project declarations and static assets
together. Record the source commit, platform and runtime. [Verify the build
target](../omnitron/releases.md#match-the-execution-target) before moving the release.

### What the target provides {#what-you-provide-at-the-target}

Check the [Node.js version](../getting-started/installation.md#prerequisites),
disk space and access to each declared database, cache and object store.
Record the identities of persistent volumes before replacing any container.

### Environment variables {#environment-variables--the-canonical-set}

| Setting | Scope |
| --- | --- |
| `OMNITRON_HOME` | Instance state. Use the same directory for the service and its CLI. |
| `OMNITRON_RELEASES_DIR` | Existing absolute [release storage directory](../omnitron/releases.md#choose-build-storage) |
| Application variables | Defined by each service's configuration sources and environment prefix |

### Logs and metrics {#logs-and-metrics}

Use [node status](../omnitron/cli.md#check-a-running-node) to match role builds,
processes and observation age. Compare application logs with the failed stage
and the same generation. A healthy management endpoint alone cannot confirm
application readiness.

### Secrets {#secrets}

Keep credentials out of release sources, logs and deployment examples.
Configure the target's secret provider and verify access under the service account.

### Migrations {#migrations}

Compare [migration history](../omnitron/releases.md#inspect-migration-provenance)
against the live schema. Rehearse an interruption and a return after new writes.
A start with `--infrastructure preserve` skips setup and migrations. Use a reviewed
reconciliation plan when the release requires either.

### Backups {#backups}

Check `omnitron backup list` and `omnitron backup schedules`. Record the database,
owner, timestamp and a tested restoration destination. With no database argument,
`omnitron backup create` targets all locally provisioned stack databases.
See [backup scopes and restore checks](../omnitron/cli.md#backups).

### Availability during a release {#zero-downtime-deploys}

A worker reload and a stack deployment have different effects. Preview the stop
with `omnitron stack stop example test --dry-run` when a stop is needed.
Review all affected applications and containers. Allow time for database recovery,
cache loading and dependency probes before setting the maintenance window.

### Multi-region {#multi-region}

Start with one target. Verify its release and normal request path before changing
another region. Document how the regions share data and which copy accepts writes.

### Observability checklist {#observability-checklist}

- Compare selected and running releases for each application.
- Confirm stable process generations and restart counts across multiple probes.
- Verify dependencies and a user request through the normal ingress.

### Security checklist {#security-checklist-deploy-time}

- Confirm the recipient identity and access scope for the operation.
- Keep administrative interfaces on the intended management network.
- Check the release digest and the source of the recovery artifacts.

### Rollback {#rollback}

Choose the last qualified release that can read the **current** schema and new
records. Repeat [the preview](#preview-the-change) with that release ID and the
current recipient. If it would discard writes, use the tested compatible recovery
release or stop and review the data recovery plan.

Apply the reviewed action and repeat [launch verification](#follow-the-launch).
The legacy per-application commands refuse deployment and rollback.
[See the CLI behavior](../omnitron/cli.md#stack-deployment-and-rollback).

## Keep these guides nearby {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) covers service updates.
[Kubernetes](./kubernetes.md#topology) shows which controller owns each process.

## See also {#see-also}

- [Build and inspect a release](../omnitron/releases.md#build-and-inspect)
- [Node and fleet architecture](../omnitron/architecture.md)
- [Project and stack operations](../omnitron/projects.md)
