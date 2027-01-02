---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "了解 Omnitron 各版本发布的内容、对应源码位置以及如何规划升级。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "f4e191f7f5b97225"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了
[Omnitron 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51) 中的 35 个包。
本页重点介绍会影响安装配置、应用代码及运维操作的变更。
如需查看所有版本的记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md)。

## 0.4.51 发布内容 {#where-to-find-release-notes}

| 领域 | 核查要点 |
| --- | --- |
| 通过 Console 和 Xec 配置并验证纯净 Linux 主机 | [`OmnitronNodes`](../omnitron/services-reference.md#omnitronnodes--node-managerrpc-servicets)（59 个方法）新增 `installInitialNode` 和 `getInitialNodeInstall`（`InitialNodeInstall`），[Console → 节点](../omnitron/console.md#nodes)针对通过固定 root SSH 连接的纯净 Debian/Ubuntu x86-64 主机新增 **安装 Omnitron**（`InitialInstallDialog`）：检查账户/软件包/磁盘/systemd，在 `/var/lib/omnitron-node` 创建锁定的 `omnitron` 账户，通过 Xec 安装经验证的发行版，在启用开机自启前验证全部三个角色（`ownerPid`、`guardianPid`、`backendPid`）和托管更新，并重新打开原始控制器记录。[`xec publish-initial-runtime`](../omnitron/cluster.md#commission-empty-linux-slave) 会对带有固定版本 `@xec-sh/linux-fs` `0.13.10` 的封装 Linux x64 `v24.10.0` 分发包进行资质校验、下载/断点续传或导入，并存入 `$OMNITRON_HOME/initial-node-catalog/<artifact>`。[`DockerHealthIndicator`](../omnitron/observability.md#dockerhealthindicator) 在未改动过的空初始从节点上报告 `source: 'not-required'`（且首次系统准备会记录经验证的 rootless `DOCKER_HOST`）。 |
| 在 Lumen 中拆分多语言 `llms-full.txt`、配置标题并修复文章状态 | [`@omnitron-dev/lumen`](../lumen/overview.md) 新增 `llmsFull: { mode: 'split', maxBytes }`（`LumenLlmsFullConfigSchema`、`generateLlmsFullFiles`），将 `llms-full.txt` 生成为按语言划分的目录索引，链接至大小受限的 `llms-full/<locale>/NNNN.txt` 分片；新增 `titleTemplate`（支持单页通过 `titleTemplate: false` 禁用，以及 `@omnitron-dev/lumen-ast` 上的 `htmlHeadTitles` 拒绝重复或空的显式 `<title>` 元素）；从可见的投影章节推导推断标题；并确定性地排序生成清单路径。未显式提供 `status` 时，`@omnitron-dev/lumen-ast` 现在会省略 `data-status` / `properties.dataStatus`。 |
| 修复 Prism 中 CountrySelect 与 FlagIcon 的无障碍性 | [Prism `<CountrySelect>`](../frontend/prism/components.md#countryselect) 使每个国家/地区仅被屏幕阅读器播报一次（将选择器中的国旗/地球图标标记为 `aria-hidden="true"` 并设置 `alt=""`），在高缩放比例下能够清晰换行显示长标签（`overflowWrap: 'anywhere'`），并将 ISO 代码说明文字的对比度提升至 `text.secondary`；独立的 `FlagIcon` 在图片加载失败或缺失时仍保留 `role="img"` 和 `aria-label`，同时保持显式 `alt=""` 作为装饰性元素，并在 `src` 变更时重置错误状态。 |

## 0.4.50 发布内容 {#release-0-4-50}

| 领域 | 核查要点 |
| --- | --- |
| 绑定独占存储恢复会话并保留已结算的提交凭据 | [`OmnitronInfra`](../omnitron/services-reference.md#omnitroninfra--infrastructurerpc-servicets)（31 个方法）新增 `guardStorageRecovery`、`readStorageRecovery`、`acknowledgeStorageCommit` 以及 `observeStorage().commitReceipts: true`；[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `storageRecoveryDigest`、`StorageRecoveryPermit` / `StorageRecoveryReceipt` / `StorageRecoveryGuardRequest`、新日志上可选启用的 `retainCommit: true`（共享 256 个控制器提交槽位）、`TrustedJournal.readCommitted`（`StorageCommitReadOptions`、`StorageCommitReceipt`），以及在被隔离（fenced）期间对并发读取器/撤回操作的被动处理。 |
| 在本地保留启动时等待稳定代次并验证已接受的 SDK 交接 | [`omnitron stack start <project> <stack> --working-tree --infrastructure preserve --review <digest> --wait-healthy <1-3600>`](../omnitron/cli.md#stack-management) 会对同一进程代次（`stopOperationId`、`infrastructureReview`）确认两次独立的健康状态观测。[`xec update local-auto`](../omnitron/cli.md#local-runtime-updates) 在准备和激活前通过 `omnitron --json sdk status --project-dir <root> --stack <stack>` 验证独立接受的 `stack-reattest`（`scopedReview`）交接；`sdk.js` 新增结构化的 `[<code>]` 保留审查错误码（如 `native-probe-failed` 等）以及更清晰的使用方检出与 `--previous` 回滚检出诊断信息；[原生归档下载](../omnitron/release-readiness.md#final-npm-qualification)会在停滞的 `1 MiB` 分段序列化到单个工作线程之前先进行重试，同时通过总截止时间加 5 分钟无活动限制来约束单次 GET 请求。 |
| 增强 Prism 表格、DurationPicker 缩放、Console 焦点及 Titan Database 日志记录 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 在加载状态禁用表头或移除批量操作时仍保留表格结果区域的键盘焦点，将展开行渲染为扁平的同级 `detail:` 行以在排序/展开时保留聚焦控件和未保存的编辑内容，并添加 `scrollMarginBlock` 以防焦点轮廓被裁剪；[`<DurationPicker>`](../frontend/prism/components.md#durationpicker) 在高缩放比例下可自动换行显示较长的已翻译单位标签和校验消息。[Console → 托管后端更新](../omnitron/console.md#nodes)在窄屏幕上支持状态标签换行，并在提交时将焦点停靠到章节标题上。[`@omnitron-dev/titan-database`](../titan/modules/database.mdx#query-metrics-and-health-probes) 在永久性连接故障导致自动健康检查重试停止时进行单独日志记录。 |

## 0.4.49 发布内容 {#release-0-4-49}

| 领域 | 核查要点 |
| --- | --- |
| 隔离私有 Docker 服务组并在后台任务执行前确认工作进程 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) 创建栈本地 rootless 网桥，具备 `restart: 'no'`、固定 rootless 卷、受限回环 [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必需服务提升（`IServiceOverride.critical: true`）以及严格身份验证探针（通过只读 `probe-netrc` 卷支持 `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）；现在切换 `networkMode` 需要为当前激活的供应器显式指定变体。已安装的工作进程可通过 [`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（返回包含 `workersReady: boolean` 的 `RuntimeInternalGroupObservation`）检查其服务组，底层由 `@omnitron-dev/titan-pm` 上的 [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) 提供支持（要求子进程隔离、使用保留 IPC 帧、`10_000` ms `AbortSignal` 截止时间）。 |
| 预测存储余量、核查规划峰值并隔离预审批拒绝操作 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 导出 `readStorageHeadroom`（基线 `StorageHeadroom` 以及组合数据/WAL/暂存空间的 `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology` 和 `storageSuccessor`；`OmnitronInfra`（28 个方法）新增 `guardStorageDecline` 并为 `storageStatus` 扩展了 `declineId` / `headroom` 字段；`TrustedJournal` 新增 `unapprovedKey`、`declineUnapproved` 和 `readUnapprovedDecline`（与 `approve` 在同一日志槽位中原子竞争，当审批在竞态中胜出时会将 `release: StorageDeclineRelease` 传入 `declineReady`），且 `submitStorage` 在派发前会重新检查精确凭单（ticket）及所有未解除的保留（hold）。 |
| 将已完成的数据库查询指标与健康探针分离 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) 导出 `DatabaseQueryCounters` 和 `DatabaseQueryMetrics`，新增 `DatabaseModuleOptions.slowQueryThresholdMs`（默认 `500` ms）、`DatabaseManager.getMetrics(name?)` 和 `resetQueryMetrics(name?)`（独立于 `resetPoolMetrics`），跨 Postgres/MySQL/SQLite 对 Kysely 的 `executeQuery`/`streamQuery` 进行插桩且不捕获 SQL 或参数，通过 `AsyncLocalStorage` 隔离 `healthQueries`，并在 `DatabaseHealthIndicator.check().metrics` 上报告聚合的 `available` / SHA-256 `generation` / 仅限应用层的 `averageQueryTime`。 |
| 启用空 Linux 主机、重新验证封装计划并回收过时运行时 | 新增空主机 Linux systemd 从节点启用命令（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、单次使用封装保留重新验证（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` —— 57 个方法、`service system-revalidate`、`xec update revalidate-deploy`）、被取代的 Linux 系统/用户运行时自动退役（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、确认升级后接收端发行归档回收（`OmnitronFileNode.confirmArchiveRetirement` —— 2 个方法）、`xec host-usage --tree capacity`、`--native-archive` ZIP 复用以及滞留制品分段补全。 |
| 增强流水线取消、完整 SHA-1/SHA-256 Git OID、Console 及 Prism 无障碍支持 | [`OmnitronPipelines`](../omnitron/automation.md) 跟踪 `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`），将 `cancelRun` 返回值放宽为 `{ success, status?, unconfirmed? }`，在接收凭据前排空完整的签发端 stdout，并在 CLI、Fleet 和 [Console](../omnitron/console.md) 中扣留未确认的构建/部署凭据（`isGitOid` 强制要求格式匹配的 40 位十六进制 SHA-1 或 64 位十六进制 SHA-256；Console 隔离了 `shared/dto/internal-service.ts`）。[Prism](../frontend/prism/components.md) 新增 `DurationPicker.onValidityChange` + 严格 `1..9999` 整数校验 + `labels`、`Drawer.closeLabel` + 自动 `aria-labelledby` + `useOverlayFocusReturn` 中的有序 `fallbackFocusRef` 数组、`AdminDataTable.viewportRef` + 被裁剪的水平焦点显现 + 换行批量操作、`FilterToolbar` 的 `aria-pressed` 与 `<fieldset>` 边界、`ConfirmDialog` 被撤销操作的焦点保护、`Tabs` 延迟关闭安全性、`Field.Upload` 重置/拒绝清理、`FormAlert` 减弱动态效果滚动，以及 `Button`/`Chip`/`TextField` 在 200% 文本大小下的 `pxToRem` 缩放。 |

## 0.4.48 版本发布内容 {#release-0-4-48}

| 领域 | 检查内容 |
| --- | --- |
| 绑定受信任存储执行器、带凭据日志与预检作业覆盖范围 | 新增的 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）可将单个受信任执行器附加到已安装的专用 Titan 工作进程，并在关闭前完成附加状态的结算；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 会传入实际加载的根构造函数。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、只读的 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在容量拒绝期间保留就绪预留直至调用 `declineReady` 的机制；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 在不预留空间的情况下检查覆盖范围（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 会在结算配额前拒绝非 200 响应或包含下界过滤（`StartAfter`/`Delimiter`）的 S3 列举分页。 |
| 加固可选 JSON-RPC 健康探测与原生探测验收机制 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增可选配置 `resultProfile: 'strict-v1'`（提供 70% curl / 80% `timeout --signal=KILL` 全进程组看门狗，以及通过流式 `jq --stream` 拒绝重复的顶层信封字段和嵌套深度 `> 64` 的响应），同时冷启动基础设施预览会区分 `'probe-pending'` 与 `'probe-unverified'`，使未变更的线上资源分配能够在启动后观察期限内完成稳定确认。 |
| 在确认验收后淘汰过时归档、重复上传内容与本地缓存 | 控制器默认私有存储中已确认的部署会自动[淘汰未被引用的过时应用归档](../omnitron/releases.md#retain-recoverable-artifacts)（仅在两次确认替换后才释放已消耗的授权，同时保留回滚版本、`statics/`、清单文件与准备日志）；重复的远程准备工作会复用已验证路径而不再创建额外的 UUID 目录；[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 将验收后的清理工作交由独立分离的工作进程（`runtime/accepted-cleanup.json`）处理，跨连续的所有者交接链释放本地角色引用；Linux 验收阶段则仅淘汰经过验证的重复收件箱/接收器上传文件及单个失效的 `.install-*` 副本。 |
| 完善 Linux 系统/用户配对登记、封存、磁盘用量检查与分段下载 | `OmnitronNodes`（共 56 个方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 和 `sealSystemPreparation`，并配套提供 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及面向 GitHub 发布下载（`xec release --receive`）的[有界分段恢复](../omnitron/release-readiness.md#final-npm-qualification)。SDK 检查支持通过动态工作线程借用机制最多重叠检查三个根目录，同时本地依赖复用已扩展至跨 `pnpm exec` 检出目录、单个新增子路径导出以及 APFS 存储写入顺序。 |
| 在 Prism 表格、对话框、过滤器与可滚动标签页中保留键盘焦点 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 可在展开的详情行（`data-keyed`）内保留带键焦点，在跨页加载及后续空白页场景下恢复键盘分页焦点，在发生中断读取时关闭已打开的每页条数菜单，并为分组键添加前缀（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 在忙碌状态下会将焦点挽救回 `[role="dialog"]` 并忽略长按 Enter 键产生的重复触发；`<TableViewport>` 会跳过嵌套的 `combobox`/`option` 控件以及长按按键重复事件；`<FilterToolbar>` 将防抖搜索编辑绑定至 `searchKey`；可滚动 `<Tabs>` 则可保持内嵌焦点轮廓不被裁剪（`outlineOffset: -4`）。 |

## 0.4.47 版本发布内容 {#release-0-4-47}

| 领域 | 检查内容 |
| --- | --- |
| 撤回未认领的存储作业、恢复已证实提交并隔离交接过程 | `@omnitron-dev/omnitron/storage-batch` 中的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `declineReady`（将未认领的 `'ready'` 作业原子性地转换为 `'withdrawn'` 并确认 `declined-ready` 结算）和 `recoverCommitted`（在被隔离的所有者意外丢失后，于严格更新的执行授权下执行单次尝试结算）。`runStorageBatch` / `bindStorageJob` 会在执行前通过 `storageStatus` 校验持久化的 `jobVersion`、`withdrawalDigest` 和 `outstandingTopology`，守护进程则会在交接或重启前排空未结算的存储占用（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前缀扫描、单次尝试版本删除与路由校验 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、无缓存的 `ListObjectsV2` 盘点扫描，遇到不完整分页或排序错误时即失败）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（删除未获确认时抛出 `S3DeleteVersionOutcomeUnknownError`；绝不回退为仅按键删除），并加强了单次尝试 `PUT`、`HEAD` 和 `GET` 请求对固定目标键/方法/路径/主机的校验。 |
| 在统一 Fleet 审核下暂存并移交 Linux 用户管理器服务 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增 `user-operator`、`user-pair-prepare`、`user-pair-import` 和 `user-pair` 操作（由 `OmnitronNodes` 管理 RPC 与 `stack maintenance --user-hold` 提供支持），同时 [`xec host-operator --user-pair` 与 `xec update deploy`](../omnitron/cluster.md) 在同一次部署审核（`verifyManagedBoot`）下协调 `kind: 'user'` 后端暂存与常驻用户管理器交接，并提供 `fleet rollout system-transition observe-external` 与 `xec update supersede-deploy` 用于对独立验收的安装进行状态核对。 |
| 复用已验证的本地运行时、增量构建与共享 SDK 归档 | 仅涉及控制器的变更不会影响无关的 Turbo 构建键（`OMNITRON_DEV_BUILD_ENV` 用于配置额外构建环境变量的白名单），`xec update local-auto` 会复用已验证的 `--dry-run` 计划，`copyRuntimeTree` 支持并行重叠复制独立包并保留 Node 22 二进制文件，[SDK 恢复镜像](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 将 `>= 8 MiB` 的 `node_modules` 作为带索引的 format-1 归档进行流式传输并在多个读取方之间共享归档校验，且 GitHub 原生构建产物按有界分段下载（`xec update fetch --baseline-catalog`）。 |
| 加固 Prism 焦点/分页/确认防护以及 Console 滚动发布核对 | [Prism](../frontend/prism/components.md) 封装了 `Select`/`TextField` 和 `Field.Select`，可在快速重新打开时重置菜单焦点而无需重新挂载，在 `AdminDataTable` 刷新期间保留带键行焦点，在选项固定时隐藏每页条数选择器（`usePageSizeOptions`），并为 `ConfirmDialog` 提供防重复提交/关闭的同步保护。[Console](../omnitron/console.md) 会记录按标签页隔离的提交标记以阻止重复部署/发布，在不重发启动命令的前提下轮询未确认的启动任务，上报 `preflightSelectionRevision`，并在加载失败时保持此前已加载的 Pipelines 页面仍可访问。 |

## 0.4.46 版本发布内容 {#release-0-4-46}

| 领域 | 检查内容 |
| --- | --- |
| 持久化有界存储审批并核对恢复中断作业 | `@omnitron-dev/omnitron/storage-batch` 中的 [`openStorageJournal` 与 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 允许受信任调度器持久化经 HMAC 封存的有界审批记录（默认 `1024` 条、`25.75 MiB` 配额、`StorageJournalFullError`），通过 `observedSettlement: true` 预留共享容量并执行写入后的最新结算（`settleStorage({ ticket, outcome, snapshot })`），在结算前验证当前所有者，在最终回执读取时即便访问权限过期仍保留结算资格，并支持按业务 ID 恢复中断的工作（`reconcile`）。该功能要求使用权限为 `0700` 的私有 POSIX 目录及 `node:sqlite` 防御模式（已测试基线：Node.js `24.13.0`，[兼容性](../reference/compatibility.md)）。 |
| 在指标写入期间保护虚拟主机预留容量并限制 Prometheus 抓取行为 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 会在开启 PostgreSQL 指标写入事务前检查 `vm` 和 `backing` 存储根目录并扣除未结算的预留容量（在保留策略持续运行的同时额外保留 `1/16` 预留空间），采用 `3×`/`2×` 滞回阈值自适应调整归档频率（承压时为 `60 s`，在余量充足时支持 `5 s` 并发 `/metrics` 抓取），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中规范上报 `sampledOut` 而不再触发告警，并从 `getLatest()` / `getSnapshot()` 中排除导出器抓取仪表指标。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限为 `flushInterval` 的有界自动刷新重试退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目标并强制执行无歧义的写入/删除回执 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增 `S3Destination`、`S3Adapter.createVerified` 和 `assertDestination`，用于在每次请求和重试前固定存储桶、显式 HTTP/HTTPS 源站、区域与寻址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在请求发出后发生结果不明确的失败时抛出 `S3PutOutcomeUnknownError`，在 ETag 缺失或为空时抛出 `S3PutAcknowledgementError`）；并在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中强制执行严格的一对一每批次键核算。 |
| 在 Prism `AdminDataTable` 中分离首次读取、刷新与空白页状态 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增可选属性 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 和 `paginationLabels.previousPage`：通过抑制过早显示总计来保持待处理页面的中性状态，在刷新期间使用 `inert` 配合捕获阶段 Portal 拦截将已确认行保持为只读状态（同时保留 `Tab`/`Escape` 键），要求调用方在查询或作用域变更时清空行数据并切换至 `loading` 状态，并在后续空白页上保留返回 `Previous page` 的导航。 |
| 校验 SHA-1/SHA-256 消费方提交并保留首次切换的 Prism 回滚补丁 | [SDK 切换与 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 同时支持校验 SHA-1（40 位十六进制）与 SHA-256（64 位十六进制）格式的完整消费方 Git 对象 ID，同时框架提交仍保持为 SHA-1；在无既往 SDK 回执的首次作用域注册表切换中，可保留一个精确提交的 `@omnitron-dev/prism` 补丁用于回滚（`plan.before.rollbackPatch` 以及 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），同时对仅含完整性校验信息的锁文件包条目进行了显式建模。 |

## 0.4.45 发布内容 {#release-0-4-45}

| 领域 | 检查项 |
| --- | --- |
| 加固本地存储准入、原生探针与 Docker 恢复机制 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 与 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 通过持久化的控制器预留机制对并发磁盘与 MinIO 增长进行准入控制；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 支持按需检查已挂载卷；原生 Docker 探针（`probe-unverified`）与 Console 的 **检查空间（Check space）** / **未就绪（Not ready）** 用于验证新建容器的健康检查；本地 Docker exit-255 恢复机制与 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可恢复检出网关。 |
| 新增集群容量策略、Fleet 放置保留与 Console 工作流升级 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 与 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 用于计算副本预算，并在触及预留容量前暂停滚动更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 用于管理精确端点的放置保留（`OmnitronFleet`：9 个方法）。[Console](../omnitron/console.md) 新增可折叠的 **按项目（By project）** 仪表盘分组、支持书签收藏的设置与备份 `?tab=` 链接、共享指标历史记录读取器、**副本容量（Replica capacity）**、**移除注册（Remove registration）**、带审查摘要的范围化 **发布 → 清理（Releases → Prune）**，以及按会话隔离的 Studio 草稿。 |
| 统一无人值守部署、Linux 直接升级与 SDK 重新认证 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 与 `xec update host-auto` 协同完成 Linux 系统的冷路径 A→C 直接替换（包括 systemd 249 以及通过 `service system-preview` 和 `fleet rollout system-preview` 实现的 `observe-prepare`/`observe` 恢复）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 与 `sdk status --explain` 在 APFS-UUID 回执上确认保留启动（preserve launches）与 `staticCheckoutFiles` 编辑。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 用于验证已准备就绪的本地发布迁移，`--add-application` / `--return-expansion` 支持可逆的单应用扩展。 |
| 收紧 Titan 故障转移、截止时间、流、指标、存储与进程管理 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 默认仅执行一次尝试，需按调用传入 `hints.idempotent: true` 才启用故障转移；同时新增 `setBackendDraining`、`hints.signal` 与 `getBackendCallFailure`。HTTP 传输层通过 `AbortSignal` 强制执行 `min(requestTimeout, hints.timeout)` 截止时间，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增按方法限定作用域的 ES256 读取令牌，[`PreparedWork`](../titan/application/shutdown.md) 控制 `activation: 'after-ready'` 的启用时机，[`checkResponseCompatibility`](../titan/validation/contracts.md) 用于检查发布顺序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有界的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、预缓冲标签预算与加固的 `MetricsRpcService` 授权；[`titan-storage`](../titan/modules/storage.md) 修复了 `S3Adapter.exists()` 的错误传播，并新增 `AbortSignal` 与 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 实现了 `heartbeat.maxMissed` 与未确认派生进程的移交机制；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在销毁时关闭模块自有的独立 Redis 实例。 |
| 确认 Netron 订阅与读取修订版，并加固 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被动禁用 `useQuery` 观察器，以及经过确认的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增命名后端排空、`HttpRefusalError`、按位置编码的 `WebSocketPeer` 成帧以及加固的多标签页主节点选举（`pagehide`/`freeze` 移交、心跳检测、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 将默认 HTTP 重试限制为安全方法（`GET`/`HEAD`/`OPTIONS`）并拒绝不可读的 JSON 响应，从 `/blocks` 重新导出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、响应式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 与 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 校验搜索锚点并显式提示缺失的章节译文（`resolveSearchSelection`）。 |

## 0.4.44 发布内容 {#release-0-4-44}

- **0.4.44** 引入了有界的本地存储批量预留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、仅限安全方法的 Prism HTTP 重试、经过确认的原生 WebSocket 订阅以及 `QueryRead` 修订版。**0.4.45** 补全了 Linux 直接 A→C 部署路径、准备阶段的本地发布迁移（`infra migrate --release --ledger`）、macOS APFS 卷 UUID SDK 回执、Console 的 **按项目（By project）** 分组与 **检查空间（Check space）** / **未就绪（Not ready）** 诊断功能，并将工作区依赖固定版本升级至 pnpm `12.31.0`、Xec `^0.13.11` 与 Kysera `0.10.8`。

## 0.4.43 发布内容 {#release-0-4-43}

| 领域 | 检查项 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探针凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选的 `boundedProbe`、`requireResult`、`probeNetrcFile` 与 `probeNetrcAuth`（`'basic' \| 'digest'`），并与 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 配合使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 上报按当前容器实例周期过滤后的 `startedAt` 与 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限定发布门禁超时、并行化 SDK 保留并追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 为每个门禁设置固定到 Git 提交的截止时间（`1..1440` 分钟，默认 `120` 分钟），并在每次执行门禁前重新校验。SDK 保留机制并行执行复制与哈希计算并每 2 秒输出进度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 校验已接受的 `local-sync` 更新链（`registrySdk`），而 [后端切换](../omnitron/backend-handoff.md#replace-the-backend) 会同时验证候选产物、回滚产物以及 guardian 的 `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具和资源挂载到应用自有的 `McpServer` 上，具备单工具 128 个元素的上限及原子级冲突回滚。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接收 `{ signal }`，`CodeBlock` 会中止被取代的高亮任务并折叠未着色尾部，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 会在分页边界处中止已取消的 SQL 扫描。 |
| 收紧 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发的缓存检查，并隔离被放弃的数据库/Redis 驱动探针。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 隔离嵌套或外部事务，并将 PostgreSQL 终结阶段的重试限制为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 与 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、在达到 50,000 个标签对时触发仅写 L1 的溢出策略、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行回写以及装饰器隔离。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 在 `before` 拦截器之后对确认监听器拍摄快照，并校验 `@omnitron-dev/eventemitter` 版本是否匹配。 |
| 隔离浏览器端敏感读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除隐私数据，且不会参与 SSR 水合序列化（dehydration）。默认的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 重试必须声明 `idempotent: true`，HTTP 鉴权重试要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 强制执行 `Retry-After` 下限，而 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输实现。 |
| 精简 Prism 路由包体积并提升无障碍性 | Prism 新增九个定向子路径，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、与服务端无关的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 与 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 与 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 与 `DateRangePicker` 字段。 |

## 0.4.42 发布内容 {#release-0-4-42}

- Lumen 在共享组件初始化其缓存之前即可应用服务端渲染样式；交互式示例仍按需加载。
- Netron React 与 Prism 可在显式访问作用域内共享并发读取；Titan 会上报准入计数器并观测重试窗口。
- 管理员可在 CLI 或 Console 中分别重置指标与操作日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷启动后无需启动应用即可审查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新内容 {#release-0-4-41}

| 任务 | 检查要点 |
| --- | --- |
| 使用独立数据所有者演练增量 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 与 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）针对专用 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）验证当前版本、候选版本及兼容的回退版本，并提供写入隔离（writer fencing）、按月分区检查和持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 可暂存同 SDK 处理器的回退，而 `reviewRegistryCliRelease` 用于验证历史注册表迁移程序。 |
| 在已提交的迁移之间执行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 和 `afterMigrationPrefix` 回调，共享同一个会话级咨询锁（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 用于应用包含目标在内的前缀迁移。 |
| 开展实时文档协作与结构化审阅工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 将 `LumenService` 扩展至覆盖 14 个迁移（`lumen_001`–`lumen_014`）的 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与恢复、锚定讨论与提及、修订建议、条件审阅路由/阶段/法定人数/提醒/升级/再平衡、审阅概览/分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md) 新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射到 Markdown 源码并追踪数学证明替代方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 以实现精确的 UTF-16 源码到文本投影（[编写指南](../lumen/authoring.md#programmatic-ast-and-ui)），`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物及多证明支持度重算（[Lumen 概述](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 在收到最终的 401/403 响应时会清除常规查询和无限查询条目以及 `keepPreviousData`，并在调用 `setError` 时取消待处理的读取操作；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）除 `isAuthError` 外还导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、工作流、容器、追踪与仪表盘 | 统一告警与工作流通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 和 `ReviewDialog`）、告警规则的乐观修订版本保护（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到追踪的跳转导航、项目和流水线搜索、过期就绪状态失效以及键盘仪表盘编辑。 |

## 0.4.40 版本更新内容 {#release-0-4-40}

| 任务 | 检查要点 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区范围 | 侧边栏和命令面板将控制器和项目任务分为五个部分。新增的 **Backups** 页面（`/backups`）展示备份覆盖范围、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标会清除先前的凭据并需要重新显式选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 针对实时挂载的文件审查两个 Git 提交之间单个 `lua/*.lua` 的变更，并在保留容器的同时验证替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直接网关上传 | 接收端以已注册的服务账户写入传入归档（`0600`），并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway) 支持在被拒绝后执行一次经审查的仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活操作。托管的 macOS 用户安装会验证监管服务已卸载，并在恢复的源进程退出后支持 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中约束优雅停机 | 直接调用 `app.stop({ timeout })` 会在排空、钩子、停机任务、资源释放、Netron 停止及清理处理器之间共享同一个单调截止时间。 |
| 在 UI 中保持焦点和滚动行为可预期 | 当切换至桌面端视图时，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 会关闭抽屉并释放焦点陷阱和滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph) 会根据标题为其展开的对话框添加标签，并将焦点返回到 Expand 按钮。[Lumen 选项卡](../lumen/architecture.md#static-html-and-selective-react-activation) 在水合（hydration）期间保持当前聚焦的面板处于活动状态，并在指针按压期间延迟面板折叠。 |

## 0.4.39 版本更新内容 {#release-0-4-39}

| 任务 | 检查要点 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交现在会等待每个确认（acknowledgement）并在失败时停止。请对每个批次仅使用一次，并对先前的副作用进行对账补偿。 |
| 保持未保存的工作处于打开状态 | [Prism 更新通知](../frontend/prism/components.md#update-notices) 将新构建通知与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 支持在保留编辑器的情况下提供重新加载选项。 |
| 诊断重启问题 | 读取就绪状态时请参考[启动代次](../omnitron/console.md#which-launch)。日志历史记录可跨重启保留。访问被拒绝会清除受影响的快照。 |
| 优化首屏绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url) 可预加载带指纹的字体并共享相同的 CSS URL。Prism 会在激活前将当前活动页面定位在侧边栏中。 |
| 审查更新的分支 | 为单次更新[同时锁定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不变。 |
| 验证先前的基建凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts) 可以使用相同的 Docker 观测结果验证完整的历史回执。原生交付机制会对归档校验和解压同时进行时间预算控制。 |

## 0.4.38 版本更新内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装软件包 | 工作站和 CI 可以[免登录下载软件包](../getting-started/package-registry.md)。发布仍需使用托管发布器。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前等待即时监听器完成处理。消费者仍需处理重复消息。 |
| 更新网关 | 经过审查的[网关变更](../omnitron/releases.md#prepare-gateway) 可在兼容主机上暂存一个现有的 OpenResty Lua 模块。审查范围涵盖运行中的工作进程、两个文件树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到相同的缓存失败状态不足以触发授权回滚。 |
| 恢复发布 | 如果仅缺失 GitHub 发布版本，请在修复前先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直接网关可在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审查的注册表 SDK 过渡机制，以及在应用持续运行期间准备回滚快照的能力。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除和缓存清除功能。

## 0.4.17 版本更新内容 {#release-0-4-17}

| 领域 | 对您的影响 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并离线保存一次性恢复码。随后，已配对的应用可重置所有者密码并吊销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可要求使用随应用一同提交的 SDK 归档。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发包，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格和字面百分号转义序列的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新内容 {#release-0-4-16}

| 领域 | 对您的影响 |
| --- | --- |
| 远程部署 | 当连接断开时，控制器可以利用接收节点的启动结果和已校验文件进行重试。部分启动会报告已经上线的应用。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均会保留表头与列对齐方式。代码注释在浅色和深色两种主题下均清晰可读。面包屑导航从首个渲染页面起即遵循当前激活的主题。[Lumen](../lumen/architecture.md) |
| React 应用 | Prism 在重建 Provider 列表时会保留子组件状态。Netron 会按客户端隔离默认内存会话，并在其 React 客户端和身份验证 Provider 中遵循显式指定的浏览器存储。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新内容 {#release-0-4-15}

| 如果您希望… | 请从这里开始 |
| --- | --- |
| 在同一项目中与多个智能体协作 | 创建一个房间，指定主导智能体并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化运维操作 | 绘制工作流、预览示例事件，并在激活前审查下一个修订版本。另一个已注册的控制器可以接收未激活的草稿以供自行审查。[事件流](../omnitron/flows.md) |
| 排查节点触发存储告警的原因 | 在 Console 中检查报告告警的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康度](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间让出执行权，并可在不加载渲染器的情况下提供已发布的生成版本。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、发布保留策略、Netron React 以及 Prism。如需查看完整列表及早期版本，请阅读[仓库更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md)。

## 将安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或替换为你的应用所使用的包。
2. 打开对应的 Git 标签（tag）。其中的清单文件声明了受支持的运行时与对等依赖（peer dependency）范围。
3. 对于标记为 **main** 的变更，请先检查对应的提交（commit）再进行依赖。**设计提案（Design proposal）**指仍有部分工作尚待实现的规范。

### 包版本如何对齐 {#per-package-versioning}

在准备发布时，Xec 发布工作流会将编写的 **Unreleased** 说明提升至对应版本章节中。该仓库为整套已发布包使用统一的发布版本号。Xec 和 Kysera 等独立项目拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性 {#pre-10-exception}

1.0 之前的次版本（minor release）可能会变更公共契约。在升级独立部署的服务时，请一并检查客户端与服务端。

## 规划升级 {#upgrade-guides}

阅读所跨版本的更新日志条目，锁定你的依赖图，并测试项目所使用到的路径。运行时更新还需要兼容的应用构建以及经过验证的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对你的应用所使用的路径，对比两个标签对应的更新日志、公共声明和迁移说明。[迁移指南](../titan/migrations/index.md)描述了具体的迁移过渡方式并标明了拟议设计。

### 查看支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列出了可接收漏洞报告的受支持发布分支。

## 关注版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签确定版本的发布日期。[包注册表](../getting-started/package-registry.md)记录了迁移归档包的导入时间。对比不同版本时，请核对确切的包版本与完整性信息。

GitHub 提供了[发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立检查某个包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
