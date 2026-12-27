---
sidebar_position: 1
id: "zh/deployment/index"
slug: "/zh/docs/deployment"
title: "部署"
description: "预览堆栈变更、在每个进程上验证发布版本，并规划保留新写入数据的回退方案。"
locale: "zh"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# 部署发布版本 {#deploy-a-release}

对于现有的 Omnitron 堆栈，请先确认已安装的发布版本并预览下一个版本，然后再停止任何服务。如果是首次安装，请[选择部署目标](#choose-your-path)并[注册项目与堆栈](../omnitron/projects.md)。

## 检查现有堆栈 {#inspect-a-stack}

在以下示例中，`example` 是项目名称，`test` 是堆栈名称。请将其替换为您的控制器上注册的实际名称。这些命令仅用于读取状态。

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| 依据 | 说明信息 | 下一步检查 |
| --- | --- | --- |
| 发布目录 | 有哪些可用的构建版本 | 使用 `omnitron release show` 和发布版本 ID 打开清单 |
| 已选发布版本 | 控制器计划运行的构建版本 | 对比节点、清单与实际应用代次 |
| 进程健康状态 | 当前哪些依赖项有响应 | 通过正常网关访问面向用户的路由进行测试 |

不完整的 `release status` 会以退出码 `2` 退出。在自动化流程中使用该结果之前，请先补全缺失的依据。[CLI 参考](../omnitron/cli.md#releases)还介绍了如何检查已安装的归档包。

## 预览变更 {#preview-the-change}

选择一个[合格的发布版本](../omnitron/releases.md#deploy-a-qualified-release)。在 Shell 中将 `RELEASE_ID` 设置为其在发布目录中的确切 ID。仅凭 Git 提交记录无法确定目标运行时、清单或已通过的构建检查。

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

如果控制器需要拉取归档包，请在 Console 中使用 **Fetch and verify**，或使用相同的项目、堆栈和发布版本 ID 运行 `omnitron stack prepare-release`。准备操作可能会写入发布目录，请在完成后重新执行检查。

核对接收端、发布版本、基础设施、迁移历史和回退路径。当需要部署审查时，请使用控制器返回的准确操作指令。如果选择发生变更或审查已过期，请在应用前重新检查。参见[启停规则](../omnitron/cli.md#stack-management)。

## 跟踪发布启动 {#follow-the-launch}

在 Console 中打开项目的 **Deployments** 视图并选择目标堆栈。在重试期间保持同一活动视图处于打开状态。在终端中，分别检查传输状态和正在运行的应用。

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

如果连接断开，请在重试前[检查接收端的依据](../omnitron/releases.md#remote-start-evidence)。当所有预期代次都已运行时，在接收端验证发布版本 ID、清单和就绪状态。随后通过网关测试一个真实请求。仅传输完成只代表内容已送达。

## 选择部署路径 {#choose-your-path}

| 部署目标 | 从这里开始 |
| --- | --- |
| Linux 主机或虚拟机 | [使用 systemd 运行](./bare-metal.md) |
| 单主机上的容器 | [Docker Compose](./docker.md) |
| 使用外部调度器的集群 | [Kubernetes](./kubernetes.md) |
| 托管应用平台 | [PaaS](./paas.md) |

为每个进程指定唯一的托管方。如果外部平台直接托管某项服务，请使用该平台的发布与回滚控制来管理该服务。

## 运维检查清单 {#cross-cutting-concerns}

### 交付内容 {#what-you-ship}

将合格的归档包、清单、项目声明和静态资源保持在一起。记录源码提交、平台和运行时信息。在迁移或分发发布版本之前，请[验证构建目标](../omnitron/releases.md#match-the-execution-target)。

### 目标环境要求 {#what-you-provide-at-the-target}

检查 [Node.js 版本](../getting-started/installation.md#prerequisites)、磁盘空间以及对每个已声明的数据库、缓存和对象存储的访问权限。在替换任何容器之前，记录持久化卷的标识信息。

### 环境变量 {#environment-variables--the-canonical-set}

| 配置项 | 作用域 |
| --- | --- |
| `OMNITRON_HOME` | 实例状态。服务及其 CLI 请使用相同的目录。 |
| `OMNITRON_RELEASES_DIR` | 现有的绝对路径[发布存储目录](../omnitron/releases.md#choose-build-storage) |
| 应用变量 | 由各服务的配置源和环境变量前缀定义 |

### 日志与指标 {#logs-and-metrics}

使用[节点状态](../omnitron/cli.md#check-a-running-node)来核对角色构建版本、进程和观测时长。将应用日志与失败阶段及同一代次进行对比。仅凭健康的管理端点无法确认应用已就绪。

### 密钥管理 {#secrets}

避免将凭据写入发布源码、日志和部署示例中。配置目标环境的密钥提供程序，并在服务账号下验证访问权限。

### 迁移 {#migrations}

将[迁移历史](../omnitron/releases.md#inspect-migration-provenance)与线上架构进行对比。演练中断场景以及产生新写入后的回退流程。使用 `--infrastructure preserve` 启动会跳过环境初始化和迁移操作。当发布版本需要执行其中任一项时，请使用经过审查的协调方案。

### 备份 {#backups}

检查 `omnitron backup list` 和 `omnitron backup schedules`。记录数据库、所有者、时间戳以及经过测试的恢复目标位置。未指定数据库参数时，`omnitron backup create` 会针对所有本地置备的堆栈数据库执行备份。参见[备份范围与恢复检查](../omnitron/cli.md#backups)。

### 发布期间的可用性 {#zero-downtime-deploys}

工作进程重载与堆栈部署的影响不同。需要停止服务时，请使用 `omnitron stack stop example test --dry-run` 预览停止操作。审查所有受影响的应用和容器。在设定维护窗口前，为数据库恢复、缓存加载和依赖项探测预留充足时间。

### 多区域部署 {#multi-region}

先从一个目标开始。在变更其他区域之前，验证该目标的发布版本和正常请求路径。记录各区域之间如何共享数据，以及由哪个副本接收写入请求。

### 可观测性检查清单 {#observability-checklist}

- 对比每个应用的已选发布版本与正在运行的发布版本。
- 通过多次探测确认进程代次和重启次数保持稳定。
- 验证依赖项状态，并通过正常入口验证一次用户请求。

### 安全检查清单 {#security-checklist-deploy-time}

- 确认该操作的接收端身份和访问范围。
- 确保管理接口始终位于预期的管理网络中。
- 检查发布版本摘要以及恢复产物的来源。

### 回滚 {#rollback}

选择能够读取**当前**架构和新记录的最近一个合格发布版本。使用该发布版本 ID 和当前接收端重新执行[预览步骤](#preview-the-change)。如果该版本会丢弃写入数据，请改用经过测试的兼容恢复版本，或中止操作并审查数据恢复方案。

应用经过审查的操作并重新执行[启动验证](#follow-the-launch)。旧版的按应用单独执行的命令会拒绝部署和回滚操作。[参见 CLI 行为说明](../omnitron/cli.md#stack-deployment-and-rollback)。

## 参考各目标平台指南 {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) 介绍了服务更新方法。[Kubernetes](./kubernetes.md#topology) 说明了每个进程由哪个控制器托管。

## 另请参阅 {#see-also}

- [构建与检查发布版本](../omnitron/releases.md#build-and-inspect)
- [节点与集群架构](../omnitron/architecture.md)
- [项目与堆栈操作](../omnitron/projects.md)
