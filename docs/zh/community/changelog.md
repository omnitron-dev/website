---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发行说明"
description: "Omnitron 各版本发布内容、对应源码位置以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "62ce4ac855c01b6b"
---

# 发行说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了 [Omnitron 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48) 中的 35 个包。
本页重点介绍影响环境配置、应用代码和运维操作的变更。
如需查看所有版本的完整记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)。

## 0.4.48 版本发布内容 {#where-to-find-release-notes}

| 领域 | 检查项 |
| --- | --- |
| 绑定受信任存储执行器、带凭据日志及预检任务覆盖度 | 新增的 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）会将一个受信任执行器挂载到专用的已安装 Titan 工作进程上，并在停机前完成挂载结算；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 会传入实际加载的根构造函数。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、只读的 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在发生容量拒绝时持续保留就绪预留直至调用 `declineReady`；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 可在不预留空间的情况下检查覆盖度（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 会在结算配额前拒绝非 200 响应或带有下界参数（`StartAfter`/`Delimiter`）的 S3 列举分页。 |
| 加固可选 JSON-RPC 健康探测与原生探测验收 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增可选的 `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` 整进程组看门狗，配合流式 `jq --stream` 拒绝重复顶层信封字段及嵌套深度 `> 64` 的响应），并且冷启动基础设施预览会区分 `'probe-pending'` 与 `'probe-unverified'`，以便未变更的在线分配可在启动后观测截止时间内完成结算。 |
| 在确认验收后淘汰过时归档、重复上传与本地缓存 | 控制器默认私有存储中已确认的部署会自动[淘汰未被引用的过时应用归档](../omnitron/releases.md#retain-recoverable-artifacts)（仅在两次确认替换后释放已消耗的授权，同时保留回滚、`statics/`、清单和准备日志）；重复的远程准备操作会复用已验证路径而不创建额外的 UUID 目录；[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 会将验收后清理交给独立工作进程（`runtime/accepted-cleanup.json`），沿未中断的所有者交接链释放本地角色引用；Linux 验收则仅淘汰已验证的重复收件箱/接收器上传及单个失效的 `.install-*` 副本。 |
| 完善 Linux 系统/用户对纳管、封存、磁盘用量与分段下载 | `OmnitronNodes`（共 56 个方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 和 `sealSystemPreparation`，同时配套提供 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及面向 GitHub 发布包下载（`xec release --receive`）的[有界分段恢复](../omnitron/release-readiness.md#final-npm-qualification)。SDK 检查支持通过动态工作线程借用并行处理最多三个根目录，本地依赖复用扩展至跨 `pnpm exec` 检出目录、单个新增子路径导出以及 APFS 存储写入顺序。 |
| 在 Prism 表格、对话框、筛选器与可滚动标签页中保持键盘焦点 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 可在展开的详情行内保留带键焦点（`data-keyed`），跨页面加载及后续空页面恢复键盘分页焦点，在中断读取时关闭已打开的每页条数菜单，并为分组键添加前缀（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 在忙碌状态下将焦点挽回至 `[role="dialog"]` 并忽略长按 Enter 的重复触发；`<TableViewport>` 跳过嵌套的 `combobox`/`option` 控件与长按按键重复；`<FilterToolbar>` 将防抖后的搜索编辑绑定到 `searchKey`；可滚动 `<Tabs>` 则确保内嵌焦点轮廓不被裁剪（`outlineOffset: -4`）。 |

## 0.4.47 版本发布内容 {#release-0-4-47}

| 领域 | 检查项 |
| --- | --- |
| 撤回未认领存储任务、恢复已证实提交并隔离交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `declineReady`（将未认领的 `'ready'` 任务原子转换至 `'withdrawn'` 并确认 `declined-ready` 结算）和 `recoverCommitted`（在严格更新的执行授权下，于意外的隔离所有者丢失后执行单次尝试结算）。`runStorageBatch` / `bindStorageJob` 会在执行前通过 `storageStatus` 校验已持久化的 `jobVersion`、`withdrawalDigest` 和 `outstandingTopology`，守护进程则会在交接或重启前排空未结算的存储占用（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前缀扫描、单次尝试版本删除及路由校验 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、无缓存的 `ListObjectsV2` 清单扫描，遇不完整分页或排序错误即失败）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（删除未确认时抛出 `S3DeleteVersionOutcomeUnknownError`；绝不回退为仅按键删除），并收紧了单次尝试 `PUT`、`HEAD` 和 `GET` 请求对固定目标键/方法/路径/主机的校验。 |
| 在单次 Fleet 评审下暂存并移交 Linux 用户管理器服务 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增 `user-operator`、`user-pair-prepare`、`user-pair-import` 和 `user-pair` 操作（由 `OmnitronNodes` 管理 RPC 和 `stack maintenance --user-hold` 提供支持），同时 [`xec host-operator --user-pair` 和 `xec update deploy`](../omnitron/cluster.md) 在同一次部署评审（`verifyManagedBoot`）下协调 `kind: 'user'` 后端暂存与常驻用户管理器交接，并新增 `fleet rollout system-transition observe-external` 和 `xec update supersede-deploy` 用于协调独立验收的安装。 |
| 复用已验证的本地运行时、增量构建与共享 SDK 归档 | 仅涉及控制器的变更会保持无关 Turbo 构建键不变（`OMNITRON_DEV_BUILD_ENV` 可配置额外构建环境变量白名单），`xec update local-auto` 可复用已验证的 `--dry-run` 计划，`copyRuntimeTree` 并行复制互不依赖的包并保留 Node 22 二进制文件，[SDK 恢复镜像](../omnitron/releases.md#local-sdk-development-and-registry-deployments)将 `>= 8 MiB` 的 `node_modules` 作为带索引的 format-1 归档流式传输并在多个读取方之间共享归档校验，而 GitHub 原生构建产物则以有界分段方式下载（`xec update fetch --baseline-catalog`）。 |
| 加固 Prism 焦点/分页/确认防护与 Console 发布协调 | [Prism](../frontend/prism/components.md) 封装了 `Select`/`TextField` 和 `Field.Select`，可在快速重新打开时无需重新挂载即可重置菜单焦点，在 `AdminDataTable` 刷新期间保留带键行焦点，在每页条数固定时隐藏选择器（`usePageSizeOptions`），并在 `ConfirmDialog` 中同步防止重复提交或关闭。[Console](../omnitron/console.md) 记录各标签页提交标记以阻止重复部署/发布，在不重发启动命令的情况下轮询未确认的启动任务，上报 `preflightSelectionRevision`，并在加载失败时保持先前 Pipelines 页面仍可访问。 |

## 0.4.46 版本发布内容 {#release-0-4-46}

| 领域 | 检查项 |
| --- | --- |
| 持久化有界存储批准并协调中断的任务 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 和 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 允许受信任调度器持久化经 HMAC 密封的有界批准记录（默认 `1024` 条、`25.75 MiB` 配额、`StorageJournalFullError`），通过 `observedSettlement: true` 与写入后即时结算（`settleStorage({ ticket, outcome, snapshot })`）预留共享容量，在结算前验证当前所有者，在最终回执读取时若访问权限过期仍保留结算资格，并按业务 ID 恢复中断的工作（`reconcile`）。需要私有 `0700` POSIX 目录及 `node:sqlite` 防御模式（已测试基线：Node.js `24.13.0`，参见[兼容性](../reference/compatibility.md)）。 |
| 在指标采集期间保护虚拟主机预留容量并限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 会在开启 PostgreSQL 指标写入事务前检查 `vm` 和 `backing` 存储根并扣除未结算预留（在保留策略持续运行的同时额外保留 `1/16` 空间），通过 `3×`/`2×` 滞回策略自适应调整归档周期（承压时 `60 s`，余量充足且存在并发 `/metrics` 抓取时 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清晰上报 `sampledOut` 而不触发告警，并从 `getLatest()` / `getSnapshot()` 中排除导出器抓取仪表指标。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限为 `flushInterval` 的有界自动刷新重试退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目标并强制要求无歧义的写入/删除回执 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增 `S3Destination`、`S3Adapter.createVerified` 和 `assertDestination`，在每次请求与重试前固定存储桶、显式 HTTP/HTTPS 源站、区域及寻址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（发出后遇到结果不明确失败时抛出 `S3PutOutcomeUnknownError`，缺少或为空 ETag 时抛出 `S3PutAcknowledgementError`）；并在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中对每批执行严格的 1 对 1 键核算。 |
| 在 Prism `AdminDataTable` 中分离初始读取、刷新与空页面状态 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增可选的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 和 `paginationLabels.previousPage`：通过抑制过早显示总数使待定页面保持中性状态，在刷新期间使用 `inert` 结合捕获阶段门户拦截使已确认行保持只读（同时保留 `Tab`/`Escape` 按键行为），要求调用方在查询或范围变更时清空行并切换至 `loading` 状态，并在后续空页面上保留向后翻页的 `Previous page` 导航。 |
| 校验 SHA-1/SHA-256 消费端提交并保留首次切换的 Prism 回滚补丁 | [SDK 切换与 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 支持同时校验 SHA-1（40 位十六进制）和 SHA-256（64 位十六进制）格式的完整消费端 Git 对象 ID，同时框架提交仍保持 SHA-1；在没有先前 SDK 回执的首次限定范围仓库源切换中，可保留一个精确的已提交 `@omnitron-dev/prism` 补丁用于回滚（`plan.before.rollbackPatch` 以及 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），并且仅含完整性校验信息的 lockfile 包条目也已进行显式建模。 |

## 0.4.45 版本发布内容 {#release-0-4-45}

| 领域 | 检查项 |
| --- | --- |
| 加固本地存储准入、原生探针与 Docker 恢复 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 与 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化的控制器预留来管控并发磁盘与 MinIO 增长；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 按需检查已挂载的卷；原生 Docker 探针（`probe-unverified`）和 Console 中的**检查空间** / **未就绪**验证新容器的健康检查；本地 Docker exit-255 恢复和 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可恢复检出网关。 |
| 新增集群容量策略、Fleet 调度保留与 Console 工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 与 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 计算副本预算，并在超出预留容量前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 管理精确端点的调度保留（`OmnitronFleet`：9 个方法）。[Console](../omnitron/console.md) 新增可折叠的**按项目**仪表盘分组、设置与备份中可加书签的 `?tab=` 链接、共享指标历史读取器、**副本容量**、**移除注册**、带审核摘要的作用域化**发布 → 清理**，以及按会话隔离的 Studio 草稿。 |
| 统一无人值守部署、Linux 直接升级与 SDK 重新认证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 与 `xec update host-auto` 协调直接冷态 A→C Linux 系统替换（包括 systemd 249 以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 与 `sdk status --explain` 在 APFS-UUID 回执上确认保留启动和 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 验证已准备的本地发布迁移，而 `--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与 PM 约束 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 现在默认仅尝试一次，并要求按调用传入 `hints.idempotent: true` 才会触发故障转移；新增 `setBackendDraining`、`hints.signal` 和 `getBackendCallFailure`。HTTP 传输层使用 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增方法作用域的 ES256 读取令牌，[`PreparedWork`](../titan/application/shutdown.md) 门控 `activation: 'after-ready'`，[`checkResponseCompatibility`](../titan/validation/contracts.md) 检查发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有界 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、缓冲前标签预算以及加固的 `MetricsRpcService` 授权；[`titan-storage`](../titan/modules/storage.md) 修复 `S3Adapter.exists()` 错误传播并新增 `AbortSignal` 和 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现 `heartbeat.maxMissed` 与未确认派生交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时关闭模块自有的独立 Redis。 |
| 确认 Netron 订阅与读取修订版，并加固 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被动禁用 `useQuery` 观察者，以及经过确认的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增命名后端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 帧封装以及加固的多标签页主节点选举（`pagehide`/`freeze` 交接、心跳、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝不可读的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 和 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 验证搜索锚点并提示缺失的章节翻译（`resolveSearchSelection`）。 |

## 0.4.44 版本发布内容 {#release-0-4-44}

- **0.4.44** 引入了有界本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、经过确认的原生 WebSocket 订阅以及 `QueryRead` 修订版。**0.4.45** 完成了直接 Linux A→C 部署路径、已准备的本地发布迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID SDK 回执、Console **按项目**分组及**检查空间** / **未就绪**诊断，并将工作区版本锁定升级至 pnpm `12.31.0`、Xec `^0.13.11` 和 Kysera `0.10.8`。

## 0.4.43 版本发布内容 {#release-0-4-43}

| 领域 | 检查项 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探针凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选启用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 和 `probeNetrcAuth`（`'basic' \| 'digest'`），并与 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 配合使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 报告按当前容器实例过滤的 `startedAt` 与 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限定发布门禁超时、并行化 SDK 保留并追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 设置固定到 Git 并在每个门禁前重新检查的单门禁截止时间（`1..1440` 分钟，默认 `120` 分钟）。SDK 保留机制以每 2 秒一次的进度输出并行执行复制与哈希计算，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 验证已接受的 `local-sync` 更新链（`registrySdk`），而[后端交接](../omnitron/backend-handoff.md#replace-the-backend)会同时验证候选与回滚制品以及 guardian `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的高亮/扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具和资源挂载到应用自有的 `McpServer`，具备每工具 128 个元素的限制与原子冲突回滚。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`，`CodeBlock` 中止被取代的高亮任务并折叠未设样式的尾部，`DocumentCode` 增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 在分页边界中止已取消的 SQL 扫描。 |
| 收紧 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代合并并发缓存检查，并隔离被放弃的 DB/Redis 驱动探针。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 隔离嵌套/外部事务，并将 PostgreSQL 终结重试限制为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 和 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、在达到 50,000 个标签对时仅写入 L1 的溢出策略、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行回写以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器之后对已确认的监听器生成快照，并验证匹配的 `@omnitron-dev/eventemitter` 版本。 |
| 隔离浏览器敏感读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）会在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私有数据，且不参与 SSR 脱水。默认 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 必须携带 `idempotent: true`，HTTP 鉴权重试要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 下限，[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输层。 |
| 精简 Prism 路由包体积并提升无障碍访问性 | Prism 新增了九个针对性子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 和 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 与 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 和 `DateRangePicker` 字段。 |

## 0.4.42 版本发布内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染的样式。交互式示例仍按需加载。
- Netron React 与 Prism 可在显式访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可在 CLI 或 Console 中分别重置指标与运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷启动后无需启动应用程序即可检查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 检查要点 |
| --- | --- |
| 使用独立数据所有者演练增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 和 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）会针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证现行版本、候选版本及兼容回退版本，包含写入隔离、按月分区检查以及持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 可暂存同一 SDK 处理程序的回退，而 `reviewRegistryCliRelease` 用于验证历史注册表迁移程序。 |
| 在已提交迁移之间运行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 和 `afterMigrationPrefix` 回调，共享同一个会话咨询锁、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 可应用包含目标在内的前缀迁移。 |
| 协同编辑实时文档并开展结构化评审工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 将 `LumenService` 扩展至涵盖 14 个迁移（`lumen_001`–`lumen_014`）的 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚点讨论与 @ 提及、修改建议、条件评审路线/阶段/法定人数/提醒/升级/再平衡、评审概览/分析流、个人收件箱已读回执，以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md)新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射到 Markdown 源码并追踪数学证明备选方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 用于精确的 UTF-16 源码到文本投影（参见[编写文档](../lumen/authoring.md#programmatic-ast-and-ui)），`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物与多证明支持重算功能（参见[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 在收到最终的 401/403 响应时会清除常规和无限查询条目及 `keepPreviousData`，并在调用 `setError` 时取消挂起的读取操作；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）在导出 `isAuthError` 的同时一并导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、工作流、容器、链路追踪与仪表盘 | 统一告警与工作流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 和 `ReviewDialog`）、告警规则的乐观修订保护（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到链路追踪导航、项目与流水线搜索、过期就绪状态失效以及键盘仪表盘编辑功能。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 检查要点 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区作用域 | 侧边栏和命令面板将控制器与项目任务分组为五个部分。全新的**备份**页面（`/backups`）展示覆盖率、可搜索的归档记录与操作回执。编辑节点的 SSH 目标会清除先前凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会对照线上挂载文件审查两次 Git 提交之间的单处 `lua/*.lua` 变更，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直接网关上传 | 接收方以已注册的服务账户（`0600`）写入传入归档，并在发布前验证文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在被拒绝后执行经审查的单次仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活操作。受管的 macOS 用户安装会验证已卸载的进程监控状态，并支持在已恢复的源进程退出后运行 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限定优雅关闭的超时边界 | 直接调用 `app.stop({ timeout })` 会在流量排空、生命周期钩子、关闭任务、资源释放、Netron 停止及清理处理程序之间共享同一个单调递增截止时间。 |
| 保持 UI 中的焦点与滚动行为可预期 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在桌面端接管视图时会关闭抽屉并释放焦点陷阱与滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph)根据标题为其展开对话框设置标签，并在关闭时将焦点返回至展开按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation)在水合期间保持当前聚焦面板处于激活状态，并在指针按压期间推迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 检查要点 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交操作现在会等待每条确认并在失败时中止。请单次使用每个批次并核对先前的副作用。 |
| 保留未保存的工作内容 | [Prism 更新通知](../frontend/prism/components.md#update-notices)会将新构建与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留编辑器的同时重新加载页面的选项。 |
| 诊断重启问题 | 读取就绪状态时请结合[启动代次](../omnitron/console.md#which-launch)进行判断。日志历史可跨越重启周期保留。访问被拒绝时将清除受影响的快照。 |
| 优化首屏绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url)支持预加载带指纹的字体并共享相同的 CSS URL。Prism 会在激活前将当前活动页面定位在侧边栏中。 |
| 审查更新的分支 | 为单次更新[固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不变。 |
| 验证早期基础设施证据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 观测结果验证完整的历史回执。原生交付同时为归档校验与解压预留预算。 |

## 0.4.38 版本更新内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装包 | 工作站和 CI 无需登录即可[下载软件包](../getting-started/package-registry.md)。发布仍需使用受管发布者。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前等待即时监听器响应。消费者仍需处理重复事件。 |
| 更新网关 | 经审查的[网关变更](../omnitron/releases.md#prepare-gateway)可在兼容主机上暂存单个现有的 OpenResty Lua 模块。审查范围涵盖运行中的工作进程、两个目录树及回退版本。 |
| 评估启动失败 | 保留的部署路径会检查全新的 HTTP 探测结果。多次看到相同的缓存失败结果不能作为授权回滚的依据。 |
| 恢复发布 | 如果仅缺失 GitHub Release，请在修复前[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直接网关可在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审查的注册表 SDK 过渡机制，并支持在应用持续运行期间准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 新增了针对已挂载视图的查询移除与缓存清理功能。

## 0.4.17 版本更新内容 {#release-0-4-17}

| 领域 | 对您的变更影响 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并离线保存一次性恢复码。随后已配对的应用可替换所有者密码并撤销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可要求使用随应用一同提交的 SDK 归档。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发包，并通过 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会完整保留包含 Unicode 字符、空格及字面百分号转义的键名。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新内容 {#release-0-4-16}

| 领域 | 对您的变更影响 |
| --- | --- |
| 远程部署 | 连接中断时，控制器可利用接收节点的启动结果和已校验文件进行重试。部分启动成功时会报告已上线的应用程序。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均保留表头和列对齐方式。代码注释在亮暗两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即遵循当前主题。[Lumen](../lumen/architecture.md) |
| React 应用 | Prism 在重建 Provider 列表时保留子组件状态。Netron 按客户端隔离默认内存会话，并在其 React 客户端与身份验证 Provider 中遵循显式配置的浏览器存储。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的通道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新内容 {#release-0-4-15}

| 如果您想要… | 从这里开始 |
| --- | --- |
| 在单个项目中与多个智能体协作 | 创建房间、选择负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化某项操作 | 绘制工作流、预览示例事件，并在激活前审查其下一修订版本。另一个已注册的控制器可以接收非激活状态的草稿以供自行审查。[事件流](../omnitron/flows.md) |
| 排查节点发出存储告警的原因 | 在 Console 中检查上报问题的 Linux 节点的 RAID 与 NVMe 观测信息。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间主动让出执行权，且无需加载渲染器即可提供已发布的代次。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

本版本还涵盖控制器更新、版本保留、Netron React 与 Prism 相关改进。如需查看完整列表及早期版本记录，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)。

## 将已安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为你的应用所使用的包。
2. 打开对应的 Git 标签。其中的清单文件声明了受支持的运行时及对等依赖（peer dependency）范围。
3. 对于标记为 **main** 的变更，请先检查所指明的提交再对其产生依赖。**设计提案**表示该规范仍有待实现的工作。

### 包版本的对应关系 {#per-package-versioning}

Xec 发布工作流在准备发布时，会将已编写的 **Unreleased** 说明提升至对应版本章节中。该仓库对所发布的一组包使用统一的发布版本号。Xec 和 Kysera 等独立项目拥有各自独立的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 前版本的兼容性 {#pre-10-exception}

1.0 之前的次版本更新可能会变更公共契约。升级独立部署的服务时，请同时检查客户端与服务端。

## 规划升级 {#upgrade-guides}

阅读中间版本的变更日志条目，锁定依赖关系图，并对项目使用的路径进行充分测试。运行时更新同样需要兼容的应用构建以及经过验证的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对你的应用所依赖的路径，对比两个版本标签之间的变更日志、公共声明和迁移说明。[迁移指南](../titan/migrations/index.md)描述了具体的过渡方案，并标明了尚处于提案阶段的设计。

### 检查支持范围 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)说明了接受漏洞报告的受支持发布版本线。

## 关注发布动态 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签为准确定版本的发布日期。[包注册表](../getting-started/package-registry.md)记录的是已迁移归档包的导入时间。比较不同发布版本时，请核对确切的包版本号和完整性校验信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
