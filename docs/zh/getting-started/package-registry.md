---
sidebar_position: 0
id: "zh/getting-started/package-registry"
slug: "/zh/docs/getting-started/package-registry"
title: "软件包注册表"
description: "无需令牌即可安装已发布的软件包，检查软件包来源并解决路由或完整性错误。"
locale: "zh"
canonicalId: "getting-started/package-registry"
canonicalSha256: "72490bf50c92bb86"
---

# 连接到 Omnitron 注册表 {#connect-to-the-omnitron-registry}

**无需登录即可安装软件包。** 对于 Omnitron、Xec、Kysera 及其第三方依赖，请使用 `https://registry.omnitron.dev/`。只有发布者才需要特殊权限。

| 你的需求 | 从哪里开始 |
| --- | --- |
| 验证第一个软件包 | [读取已发布版本](#access) |
| 配置应用程序 | [设置项目注册表](#project) |
| 在 CI 中构建 | [使用冻结的锁文件](#ci) |
| 发布平台版本 | [发布流程](../community/contributing.md#release-process) |

## 1. 检查软件包访问权限 {#access}

在更改任何项目设置之前，请先检查[快速入门](./quickstart.md)中使用的确切 Titan 版本。

```bash
npm view @omnitron-dev/titan@0.4.41 version --registry=https://registry.omnitron.dev/
```

预期输出为 `0.4.41`。这会检查特定软件包的已发布元数据。仅靠注册表根路径或 ping 检查无法确认该版本是否可用。

## 2. 设置项目注册表 {#project}

该注册表托管 `@omnitron-dev`、`@xec-sh` 和 `@kysera` 软件包，并代理第三方依赖。请同时设置默认路由和作用域专用路由，以保持这些下载请求集中在同一注册表。

### npm {#npm}

将以下配置项添加到项目的 `.npmrc` 中。npm 在全局安装时会忽略项目级配置文件，因此在安装全局 CLI 时请传入 `--registry=https://registry.omnitron.dev/`。

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

将此映射合并到工作区根目录的 `pnpm-workspace.yaml` 中，并保留现有的工作区包和其他设置。`@` 条目用于设置默认注册表，其余条目则显式路由三个自有作用域。

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

在安装之前，请先在工作区中检查路由。tarball URL 应以 `https://registry.omnitron.dev/` 开头。

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. 安装并验证 {#verify}

对于新项目，请遵循[快速入门](./quickstart.md)。对于已有检出代码，请使用其固定的包管理器和锁文件。使用 `pnpm-lock.yaml` 时运行 `pnpm install --frozen-lockfile`，使用 `package-lock.json` 时运行 `npm ci`。

源码提交、已发布的软件包以及正在运行的守护进程可能处于不同版本。在排查升级问题之前，请先将已安装的软件包与注册表标签进行对比。

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

对于特定发行版，请将其 `dist.integrity` 与锁文件以及[已下载归档文件](../omnitron/releases.md#promoting-a-dependency-from-npm)的 SHA-512 校验值进行对比。对于正在运行的节点，请[检查各个角色](../omnitron/cli.md#check-a-running-node)。

## 在 CI 中读取软件包 {#ci}

将注册表路由配置、包管理器版本固定配置和锁文件一并提交。使用与本地相同的冻结安装命令进行安装。请勿将发布凭证放入构建任务、缓存和日志中。

[网站构建](../lumen/this-site.md)会在安装前根据锁文件校验包管理器归档。发布则使用单独的[发布工作流](../community/contributing.md#release-process)。

## 排查安装问题 {#troubleshooting}

| 症状 | 下一步检查 |
| --- | --- |
| 安装时出现 `401` 或 `E401` | 检查实际生效的 URL 以及用户配置中是否存在过期的注册表凭证。请在干净的环境中重复[软件包检查](#access)。 |
| `403` | 检查作用域与操作类型。公开读取权限不包含发布权限。 |
| `404` | 使用 `npm view` 检查确切的软件包名称和版本，确认该版本已发布。 |
| 请求发往旧注册表 | 检查工作区映射、环境变量覆盖以及锁文件中的显式归档 URL。在更改已锁定的 URL 之前，请先验证归档摘要。 |
| pnpm 报告软件包过新 | 导入的归档可能带有较近的发布时间戳。请等待冷却时间窗口结束，或在完成 SHA-512 校验后为该确切版本申请临时例外。请保持工作区策略处于启用状态。 |
| 完整性校验不匹配 | 立即停止。在重试之前，先对比确切版本、注册表响应、锁文件和发布回执。 |

该注册表不提供审计端点。[网站构建](../lumen/this-site.md)会单独检查锁定的版本。软件包访问与安全公告检查可能会各自独立失败。
