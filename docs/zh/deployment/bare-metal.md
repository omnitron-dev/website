---
sidebar_position: 5
id: "zh/deployment/bare-metal"
slug: "/zh/docs/deployment/bare-metal"
title: "在 Linux 上使用 systemd"
description: "在 Linux 主机或虚拟机上确定服务作用域、准备进程监管并验证发布版本。"
locale: "zh"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# 在 Linux 上使用 systemd 运行 Omnitron {#run-omnitron-on-linux-with-systemd}

从服务账户及其实例目录开始。在现有主机上，请在更改单元、运行时或应用选择之前检查当前安装状态。保留当前的角色构建版本和应用发布 ID，以便在需要时进行恢复。

## 拓扑结构 {#topology}

在[常驻模式](../omnitron/architecture.md#component-map)下，systemd 负责监管 owner 和 guardian。guardian 负责监管 backend。owner 运行应用进程，这些进程可以在兼容的 backend 交接过程中保持运行。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

使用 `omnitron status` 检查实际运行模式。独立守护进程可以只有一个服务。请以您的安装所报告的角色信息为准。

## 前置条件 {#prerequisites}

- 检查 CLI 和应用的[运行时要求](../getting-started/installation.md#prerequisites)。
- 选择一个账户和一个持久化实例目录。在检查该实例时，请使用相同的 `OMNITRON_HOME`。
- 检查磁盘空间，确保足够容纳新运行时、保留的发布版本以及恢复数据。确认服务账户可以读取应用配置。

```bash
node --version
omnitron --version
omnitron service status
```

## 交付构建产物 {#ship-the-build}

在兼容的目标环境上构建并验证应用。在控制器上[准备发布版本](../omnitron/releases.md#deploy-a-qualified-release)并验证其接收端。应用发布版本与 Omnitron 运行时具有各自独立的标识和更新流程。

## 选择服务作用域 {#systemd-unit}

| 作用域 | 单元目录 | 操作边界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服务账户的用户管理器进行管理 |
| `system` | `/etc/systemd/system/` | 需要管理员审核的主机级安装 |

对于已选定封装运行时的现有常驻安装，请在目标作用域下准备拟议的服务定义。本示例使用用户管理器。准备阶段仅写入计划，不会影响正在运行的进程。

```bash
omnitron service install --scope user --prepare
```

检查运行时哈希、作用域和实例标识。独立选定的 owner 必须满足 backend 的要求。有关专用 Linux 账户及管理员操作步骤，请参阅[服务准备与系统配对](../omnitron/cli.md#omnitron-service-installuninstallstatus)。

## 启用与验证 {#enable--start}

对于上述用户作用域，请使用 `omnitron service install --scope user` 进行安装。请仅在审核计划并完成所有必需的停机操作后再执行安装。如果在准备阶段提供了 owner 哈希，则在安装时请提供相同的哈希。在验收完成之前，请保留先前的计划和运行时可用。

在同一账户下回读结果。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

对于系统作用域，请在不带 `--user` 参数的情况下检查系统管理器。核对 owner、guardian 和 backend 的提交版本是否与计划一致。在更改应用之前，请先排查任何缺失或陈旧的 owner 状态观测。

## 数据库设置 {#database-setup}

确认每个服务所使用的数据库和存储卷。将实时模式（schema）与[迁移历史](../omnitron/releases.md#inspect-migration-provenance)进行比对。在验收模式变更之前，先基于隔离副本测试恢复流程。

## 反向代理 {#reverse-proxy-nginx}

将公共主机名路由至目标应用网关，同时保持管理监听端口私有。通过公共路由验证正常用户请求，并对每个依赖项分别执行就绪检查。

## TLS 证书 {#tls-via-lets-encrypt}

使用为您的入口网关配置的证书提供商。更改代理配置后，请从主机外部确认主机名、证书链以及续期路径是否正常。

## 更新 {#updating}

| 变更类型 | 操作步骤 |
| --- | --- |
| 应用代码 | [审核并启动发布](./index.md#preview-the-change) |
| 仅 backend | 检查[角色标识与交接](../omnitron/architecture.md#component-map)并验证应用代际（generations）能够存续 |
| owner 或 guardian | 在替换角色之前，审核服务定义、停机时间、保留数据以及回退计划 |

如果管理连接断开，请在发起第二次变更前先[检查现有尝试](../omnitron/releases.md#remote-start-evidence)。新的 owner 可能需要验证或重新安装所选的应用产物。请在接收端确认部署状态。

## 备份 {#backups}

在负责各个数据库的守护进程上检查[备份计划和实际备份结果](../omnitron/cli.md#backups)。将外部存储卷纳入恢复计划。仅切换发布版本无法恢复数据库内容。

## 多服务器集群 {#multi-server-fleet}

针对每台主机，运行[远程状态检查](../omnitron/cli.md#check-a-running-node)并记录当前角色。使用 [Fleet 工作流](../omnitron/cli.md#fleet-operations)在已注册节点间执行运行时变更。

## 监控 {#monitoring}

针对已注册的项目和栈，将服务状态与 `omnitron stack status example test` 的输出进行比对。检查同一时间段内的应用日志和系统日志（journal）。对于用户级服务，请运行以下命令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火墙 {#firewall}

清点此主机上实际的监听端口和允许访问的客户端。验证仅目标入口可从公网访问，并且来自控制器的管理路由工作正常。

## 安全加固清单 {#hardening-checklist}

- 检查服务标识及其状态文件和凭据文件的权限。
- 确保应用归档文件和日志中不包含密钥信息。
- 验证保留的运行时和上一发布版本仍然可用。
- 使用用户在部署后可能写入的数据测试恢复流程。

## 何时选择 Linux 主机 {#when-bare-metal-beats-dockerk8s}

当您的团队自行管理主机、存储、入口网关和恢复流程时，请选择此模式。如果调度器已经托管了应用副本，请针对这些工作负载使用调度器的生命周期和健康检查控制。

## 另请参阅 {#see-also}

- [部署清单](./index.md)
- [项目和栈操作](../omnitron/projects.md)
- [备份与数据恢复](../omnitron/cli.md#backups)
