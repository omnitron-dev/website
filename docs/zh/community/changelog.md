---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "Omnitron 各版本的发布内容、对应源码的查找位置以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47) 中的 35 个包。
本页重点介绍影响环境搭建、应用代码与运维的变更。
如需查看每个版本的完整变更记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)。

## 0.4.47 版本发布内容 {#where-to-find-release-notes}

| 领域 | 关注要点 |
| --- | --- |
| 撤回未认领的存储任务、恢复已确认提交并隔离交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增了 `declineReady`（将未认领的 `'ready'` 任务原子性地转换为 `'withdrawn'`，并确认 `declined-ready` 结算）和 `recoverCommitted`（在发生意外的隔离所有者丢失后，于严格更新的执行授权下进行单次尝试结算）。`runStorageBatch` / `bindStorageJob` 会在执行前通过 `storageStatus` 校验已持久化的 `jobVersion`、`withdrawalDigest` 和 `outstandingTopology`，守护进程则会在交接或重启前排空未结算的存储持有（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前缀扫描、单次尝试版本删除与路由校验 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增了 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、无缓存的 `ListObjectsV2` 清单扫描，在分页不完整或排序错误时失败）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（在删除未获确认时抛出 `S3DeleteVersionOutcomeUnknownError`，且永不回退为仅按 key 删除），并收紧了单次尝试 `PUT`、`HEAD` 和 `GET` 请求上对固定目标 key/方法/路径/主机的校验。 |
| 在单次 Fleet 审核下暂存并移交 Linux 用户管理器服务 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增了 `user-operator`、`user-pair-prepare`、`user-pair-import` 和 `user-pair` 操作（由 `OmnitronNodes` 管理端 RPC 和 `stack maintenance --user-hold` 支持），同时 [`xec host-operator --user-pair` 与 `xec update deploy`](../omnitron/cluster.md) 在单次部署审核（`verifyManagedBoot`）下协调 `kind: 'user'` 后端暂存与常驻用户管理器交接，并新增 `fleet rollout system-transition observe-external` 和 `xec update supersede-deploy` 用于对账独立接受的安装。 |
| 复用已验证的本地运行时、增量构建和共享 SDK 归档 | 仅涉及控制器的变更会保留不相关的 Turbo 构建键（`OMNITRON_DEV_BUILD_ENV` 用于将额外构建环境变量加入白名单），`xec update local-auto` 会复用已验证的 `--dry-run` 计划，`copyRuntimeTree` 会重叠执行独立包复制并保留 Node 22 二进制文件，[SDK 恢复镜像](../omnitron/releases.md#local-sdk-development-and-registry-deployments)将 `>= 8 MiB` 的 `node_modules` 流式传输为带索引的 format-1 归档并在各读取端共享归档校验，且 GitHub 原生构建按有界范围下载（`xec update fetch --baseline-catalog`）。 |
| 加固 Prism 焦点/分页/确认防护及 Console 发布对账 | [Prism](../frontend/prism/components.md) 封装了 `Select`/`TextField` 和 `Field.Select`，以在快速重新打开时重置菜单焦点而无需重新挂载；在 `AdminDataTable` 刷新期间保留带 key 行的焦点；在固定分页大小时隐藏页大小选择器（`usePageSizeOptions`）；并同步防护 `ConfirmDialog` 以防止重复提交/关闭。[Console](../omnitron/console.md) 会记录按标签页划分的提交标记以阻止重复部署/发布，轮询未确认的启动任务而不再重发启动命令，报告 `preflightSelectionRevision`，并在加载失败时保持之前的 Pipelines 页面仍可访问。 |

## 0.4.46 版本发布内容 {#release-0-4-46}

| 领域 | 关注要点 |
| --- | --- |
| 持久化有界存储审批并对账中断任务 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 和 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 允许受信任的调度器持久化 HMAC 密封的有界审批（默认 `1024` 条目、`25.75 MiB` 配额、`StorageJournalFullError`），通过 `observedSettlement: true` 与写入后即时结算（`settleStorage({ ticket, outcome, snapshot })`）预留共享容量，在结算前校验当前所有者，在最终读取回执时即使访问权限过期也保留结算资格，并按业务 ID 恢复中断的工作（`reconcile`）。需要私有的 `0700` POSIX 目录和 `node:sqlite` 防御模式（已测试基线：Node.js `24.13.0`，参见[兼容性](../reference/compatibility.md)）。 |
| 在指标摄取期间保护虚拟主机预留并限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 会检查 `vm` 和 `backing` 存储根目录，并在开启 PostgreSQL 指标写入事务前减去未结算的预留（在保留策略持续运行的同时额外保留 `1/16` 预留空间）；通过 `3×`/`2×` 滞回自适应调整归档节奏（压力下为 `60 s`，在有充足余量的并发 `/metrics` 抓取下为 `5 s`）；在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中干净地报告 `sampledOut` 而不发出警告；并从 `getLatest()` / `getSnapshot()` 中排除导出器抓取指标。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限为 `flushInterval` 的有界自动刷新重试退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目标并强制执行无歧义的写入/删除回执 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 和 `assertDestination`，以在每次请求和重试前固定存储桶、显式 HTTP/HTTPS 源站、区域和寻址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在发送后发生歧义性失败时抛出 `S3PutOutcomeUnknownError`，在 ETag 缺失或为空时抛出 `S3PutAcknowledgementError`）；并在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中强制执行严格的一对一每批次 key 核对。 |
| 在 Prism `AdminDataTable` 中区分初始读取、刷新与空页 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增了可选的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 和 `paginationLabels.previousPage`：通过抑制过早显示总计使待定页面保持中性；在刷新期间使用 `inert` 加上捕获阶段 Portal 拦截将已确认行保持为只读（同时保留 `Tab`/`Escape`）；要求调用方在查询或作用域变更时清空行并切换至 `loading`；并在空置的后续页面上保留向后翻页的 `Previous page` 导航。 |
| 校验 SHA-1/SHA-256 消费端提交并保留首次过渡的 Prism 回滚补丁 | [SDK 过渡与 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 支持校验 SHA-1（40 位十六进制）和 SHA-256（64 位十六进制）格式的完整消费端 Git 对象 ID，同时保持框架提交为 SHA-1；在没有先前 SDK 回执的首次作用域注册表过渡中，可保留一个精确已提交的 `@omnitron-dev/prism` 补丁用于回滚（`plan.before.rollbackPatch` 与 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且仅含完整性校验的锁文件包条目现在已显式建模。 |

## 0.4.45 版本发布内容 {#release-0-4-45}

| 领域 | 核查内容 |
| --- | --- |
| 加固本地存储准入、原生探针与 Docker 恢复机制 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 与 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化的控制器预留机制对并发磁盘与 MinIO 增长进行准入控制；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 支持按需检查已挂载卷；原生 Docker 探针（`probe-unverified`）以及控制台的 **Check space** / **Not ready** 用于验证新容器的健康检查；本地 Docker exit-255 恢复机制与 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可恢复检出（checkout）网关。 |
| 新增集群容量策略、Fleet 调度保留与控制台工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 与 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 用于计算副本预算，并在触及预留容量阈值前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 用于管理精确端点的调度保留（`OmnitronFleet`：9 个方法）。[控制台](../omnitron/console.md)新增了可折叠的 **By project** 仪表盘分组、设置与备份页面中可加入书签的 `?tab=` 链接、共享指标历史记录读取器、**Replica capacity**、**Remove registration**、带审阅摘要的作用域级 **Releases → Prune**，以及按会话隔离的 Studio 草稿。 |
| 统一无人值守部署、Linux 直接升级与 SDK 重新鉴证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 与 `xec update host-auto` 用于协调直接冷切换 A→C 的 Linux 系统替换（包括 systemd 249 以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 与 `sdk status --explain` 可在 APFS-UUID 回执上确认保留启动（preserve launches）以及 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 用于校验已准备好的本地发布迁移，`--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与进程管理（PM）保证 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 现默认仅尝试一次，需要按调用传入 `hints.idempotent: true` 才会触发故障转移；新增 `setBackendDraining`、`hints.signal` 与 `getBackendCallFailure`。HTTP 传输层通过 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增方法作用域的 ES256 读取令牌，[`PreparedWork`](../titan/application/shutdown.md) 对 `activation: 'after-ready'` 进行门控，[`checkResponseCompatibility`](../titan/validation/contracts.md) 用于检查发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有界 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、预缓冲标签预算及强化的 `MetricsRpcService` 授权；[`titan-storage`](../titan/modules/storage.md) 修复了 `S3Adapter.exists()` 的错误传播，并新增 `AbortSignal` 与 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现了 `heartbeat.maxMissed` 与未确认启动（unconfirmed-spawn）交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时关闭模块自有的独立 Redis。 |
| 确认 Netron 订阅与读取修订版本，并加固 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、无 `queryFn` 时的被动禁用 `useQuery` 观察器，以及带确认状态的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增命名后端排空（draining）、`HttpRefusalError`、按位置编码的 `WebSocketPeer` 帧格式以及强化的多标签页主节点选举（`pagehide`/`freeze` 交接、心跳检测、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝无法解析的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 与 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 会校验搜索锚点并显式提示缺失的章节翻译（`resolveSearchSelection`）。 |

## 0.4.44 版本发布内容 {#release-0-4-44}

- **0.4.44** 引入了有界的本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、带确认状态的原生 WebSocket 订阅以及 `QueryRead` 修订版本。**0.4.45** 完善了直接面向 Linux A→C 的部署路径、已准备的本地发布迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID SDK 回执、控制台 **By project** 分组与 **Check space** / **Not ready** 诊断功能，并将工作区依赖版本锁定升级至 pnpm `12.31.0`、Xec `^0.13.11` 与 Kysera `0.10.8`。

## 0.4.43 版本发布内容 {#release-0-4-43}

| 领域 | 核查内容 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探针凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选开启的 `boundedProbe`、`requireResult`、`probeNetrcFile` 与 `probeNetrcAuth`（`'basic' \| 'digest'`），并与 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 配合使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 上报按当前容器生命周期实例过滤后的 `startedAt` 与 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限定发布门禁超时、并行化 SDK 保留清理并追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 为每个门禁设置截止时间（`1..1440` 分钟，默认 `120` 分钟），绑定至 Git 并在每个门禁执行前重新校验。SDK 保留机制采用并行复制与哈希计算并每 2 秒输出一次进度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 用于校验已接受的 `local-sync` 更新链（`registrySdk`），而[后端交接](../omnitron/backend-handoff.md#replace-the-backend)则会同时校验候选与回滚制品以及 guardian `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具与资源挂载到应用自有的 `McpServer` 上，具备单工具 128 元素上限及冲突原子回滚机制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 支持传入 `{ signal }`，`CodeBlock` 会中止已被替代的高亮任务并折叠未着色的尾部，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 会在分页边界中止已取消的 SQL 扫描。 |
| 收紧 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发的缓存检查，并隔离已放弃的 DB/Redis 驱动探针。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 对嵌套及外部事务进行隔离防护，并将 PostgreSQL 终结阶段重试限制为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 与 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、达到 50,000 个标签对时的仅 L1 溢出写入、`IL2CacheAdapter.expiresAt`、带绝对截止时间的序列化回写以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器之后对已确认监听器进行快照，并校验 `@omnitron-dev/eventemitter` 版本是否匹配。 |
| 隔离浏览器敏感读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私有数据，且不参与 SSR 注水/脱水序列化。默认 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现要求 HTTP `429` 必须携带 `idempotent: true`，HTTP 鉴权重试要求具备 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 最小延迟下限，[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输实现。 |
| 精简 Prism 路由打包体积并改善无障碍访问 | Prism 新增九个定向子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端无关的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 以及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 与 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 及 `DateRangePicker` 字段。 |

## 0.4.42 版本发布内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染的样式。交互式示例仍按需加载。
- Netron React 与 Prism 可在显式访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可以在 CLI 或控制台中分别重置指标与运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷启动后无需启动应用即可审阅本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 核查要点 |
| --- | --- |
| 使用独立数据所有者演练增量 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证现行版本、候选版本与兼容回退版本，并具备写入隔离（writer fencing）、按月分区检查以及持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 用于暂存同 SDK 处理器的回退，`reviewRegistryCliRelease` 用于验证历史注册表迁移程序。 |
| 在已提交迁移之间执行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 和 `afterMigrationPrefix` 回调，两者共享同一个会话咨询锁（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 则用于应用包含目标在内的迁移前缀。 |
| 实时文档协作与结构化审阅工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 通过 14 个迁移（`lumen_001`–`lumen_014`）将 `LumenService` 扩展至 38 个 RPC 方法，涵盖：支持断点续传游标的范围编辑、修订历史与恢复、锚定讨论与提及、修订建议、条件审阅路由/阶段/法定人数/提醒/升级/再平衡、审阅概览与分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md) 新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射至 Markdown 源码并追踪数学证明替代方案 | `@omnitron-dev/lumen-ast` 新增了 `projectTextRange`，用于精确的 UTF-16 源码到文本投影（[内容创作](../lumen/authoring.md#programmatic-ast-and-ui)）；`@omnitron-dev/lumen` 新增了 `CorpusGraph` 数学出版物与多证明支持度重算功能（[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 会在收到最终 401/403 响应时清除常规查询和无限查询缓存条目以及 `keepPreviousData`，并在调用 `setError` 时取消挂起的读取请求；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）在导出 `isAuthError` 的同时导出了 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、工作流、容器、链路追踪与仪表盘 | 统一的告警与工作流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 与 `ReviewDialog`）、告警规则的乐观修订版本保护（`expectedRevision`）、面向容器操作的 `expectedContainerId` 绑定、从日志跳转至链路追踪（Logs-to-Traces）导航、项目与流水线搜索、过期就绪状态失效处理以及仪表盘键盘编辑支持。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 核查要点 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区范围 | 侧边栏和命令面板将控制器与项目任务归类为五个部分。新增的 **Backups（备份）** 页面（`/backups`）展示了备份覆盖率、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标地址会清除先前凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会将两个 Git 提交之间单个 `lua/*.lua` 文件的变更与实时挂载的文件进行比对审查，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直连网关上传 | 接收端会以已注册服务账号的身份写入传入归档（权限 `0600`），并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway) 支持在上传被拒绝后进行经过审查的单次仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活过程。托管的 macOS 用户级安装会验证监管服务已卸载，并在恢复的源进程退出后支持 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限制优雅关闭耗时 | 直接调用 `app.stop({ timeout })` 时，排空（drain）、生命周期钩子、关闭任务、资源释放、Netron 停止以及清理处理程序将共享同一个单调截止时间。 |
| 保持界面中的焦点与滚动行为可预测 | 当桌面端接管布局时，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 会关闭抽屉面板并释放焦点捕获和滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph) 会使用标题标注其展开后的对话框，并在关闭时将焦点返回至 Expand 按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation) 在水合期间保持获得焦点的面板处于激活状态，并在指针按下期间推迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 核查要点 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交操作现在会等待每条确认响应并在失败时停止。每个批次仅限使用一次，失败后需协调先前的副作用。 |
| 保留未保存的工作内容 | [Prism 更新通知](../frontend/prism/components.md#update-notices) 将新版本构建通知与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供页面重载提示，同时保留已打开的编辑器。 |
| 诊断重启问题 | 查看就绪状态时请参照[启动代次](../omnitron/console.md#which-launch)。日志历史支持跨重启查询。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url) 支持预加载带指纹的字体并共享相同的 CSS URL。Prism 会在交互激活前于侧边栏中定位当前活动页面。 |
| 审查较新分支 | 为单次更新[同时锁定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不变。 |
| 验证早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts) 可使用相同的 Docker 观测结果验证完整的历史回执。原生交付机制将归档校验与解压均纳入预算考量。 |

## 0.4.38 版本更新内容 {#release-0-4-38}

| 任务 | 变更说明 |
| --- | --- |
| 安装软件包 | 工作站与 CI 现可[无需登录直接下载软件包](../getting-started/package-registry.md)。发布软件包仍需使用受管发布器。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前等待即时监听器完成处理。消费者仍需处理重复消息。 |
| 更新网关 | 经审查的[网关变更](../omnitron/releases.md#prepare-gateway) 可在兼容主机上暂存一个现有的 OpenResty Lua 模块。审查范围涵盖正在运行的工作进程、新旧两棵文件树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探针结果。多次观察到相同的缓存失败结果不足以触发回滚授权。 |
| 恢复发布 | 如果仅缺失 GitHub 发布版本，请在修复前[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务划分的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审查的注册表 SDK 过渡机制，并支持在应用程序持续运行期间准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘无障碍访问的源码复制功能。Netron React 为已挂载视图新增了查询移除与缓存清除功能。

## 0.4.17 版本更新内容 {#release-0-4-17}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 访问恢复 | 安装所有者现可注册通行密钥（passkey）并离线保存一次性恢复码。随后，已配对的应用程序可替换所有者密码并撤销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可要求随应用程序一同提交 SDK 归档文件。完成本地开发后，可使用 `omnitron sdk vendored` 恢复该分发版本，并通过 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作现会保留包含 Unicode 字符、空格和字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新内容 {#release-0-4-16}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 远程部署 | 当连接断开时，控制器可利用接收节点的启动结果和已校验文件进行重试。若为部分启动，系统会报告已上线的应用程序。[部署恢复](../omnitron/releases.md) |
| 文档系统 | Lumen 在 HTML、Markdown 和 PDF 输出中均会保留表头和列对齐格式。代码注释在明暗两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即跟随当前活动主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当 Provider 列表重建时，Prism 会保留子组件状态。Netron 按客户端隔离默认的内存会话，并在其 React 客户端与认证 Provider 中遵循显式指定的浏览器存储。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的通道匹配模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新内容 {#release-0-4-15}

| 如果您希望… | 从这里开始 |
| --- | --- |
| 在一个项目中使用多个智能体协同工作 | 创建协作房间、指定负责人并连接本地适配器。成员可以共享笔记并领取任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 实现操作自动化 | 绘制工作流、预览示例事件，并在激活前审查下一个修订版本。另一个已注册的控制器可接收未激活的草稿以供其独立审查。[事件流](../omnitron/flows.md) |
| 排查节点触发存储告警的原因 | 在 Console 中查看上报告警的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康度](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间让出控制权，且无需加载渲染器即可直接提供已发布的版本内容。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

本版本还涵盖控制器更新、发布保留策略、Netron React 以及 Prism 的相关改进。如需查看完整列表及早期版本记录，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)。

## 将安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为你的应用所使用的包。
2. 打开匹配的 Git 标签。其清单文件声明了受支持的运行时和对等依赖范围。
3. 对于标注为 **main** 的变更，请先检查所列明的提交再依赖它们。**设计提案（Design proposal）** 表示包含尚未实现工作的规范。

### 包版本如何对齐 {#per-package-versioning}

Xec 发布工作流会在准备发布时，将编写好的 **Unreleased（未发布）** 说明提升至带版本号的章节。该仓库对整套发布的包使用统一的发布版本号。Xec 和 Kysera 等独立项目拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性 {#pre-10-exception}

1.0 之前的次要版本（minor release）可能会变更公共契约。升级独立部署的服务时，请同时检查客户端和服务端。

## 规划升级 {#upgrade-guides}

阅读中间各版本的更新日志、锁定依赖关系图并测试项目所使用到的路径。运行时更新还需要兼容的应用构建以及经过测试的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对你的应用所使用的路径，对比两个带标签版本的更新日志、公共声明和迁移说明。[迁移指南](../titan/migrations/index.md) 描述了具体的过渡方案，并指出了提议中的设计。

### 检查支持范围 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions) 列明了接受漏洞报告的受支持发布分支。

## 关注版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签来确定版本的发布日期。[包注册表](../getting-started/package-registry.md) 记录了已迁移归档包的导入时间。比较版本时，请核对确切的包版本号和完整性校验信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
