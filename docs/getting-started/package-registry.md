---
id: "getting-started/package-registry"
slug: "/docs/getting-started/package-registry"
sidebar_position: 0
title: Package registry
description: Install published packages without a token, check the package source and resolve routing or integrity errors.
---

# Connect to the Omnitron registry

**You can install packages without signing in.** Use `https://registry.omnitron.dev/` for Omnitron, Xec, Kysera and their third-party dependencies. Only publishers need special access.

| What you need | Where to start |
| --- | --- |
| Verify the first package | [Read the published version](#access) |
| Configure an application | [Set the project registry](#project) |
| Build in CI | [Use the frozen lockfile](#ci) |
| Publish a platform release | [Release process](../community/contributing.md#release-process) |

## 1. Check package access {#access}

Before you change any project settings, check the exact Titan release used in the [quickstart](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.40 version --registry=https://registry.omnitron.dev/
```

Expect `0.4.40`. This checks the published metadata for a specific package. The registry root or a ping alone cannot confirm that version is available.

## 2. Set the project registry {#project}

The registry hosts `@omnitron-dev`, `@xec-sh` and `@kysera` packages and proxies third-party dependencies. Set both the default and scope-specific routes to keep those downloads together.

### npm {#npm}

Add the following entries to the project’s `.npmrc`. npm ignores the project file for global installs, so pass `--registry=https://registry.omnitron.dev/` when installing a global CLI.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Merge this mapping into `pnpm-workspace.yaml` at the workspace root. Keep existing workspace packages and other settings. The `@` entry sets the default registry. The other entries route the three owned scopes explicitly.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Check the route from the workspace before installing. The tarball URL should start with `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Install and verify {#verify}

For a new project, follow the [quickstart](./quickstart.md). For an existing checkout, use its pinned manager and lockfile. With `pnpm-lock.yaml` run `pnpm install --frozen-lockfile`. With `package-lock.json` run `npm ci`.

A source commit, a published package and a running daemon can have different versions. Compare the installed package with the registry tag before diagnosing an upgrade.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

For an exact release, compare its `dist.integrity` with the lockfile and the SHA-512 of the [downloaded archive](../omnitron/releases.md#promoting-a-dependency-from-npm). For a running node, [inspect each role](../omnitron/cli.md#check-a-running-node).

## Read packages in CI {#ci}

Commit the registry routing, package manager pin and lockfile. Install with the same frozen command you run locally. Keep publishing credentials out of build jobs, caches and logs.

The [website build](../lumen/this-site.md) checks the package manager archive against its lockfile before installing. Publishing uses a separate [release workflow](../community/contributing.md#release-process).

## Diagnose an installation {#troubleshooting}

| Symptom | Next check |
| --- | --- |
| `401` or `E401` on install | Check the effective URL and any stale registry credential in your user configuration. Repeat [the package check](#access) from a clean environment. |
| `403` | Check the scope and operation. Public read access grants no publishing rights. |
| `404` | Check the exact package and version with `npm view`. Confirm that the release was published. |
| A request goes to an old registry | Check the workspace mapping, environment overrides and explicit archive URLs in the lockfile. Validate the archive digest before changing a locked URL. |
| pnpm reports a package is too new | An imported archive can have a recent publication timestamp. Wait for the age window, or request a temporary exception for the exact version after SHA-512 verification. Keep the workspace policy enabled. |
| Integrity mismatch | Stop. Compare the exact version, registry response, lockfile and release receipt before retrying. |

The registry has no audit endpoint. The [website build](../lumen/this-site.md) checks locked versions separately. Package access and advisory checks can fail independently.
