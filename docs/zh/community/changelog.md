---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发行说明"
description: "Omnitron 各版本发布内容、对应源码位置及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# 发行说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了 [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45) 中的 35 个软件包。本页重点介绍影响环境配置、应用代码和运维操作的变更。如需查看所有版本的完整记录，请参阅[完整更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)。

## 0.4.45 发布内容 {#where-to-find-release-notes}

| 领域 | 重点变更 |
| --- | --- |
| 强化本地存储准入、原生探针与 Docker 恢复 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 与 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化控制器预留机制对并发磁盘与 MinIO 增长进行准入控制；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 支持按需检查已挂载卷；原生 Docker 探针（`probe-unverified`）与 Console 的 **Check space** / **Not ready** 用于验证新容器的健康检查；本地 Docker exit-255 恢复机制与 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可恢复检出网关。 |
| 新增集群容量策略、Fleet 调度保持与 Console 工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 与 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 用于计算副本预算，并在触及预留容量前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 用于管理精确端点的调度保持（`OmnitronFleet`：9 个方法）。[Console](../omnitron/console.md) 新增可折叠的 **By project** 仪表盘分组、Settings 与 Backups 中可加入书签的 `?tab=` 链接、共享指标历史读取器、**Replica capacity**、**Remove registration**、带审阅摘要的限定作用域 **Releases → Prune**，以及按会话隔离的 Studio 草稿。 |
| 统一无人值守部署、Linux 直接升级与 SDK 重新认证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 与 `xec update host-auto` 协调直接冷态 A→C Linux 系统替换（包括 systemd 249，以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 与 `sdk status --explain` 在 APFS-UUID 回执上确认保留启动与 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 用于校验已准备的本地发行版迁移，`--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与进程管理 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 现在默认仅尝试一次请求，故障转移需在单次调用中显式传入 `hints.idempotent: true`；新增 `setBackendDraining`、`hints.signal` 与 `getBackendCallFailure`。HTTP 传输通过 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增限定方法作用域的 ES256 读取令牌，[`PreparedWork`](../titan/application/shutdown.md) 控制 `activation: 'after-ready'`，[`checkResponseCompatibility`](../titan/validation/contracts.md) 检查滚动发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有界 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、缓冲前标签预算与强化的 `MetricsRpcService` 权限；[`titan-storage`](../titan/modules/storage.md) 修复了 `S3Adapter.exists()` 的错误传播，并新增 `AbortSignal` 与 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现了 `heartbeat.maxMissed` 与未确认派生进程交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时关闭模块自有的独立 Redis。 |
| 确认 Netron 订阅、读取修订版本并强化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被动禁用 `useQuery` 观察者，以及已确认的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增按名称排空后端、`HttpRefusalError`、位置化 `WebSocketPeer` 帧格式与强化的多标签页主节点选举（`pagehide`/`freeze` 交接、心跳检测、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝不可读的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 与 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 校验搜索锚点并暴露缺失的章节译文（`resolveSearchSelection`）。 |

## 0.4.44 发布内容 {#release-0-4-44}

- **0.4.44** 引入了有界本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、已确认的原生 WebSocket 订阅与 `QueryRead` 修订版本。**0.4.45** 完善了直接 Linux A→C 部署路径、已准备的本地发行版迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID SDK 回执、Console **By project** 分组以及 **Check space** / **Not ready** 诊断功能，并将工作区依赖固定版本升级至 pnpm `12.31.0`、Xec `^0.13.11` 与 Kysera `0.10.8`。

## 0.4.43 发布内容 {#release-0-4-43}

| 领域 | 重点变更 |
| --- | --- |
| 强化 Docker JSON-RPC 健康检查与探针凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选的 `boundedProbe`、`requireResult`、`probeNetrcFile` 与 `probeNetrcAuth`（`'basic' \| 'digest'`），并配套提供 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 上报按当前容器实例过滤的 `startedAt` 与 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限定发布门禁超时、并行化 SDK 保留与追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 为每个门禁设置固定到 Git 并在每次门禁前重新检查的截止时间（`1..1440` 分钟，默认 `120` 分钟）。SDK 保留机制并行执行复制与哈希计算并每 2 秒输出一次进度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 校验已接受的 `local-sync` 更新链（`registrySdk`），且[后端交接](../omnitron/backend-handoff.md#replace-the-backend)会同时校验候选产物、回滚产物以及 guardian 的 `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过期的高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具与资源附加到应用自有的 `McpServer`，具备每工具 128 个元素上限与原子级冲突回滚能力。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接收 `{ signal }` 参数，`CodeBlock` 会中止被取代的高亮任务并折叠未着色尾部，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 在分页边界处中止已取消的 SQL 扫描。 |
| 收紧 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发缓存检查，并隔离已放弃的 DB/Redis 驱动探针。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 对嵌套/外部事务进行隔离，并将 PostgreSQL 终结阶段重试限制为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 与 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、达到 50,000 个标签对时的仅 L1 溢出写入、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行写回以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器之后对确认监听器进行快照，并校验 `@omnitron-dev/eventemitter` 版本是否匹配。 |
| 隔离敏感浏览器读取并强化 Netron 传输 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私密数据，且不参与 SSR 注水。默认 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 具备 `idempotent: true`，HTTP 鉴权重试要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输方式。 |
| 精简 Prism 路由打包体积并提升无障碍体验 | Prism 新增九个定向子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 与 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 与 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 与 `DateRangePicker` 字段。 |

## 0.4.42 发布内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染样式。交互式示例仍按需加载。
- Netron React 与 Prism 可以在显式访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可以在 CLI 或 Console 中分别重置指标与运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷启动后无需启动应用即可审查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 检查内容 |
| --- | --- |
| 使用独立数据所有者演练增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）会针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证在位版本、候选版本及兼容回退版本，并执行写入隔离、按月分区检查以及持久化恢复回执校验。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 用于暂存同 SDK 的处理程序回退，`reviewRegistryCliRelease` 则用于验证历史注册表迁移程序。 |
| 在已提交的迁移之间执行在线 PostgreSQL 操作 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 和 `afterMigrationPrefix` 回调，两者共享同一个会话级咨询锁、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 则用于应用包含目标在内的前缀迁移。 |
| 实时文档协作与结构化审阅工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 在 14 个迁移（`lumen_001`–`lumen_014`）中将 `LumenService` 扩展至 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚定讨论与提及、修订建议、条件审阅路由/阶段/法定人数/提醒/升级/再平衡、审阅概览/分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md)新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射至 Markdown 源码并追踪数学证明替代方案 | `@omnitron-dev/lumen-ast` 新增了用于精确 UTF-16 源码到文本投影的 `projectTextRange`（参见[文档编写](../lumen/authoring.md#programmatic-ast-and-ui)），`@omnitron-dev/lumen` 则新增了 `CorpusGraph` 数学出版物与多证明支持度重算（参见[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限被撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 会在收到最终的 401/403 响应时同时清除常规查询条目、无限查询条目和 `keepPreviousData`，并在调用 `setError` 时取消挂起的读取请求；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）除 `isAuthError` 外还导出了 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、流程、容器、链路追踪与仪表盘 | 统一告警与流程通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 和 `ReviewDialog`），为告警规则提供乐观修订版本守卫（`expectedRevision`），为容器操作提供 `expectedContainerId` 绑定，支持从日志跳转至链路追踪（Logs-to-Traces）、项目与流水线搜索、过期就绪状态失效以及仪表盘键盘编辑。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 检查内容 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区范围 | 侧边栏与命令面板将控制器和项目任务归类为五个部分。新增的 **Backups** 页面（`/backups`）展示了备份覆盖范围、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标时将清除先前凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会将两次 Git 提交之间的一处 `lua/*.lua` 变更与实时挂载文件进行对比审阅，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直连网关上传 | 接收端以已注册服务账户身份写入传入归档（`0600`），并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在上传被拒后进行一次经审阅的仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 支持以只读方式检查中断的激活过程。托管 macOS 用户安装环境会校验已卸载的监管进程，并支持在已恢复的源进程退出后运行 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限定 [Titan](../titan/application/shutdown.md#appstop-options) 优雅停机的超时边界 | 直接调用 `app.stop({ timeout })` 时，排空、钩子、停机任务、资源释放、Netron 停止及清理处理程序将共用同一个单调递增截止时间。 |
| 保持 UI 焦点与滚动行为的可预测性 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在桌面端视图接管时会关闭抽屉并释放焦点锁定与滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph)会使用自身标题标注展开后的对话框，并在关闭时将焦点归还至 Expand 按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation)在水合期间保持已聚焦面板处于活动状态，并在指针按压期间延迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 检查内容 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 现在提交操作会等待每条确认回执并在失败时立即停止。每个批次仅限使用一次，请对先前的副作用进行核对与补偿。 |
| 保持未保存的工作内容处于打开状态 | [Prism 更新通知](../frontend/prism/components.md#update-notices)现已将新版本构建通知与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留编辑器状态的前提下重新加载界面的选项。 |
| 诊断服务重启 | 读取就绪状态时请结合[启动代次](../omnitron/console.md#which-launch)进行判断。日志历史记录现在支持跨重启连续查看。权限被拒时会清除受影响的快照。 |
| 优化首屏绘制性能 | [Lumen 布局](../lumen/this-site.md#client-asset-url)支持预加载带指纹哈希的字体并共享相同的 CSS URL。Prism 会在激活前将当前页面定位至侧边栏可见区域。 |
| 审阅较新的分支 | 为单次更新[同时固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录将保持原位不变。 |
| 验证历史基础设施证据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)现在可以使用相同的 Docker 观测结果验证完整的历史回执。原生交付流程已将归档校验与解压均纳入耗时预算。 |

## 0.4.38 版本更新内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装软件包 | 工作站与 CI 现已支持[免登录下载软件包](../getting-started/package-registry.md)。发布软件包仍需使用托管发布器。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前，等待即时监听器处理完成。消费者仍需自行处理重复消息。 |
| 更新网关 | 经审阅的[网关变更](../omnitron/releases.md#prepare-gateway)可在兼容主机上暂存单个现有的 OpenResty Lua 模块。审阅范围涵盖运行中的工作进程、前后两个目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探针结果。多次命中相同的缓存失败结果不能作为触发回滚的依据。 |
| 恢复发布 | 若仅缺少 GitHub Release，请先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)再进行修复。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可在切换前先行暂存新的静态资源。请先查阅[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审阅的注册表 SDK 过渡机制，并支持在应用程序持续运行的同时准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除与缓存清除功能。

## 0.4.17 版本更新内容 {#release-0-4-17}

| 领域 | 对您的影响 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并将一次性恢复码离线保存。随后可通过已配对的应用重置所有者密码并吊销先前会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 版本发布可以要求使用随应用程序一同提交的 SDK 归档。本地开发完成后，可通过 `omnitron sdk vendored` 恢复该分发包，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作现已支持保留包含 Unicode 字符、空格及字面百分号转义符的键名。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新内容 {#release-0-4-16}

| 领域 | 对您的影响 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可利用接收节点的启动结果和已校验文件进行重试。部分启动时会报告已上线的应用程序。[部署恢复](../omnitron/releases.md) |
| 文档系统 | Lumen 可在 HTML、Markdown 与 PDF 输出中保留表头和列对齐方式。代码注释在明暗两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即遵循当前激活主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当 Provider 列表重建时，Prism 会保留子组件状态。Netron 按客户端隔离默认内存会话，并在其 React 客户端与认证 Provider 中遵循显式指定的浏览器存储方式。[Netron for React](../frontend/netron/multi-backend.md) |
| 消息通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅现已支持保留完整的通道匹配模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新内容 {#release-0-4-15}

| 如果您希望…… | 请从这里开始 |
| --- | --- |
| 在单个项目中与多个智能体协作 | 创建协作室，指定负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 实现运维操作自动化 | 绘制事件流、预览示例事件，并在激活前审阅其下一修订版本。其他已注册控制器也可接收未激活草稿以供自行审阅。[事件流](../omnitron/flows.md) |
| 排查节点为何触发存储告警 | 在 Console 中查看上报该告警的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间主动让出执行权，并且无需加载渲染器即可直接提供已发布的文档代次。[大型语料库渲染](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、版本保留、Netron React 以及 Prism 相关改进。如需查看完整变更列表及早期版本记录，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)。

## 将已安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为你的应用实际使用的包。
2. 打开对应的 Git 标签，其清单文件声明了受支持的运行时及对等依赖（peer dependency）范围。
3. 对于标注为 **main** 的变更，请在依赖这些变更前先检查所列出的提交。**设计提案（Design proposal）**表示该规范仍有待完成的实现工作。

### 包版本如何对齐 {#per-package-versioning}

Xec 发布工作流在准备发布时，会将已编写的 **Unreleased**（未发布）说明提升为带版本号的章节。本仓库对这组发布的包使用统一的发布版本号。Xec 和 Kysera 等独立项目各自维护自己的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性 {#pre-10-exception}

1.0 之前的次版本（minor release）可能会变更公共契约。在升级独立部署的服务时，请一并检查客户端与服务端。

## 规划升级 {#upgrade-guides}

请阅读中间跨越的变更日志条目、锁定依赖图，并测试你的项目所使用的执行路径。更新运行时还需要兼容的应用构建产物以及经过验证的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对你的应用所使用的路径，对比两个对应标签的变更日志、公共类型声明与迁移说明。[迁移指南](../titan/migrations/index.md)描述了具体的迁移过渡方案，并标明了尚处于提案阶段的设计。

### 检查支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列出了可用于提交漏洞报告的受支持发布分支。

## 关注发布动态 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签为准确定版本的发布日期。[包注册表](../getting-started/package-registry.md)记录的是迁移归档的导入时间。在对比不同发布版本时，请核对确切的包版本号与完整性校验信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个包的信息，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

你可以在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
