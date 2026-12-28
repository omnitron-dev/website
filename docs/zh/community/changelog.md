---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发行说明"
description: "Omnitron 的发布内容、对应源码的位置以及如何规划升级。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# 发行说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了 [Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42) 中的 35 个包。
本页重点介绍影响环境配置、应用代码和运维的变更。
如需查看所有版本的完整记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)。

## 0.4.42 发布内容 {#where-to-find-release-notes}

- Lumen 会在共享组件初始化缓存之前应用服务端样式。交互示例仍按需加载。
- Netron React 和 Prism 可在明确指定的访问范围内合并并发读取请求。Titan 提供请求准入计数并遵守重试等待时间。
- 管理员可通过 CLI 或 Console 分别清除指标和运行日志。 [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷启动后，无需启动应用即可检查本地网关的变更。 [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 发布内容 {#release-0-4-41}

| 任务 | 检查事项 |
| --- | --- |
| 使用独立数据所有者演练增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证现行版本、候选版本与兼容回退版本，并提供写入方隔离（writer fencing）、按月分区检查以及持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 用于暂存同 SDK 处理程序回退，而 `reviewRegistryCliRelease` 用于验证历史注册表迁移程序。 |
| 在已提交的迁移之间运行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 和 `afterMigrationPrefix` 回调，共享同一个会话级咨询锁（advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 与 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 用于应用包含目标在内的前缀迁移。 |
| 实时文档协作与结构化评审工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 通过 14 个迁移（`lumen_001`–`lumen_014`）将 `LumenService` 扩展至 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚定讨论与提及、修订建议、条件化评审路由/阶段/法定人数/提醒/升级/再平衡、评审概览/分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射至 Markdown 源码并追踪数学证明备选路径 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange`，用于精确的 UTF-16 源码到文本投影（[编写指南](../lumen/authoring.md#programmatic-ast-and-ui)）；`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物及多证明支持度重算（[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 在收到最终 401/403 响应时同时清除普通查询与无限查询条目以及 `keepPreviousData`，并在调用 `setError` 时取消挂起的读取请求；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）在导出 `isAuthError` 的同时导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、工作流、容器、链路追踪与仪表盘 | 统一告警与工作流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 与 `ReviewDialog`）、告警规则上的乐观修订保护（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到链路追踪跳转、项目与流水线搜索、过期就绪状态失效以及键盘仪表盘编辑。 |

## 0.4.40 发布内容 {#release-0-4-40}

| 任务 | 检查事项 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区作用域 | 侧边栏和命令面板将控制器与项目任务划分为五个部分。新增的 **Backups** 页面（`/backups`）展示备份覆盖范围、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标会清除原有凭据，并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会对照实时挂载的文件审阅两个 Git 提交之间的单个 `lua/*.lua` 变更，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直传网关上传 | 接收端以已注册服务账号身份写入传入归档（权限 `0600`），并在发布前校验文件标识。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在被拒绝后进行一次经过审阅的仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活流程。托管的 macOS 用户安装会校验已卸载的守护监控，并在已恢复的源退出后支持 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中优雅停机的耗时上限 | 直接调用 `app.stop({ timeout })` 时，排空、钩子、停机任务、资源释放、Netron 停止与清理处理程序会共享同一个单调截止时间。 |
| 保持界面焦点与滚动行为的可预测性 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在切换至桌面端布局时会关闭抽屉并释放焦点锁定与滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph)会根据标题为展开对话框设置标签，并在关闭时将焦点返回至 Expand 按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation)会在水合（hydration）期间保持聚焦面板处于激活状态，并在指针按下期间延迟面板折叠。 |

## 0.4.39 发布内容 {#release-0-4-39}

| 任务 | 检查事项 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交操作现在会等待每条确认回执并在失败时停止。请对每个批次仅使用一次，并对先前产生的副作用进行对账补偿。 |
| 保留未保存的工作内容 | [Prism 更新提示](../frontend/prism/components.md#update-notices)将新构建通知与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 在提供重新加载的同时保留已打开的编辑器。 |
| 诊断重启问题 | 查看就绪状态时请参照[启动代次](../omnitron/console.md#which-launch)。日志历史支持跨重启连续查看。访问被拒绝时会清除受影响的快照。 |
| 改善首屏绘制性能 | [Lumen 布局](../lumen/this-site.md#client-asset-url)可预加载带指纹哈希的字体并共享相同的 CSS URL。Prism 会在激活前即在侧边栏中定位当前活动页面。 |
| 审阅更新的分支 | 为单次更新[同时锁定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不动。 |
| 验证早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 观测结果验证完整的历史回执。原生交付流程会将归档校验与解压一并纳入耗时预算。 |

## 0.4.38 发布内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装包 | 工作站和 CI 现已支持[无需登录即可下载包](../getting-started/package-registry.md)。发布仍需通过托管发布器进行。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前等待即时监听器完成处理。消费者仍需自行处理重复消息。 |
| 更新网关 | 经过审阅的[网关变更](../omnitron/releases.md#prepare-gateway)可在兼容主机上暂存单个现有 OpenResty Lua 模块。审阅范围涵盖运行中的工作进程、前后两棵目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到同一缓存的失败结果并不能授权触发回滚。 |
| 恢复发布 | 如果仅缺失 GitHub Release，请先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)，然后再进行修复。 |

## 按任务划分的近期变更 {#recent-changes}

- **0.4.37** 将保留基础设施设为 Xec 栈更新的默认行为。现有直连网关可在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经过审阅的注册表 SDK 过渡流程，并支持在应用持续运行期间准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除和缓存清除功能。

## 0.4.17 发布内容 {#release-0-4-17}

| 领域 | 对您的影响 |
| --- | --- |
| 访问恢复 | 安装所有者可注册通行密钥（passkey）并将一次性恢复码离线保存。随后已配对的应用可替换所有者密码并撤销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可要求使用随应用一并提交的 SDK 归档。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发版本，并通过 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格和字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 发布内容 {#release-0-4-16}

| 领域 | 对您的影响 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可利用接收节点的启动结果和已校验文件进行重试。部分启动会报告已上线的应用。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均会保留表头和列对齐方式。代码注释在深浅两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即跟随当前主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当提供者列表重建时，Prism 会保留子组件状态。Netron 会按客户端隔离默认内存会话，并在其 React 客户端和认证提供者中遵循显式配置的浏览器存储。[面向 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 发布内容 {#release-0-4-15}

| 如果您希望… | 从这里开始 |
| --- | --- |
| 在一个项目中与多个智能体协同工作 | 创建一个房间、指定负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化运维操作 | 绘制工作流、预览示例事件，并在激活前审阅其下一修订版本。另一个已注册的控制器可接收未激活的草稿以供独立审阅。[事件工作流](../omnitron/flows.md) |
| 排查节点触发存储告警的原因 | 在 Console 中检查上报该告警的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间主动让出调度权，并且无需加载渲染器即可直接提供已发布的文档代次。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

本次发布还涵盖控制器更新、版本保留、Netron React 以及 Prism。如需查看完整列表及早期版本，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)。

## 将安装与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为你的应用所使用的包。
2. 打开对应的 Git 标签。其中的清单文件声明了受支持的运行时及对等依赖范围。
3. 对于标注为 **main** 的变更，请在依赖它们之前先检查指定的提交。**设计提案**指仍有部分工作尚未实现的规范说明。

### 包版本如何对齐 {#per-package-versioning}

Xec 发布工作流在准备发布时，会将已编写的 **Unreleased**（未发布）说明提升至对应的版本章节。该仓库为整套发布包使用统一的发布版本号。Xec 和 Kysera 等独立项目则拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的版本兼容性 {#pre-10-exception}

1.0 之前的次要版本发布可能会更改公共契约。升级独立部署的服务时，请同时检查客户端与服务端。

## 规划升级 {#upgrade-guides}

请阅读跨版本期间的更新日志条目、锁定依赖图，并验证项目所使用的代码路径。运行时更新还需要兼容的应用构建以及经过测试的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

请针对应用所使用的路径，对比两个对应标签之间的更新日志、公共声明和迁移说明。[迁移指南](../titan/migrations/index.md)描述了具体的过渡方式，并标明了尚处于提案阶段的设计。

### 查看支持范围 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列明了接受漏洞报告的受支持发布分支。

## 关注发布动态 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签为准确定发布日期。[包注册表](../getting-started/package-registry.md)记录了迁移归档的导入时间。在对比不同发布版本时，请核对确切的包版本号与完整性校验信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

你可以在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
