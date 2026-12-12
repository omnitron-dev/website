---
id: "getting-started/package-registry"
slug: "/docs/getting-started/package-registry"
sidebar_position: 0
title: Package registry
description: Connect npm or pnpm to registry.omnitron.dev, check read access, and diagnose missing packages or expired sessions.
---

# Connect to the Omnitron registry

Omnitron distributes packages through **`https://registry.omnitron.dev/`**, a private Verdaccio registry. You can read this manual without signing in. To install packages, ask your team’s registry administrator for a **read-only account**. Self-registration is closed.

| What you need | Where to start |
| --- | --- |
| Install packages on a workstation | [Sign in and check access](#access) |
| Configure an application | [Set the project registry](#project) |
| Build in CI | [Use a separate reader](#ci) |
| Publish a platform release | [Release process](../community/contributing.md#release-process) |

## 1. Sign in and check access {#access}

Use your Omnitron registry credentials. npm prompts for them interactively. Leave passwords and tokens out of commands, project files and support requests.

```bash
npm login --auth-type=legacy --registry=https://registry.omnitron.dev/
npm whoami --registry=https://registry.omnitron.dev/
npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/
```

Expect your reader name, then a version number. The second check reads package metadata, so it also tests package access. Sessions last **two hours**. Sign in again when yours expires.

The registry serves the package API. Its web UI is disabled. A successful response from `/-/ping` checks reachability only.

## 2. Set the project registry {#project}

Omnitron projects fetch both their own packages and third-party dependencies from this registry. It has no upstream proxy. A missing version must be reviewed and imported before installation can succeed.

### npm {#npm}

Add the following entries to the project’s `.npmrc`. Keep your login in your **user** configuration. npm ignores the project file for global installs, so pass `--registry=https://registry.omnitron.dev/` when installing a global CLI.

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

Use a separate reader for each repository. Keep its credentials in the CI secret store and let a trusted job request a fresh session. Give the installer only a registry-scoped token in a temporary user configuration. Keep it out of build artifacts, caches and logs. A pull request from an untrusted source must never receive the reader secret.

The website is a [working example](../lumen/this-site.md). Its build needs read access. Only the release account can publish under `@omnitron-dev`, `@xec-sh` and `@kysera`.

## Diagnose an installation {#troubleshooting}

| Symptom | Next check |
| --- | --- |
| `401` or `E401` | Repeat [the login checks](#access) with the explicit registry URL. Check which user configuration the failing process reads. |
| `403` | Verify the role and scope. A reader cannot publish. |
| `404` after a successful login | Check the exact package and version with `npm view`. Ask the administrator to import a missing dependency or confirm the release. |
| A request goes to an old registry | Check the workspace mapping, environment overrides and explicit archive URLs in the lockfile. Validate the archive digest before changing a locked URL. |
| pnpm reports a package is too new | An imported archive can have a recent publication timestamp. Wait for the age window, or request a temporary exception for the exact version after SHA-512 verification. Keep the workspace policy enabled. |
| Integrity mismatch | Stop. Compare the exact version, registry response, lockfile and release receipt before retrying. |

The registry has no audit endpoint. The [website build](../lumen/this-site.md) checks locked versions separately. Package access and advisory checks can fail independently.
