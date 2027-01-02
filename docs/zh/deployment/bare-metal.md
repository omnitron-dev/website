---
sidebar_position: 5
id: "zh/deployment/bare-metal"
slug: "/zh/docs/deployment/bare-metal"
title: "使用 systemd 的 Linux 环境"
description: "在 Linux 主机或虚拟机上确定服务作用域、准备进程托管并验证版本发布。"
locale: "zh"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# 在 Linux 上使用 systemd 运行 Omnitron {#run-omnitron-on-linux-with-systemd}

请从服务账号及其实例目录开始规划。在已有主机上，应先检查当前安装状态，再修改 unit、运行时或应用选择。请保留当前的角色构建版本和应用发布 ID，以便在需要时进行恢复。

## 拓扑结构 {#topology}

在[常驻模式](../omnitron/architecture.md#component-map)下，systemd 负责托管 owner 和 guardian；guardian 负责托管 backend；owner 则运行应用进程，这些进程可在兼容的 backend 交接过程中保持运行。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

使用 `omnitron status` 检查实际运行模式。独立守护进程（standalone daemon）可能仅包含单个服务。请以当前安装所报告的角色信息为准。

## 前置条件 {#prerequisites}

- 检查 CLI 和应用所需的[运行时要求](../getting-started/installation.md#prerequisites)。
- 选择一个服务账号和持久化实例目录。检查该实例时，请使用相同的 `OMNITRON_HOME`。
- 检查磁盘空间，确保足以容纳新运行时、保留的版本以及恢复数据。确认服务账号具有读取应用配置的权限。

```bash
node --version
omnitron --version
omnitron service status
```

## 分发构建产物 {#ship-the-build}

在兼容的目标环境上构建并完成应用资格验证。在控制节点上[准备发布版本](../omnitron/releases.md#deploy-a-qualified-release)并验证接收节点。应用发布版本与 Omnitron 运行时拥有各自独立的标识和更新流程。

## 选择服务作用域 {#systemd-unit}

| 作用域 | Unit 目录 | 运维边界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服务账号的用户级管理器（user manager）管理 |
| `system` | `/etc/systemd/system/` | 需经管理员审核的主机级安装 |

对于已选定封装运行时（sealed runtime）的现有常驻安装，请在目标作用域下准备拟定的服务定义。以下示例使用用户级管理器。准备阶段仅生成方案，不会影响正在运行的进程。

```bash
omnitron service install --scope user --prepare
```

检查运行时哈希、作用域和实例标识。独立选定的 owner 必须满足 backend 的要求。对于全新的 Debian 或 Ubuntu x86-64 主机，你可以在控制节点上运行 `pnpm exec xec publish-initial-runtime` 发布经过验证的 Linux x64 `v24.10.0` 分发包，并在 Console 中执行 **Nodes → Install Omnitron**（该操作会在 `/var/lib/omnitron-node` 创建锁定的 `omnitron` 账号、安装缺失的操作系统软件包、启用 systemd linger 及两个 `/etc/systemd/system` unit、验证全部三个角色，并注册托管更新，目标主机无需预先安装 Node、npm 或检出代码库）。或者，若需手动将空白 Linux 主机初始化为使用专用账号的常驻系统从节点（resident system slave），可仅初始化常驻从节点策略（先执行 `omnitron service initialize-system-slave --check`，再执行 `<review>`），运行 `omnitron service install --scope system --prepare`，发布首条私有托管记录（先执行 `omnitron service publish-initial-system-plan --check`，再执行 `<review>`），并由 root 管理员在纯净环境中使用 `omnitron service system-pair-initial review|install|observe --publication <base64url>` 审核并安装处于停止状态的 `/etc/systemd/system` unit 对。在未引入 Docker 且无工作负载的全新初始系统从节点上，`omnitron health` 会将 Docker 报告为 `not-required`，直至引入 Docker 或工作负载为止；若该服务账号已运行 rootless Docker，首次系统准备阶段会记录其已验证的 `DOCKER_HOST` 套接字。有关专用 Linux 账号及管理员操作步骤，请参阅[服务准备与系统 unit 对](../omnitron/cli.md#omnitron-service-installuninstallstatus)和[Linux 系统级交付](../omnitron/cluster.md#linux-system-delivery)。

## 启用与验证 {#enable--start}

对于上述 user 作用域，安装命令为 `omnitron service install --scope user`。请务必在审核方案并完成所有必要的停机操作后再执行安装。若在准备阶段指定了 owner 哈希，请在安装时提供相同的哈希。在验收完成之前，请保留原有的方案和运行时。

在同一账号下回读并确认结果。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

对于 system 作用域，请在不带 `--user` 参数的情况下检查系统级管理器（system manager）。核对 owner、guardian 和 backend 的提交版本是否与方案一致。在变更应用之前，先排查任何缺失或陈旧的 owner 观测记录。

## 数据库配置 {#database-setup}

明确每个服务所使用的数据库和存储卷。将当前线上 schema 与[迁移历史](../omnitron/releases.md#inspect-migration-provenance)进行比对。在确认接受任何 schema 变更前，先在隔离副本上测试恢复流程。

## 反向代理 {#reverse-proxy-nginx}

将公共主机名路由至目标应用网关，同时确保管理监听端口仅限私有访问。通过公共路由验证常规用户请求，并对每项依赖分别执行就绪检查。

## TLS 证书 {#tls-via-lets-encrypt}

使用为入口流量配置的证书提供商。每次调整代理配置后，从主机外部验证主机名、证书链以及续期路径。

## 更新流程 {#updating}

| 变更类型 | 操作流程 |
| --- | --- |
| 应用代码 | [审核并启动发布](./index.md#preview-the-change) |
| 仅更新 Backend | 检查[角色标识与交接](../omnitron/architecture.md#component-map)，并验证应用代际（generation）在交接后保持存活 |
| Owner 或 Guardian | 在替换角色前，审核服务定义、停机窗口、保留数据及回退方案 |

若管理连接中断，请先[检查现有执行记录](../omnitron/releases.md#remote-start-evidence)，再发起第二次变更。新的 owner 可能需要重新验证或重新安装所选的应用制品。请在接收节点上确认部署状态。

## 备份 {#backups}

在负责各数据库的守护进程上检查[备份计划与实际备份结果](../omnitron/cli.md#backups)。将外部存储卷纳入恢复方案中。仅凭切换发布版本无法恢复数据库内容。

## 多服务器集群（Fleet） {#multi-server-fleet}

针对每台主机执行[远程状态检查](../omnitron/cli.md#check-a-running-node)并记录当前角色。跨已注册节点变更运行时时，请使用 [Fleet 工作流](../omnitron/cli.md#fleet-operations)。

## 监控 {#monitoring}

使用 `omnitron stack status example test` 对比已注册项目和栈的服务状态。在同一时间范围内分别排查应用日志与 systemd journal 日志。对于用户级服务，请运行以下命令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火墙 {#firewall}

盘点此主机上的实际监听端口及允许访问的客户端。验证仅预期入口对公网可达，且从控制节点能够正常连通管理路由。

## 加固检查清单 {#hardening-checklist}

- 检查服务身份标识及其状态文件与凭据文件的权限设置。
- 避免将密钥包含在应用归档包及日志中。
- 确认保留的运行时和上一发布版本仍处于可用状态。
- 使用模拟用户在部署后写入的数据测试恢复流程。

## 何时选择 Linux 主机 {#when-bare-metal-beats-dockerk8s}

当团队自主管理主机、存储、入口流量与恢复流程时，适合采用此模式。若已有调度器负责管理应用副本，则应使用该调度器的生命周期与健康检查控制机制来管理相应工作负载。

## 另请参阅 {#see-also}

- [部署检查清单](./index.md)
- [项目与栈操作](../omnitron/projects.md)
- [备份与数据恢复](../omnitron/cli.md#backups)
