---
id: "reference/compatibility"
slug: "/docs/reference/compatibility"
title: Compatibility and status
description: Runtime requirements, package boundaries, versioning, and the distinction between implemented APIs and design proposals.
---

# Compatibility and status

The [API index](./api-index.mdx) records a Git snapshot of the public exports. Check the commit shown there against the build you use. For a registry install, consult the shipped declarations and the tag for your exact package version. The [release notes](../community/changelog.md) link to the shipped features and their guides.

| Surface | Requirement or boundary |
| --- | --- |
| Titan | Node.js 22 or newer (Bun `>=1.2.0` optional), ESM |
| Lumen, `titan-lumen`, `netron-react` and `testing` | Node.js 22.12 or newer (`>=22.12.0`) |
| Omnitron CLI and daemon | Node.js 22.14+ on 22.x, 23.6+ on 23.x, or 24+ ([installation requirements](../getting-started/installation.md#prerequisites)) |
| Storage job journal (`openStorageJournal`) | POSIX host and Node.js `node:sqlite` with `enableDefensive` and `StatementSync.prototype.iterate` (tested baseline: Node.js 24.13.0) |
| Source workspace | pnpm 12.31.0; use the version in the root `packageManager` field |
| TypeScript applications | Legacy decorators and decorator metadata; see the [quickstart](../getting-started/quickstart.md) |
| Browser RPC | `netron-browser`; HTTP and WebSocket, independent of the UI framework |
| React integration | `netron-react` and Prism; consult their `peerDependencies` for React and UI dependencies |
| Other runtimes | [Cross-runtime tests](../testing/cross-runtime.md) cover selected packages; they do not establish daemon support on Bun or Deno |
| Daemon IPC | Unix sockets; validate your operating system and deployment target before adopting the daemon |
| Infrastructure provisioning | Docker for container-backed infrastructure; [bare-metal](../deployment/bare-metal.md) has separate requirements |
| Documentation site | A separate Lumen consumer with its own manifest and TypeScript version; use the canonical SDK bridge for unpublished source and a registry lock for released packages |

## Implemented API versus design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) and [Event flows](../omnitron/flows.md) include workflows available since 0.4.15 (current release: `0.4.46`). Pages marked **Design proposal** or **Design RFC** describe additional guarantees or application-level behaviour. The
[authorisation section](../auth/index.md) includes such designs; it is not
a switch that installs a complete permissions system.

The daemon defines `admin`, `operator` and `viewer` operator roles. Access is
checked against each method's explicit role list. Control-plane credentials
use a separate service identity. See [Auth & RBAC](../omnitron/auth-rbac.md)
for the boundaries; applications define their own end-user roles.

## Versioning {#versioning}

Omnitron is pre-1.0. A minor release can change a public contract.
Before upgrading:

1. Read the [changelog](../community/changelog.md) and relevant migration guide.
2. Commit the package lockfile and build from that exact dependency graph.
3. Compile both server and client against the intended contract.
4. Exercise a real RPC call, authentication and your recovery procedure.
5. Keep the previous application artifact and a database recovery plan.

A shared type catches incompatible code during compilation. It cannot
prevent an older, already deployed client from calling a newer server.
Plan backward compatibility or a coordinated rollout for that case.

## Reporting a compatibility problem {#reporting-a-compatibility-problem}

Include the package version, Node.js version, operating system, transport,
compiler configuration and a small reproduction in an
[issue](https://github.com/omnitron-dev/omni/issues).
