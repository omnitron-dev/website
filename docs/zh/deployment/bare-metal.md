---
sidebar_position: 5
id: "zh/deployment/bare-metal"
slug: "/zh/docs/deployment/bare-metal"
title: "使用 systemd 的 Linux 环境"
description: "确定服务作用域、准备进程监控并在 Linux 主机或虚拟机上验证发布版本。"
locale: "zh"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# 在 Linux 上使用 systemd 运行 Omnitron {#run-omnitron-on-linux-with-systemd}

首先确定服务账号及其对应的实例目录。在已有主机上，请先检查当前安装状态，再修改单元配置、运行时或应用选择。请保留当前的角色构建产物以及应用发布 ID，以便在需要时恢复。

## 拓扑结构 {#topology}

在[常驻模式](../omnitron/architecture.md#component-map)下，systemd 负责监控 owner 和 guardian 进程。guardian 负责监控 backend。owner 负责运行应用进程，这些应用进程可以在兼容的 backend 交接过程中保持存活。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

使用 `omnitron status` 检查实际运行模式。独立守护进程（standalone daemon）可能只有一个服务。请以当前安装环境实际报告的角色信息为准。

## 前置条件 {#prerequisites}

- 检查 CLI 与应用所需的[运行时要求](../getting-started/installation.md#prerequisites)。
- 选择一个账号以及一个持久化实例目录。在检查该实例时，请使用相同的 `OMNITRON_HOME`。
- 检查新运行时、保留的发布版本以及恢复数据所需的磁盘空间。确认服务账号具有读取应用配置的权限。

```bash
node --version
omnitron --version
omnitron service status
```

## 交付构建产物 {#ship-the-build}

在兼容的目标环境中构建并验证应用。在控制端[准备发布版本](../omnitron/releases.md#deploy-a-qualified-release)并验证其接收方。应用发布版本与 Omnitron 运行时具有各自独立的标识与更新流程。

## 选择服务作用域 {#systemd-unit}

| 作用域 | 单元目录 | 操作边界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服务账号的用户管理器托管 |
| `system` | `/etc/systemd/system/` | 需经管理员审核的主机级安装 |

对于已选定封装运行时（sealed runtime）的现有常驻安装，请在目标作用域下准备拟定的服务定义。以下示例使用用户管理器。准备阶段仅会生成方案，不会影响正在运行的进程。

```bash
omnitron service install --scope user --prepare
```

核对运行时哈希、作用域以及实例标识。独立选定的 owner 必须满足 backend 的要求。对于正在配置为专用账号常驻系统从节点的空 Linux 主机，请仅初始化常驻从节点策略（先执行 `omnitron service initialize-system-slave --check`，再执行 `<review>`），运行 `omnitron service install --scope system --prepare`，发布首条私有监控记录（先执行 `omnitron service publish-initial-system-plan --check`，再执行 `<review>`），并由 root 管理员在洁净环境中使用 `omnitron service system-pair-initial review|install|observe --publication <base64url>` 审核并安装处于停止状态的 `/etc/systemd/system` 单元对。有关专用 Linux 账号及管理员操作步骤，请参阅[服务准备与系统单元对](../omnitron/cli.md#omnitron-service-installuninstallstatus)和[Linux 系统交付](../omnitron/cluster.md#linux-system-delivery)。

## 启用并验证 {#enable--start}

对于上述用户作用域，安装命令为 `omnitron service install --scope user`。请务必在审核方案并完成所有必要的停机操作后再执行安装。如果在准备阶段指定了 owner 哈希，安装时也请提供相同的哈希。在完成验收之前，请保留原有的方案和运行时。

在相同账号下回读状态结果。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

对于系统作用域，检查系统管理器时无需添加 `--user`。请将 owner、guardian 和 backend 的提交版本与方案进行比对。在变更应用之前，请先排查任何缺失或过期的 owner 观测信息。

## 数据库配置 {#database-setup}

确定各服务所使用的数据库及存储卷。将当前线上 schema 与[迁移历史](../omnitron/releases.md#inspect-migration-provenance)进行比对。在接受 schema 变更之前，请先在隔离副本上测试恢复流程。

## 反向代理 {#reverse-proxy-nginx}

将公开主机名路由至目标应用网关。保持管理监听器处于私有状态。通过公开路由验证常规用户请求，并对每个依赖项单独执行就绪检查。

## TLS 证书 {#tls-via-lets-encrypt}

使用为您的入口网关配置的证书提供商。在更改代理配置后，请从主机外部确认主机名、证书链以及续期路径均正常。

## 更新 {#updating}

| 变更类型 | 操作流程 |
| --- | --- |
| 应用代码 | [审核并启动发布](./index.md#preview-the-change) |
| 仅限 backend | 检查[角色标识与交接](../omnitron/architecture.md#component-map)并验证应用代际是否存活 |
| owner 或 guardian | 在替换角色前，审核服务定义、停机时间、保留数据及回退方案 |

如果管理连接断开，请先[检查现有尝试记录](../omnitron/releases.md#remote-start-evidence)，再发起第二次变更。新的 owner 可能需要重新验证或重新安装所选的应用产物。请在接收方确认部署结果。

## 备份 {#backups}

在负责各数据库的守护进程上检查[备份计划与实际备份结果](../omnitron/cli.md#backups)。将外部存储卷纳入恢复计划中。仅靠切换发布版本无法恢复数据库内容。

## 多服务器机群 {#multi-server-fleet}

针对每台主机运行[远程状态检查](../omnitron/cli.md#check-a-running-node)并记录当前角色。对于跨已注册节点的运行时变更，请使用 [Fleet 工作流](../omnitron/cli.md#fleet-operations)。

## 监控 {#monitoring}

针对已注册的项目与栈，将服务状态与 `omnitron stack status example test` 的输出进行比对。在应用日志和系统日志（journal）中检查同一时间范围内的记录。对于用户级服务，请运行以下命令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火墙 {#firewall}

盘点此主机上实际的监听端口与允许访问的客户端。确认仅有预期入口可从公网访问，且管理路由可从控制端正常连通。

## 安全加固检查清单 {#hardening-checklist}

- 检查服务身份及其状态文件、凭据文件的权限设置。
- 避免将密钥和敏感凭据写入应用归档包与日志中。
- 确认保留的运行时与上一个发布版本仍然可用。
- 使用部署后用户实际写入的数据测试一次恢复流程。

## 何时选择 Linux 主机 {#when-bare-metal-beats-dockerk8s}

当您的团队自行管理主机、存储、入口网关与数据恢复时，适合采用此模式。如果已有调度器负责管理应用副本，则应针对这些工作负载使用该调度器的生命周期与健康控制机制。

## 另请参阅 {#see-also}

- [部署检查清单](./index.md)
- [项目与栈操作](../omnitron/projects.md)
- [备份与数据恢复](../omnitron/cli.md#backups)
