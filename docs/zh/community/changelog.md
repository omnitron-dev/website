---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "Omnitron 的发布内容、对应源码位置以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "258dcb38be25f86c"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx) 涵盖了 [Omnitron 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49) 中的 35 个包。
本页重点介绍影响环境配置、应用代码及运维操作的变更。
如需查看每个版本的完整变更，请参阅[完整更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)。

## 0.4.49 版本发布内容 {#where-to-find-release-notes}

| 领域 | 关注要点 |
| --- | --- |
| 隔离私有 Docker 服务组并在执行后台任务前确认 worker 就绪 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) 会创建栈级无根（rootless）网桥，并配置 `restart: 'no'`、固定的无根卷、受限的回环 [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必需服务提升（`IServiceOverride.critical: true`）以及严格的认证探针（通过只读 `probe-netrc` 卷配置 `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）；切换 `networkMode` 现要求为当前启用的预配器（provisioner）指定显式变体。已安装的 worker 可通过 [`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（返回包含 `workersReady: boolean` 的 `RuntimeInternalGroupObservation`）检查其所属服务组，该能力底层由 `@omnitron-dev/titan-pm` 上的 [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) 提供支持（需启用子进程隔离、使用保留的 IPC 帧并设置 `10_000` 毫秒的 `AbortSignal` 超时）。 |
| 预测存储余量、检查规划峰值并在批准前对拒绝操作进行隔离保护 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 导出了 `readStorageHeadroom`（用于计算基线 `StorageHeadroom` 及数据/WAL/临时空间合并峰值 `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology` 与 `storageSuccessor`；`OmnitronInfra`（28 个方法）新增 `guardStorageDecline`，并在 `storageStatus` 中扩展了 `declineId` / `headroom`；`TrustedJournal` 新增 `unapprovedKey`、`declineUnapproved` 与 `readUnapprovedDecline`（与 `approve` 在同一日志槽位中原子竞争，当批准赢得竞态时会将 `release: StorageDeclineRelease` 传入 `declineReady`），且 `submitStorage` 会在派发前重新校验精确票据及所有未完结的占用锁。 |
| 将已完成数据库查询的指标与健康探针隔离 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) 导出了 `DatabaseQueryCounters` 与 `DatabaseQueryMetrics`，新增 `DatabaseModuleOptions.slowQueryThresholdMs`（默认 `500` ms）、`DatabaseManager.getMetrics(name?)` 与 `resetQueryMetrics(name?)`（独立于 `resetPoolMetrics`），在不捕获 SQL 语句或参数的前提下对 Postgres/MySQL/SQLite 的 Kysely `executeQuery`/`streamQuery` 进行埋点，通过 `AsyncLocalStorage` 隔离 `healthQueries`，并在 `DatabaseHealthIndicator.check().metrics` 上报汇总的 `available` / SHA-256 `generation` / 仅含应用查询的 `averageQueryTime`。 |
| 初始化空白 Linux 主机、重新验证已封装计划并回收过期运行时 | 新增空白主机 Linux systemd 从节点初始化命令（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、单次使用的已封装保留状态重新验证（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` — 57 个方法、`service system-revalidate`、`xec update revalidate-deploy`）、自动退役已被替代的 Linux 系统/用户运行时（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、确认升级后回收接收端发布归档（`OmnitronFileNode.confirmArchiveRetirement` — 2 个方法）、`xec host-usage --tree capacity`、`--native-archive` ZIP 复用以及滞留制品的范围补全。 |
| 加固流水线取消机制、完整 SHA-1/SHA-256 Git OID、Console 及 Prism 无障碍访问 | [`OmnitronPipelines`](../omnitron/automation.md) 跟踪 `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`），将 `cancelRun` 返回值扩展为 `{ success, status?, unconfirmed? }`，在接受回执前排空签发方的完整 stdout，并在 CLI、Fleet 和 [Console](../omnitron/console.md) 中扣留未确认的构建/部署回执（`isGitOid` 强制要求 40 位十六进制 SHA-1 或 64 位十六进制 SHA-256 且格式匹配；Console 隔离了 `shared/dto/internal-service.ts`）。[Prism](../frontend/prism/components.md) 新增 `DurationPicker.onValidityChange` + 严格的 `1..9999` 整数校验 + `labels`、`Drawer.closeLabel` + 自动 `aria-labelledby` + `useOverlayFocusReturn` 中的有序 `fallbackFocusRef` 数组、`AdminDataTable.viewportRef` + 裁切横向焦点显露 + 自动换行的批量操作栏、`FilterToolbar` 的 `aria-pressed` 与 `<fieldset>` 边界、`ConfirmDialog` 的已撤销操作焦点保护、`Tabs` 的延迟关闭安全性、`Field.Upload` 的重置/拒绝清理、`FormAlert` 的减弱动态效果滚动，以及 `Button`/`Chip`/`TextField` 在 200% 文本大小下的 `pxToRem` 缩放支持。 |

## 0.4.48 版本发布内容 {#release-0-4-48}

| 领域 | 关注要点 |
| --- | --- |
| 绑定受信任的存储执行器、带凭据日志及预检任务覆盖率校验 | 新增 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`），可将单个受信任的执行器绑定到专用的已安装 Titan worker，并在关闭前完成绑定收尾；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 会传入实际加载的根模块构造函数。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、只读的 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在容量被拒绝时保留就绪预留直至调用 `declineReady`；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 在不预留空间的情况下检查覆盖率（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 会在结算配额前拒绝非 200 状态码或带下界限制（`StartAfter`/`Delimiter`）的 S3 列举分页。 |
| 加固可选的 JSON-RPC 健康探针与原生探针验收 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增可选的 `resultProfile: 'strict-v1'`（70% curl 超时 / 80% `timeout --signal=KILL` 整进程组看门狗，配合流式 `jq --stream` 拒绝重复的顶层信封字段以及深度 `> 64` 的嵌套），且冷启动基础设施预览会区分 `'probe-pending'` 与 `'probe-unverified'`，以便未变更的活跃分配可在启动后观测截止时间内完成收敛。 |
| 在确认验收后退役过期归档、重复上传文件及本地缓存 | 控制器默认私有存储中的已确认部署会自动[退役未被引用的过期应用归档](../omnitron/releases.md#retain-recoverable-artifacts)（仅在两次确认替换后释放已消耗的授权，同时保留回滚数据、`statics/`、清单与准备日志），重复的远程准备会复用已验证路径而不额外创建 UUID 目录，[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 会将验收后清理交给独立 worker（`runtime/accepted-cleanup.json`），跨完整的所有者交接链释放本地角色引用，且 Linux 验收仅退役经过验证的重复收件箱/接收端上传文件及单个失效的 `.install-*` 副本。 |
| 完善 Linux 系统/用户配对注册、封装、磁盘用量与范围下载 | `OmnitronNodes`（56 个方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 与 `sealSystemPreparation`，配合 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及针对 GitHub 发布下载（`xec release --receive`）的[有界范围恢复](../omnitron/release-readiness.md#final-npm-qualification)。SDK 检查支持通过动态 worker 借用重叠检查最多三个根目录，本地依赖复用扩展至跨 `pnpm exec` 检出目录、单个新增子路径导出以及 APFS 存储写入顺序。 |
| 在 Prism 表格、对话框、筛选器与可滚动标签页中保留键盘焦点 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 可在展开的详情行中保留带键焦点（`data-keyed`）、在跨页加载和空白后续页中恢复键盘分页焦点、在发生中断读取时关闭已打开的每页条数菜单，并为分组键添加前缀（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 会在繁忙状态下将焦点挽救至 `[role="dialog"]` 并忽略长按 Enter 产生的重复触发；`<TableViewport>` 会跳过嵌套的 `combobox`/`option` 控件与长按按键重复；`<FilterToolbar>` 将防抖后的搜索编辑绑定到 `searchKey`；可滚动 `<Tabs>` 则保持内嵌焦点轮廓不被裁切（`outlineOffset: -4`）。 |

## 0.4.47 版本发布内容 {#release-0-4-47}

| 领域 | 核查内容 |
| --- | --- |
| 撤回未认领的存储作业、恢复已证实提交并隔离交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增了 `declineReady`（将未认领的 `'ready'` 作业原子性地转换为 `'withdrawn'`，并确认 `declined-ready` 结算）和 `recoverCommitted`（在严格更新的执行授权下，于意外发生所有权隔离丢失后执行单次尝试结算）。`runStorageBatch` / `bindStorageJob` 在执行前会通过 `storageStatus` 验证持久化的 `jobVersion`、`withdrawalDigest` 和 `outstandingTopology`，且守护进程会在交接或重启前排空未结算的存储预留（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前缀扫描、单次尝试版本删除及路由验证 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增了 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、无缓存的 `ListObjectsV2` 清单扫描，遇到不完整分页或排序错误时会失败）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（未确认删除时抛出 `S3DeleteVersionOutcomeUnknownError`；绝不回退为仅按 key 删除），并收紧了单次尝试 `PUT`、`HEAD` 和 `GET` 请求上针对固定目标的 key/方法/路径/主机校验。 |
| 在单次 Fleet 审核下暂存并移交 Linux 用户管理器服务 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增了 `user-operator`、`user-pair-prepare`、`user-pair-import` 和 `user-pair` 操作（由 `OmnitronNodes` 管理 RPC 和 `stack maintenance --user-hold` 提供支持），而 [`xec host-operator --user-pair` 与 `xec update deploy`](../omnitron/cluster.md) 则在单次部署审核（`verifyManagedBoot`）下协调 `kind: 'user'` 后端暂存与常驻用户管理器交接，并新增 `fleet rollout system-transition observe-external` 和 `xec update supersede-deploy` 用于协调独立验收的安装。 |
| 复用经验证的本地运行时、增量构建与共享 SDK 归档 | 仅限控制器的变更不会影响无关的 Turbo 构建键（`OMNITRON_DEV_BUILD_ENV` 用于将额外构建环境变量加入白名单），`xec update local-auto` 复用经过验证的 `--dry-run` 计划，`copyRuntimeTree` 会重叠执行独立包复制并保留 Node 22 二进制文件，[SDK 恢复镜像](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 将 `>= 8 MiB` 的 `node_modules` 作为带索引的 format-1 归档进行流式传输并在多个读取端之间共享归档校验，且 GitHub 原生构建支持按有界范围下载（`xec update fetch --baseline-catalog`）。 |
| 加固 Prism 焦点/分页/确认防护与 Console 发布协调 | [Prism](../frontend/prism/components.md) 封装了 `Select`/`TextField` 和 `Field.Select`，以在快速重新打开时重置菜单焦点而无需重新挂载，在 `AdminDataTable` 刷新期间保留带键行（keyed-row）的焦点，在每页条数固定时隐藏分页大小选择器（`usePageSizeOptions`），并对 `ConfirmDialog` 进行同步防护以防止重复提交或关闭。[Console](../omnitron/console.md) 会记录每个标签页的提交标记以阻止重复部署/发布，轮询未确认的启动而无需重发启动命令，上报 `preflightSelectionRevision`，并在加载失败时保持之前的 Pipelines 页面仍可访问。 |

## 0.4.46 版本发布内容 {#release-0-4-46}

| 领域 | 核查内容 |
| --- | --- |
| 持久化有界存储审批并协调中断的作业 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 与 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 允许受信任的调度器持久化经过 HMAC 封装的有界审批记录（默认 `1024` 条、`25.75 MiB` 配额、`StorageJournalFullError`），使用 `observedSettlement: true` 与写入后即时结算（`settleStorage({ ticket, outcome, snapshot })`）预留共享容量，在结算前验证当前所有者，在最终回执读取时若访问权限过期仍保留结算资格，并按业务 ID 恢复中断的工作（`reconcile`）。需要私有的 `0700` POSIX 目录和 `node:sqlite` 防御模式（已测试基线：Node.js `24.13.0`，参见[兼容性](../reference/compatibility.md)）。 |
| 在指标写入期间保护虚拟主机预留容量并限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 在开启 PostgreSQL 指标写入事务前会检查 `vm` 和 `backing` 存储根并扣除未结算预留（在保留策略持续运行的同时额外保留 `1/16` 预留容量），采用 `3×`/`2×` 滞回自适应调整归档频率（压力下为 `60 s`，在余量充足的并发 `/metrics` 抓取场景下为 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中无警告地清晰报告 `sampledOut`，并从 `getLatest()` / `getSnapshot()` 中排除导出器抓取仪表指标。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限为 `flushInterval` 的有界自动刷新重试退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目标并强制执行无歧义的写入/删除回执 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 和 `assertDestination`，以在每次请求和重试前固定存储桶、显式 HTTP/HTTPS 源站、区域和寻址模式；新增了 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在请求发出后发生结果不明的失败时抛出 `S3PutOutcomeUnknownError`，在 ETag 缺失或为空时抛出 `S3PutAcknowledgementError`）；并在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中强制执行每批次 1 对 1 的严格 key 核对。 |
| 在 Prism `AdminDataTable` 中分离首次读取、刷新与空页状态 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增了可选的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 和 `paginationLabels.previousPage`：通过抑制过早显示总数来保持待加载页面处于中性状态，在刷新期间使用 `inert` 加捕获阶段门户拦截将已确认行保持为只读（同时保留 `Tab`/`Escape`），要求调用方在查询或范围变更时清空行并切换为 `loading`，并在后续空页上保留向后翻页的 `Previous page` 导航。 |
| 验证 SHA-1/SHA-256 消费方提交并保留首次过渡的 Prism 回滚补丁 | [SDK 过渡与 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 支持以 SHA-1（40 位十六进制）和 SHA-256（64 位十六进制）验证完整的消费方 Git 对象 ID，同时保持框架提交为 SHA-1；在没有先前 SDK 回执的首次作用域注册表过渡中，可以保留一个精确已提交的 `@omnitron-dev/prism` 补丁用于回滚（`plan.before.rollbackPatch` 以及 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），并且仅包含完整性校验的 lockfile 包条目也已显式建模。 |

## 0.4.45 版本发布内容 {#release-0-4-45}

| 领域 | 核查内容 |
| --- | --- |
| 加固本地存储准入、原生探针与 Docker 恢复 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 与 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化控制器预留来管控并发的磁盘与 MinIO 增长；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 支持按需检查已挂载卷；原生 Docker 探针（`probe-unverified`）和 Console 中的 **Check space** / **Not ready** 用于验证新容器的健康检查；本地 Docker exit-255 恢复和 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 用于恢复检出网关。 |
| 新增集群容量策略、Fleet 放置锁定与 Console 工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 和 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 用于计算副本预算并在超出预留容量前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 用于管理精确端点的放置锁定（`OmnitronFleet`：9 个方法）。[Console](../omnitron/console.md) 新增了可折叠的 **By project** 仪表盘分组、Settings 和 Backups 中可添加书签的 `?tab=` 链接、共享指标历史读取器、**Replica capacity**、**Remove registration**、带审核摘要的作用域级 **Releases → Prune**，以及按对话隔离的 Studio 草稿。 |
| 统一无人值守部署、直接 Linux 升级与 SDK 重新认证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 和 `xec update host-auto` 用于协调直接冷 A→C Linux 系统替换（包括 systemd 249 以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 和 `sdk status --explain` 用于确认基于 APFS-UUID 回执的保留启动和 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 用于验证已准备的本地发布迁移，而 `--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与 PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 现在默认仅尝试一次，并要求每次调用传入 `hints.idempotent: true` 才会进行故障转移；同时新增了 `setBackendDraining`、`hints.signal` 和 `getBackendCallFailure`。HTTP 传输层通过 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增了方法作用域的 ES256 读取令牌，[`PreparedWork`](../titan/application/shutdown.md) 控制 `activation: 'after-ready'`，且 [`checkResponseCompatibility`](../titan/validation/contracts.md) 用于检查发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增了有界 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、预缓冲标签预算以及加固的 `MetricsRpcService` 授权；[`titan-storage`](../titan/modules/storage.md) 修复了 `S3Adapter.exists()` 的错误传播，并新增了 `AbortSignal` 和 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现了 `heartbeat.maxMissed` 与未确认生成的交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增了 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时会关闭模块自有的独立 Redis。 |
| 确认 Netron 订阅与读取版本并加固 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增了 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、无需 `queryFn` 的被动禁用 `useQuery` 观察器，以及已确认的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增了命名后端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 成帧以及加固的多标签页主节点选举（`pagehide`/`freeze` 交接、心跳、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝不可读的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增了 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 和 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 会校验搜索锚点并显式提示缺失的章节翻译（`resolveSearchSelection`）。 |

## 0.4.44 版本更新内容 {#release-0-4-44}

- **0.4.44** 引入了有界本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、已确认的原生 WebSocket 订阅以及 `QueryRead` 修订版本。**0.4.45** 完善了直接的 Linux A→C 部署路径、预备本地发布迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID SDK 回执、Console 的 **By project** 分组与 **Check space** / **Not ready** 诊断，并将工作区固定版本升级至 pnpm `12.31.0`、Xec `^0.13.11` 和 Kysera `0.10.8`。

## 0.4.43 版本更新内容 {#release-0-4-43}

| 领域 | 检查内容 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探测凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选启用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 和 `probeNetrcAuth`（`'basic' \| 'digest'`），并与 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 配合使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 报告已按当前容器实例过滤的 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制发布门禁超时、并行化 SDK 保留并追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 为每个门禁设置固定到 Git 的截止时间（`1..1440` 分钟，默认 `120` 分钟），并在每个门禁前重新检查。SDK 保留过程以并行方式执行复制与哈希计算并每 2 秒输出进度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 会验证已接受的 `local-sync` 更新链（`registrySdk`）；[后端交接](../omnitron/backend-handoff.md#replace-the-backend)会同时验证候选产物、回滚产物以及守护进程 `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具和资源挂载到应用自有的 `McpServer`，提供单工具 128 个元素上限和原子冲突回滚。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`，`CodeBlock` 会中止被取代的高亮任务并折叠未应用样式的尾部，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 会在分页边界中止已取消的 SQL 扫描。 |
| 强化 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发的缓存检查，并隔离被遗弃的 DB/Redis 驱动探测。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 对嵌套/外部事务进行隔离防护，并将 PostgreSQL 终结阶段重试限制为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 和 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、达到 50,000 个标签对时的仅 L1 溢出写入、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行化回写以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器之后对已确认监听器进行快照，并校验匹配的 `@omnitron-dev/eventemitter` 版本。 |
| 隔离浏览器敏感读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）会在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私密数据，且排除在 SSR 脱水之外。默认的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 具备 `idempotent: true`，HTTP 鉴权重试要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 最小延迟下限，[`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输实现。 |
| 精简 Prism 路由构建包并改进无障碍支持 | Prism 新增九个定向子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端无关的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 和 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 以及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 和 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 和 `DateRangePicker` 字段。 |

## 0.4.42 版本更新内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染的样式。交互式示例仍按需加载。
- Netron React 与 Prism 可在显式访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可在 CLI 或 Console 中分别重置指标与运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 可在冷启动后无需启动应用即可审查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 检查内容 |
| --- | --- |
| 使用独立数据所有者预演增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）针对专用的 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证在任、候选及兼容回退发布版本，并提供写入方隔离防护、按月分区检查和持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 暂存同 SDK 处理程序回退，而 `reviewRegistryCliRelease` 验证历史注册表迁移程序。 |
| 在已提交的迁移之间执行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 和 `afterMigrationPrefix` 回调，共享同一个会话咨询锁、借用的 `MigrationSqlClient`、借用的 Kysely `db` 及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 用于应用包含目标在内的迁移前缀。 |
| 协同处理实时文档与结构化评审工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 在 14 个迁移（`lumen_001`–`lumen_014`）中将 `LumenService` 扩展至 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚定讨论与提及、修订建议、条件式评审路由/阶段/法定人数/提醒/升级/再平衡、评审概览/分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射至 Markdown 源码并追踪数学证明替代路径 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 以实现精确的 UTF-16 源码到文本投影（[编写指南](../lumen/authoring.md#programmatic-ast-and-ui)），`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物及多证明支持度重算功能（[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在权限撤销时清除过时缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 会在最终 401/403 响应时同时清除常规查询条目、无限查询条目和 `keepPreviousData`，并在 `setError` 时取消待处理的读取；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）在导出 `isAuthError` 的同时导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、工作流、容器、链路追踪与仪表盘 | 统一的告警与工作流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 和 `ReviewDialog`）、告警规则上的乐观修订版本保护（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到链路追踪导航、项目与流水线搜索、过时就绪状态过期处理以及键盘仪表盘编辑。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 检查内容 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区作用域 | 侧边栏和命令面板将控制器与项目任务归类为五个分组。新增的 **Backups** 页面（`/backups`）展示覆盖范围、可搜索的归档记录及操作回执。编辑节点的 SSH 目标会清除原有凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 针对实时挂载的文件审查两个 Git 提交之间的一处 `lua/*.lua` 变更，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直接网关上传 | 接收方以已登记的服务账户身份写入传入归档（`0600`），并在发布前校验文件标识。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在被拒绝后执行一次经过审查的仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活过程。受管的 macOS 用户级安装会校验已卸载的监管服务，并在已恢复的源退出后支持 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限定优雅停机时限 | 直接调用 `app.stop({ timeout })` 会在排空、钩子、停机任务、资源销毁、Netron 停止和清理处理程序之间共享同一个单调截止时间。 |
| 保持界面焦点与滚动行为可预测 | 当桌面端视图接管时，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 会关闭抽屉并释放焦点陷阱和滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph) 根据其标题为其展开弹窗提供标签，并将焦点返回至 Expand 按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation) 会在水合期间保持获得焦点的面板处于激活状态，并在指针按压期间延迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 检查项 |
| --- | --- |
| 提交 [Titan 事件批处理](../titan/modules/events.mdx#transactions) | 提交操作现在会等待每条确认回执，并在失败时停止。每个批次仅限使用一次，并对先前产生的效果进行对账处理。 |
| 保持未保存的工作处于打开状态 | [Prism 更新通知](../frontend/prism/components.md#update-notices)会将新构建与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 支持在保留编辑器的同时提供重新加载选项。 |
| 诊断重启情况 | 查看就绪状态时请使用[启动代次](../omnitron/console.md#which-launch)。日志历史记录可跨重启保留。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url)可预加载带指纹的字体并共享相同的 CSS URL。Prism 会在激活前在侧边栏中定位当前活动页面。 |
| 审查较新的分支 | 为单次更新[固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录将保持原位。 |
| 验证早期基础设施凭证 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可以使用相同的 Docker 观测结果验证完整的历史回执。原生交付同时将归档校验与解压纳入预算考量。 |

## 0.4.38 版本更新内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装软件包 | 工作站和 CI 无需登录即可[下载软件包](../getting-started/package-registry.md)。发布仍需通过托管发布器执行。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递之前等待即时监听器响应。消费者仍需处理重复消息。 |
| 更新网关 | 经过审查的[网关变更](../omnitron/releases.md#prepare-gateway)可在兼容主机上暂存一个现有的 OpenResty Lua 模块。审查范围涵盖运行中的工作进程、两个目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到相同的缓存失败结果不足以授权回滚。 |
| 恢复发布 | 如果仅缺失 GitHub Release，请在修复前先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可以在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经过审查的注册表 SDK 过渡流程，并支持在应用持续运行期间准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除与缓存清除功能。

## 0.4.17 版本更新内容 {#release-0-4-17}

| 领域 | 对您的影响 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并离线保存一次性恢复码。随后，已配对的应用可替换所有者的密码并吊销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可要求使用随应用一同提交的 SDK 归档包。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发包，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格以及字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新内容 {#release-0-4-16}

| 领域 | 对您的影响 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可利用接收节点的启动结果和已校验文件进行重试。部分启动时会报告已经上线的应用。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均保留表头与列对齐方式。代码注释在浅色和深色两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即跟随当前激活的主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当提供者列表重建时，Prism 会保留子组件状态。Netron 按客户端隔离默认内存会话，并在其 React 客户端与认证提供者中遵循显式配置的浏览器存储。[面向 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新内容 {#release-0-4-15}

| 如果您希望… | 从这里开始 |
| --- | --- |
| 在单个项目中与多个智能体协作 | 创建一个协作室，选择负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化运维操作 | 绘制流程、预览示例事件，并在激活前审查其下一修订版本。另一个已注册的控制器可接收未激活的草稿以进行独立审查。[事件流](../omnitron/flows.md) |
| 排查节点触发存储告警的原因 | 在 Console 中查看上报 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间让出执行权，并且无需加载渲染器即可提供已发布的代次内容。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、版本保留、Netron React 以及 Prism 等改进。如需查看完整列表及更早版本，请阅读[仓库更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)。

## 将安装版本对应到源码 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的软件包，或替换为您的应用实际使用的软件包名称。
2. 打开对应的 Git 标签。其清单文件声明了受支持的运行时及对等依赖（peer dependency）范围。
3. 对于标注为 **main** 的变更，请在依赖它们之前核对所指明的提交。**Design proposal** 表示仍有部分工作尚待实现的规范。

### 软件包版本的对应方式 {#per-package-versioning}

Xec 发布工作流在准备发布时，会将已编写的 **Unreleased** 说明提升至对应版本号的章节中。本仓库为发布集合使用统一的发布版本号。Xec 和 Kysera 等独立项目拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性 {#pre-10-exception}

1.0 之前的次版本发布可能会变更公共契约。在升级独立部署的服务时，请一并检查您的客户端和服务端。

## 规划升级 {#upgrade-guides}

请阅读跨版本期间的所有更新日志条目，锁定您的依赖图，并测试项目所使用的路径。运行时更新还需要兼容的应用构建版本以及经过验证的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

请对比两个目标标签版本的更新日志、公共类型声明以及与您的应用使用路径相关的迁移说明。[迁移指南](../titan/migrations/index.md)详细描述了具体的过渡方案，并标明了尚处于提案阶段的设计。

### 查看支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列明了接受漏洞报告的受支持发布分支。

## 关注版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签确定版本的发布日期。[软件包注册表](../getting-started/package-registry.md)记录了迁移归档包的导入时间。比较版本时，请核对确切的软件包版本号与完整性校验信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)与 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个软件包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

在[软件包索引](../reference/packages.md)中按职责查找软件包，或在 [API 索引](../reference/api-index.mdx)中查阅公共符号。
