---
id: "deployment/bare-metal"
slug: "/docs/deployment/bare-metal"
sidebar_position: 5
title: Linux with systemd
description: Identify the service scope, prepare supervision and verify a release on a Linux host or VM.
---

# Run Omnitron on Linux with systemd

Start with the service account and its instance directory. On an existing host,
inspect the current installation before changing units, runtime or application
selection. Keep the current role builds and application release IDs for recovery.

## Topology {#topology}

In [resident mode](../omnitron/architecture.md#component-map), systemd supervises
the owner and guardian. The guardian supervises the backend. The owner runs
application processes, which can survive a compatible backend handoff.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Check the actual mode with `omnitron status`. A standalone daemon can have a
single service. Use the role information reported by your installation.

## Prerequisites {#prerequisites}

- Check [runtime requirements](../getting-started/installation.md#prerequisites)
  for the CLI and the applications.
- Choose an account and a persistent instance directory. Use the same
  `OMNITRON_HOME` when you inspect that instance.
- Check disk space for the new runtime, retained release and recovery data.
  Confirm the service account can read the application configuration.

```bash
node --version
omnitron --version
omnitron service status
```

## Ship the build {#ship-the-build}

Build and qualify the application on a compatible target.
[Prepare the release](../omnitron/releases.md#deploy-a-qualified-release)
on the controller and verify its recipient. An application release and the
Omnitron runtime have separate identities and update procedures.

## Choose a service scope {#systemd-unit}

| Scope | Unit directory | Operational boundary |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Managed by the service account's user manager |
| `system` | `/etc/systemd/system/` | Host-level installation with administrative review |

For an existing resident installation with a selected sealed runtime, prepare
the proposed service definitions under the intended scope. This example uses
the user manager. Preparation writes a plan and leaves running processes alone.

```bash
omnitron service install --scope user --prepare
```

Check the runtime hashes, scope and instance identity. An independently selected
owner must meet the backend's requirements. For a clean Debian or Ubuntu x86-64
host, you can publish a verified Linux x64 `v24.10.0` distribution on the
controller with `pnpm exec xec publish-initial-runtime` and run
**Nodes → Install Omnitron** in Console (which creates the locked `omnitron`
account at `/var/lib/omnitron-node`, installs missing OS packages, enables
systemd linger and both `/etc/systemd/system` units, verifies all three roles,
and enrolls managed updates with no Node, npm or checkout required on the
target). Alternatively, to commission an empty Linux host manually as a
dedicated-account resident system slave, initialize only the
resident slave policy (`omnitron service initialize-system-slave --check` then
`<review>`), run `omnitron service install --scope system --prepare`, publish
the first private supervision record (`omnitron service publish-initial-system-plan
--check` then `<review>`), and have the root administrator review and install
the stopped `/etc/systemd/system` unit pair with `omnitron service
system-pair-initial review|install|observe --publication <base64url>` in a clean
environment. On an untouched initial system slave with no Docker and no
workloads, `omnitron health` reports Docker as `not-required` until Docker or a
workload is introduced; if rootless Docker already runs for the service account,
first system preparation records its verified `DOCKER_HOST` socket. See
[service preparation and system
pairs](../omnitron/cli.md#omnitron-service-installuninstallstatus) and
[Linux system delivery](../omnitron/cluster.md#linux-system-delivery) for the
dedicated Linux account and administrator steps.

## Enable and verify {#enable--start}

For the user scope above, installation uses `omnitron service install --scope user`.
Only install after reviewing the plan and completing any required shutdown.
If you provided an owner hash during preparation, supply the same hash at install.
Keep the previous plan and runtime available until acceptance.

Read back the result under the same account.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

For system scope, inspect the system manager without `--user`. Match the owner,
guardian and backend commits to the plan. Investigate any missing or stale owner
observation before changing applications.

## Database setup {#database-setup}

Identify the database and volume used by each service. Compare the live
schema with the [migration history](../omnitron/releases.md#inspect-migration-provenance).
Test recovery against an isolated copy before accepting a schema change.

## Reverse proxy {#reverse-proxy-nginx}

Route the public hostname to the intended application gateway. Keep the
management listener private. Verify a normal user request through the public
route and a separate readiness check for each dependency.

## TLS certificates {#tls-via-lets-encrypt}

Use the certificate provider configured for your ingress. Confirm the hostname,
chain and renewal path from outside the host after a proxy change.

## Updating {#updating}

| Change | Procedure |
| --- | --- |
| Application code | [Review and launch a release](./index.md#preview-the-change) |
| Backend only | Check [role identity and handoff](../omnitron/architecture.md#component-map) and verify that application generations survive |
| Owner or guardian | Review service definitions, downtime, retained data and the return plan before replacing the roles |

If management disconnects, [inspect the existing attempt](../omnitron/releases.md#remote-start-evidence)
before issuing a second change. A new owner may need to verify or reinstall
the selected application artifacts. Confirm the deployment on the recipient.

## Backups {#backups}

Check the [schedule and actual backup results](../omnitron/cli.md#backups)
on the daemon responsible for each database. Include external volumes in the
recovery plan. A release switch alone cannot restore database contents.

## Multi-server fleet {#multi-server-fleet}

For each host, run the [remote status checks](../omnitron/cli.md#check-a-running-node)
and record the current roles. Use the [Fleet workflow](../omnitron/cli.md#fleet-operations)
for runtime changes across registered nodes.

## Monitoring {#monitoring}

Compare service status with `omnitron stack status example test` for the
registered project and stack. Inspect the same time range in the application
logs and in the journal. For user services, run the following command.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Inventory the actual listeners and permitted clients on this host. Verify that
only the intended ingress is reachable publicly and that the management route
works from the controller.

## Hardening checklist {#hardening-checklist}

- Check the service identity and permissions on its state and credential files.
- Keep secrets out of application archives and logs.
- Verify that the retained runtime and previous release are still available.
- Test a recovery with the data users would have written after deployment.

## When to choose a Linux host {#when-bare-metal-beats-dockerk8s}

Choose this model when your team manages the host, storage, ingress and
recovery. If a scheduler already owns application replicas, use its lifecycle
and health controls for those workloads.

## See also {#see-also}

- [Deployment checklist](./index.md)
- [Project and stack operations](../omnitron/projects.md)
- [Backups and data recovery](../omnitron/cli.md#backups)
