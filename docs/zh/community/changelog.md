---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "Omnitron 各版本的新增功能、对应源码位置以及如何规划升级。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx) 涵盖了 [Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46) 中的 35 个包。
本页重点介绍影响环境配置、应用代码和运维的变更。
如需查看每个版本的完整记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)。

## 0.4.46 版本新增内容 {#where-to-find-release-notes}

| 领域 | 关注要点 |
| --- | --- |
| 持久化有界存储审批并协调中断的任务 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 与 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 允许受信任的调度器持久化经 HMAC 密封的有界审批记录（默认 `1024` 条、`25.75 MiB` 配额、`StorageJournalFullError`），通过 `observedSettlement: true` 和写入后新鲜结算（`settleStorage({ ticket, outcome, snapshot })`）预留共享容量，在结算前校验当前所有者，在最终读取回执时即使访问权限过期也保留结算资格，并按业务 ID 恢复中断的任务（`reconcile`）。需要私有的 `0700` POSIX 目录和 `node:sqlite` 防御模式（已测基线：Node.js `24.13.0`，参见[兼容性](../reference/compatibility.md)）。 |
| 在指标写入期间保护虚拟主机预留容量并限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 在开启 PostgreSQL 指标写入事务前会检查 `vm` 和 `backing` 存储根目录并减去未结算的预留容量（在保留策略持续运行的同时额外保留 `1/16` 缓冲），通过 `3×`/`2×` 迟滞机制自适应调整归档频率（承压时 `60 s`，余量充足且并发执行 `/metrics` 抓取时 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清晰上报 `sampledOut` 而不触发告警，并将导出器抓取仪表指标排除在 `getLatest()` / `getSnapshot()` 之外。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限为 `flushInterval` 的有界自动刷新重试退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目标并强制执行无歧义的写入/删除回执 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 和 `assertDestination`，用于在每次请求和重试前固定存储桶、显式 HTTP/HTTPS 源站、区域及寻址模式；新增了 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在请求发出后发生结果不明的失败时抛出 `S3PutOutcomeUnknownError`，在 ETag 缺失或为空白时抛出 `S3PutAcknowledgementError`）；并在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中对每批次的键执行严格的一对一账目核对。 |
| 在 Prism `AdminDataTable` 中区分初始加载、刷新与空页状态 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增可选的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 和 `paginationLabels.previousPage`：通过抑制过早展示总数使待定页面保持中性状态，在刷新期间使用 `inert` 结合捕获阶段门户拦截将已确认行保持为只读（保留 `Tab`/`Escape` 导航），要求调用方在查询条件或作用域变更时清空行数据并切换为 `loading`，并在后续空白页上保留向后翻页的 `Previous page` 导航。 |
| 校验 SHA-1/SHA-256 消费端提交并保留首次切换时的 Prism 回滚补丁 | [SDK 切换与 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 同时支持 SHA-1（40 位十六进制）和 SHA-256（64 位十六进制）格式的完整消费端 Git 对象 ID 校验，同时保持框架提交为 SHA-1；在尚无历史 SDK 回执的首次作用域仓库切换中，可保留一个精确已提交的 `@omnitron-dev/prism` 补丁用于回滚（`plan.before.rollbackPatch` 以及 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），并对仅含完整性校验信息的 lockfile 包条目进行了显式建模。 |

## 0.4.45 版本新增内容 {#release-0-4-45}

| 领域 | 关注要点 |
| --- | --- |
| 加固本地存储准入、原生探针与 Docker 恢复机制 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 以及 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化的控制器预留机制管控并发磁盘与 MinIO 容量增长；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 支持按需检查已挂载卷；原生 Docker 探针（`probe-unverified`）以及 Console 中的 **检查空间（Check space）** / **未就绪（Not ready）** 用于验证新容器的健康检查；本地 Docker exit-255 恢复机制与 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可恢复工作区（checkout）网关。 |
| 新增集群容量策略、Fleet 调度冻结与 Console 工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 与 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 可计算副本预算并在触及预留容量上限前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 用于管理精确端点的调度冻结（`OmnitronFleet`：9 个方法）。[Console](../omnitron/console.md) 新增了可折叠的**按项目（By project）**仪表盘分组、设置与备份页中可收藏为书签的 `?tab=` 链接、共享指标历史读取器、**副本容量（Replica capacity）**、**移除注册（Remove registration）**、带有审阅摘要的作用域**发布 → 清理（Releases → Prune）**，以及按会话隔离的 Studio 草稿。 |
| 统一无人值守部署、Linux 直接升级与 SDK 重新认证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 与 `xec update host-auto` 协调 Linux 系统的直接冷切换 A→C 替换（包括 systemd 249，以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 与 `sdk status --explain` 在 APFS-UUID 回执上确认保留启动（preserve launches）及 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 验证已准备好的本地发布迁移，而 `--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与进程管理（PM） | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 现在默认仅尝试一次，需要按次调用传入 `hints.idempotent: true` 才会触发故障转移；新增 `setBackendDraining`、`hints.signal` 和 `getBackendCallFailure`。HTTP 传输层使用 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增了方法作用域的 ES256 只读令牌，[`PreparedWork`](../titan/application/shutdown.md) 门控 `activation: 'after-ready'`，[`checkResponseCompatibility`](../titan/validation/contracts.md) 用于校验发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增了有界 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、缓冲前标签预算以及加固的 `MetricsRpcService` 授权；[`titan-storage`](../titan/modules/storage.md) 修复了 `S3Adapter.exists()` 的错误传播并新增 `AbortSignal` 与 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现了 `heartbeat.maxMissed` 与未确认派生（unconfirmed-spawn）交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增了 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时关闭模块自有的独立 Redis。 |
| 确认 Netron 订阅与读取版本号并加固 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、无需 `queryFn` 的被动禁用态 `useQuery` 观察者，以及已确认的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名后端排空（draining）、`HttpRefusalError`、位置参数格式的 `WebSocketPeer` 帧封装，以及加固的多标签页主节点选举（`pagehide`/`freeze` 交接、心跳、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝不可读的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 和 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 校验搜索锚点并显式提示缺失的章节译文（`resolveSearchSelection`）。 |

## 0.4.44 版本新增内容 {#release-0-4-44}

- **0.4.44** 引入了有界本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、已确认的原生 WebSocket 订阅以及 `QueryRead` 版本号。**0.4.45** 完善了 Linux 直接 A→C 部署路径、已准备的本地发布迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID 的 SDK 回执、Console **按项目（By project）**分组以及 **检查空间（Check space）** / **未就绪（Not ready）**诊断功能，并将工作区锁定版本升级至 pnpm `12.31.0`、Xec `^0.13.11` 与 Kysera `0.10.8`。

## 0.4.43 版本更新内容 {#release-0-4-43}

| 领域 | 检查内容 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探针凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选的 `boundedProbe`、`requireResult`、`probeNetrcFile` 和 `probeNetrcAuth`（`'basic' \| 'digest'`），并与 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 配合使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 上报按当前容器实例周期过滤的 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制发布关卡超时、并行化 SDK 保留并追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 设置单关卡超时上限（`1..1440` 分钟，默认 `120` 分钟），绑定至 Git 并在每个关卡前重新校验。SDK 保留操作改为并行复制与计算哈希，每 2 秒输出一次进度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 校验已接受的 `local-sync` 更新链（`registrySdk`）；[后端交接](../omnitron/backend-handoff.md#replace-the-backend) 同时校验候选制品、回滚制品以及 guardian `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的语法高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具和资源挂载到应用自有的 `McpServer`，支持单工具 128 个元素上限与冲突原子回滚。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 支持传入 `{ signal }`，`CodeBlock` 会中止被取代的高亮任务并折叠未应用样式的尾部内容，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 在分页边界中止已取消的 SQL 扫描。 |
| 强化 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发缓存检查，并隔离被遗弃的 DB/Redis 驱动探针。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 隔离嵌套或外部事务，并将 PostgreSQL 终结重试限定为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 和 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、在达到 50,000 个标签对时仅写入 L1 的溢出策略、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行化回写以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器执行后对已确认监听器拍摄快照，并校验 `@omnitron-dev/eventemitter` 版本是否匹配。 |
| 隔离敏感浏览器读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）会在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私密数据，且不会参与 SSR 反水合。默认 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 必须具备 `idempotent: true`，HTTP 鉴权重试要求具备 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 最小等待下限，[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载所配置的传输层。 |
| 精简 Prism 路由打包体积并改进无障碍支持 | Prism 新增九个精准子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 以及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 和 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 和 `DateRangePicker` 字段。 |

## 0.4.42 版本更新内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染的样式。交互式示例仍按需加载。
- Netron React 与 Prism 可在显式访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可在 CLI 或 Console 中分别重置指标和运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 无需启动应用即可在冷启动后审查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 检查内容 |
| --- | --- |
| 使用独立数据所有者演练增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）校验现行版本、候选版本与兼容回退版本，支持写入者隔离、按月分区检查以及持久化恢复凭据。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 暂存同 SDK 处理程序回退路径，`reviewRegistryCliRelease` 校验历史注册表迁移程序。 |
| 在已提交迁移之间执行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增共享同一会话咨询锁、借用 `MigrationSqlClient`、借用 Kysely `db` 与 `advisoryLockKey` 的 `afterMigration` 和 `afterMigrationPrefix` 回调；`HardenedMigrationRunner.upTo(target)` 可执行包含目标版本在内的前缀迁移。 |
| 实时文档协作与结构化审阅工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 将 `LumenService` 扩展为横跨 14 个迁移（`lumen_001`–`lumen_014`）的 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚定讨论与提及、修改建议、条件审阅路由/阶段/法定人数/提醒/升级/再平衡、审阅概览与分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md) 新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射到 Markdown 源码并追踪数学证明备选方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange`，用于精确的 UTF-16 源码到文本投影（[编写指南](../lumen/authoring.md#programmatic-ast-and-ui)）；`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物与多证明支持度重算（[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 权限撤销时清除过时缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 在收到最终的 401/403 响应时同时清除常规查询条目、无限查询条目和 `keepPreviousData`，并在 `setError` 时取消待处理的读取；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）随 `isAuthError` 一同导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、流、容器、追踪与仪表盘 | 统一告警与流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 和 `ReviewDialog`）、告警规则上的乐观修订版本守卫（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到追踪的跳转导航、项目与流水线搜索、过期就绪状态失效以及键盘仪表盘编辑。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 检查内容 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区范围 | 侧边栏和命令面板将控制器与项目任务划分为五个分区。全新的 **Backups** 页面（`/backups`）展示覆盖率、可搜索的归档记录及操作回执。编辑节点的 SSH 目标会清除原有凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 针对当前挂载的实时文件审查两个 Git 提交之间的单个 `lua/*.lua` 变更，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直传网关上传 | 接收端以已注册的服务账号身份（`0600`）写入传入归档，并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway) 支持在被拒绝后执行一次经审查的仅静态内容重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活过程。受管的 macOS 用户安装环境会验证未加载的进程监管状态，并支持在已恢复源码退出后执行 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中的优雅停机耗时 | 直接调用 `app.stop({ timeout })` 会在排空、钩子、停机任务、资源释放、Netron 停止和清理处理程序之间共享同一个单调截止时间。 |
| 保持 UI 焦点与滚动行为的可预期性 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在桌面端接管视图时会关闭抽屉并释放焦点陷阱与滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph) 使用其标题标注展开后的对话框，并在关闭时将焦点返回至“展开”按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation) 在水合期间保持已聚焦面板处于激活状态，并在指针按压期间延迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 检查内容 |
| --- | --- |
| 提交 [Titan 事件批处理](../titan/modules/events.mdx#transactions) | 提交现在会等待每条确认回执并在失败时停止。每个批处理仅使用一次，并对先前产生的副作用进行对账协调。 |
| 保留未保存的工作内容 | [Prism 更新提示](../frontend/prism/components.md#update-notices) 将新版本构建与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供重新加载操作，同时保留编辑器中的内容。 |
| 诊断重启问题 | 查看就绪状态时请结合[启动代次](../omnitron/console.md#which-launch)分析。日志历史可跨越多次重启。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url) 可预加载带指纹的字体并共享相同的 CSS URL。Prism 会在激活前将当前页面定位到侧边栏中。 |
| 审查较新的分支 | 为单次更新[同时固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不变。 |
| 校验早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts) 可使用相同的 Docker 观测结果校验完整的历史回执。原生交付同时为归档校验与解压预留时间预算。 |

## 0.4.38 发布内容 {#release-0-4-38}

| 任务 | 变更 |
| --- | --- |
| 安装包 | 工作站和 CI 可以[无需登录即可下载包](../getting-started/package-registry.md)。发布仍需通过托管发布器进行。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前，先等待直接监听器完成处理。消费者仍需处理重复事件。 |
| 更新网关 | 经过审查的[网关变更](../omnitron/releases.md#prepare-gateway)可以在兼容主机上暂存一个现有的 OpenResty Lua 模块。审查范围涵盖正在运行的工作进程、两棵目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到相同的缓存失败结果不足以授权执行回滚。 |
| 恢复发布 | 如果仅缺少 GitHub 发布版本，请先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)，然后再进行修复。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可以在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经过审查的注册表 SDK 过渡机制，并支持在应用程序持续运行的同时准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除和缓存清除功能。

## 0.4.17 发布内容 {#release-0-4-17}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥，并将一次性恢复码离线保存。此后，已配对的应用程序可以替换所有者的密码并吊销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可以要求使用随应用程序一同提交的 SDK 归档。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发包，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格以及字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 发布内容 {#release-0-4-16}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 远程部署 | 当连接断开时，控制器可以利用接收节点的启动结果和已校验的文件进行重试。部分启动会报告已经在线的应用程序。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均能保留表头与列对齐方式。代码注释在浅色和深色两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即跟随当前激活的主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当提供者列表重建时，Prism 会保留子组件状态。Netron 会按客户端隔离默认内存会话，并在其 React 客户端与认证提供者中遵守显式指定的浏览器存储方式。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知 | 在启动过程中关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 发布内容 {#release-0-4-15}

| 如果您希望…… | 请从这里开始 |
| --- | --- |
| 在一个项目中与多个智能体协作 | 创建一个协作室、选择负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化某项操作 | 绘制流程、预览示例事件，并在激活前审查其下一个修订版本。另一个已注册的控制器可以接收尚未激活的草稿以供其自行审查。[事件流](../omnitron/flows.md) |
| 排查节点为何触发存储告警 | 在 Console 中检查上报该告警的 Linux 节点的 RAID 和 NVMe 观测数据。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间主动让出执行权，并且无需加载渲染器即可直接提供已发布的文档代际。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、版本保留、Netron React 以及 Prism。如需查看完整列表及早期版本，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)。

## 将安装版本对应到源码 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为您的应用程序实际使用的包。
2. 打开对应的 Git 标签。其清单文件声明了受支持的运行时及对等依赖范围。
3. 对于标注为 **main** 的变更，请在依赖它们之前先检查所指明的提交。**Design proposal** 表示仍有待实现工作的规范。

### 包版本如何对齐 {#per-package-versioning}

在准备发布时，Xec 发布工作流会将已编写的 **Unreleased** 说明归入带版本号的章节。本仓库对整套发布包使用统一的发布版本号。Xec 和 Kysera 等独立项目则拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性 {#pre-10-exception}

1.0 之前的次要版本可能会变更公共契约。在升级独立部署的服务时，请一并检查客户端和服务端。

## 规划升级 {#upgrade-guides}

请阅读跨度期间的所有变更日志条目、锁定您的依赖关系图，并充分测试项目所依赖的执行路径。运行时更新还需要兼容的应用程序构建版本以及经过测试的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

请对比两个标签版本之间的变更日志、公共声明以及针对您应用程序所用路径的迁移说明。[迁移指南](../titan/migrations/index.md)详细描述了具体的过渡方案，并标明了尚处于提议阶段的设计。

### 查看支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列出了接受漏洞报告的受支持版本线。

## 关注发布动态 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签来确定版本的发布日期。[包注册表](../getting-started/package-registry.md)记录了已迁移归档的导入时间。在对比不同版本时，请核对精确的包版本号和完整性校验值。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立查询某个包的版本，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

您可以在[包索引](../reference/packages.md)中按功能职责查找包，或在 [API 索引](../reference/api-index.mdx)中查阅公共符号。
