---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于锁定的项目与运行时提交进行构建、验证制品、在栈上完成证明并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将制品的构建与部署分离。每次发布都会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆中运行，并存储其门禁检查结果、制品及清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器分配一个独立的读取凭据。在创建发布之前，验证锁定的版本是否可用。

在 pnpm catalog 中提交确切的平台版本，以及由此生成的注册表 lockfile。配合本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm hook。将该 hook 及其更新后的 lockfile 一并提交。在切换已安装依赖之前，先停止工作树中的运行应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各个工作区导入方之间的物理路径解析。`.omnitron/dev-sdk` 下的私有配置档案会向常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm lock。在编辑平台代码期间保持该命令运行。它会监听源码变更，等待构建成功，然后刷新所命名本地栈中已启用监听策略的受影响在线应用。Vite 前端可通过其正常的 HMR 路径提供所选包的已构建模块。省略 `--stack` 可由你自己掌控应用重载。使用 `--no-watch` 可单独安装该配置档案。通过 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化，但监听器是前台进程：当该命令退出时监听即停止。

更改选择时，会先将当前的依赖安装和构建输出保留到 `OMNITRON_DEV_CACHE` 中。这份恢复副本与应用的数据库备份相互独立：它允许 `sdk recover` 直接恢复之前精确的 SDK 字节内容，而无需重新构建或再次进行依赖解析。请将该缓存放在剩余空间足以容纳所报告保留字节数的开发卷上。当某项选择已处于激活状态时，显式执行单次重新构建或经审查的启动同样会保留一份恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

从 Omnitron 0.4.13 开始，每条 SDK 进度输出行都会标明下一阶段名称，并同时给出已完成阶段的耗时以及总耗时。清点阶段统计所选文件；保留阶段复制文件并校验副本；验证阶段复核原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖和生成的输出文件。

文件读取、输入校验、回执哈希计算、归档验证及独立复制均采用有界并发执行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程哈希计算，并在已安装框架归档验证期间共享文件描述符预算）。进度行在 `retain` 阶段最多每 2 秒报告一次、在 `verify` 阶段报告一次已完成的常规文件数、符号链接数和逻辑 MiB 数（涵盖包括已丢弃缓存候选文件和克隆文件在内的逻辑字节数，而非物理磁盘占用）。该证明会按确定性顺序记录文件内容、权限模式和符号链接。如果复制失败，所有活跃的写入操作都会先完成，然后再移除私有暂存目录。恢复操作会拒绝外部修改或无法确认归属的中断写入。请在执行恢复前停止源码使用方；超时并不意味着旧写入器已经停止。

对于主动停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审查，然后将其摘要传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并为该停止状态请求一次启动。首批确认的应用代际将建立 SDK 回执。如果响应丢失，请先检查报告的状态再重试。自行管理 HMR（`watch: false`）的应用会单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源和已验证的导入数量。添加 `--explain` 可进行离线诊断，在无需联系执行所有者（`admission: "not-checked"`）的情况下，比对本地注册表元数据、检出修订版本/目录树、lockfile/输入、解析后的 SDK 版本以及 `previous.identity`（将旧版 macOS 回执识别为 `device-changed-without-uuid`——新版 macOS 回执会绑定 APFS 卷 UUID + inode，使重新挂载后仍可验证，且 `verifyPreparedRegistryInputs` 支持从旧版设备号回执迁移）。添加 `--stack dev` 可对照所有者当前的代际检查现有回执，包括通过经审查的本地运行时准备期间所记录的只读 `registrySdk` 基线验证的一系列已接受 `local-sync` 运行时更新（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，且绝不会修改安装回执或授权 SDK 选择/恢复）。要在不触及其他栈的情况下，在未变更的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），请运行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。在 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md)。在停止使用开发版 SDK 的应用后，选择与项目 lockfile 中的分发方式相匹配的命令。

| 项目分发方式 | 从开发模式还原 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本和 SHA-512 与冻结的注册表 lockfile 一致。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档 Git blob、lockfile 哈希、已安装包文件以及传递框架依赖均匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入来源。对于 vendored 发布，需通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源码仓库。构建器会在安装项目之前校验归档。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重新构建制品 {#rebuilding-an-artifact}

定向构建解析的栈名称与守护进程相同。它会从干净检出目录的已注册目录中读取 `omnitron.stacks.json`，然后应用来自 ecosystem 文件的声明，并在名称冲突时优先采用后者。制品选择、数据库迁移程序和网关静态资源均使用该解析后的映射表。无效的栈文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在选定提交处克隆整个仓库，并从其已注册路径读取该配置。从该路径开始，它会向上查找到仓库根目录为止最近的已提交 `pnpm-lock.yaml`。该 lockfile 所在目录负责依赖安装、工作区构建和门禁检查。嵌套配置可以共享 monorepo 的 lockfile。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，此项检查将在写入归档之前失败。

基于干净的项目和框架提交，配合已检入的 lockfile 及其锁定的包管理器进行构建。干净框架包中的构建时间戳为提交时间；发布记录则记录构建实际运行的时间。不含 Git 元数据的源码导出可以通过整数 Unix 秒数提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两次独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限会改变该哈希值。

相同的归档哈希值用于标识交付的字节内容。它们本身并不能标识正在运行的进程，也无法证明针对 macOS 构建的原生依赖可以在 Linux 上运行。检查栈时，请使用启动回执和目标环境的运行时。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、制品检查和清理操作均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。请在控制器和 CLI 的环境中同时设置该变量，以将源码检出、已安装的构建依赖、日志和制品放置在专用磁盘上。

请先在已挂载的构建磁盘上创建这些目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是已存在的绝对路径。不可用的磁盘会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统磁盘。临时构建输出使用操作系统临时根目录下的唯一私有目录（macOS/Linux 为 `TMPDIR`，Windows 为 `TEMP`/`TMP`）。每个子进程都会获得该私有目录；正常完成、失败和取消操作都会将其移除。构建进程的异常终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储路径选择归属于宿主机管理。单次构建的环境变量覆盖无法更改这些路径。更改目录并不会迁移现有的发布目录：请保留其制品和注册信息，并与正在进行的构建和部署协调任何迁移操作。正在运行的控制器必须通过常规的、经审查的激活流程接收相同的设置。

### 验证独立的工作副本 {#qualify-a-separate-working-copy}

在每个检出副本中，使用项目指定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。如果通过符号链接指向另一个检出副本的整个 `node_modules`，也会一并复用该检出副本的工作区状态和链接；仅凭锁文件匹配，并不能将其视为当前检出副本的安装结果。应当改为共享包管理器的[内容可寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新的检出副本上，按正常流程运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，使用 `--offline` 进行安装。缺少任何包都视为前置条件失败。保持锁文件、归档完整性校验以及允许的构建脚本完整无损。直接运行底层测试二进制文件有助于诊断故障，但不能证明正常的包管理器入口点已通过检查。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查覆盖的是该次运行期间存在的文件。若要制作发布版本，请提交预期的源码并使用现有的构建器。构建器会创建全新的克隆，从冻结的锁文件安装依赖，并记录所声明的门禁与产物。对于内嵌（vendored）的框架归档文件，请提供其完整的源码修订版本以及包含该修订版本的本地仓库；构建器会重现并校验其字节内容。重现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`，包括所有辅助生成/声明步骤，而不会用部分任务列表来替代。在执行应用安装或运行门禁之前，重现结果必须与每个已提交归档文件的 SHA-512 完全匹配。本地 Git 仓库也是受支持的源码来源，无需推送到远程。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请一并包含与所固定 Node.js 发行版捆绑的 npm CLI。在对完整发布版本进行验证之前，应在相同的镜像、相同的 `PATH` 和网络策略下运行该包声明的构建。完整构建的回执会标识出最终生成的产物。

使用隔离的控制器目录，可将验证注册信息与输出排除在运行中控制器的注册表之外。为本次验证创建一个全新目录，保持其守护进程处于停止状态，并对以下两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（在所固定的提交中必须是常规 Git blob 对象）来声明门禁，但绝不能同时使用两者。可选的 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射到整分钟数的超时期限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装完成后、以及在**每个**门禁脚本运行之前，对照所固定的 Git 提交校验 `package.json` 中的门禁名称、超时设置、`omnitronEsbuildRecovery` Git 输入和脚本主体（以及 `scripts/gates.mjs` 的存在性与类型），从而确保生命周期钩子无法在检出后篡改门禁策略。如果两者均未声明，清单将记录为 `not-run`；产物的存在并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不会隔离测试数据库、应用端口或外部服务。请为项目的检查单独配置这些资源。

### 保持包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm 覆盖规则、其顺序以及本地覆盖归档文件的内容计算哈希。因此，带版本限定的文件、别名、特定父级选择器和依赖移除操作都会参与同一构建标识的计算，而不会被转换为其他包管理器的规则。更改同一路径下归档文件的字节内容会使复用失效；而在另一个临时路径下的相同检出副本则不会。本地覆盖归档文件必须保留在所选工作区内，并保持其已校验的字节内容不变。

可通过 npm 安装的源码包（source bundle）属于另一种输出形式，其支持的覆盖形式更窄。具体而言，pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会直接拒绝不受支持的转换，而不会扩大其影响范围。带版本限定的本地归档文件同样需要使用经过校验的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包已校验的已安装依赖图，并不会放宽对源码、锁文件、归档文件或运行时准入的检查。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides)与 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 以及导出的清单中作为公开的构建溯源信息。请使用 Git 凭据助手或 SSH 代理进行身份认证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或 URL 片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍然受支持。

已存在的不安全或格式错误的清单会被报告为**无效清单（invalid manifest）**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录会扣留其原始元数据，包括内嵌的生产者清单。准入检查会校验相同的标识，而不会更改其固定的字节内容。请恢复经过校验的原始清单，或使用不含凭据的远程仓库创建新的发布版本；编辑选定的清单会使其摘要失效。

### 独立的项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → 构建** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间标识该任务。关闭客户端后，作业仍会继续在控制器的监管下运行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可以查看已安装的工具、构建槽位以及发布支持情况。Console 的构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业的 ID；使用该 ID 即可跟踪或取消该作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务的容量。后续项目将按提交顺序排队等待。取消排队中的作业会在安装或执行之前将其移除。每个正在运行的作业都有各自独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员（Operator）可以取消单个作业，观察员（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称，并省略其值。控制器重启后，最终清单会恢复执行结果。未完成的作业会被标记为已中断并可供检查；若需重试，请重新提交新作业。

#### 部署已验证的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台的 `release build` 入口点支持在没有运行中控制器的情况下使用隔离的 CI 构建器。配置好的共享 S3 兼容发布存储用于在构建器和控制器之间传递已验证的发布版本。索引会在所有字节传输完成后发布。当前的写入端按 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交格式 2 索引。同一 ID 下携带不同构建的并发发布者无法覆盖胜出的载荷。对同一构建的并发度量结果会合并到当前索引中。读取端在安装发布版本之前，会先校验每个载荷以及清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取端也兼容格式 1。未发生变更的旧版索引会继续保持格式 1；更新其内容或执行修复操作时，则会发布经过校验的格式 2 快照。已安装的应用将继续使用其本地选定的版本。S3 端点必须支持条件 PUT 和强 ETag。

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

当控制器通告已配置目标存储时，**Releases → 构建发布** 会提供 **将已验证的构建发布到共享存储** 选项。两个客户端提交的是同一个作业。在所有门禁通过且所请求的产物构建完成后，即开始执行发布。最终回执会包含索引的 SHA-256。如果控制器丢失了响应，可检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，随后从已配置的机器上通过 `release push` 发布其经过校验的目录。

**Releases → 部署** 以及栈的发布对话框支持从目录中选择版本或输入精确的发布 ID。初始检查为只读操作。**获取并验证** 会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档文件。不同栈上的操作员请求同一个缺失发布版本时，会共享同一次下载。未完成的本地目录会保留原状以便排查。显式执行 `stack start --release` 可以自行从已配置的存储中拉取版本；自动恢复则会使用本地已安装的选择。

在启动过程中，交互式 CLI 和 Console 会针对所选的项目、栈和发布版本实时显示节点及应用的观测状态变化。执行仍在继续时，该对话框即可打开对应的栈视图。传输完成或进度推送不可用并不意味着启动已经完成。部署之后，请检查启动回执以及应用就绪状态。回滚会通过相同的准入与启动操作使用上一个已验证的发布版本。当迁移会更改持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位与部署租约保护的是不同的资源。在不相交的节点上，各项目可以独立部署。对于共享节点上的已知写入方，不可变部署最多会等待五分钟。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设为 0 时会立即报告资源争用。`stack progress` 和 Console 的部署视图会显示被占用的节点以及持有租约的栈。在等待期间，已获取的其他节点会被释放。在争用解除后、首次变更执行之前，会重新进行一次准入检查。未决的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须处于可达状态。

控制面设计文档详细说明了共享主机上的所有权边界与故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 则用于标识显式声明的入口模块，包括文件名中不含 `migrations` 的注册模块。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库归属关系和栈级覆盖配置。使用 `--for <stack>` 时，它会记录该栈的声明；未指定栈时，它会合并所有已配置的栈并拒绝存在冲突的绑定。构建器会在不执行应用代码或迁移代码的情况下，校验物理文件和已提交的源码字节。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册模块可能会发生变化，其指纹与不可变的迁移文件映射是分开记录的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生成方的记录。较旧产物中缺失此类记录意味着**未知（unknown）**，而空的迁移文件映射也不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查已编译模块、原生二进制文件或静态资源时，请使用公开入口 `@omnitron-dev/omnitron/release-archive`：

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

请从已审核的发布版本选择结果中获取 `trustedManifestSha256`，且获取途径应独立于被检查的存储。返回结果包含消费方产物、其原始生成方与目标平台、已校验的闭包，以及每个请求文件的大小和 SHA-256。默认存储路径可通过 `releasesRoot` 覆盖。

检查过程会复用发布版本加载、有界提取以及完整闭包校验逻辑。它支持与当前检查机器不同的目标平台，并且绝不会导入应用代码、启动执行宿主或记录安装状态。请求的文件必须是物理常规归档成员。哈希计算以流式方式执行；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求总上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会在结束后被清理。现有的全量目录树校验器资源限制同样适用。

该检查仅能证明归档相对于受信任清单（manifest）的完整性，而不能证明部署权限、发布门禁已通过、应用行为正确或迁移安全。未记录已编译启动入口、闭包或目标平台的旧版归档将被拒绝。共享加载器会校验所选发布版本中的所有归档，因此如果同级产物缺失或损坏，检查同样会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经校验的应用归档包含已编译代码、生产依赖、已安装的可选包以及已解析的对等依赖（peer dependencies）。构建时应使用目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标平台；较旧的清单则会显示 *Target not recorded*。JSON 输出中还包含 Node 可执行文件的摘要。

应用自身持有其完整的 SDK 和引导适配器。本地安装和远程安装都会原样保留归档中的依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建准入时的状态。独立更新的执行宿主负责提供进程监控和精确匹配的 Node 可执行文件，而不会替换应用内的 Titan 或 Omnitron 包。应用 SDK 提交与执行宿主提交是相互独立的标识，二者可以不同。

本地与远程两条路径使用相同的有界归档提取和闭包校验逻辑。在执行之前，它们会校验归档摘要与大小、已编译启动入口、私有包依赖图、完整载荷、目标平台以及允许的 Node 选项。经校验的分发过程完全离线运行，不会安装依赖或重新绑定依赖图。一旦发现不匹配，操作会被拒绝并给出原因；此时应针对所需目标平台重新构建，或修复声明的输入，而不要直接修改已安装的归档。

远程准入和经校验的分发使用同一套经过身份认证的原生执行宿主探针。它会校验已注册的监控进程（supervisor）、活跃进程、密封运行时以及私有的 Netron 常驻执行协议 1。该探针直接使用执行宿主实际的 Node 可执行文件来测定目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个产物的生成方信息进行比对。即使框架提交相同，也不能替代这项验证凭据；而不同的框架提交则是允许的。

接收端后端从其经过认证的运行时中提供提取器；执行宿主则提供执行绑定。在分发、注册和启动之前，系统都会检查宿主 ID、PID 和控制器纪元（epoch）。遇到未知协议、耦合守护进程或发生变更的授权时，操作会被拒绝。这些检查保留了现有的角色与接收方隔离（fencing）要求，它们并不构成跨节点事务。较旧的执行宿主可以运行应用自身携带的兼容 SDK，而无需声明支持更新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器（loader）和预加载项（preload）无法通过认证。启动后，执行宿主会校验应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将分发历史与进程当前实际运行的发布版本区分开来。

### 在响应丢失后研判远程启动状态 {#remote-start-evidence}

连接中断后会留下两个相互独立的问题：接收节点是否已启动该应用？控制器能否确认当前正在运行的是哪个发布版本？在重新执行启动之前，请先检查接收端的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收端的作用域限定诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更等情况。部分启动状态中可能包含在线应用的数量。原始 CLI 输出会保留在接收节点上。

当唯一尚未完成的检查仅是首次 Docker 健康探测时，资源配置阶段最多可等待两分钟。在安装应用之前，系统会核验相同的容器标识以及完整的配置结果。

### 固定本地栈 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者的检出目录保持分离。其选定的发布版本决定了后续启动时使用的归档和清单。已注册项目的配置仍负责提供工作目录、环境变量、数据位置以及基础设施定义。从未选定过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布版本提交进行比对。相对路径导入可能会引用同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。所有被使用的符号链接及其解析后的目标都会同时参与检查：仅更改链接本身无法悄然切换到具有相同当前字节内容的另一份配置。每一个被使用的链接（包括目录路径中的链接）都必须受 Git 跟踪；其解析后的目标必须位于同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未受跟踪或越界指向仓库外部的链接、被忽略的目标、从仓库外导入的代码，以及位于没有独立已校验绑定的 Git 子模块内的源码，都会导致准入被拒绝。

输入清单清点出错会立即中止准备阶段，而不会静默缩小受检文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入处理，其字节内容不会与发布版本提交进行校验比对。但这一例外并不意味着被忽略的导入代码或被使用符号链接指向的被忽略目标可以获得准入。源码回执不会对受信任配置代码可能读取的每一个外部文件或服务进行认证。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个打包入口和完整的生产依赖图。引导（bootstrap）应用必须自行解析兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`；设置应用的 `releaseEntry` 可选择其包内其他已编译的 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将它们暂存到私有目录中，该操作可在栈仍在提供流量服务时执行。成功完成准备可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示文件已就绪，但活跃应用仍在使用旧版代码。对于由独立宿主管理的本地栈，`declarations: "refresh-required"` 表示控制器需要先获取该特定候选版本的声明，然后才能审核基础设施保留方案。管理员可在当前部署继续服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`，并排查任何单应用的采集失败。随后再次检查准入情况，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 审核实际资源；如果部署位置仍需停机，该命令仍会报告对应状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的发布版本，并协商确定应用维护窗口。若需保持数据库及其他栈容器继续运行，请先审核 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，再使用 `--review <digest>` 执行相同模式。此操作会停止应用、禁用自动恢复，并保留基础设施归属权及选定的发布版本。在继续下一步前，请确认每一份停止回执。仅当已审核的计划中包含容器移除时，才应省略 `--keep-infrastructure`。请保留上一个发布版本或工作树，以备恢复之用。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及来源相关的健康检查。后续的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留该物理发布版本入口。

控制器会将选定的 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，执行宿主会保持应用处于隔离（fenced）状态。如果执行宿主在切换过程中丢失了确认响应，请先检查栈状态，然后再显式发起启动以完成操作。发布内容发生变更或缺失都会阻止启动。

在测试控制器崩溃恢复之前，请检查新代次的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的凭据失效。如果在生成下一份凭据之前发生崩溃，常驻执行宿主会继续为其应用提供服务，而监控进程则会等待对账恢复。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，然后使用上一个发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续的重启行为。数据库迁移、外部写入以及停机期间到达的事件都需要单独的兼容性与恢复方案，代码回滚不会恢复这些数据。

本地固定需要在 macOS 或 Linux 上拥有已连接的独立执行宿主，并且构建时已记录 Node 可执行文件摘要。由另一个控制器持有的资源分配会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布版本选择机制。如果应用依赖归档外部的脚本或符号链接，则必须先将该依赖打包进归档，之后才能固定该本地栈。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经过审查的停止以及显式启动流程。未固定版本的开发栈对其已注册配置适用相同的宿主（owner）契约。宿主必须声明 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 与 Console 的发布准入界面会显示哪些保留的注册项将被退役。旧版宿主会在所选发布版本变更之前报告所需的宿主升级。

1. 保留先前的配置、发布版本及数据恢复方案。准备新的配置与发布版本，包括任何引入应用的完整生产方归档。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审查并完成对**整个旧栈**的停止操作。其保留清单中包括已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。宿主会验证准确的已停止代次，释放过时的源码监听，更新保留的定义，并退役目标图谱之外的注册项，随后准入按依赖顺序进行的正常启动。日志、产物和基础设施均会保留。
4. 验证每个应用的实测发布版本与健康状态。在控制器中断后，检查宿主的实际状态并显式重试所选启动操作。冷恢复会读取同一份 SQLite 选择记录。引导启动与自动恢复绝不会自行移除已保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版本。此前已退役的注册项会从原始的封存产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻塞该转换；不会将其视为成功移除。

对于在声明了 `stoppedStackReconciliation` 的接收方上进行的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 支持 `--infrastructure preserve --add-application <name>`（适用于无启动依赖且无迁移的单个独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样，独立的开发栈即可提供 HMR，同时共享服务栈仍保持其封存的生产方图谱。拆分现有混合栈时，仍然需要对属于该旧栈的所有应用执行一次经过审查的停止操作。这并不提供持久化的公共单应用停止或源码选择能力，也不意味着在不审查其所影响的共享服务的情况下就能安全地进行整栈切换。

### 开发模式与所选发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行所选的发布版本。本地主机、作为 `cwd` 使用的项目检出目录以及 `watch: true` 并不意味着运行中的代码就来自该检出目录。请检查每个应用的实测发布身份与入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录也无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用的后续启动方式，且需要对该栈执行经过审查的停止操作。`project reread` 会保留所选的发布版本。目前尚不支持针对单个应用在工作树代码与发布版本代码之间进行持久化切换。切勿私自替换已安装的载荷或重新定义宿主条目来模拟单应用切换：这会绕过选择机制，且可能在恢复时丢失。

可靠的单应用切换需要在启动、重读和诊断中采用统一的持久化源码选择，并配合作用域限定于所选应用的宿主转换。它必须保留其他进程的身份，能够经受控制器中断，并保留先前的源码以便回滚。在该契约实现并通过验证之前，不得为了修复前端问题而将包含共享科研或生产服务的栈切换至开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以固定来自独立构建的生产方发布版本中的某一个应用。该生产方发布版本必须已存在于控制器的发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 与精确的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录到消费方配置中：

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

通过常规的 `omnitron release build` 命令构建消费方。它会检查生产方门控、归档大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧版归档无法被引入。消费方别名仅更改该应用在其栈中的名称，不会重新构建归档，也不会替换生产方的 SDK。消费方会携带精确的生产方清单字节及其归档，因此即使独立的生产方发布版本日后从存储中被移除，它仍保持自包含。嵌套引入会保留每一层生产方引用及其各自的门控结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产方仓库与提交、SDK 提交、目标平台以及清单链。CLI 文本和 JSON 输出会显示相同的单应用来源信息。消费方的顶层来源字段仍描述其自身的构建。这些均为记录的构建输入；当前的启动观测结果仍位于 **Deployment state**。

引入的应用当前使用经过验证的**本地**发布版本安装。按上述步骤准备并选择消费方发布版本。生产方的 Node 可执行文件、ABI 及平台必须与本地执行宿主匹配，且其自身的适配器与依赖必须保留在归档内。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产方引导逻辑的情况下验证代码。在通过正常应用生命周期获取其声明之前，前置条件与拓扑细节仍属未知；未解析的引入会被显式报告。替换所选发布版本时，迁移检查会比对实际的生产方包及其现有的迁移文件。若缺少先前的溯源信息或已应用的迁移发生变更，更新将被阻塞。

引入应用的远程部署会在资源置备或注册变更之前被拒绝。远程部署需要由生产方捕获的部署声明以及兼容的远程宿主；本地引入并不授予这些能力。旧版本地宿主可能会运行经过验证的包，同时不报告启动回执。所选发布版本和经过核验的文件仍是有价值的证据，但两者都不会被展示为已确认的当前进程身份。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要应用产物中随附的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用的 `dist/public` 目录：

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

在 `apps` 中声明 `web`。当由网关提供其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物，检查挂载声明，并记录所有已声明的迁移程序。构建首个消费方发布版本无需正在运行的栈或已存在的消费方安装。

在启动栈之前，请准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待选择的应用、服务和目标路径。在安装产物之前，拓扑视图即可显示已声明的服务。

### 读取正在运行的应用来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公共入口 `@omnitron-dev/omnitron/runtime`，将其持久化输出与准入启动的字节关联起来。正常的 Omnitron 引导过程会在即时（eager）提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会为 Titan 本身引入对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 已编译入口、已安装载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执一致。 | 将生产方和消费方身份与新输出一同记录。 |
| `unavailable` | 开发环境或旧版安装缺少兼容的来源契约。 | 报告未知溯源信息，或拒绝需要溯源信息的操作。 |

格式错误的元数据、被修改的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用上下文。经过验证的引导子进程必须从同一份已核验的安装中加载已编译模块。工作树开发则保留其常规加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。引入的产物保留原始生产方的发布版本、清单、归档、项目提交和 SDK 提交。消费方则单独记录所选发布版本及应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容宿主验证了消费方绑定后，CLI 和 Console 会将其应用归类到该所选发布版本下，并在展开的证据中保留各自的原始生产方。因此，同一个消费方发布版本中的不同生产方不会被误判为冲突部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程引入仍受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动载荷验证既不是进程宿主的启动回执，也不是对运行中内存的持续验证。旧版宿主可能会在未报告启动身份的情况下执行应用。应用 SDK 无法补充宿主不支持的能力。

对于独立的已编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需引入文件系统或进程 API。解析仅验证六个身份字段；它不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前先使用此上下文提交一次摄取会话，并在下游处理过程中保留该会话身份。切勿用当前聚合器的运行时去重新标注历史行或其他生产方的消息。应显式保留历史证据的缺失状态。

### 打包项目专属发布版本 {#package-a-project-specific-release}

当项目需要添加自带的签名清单或原生产物时，请使用无头入口 `@omnitron-dev/omnitron/release-archive`。先将核准的文件填入新的暂存目录，然后在添加清单之前生成哈希。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接，会对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，独占创建机制可保护已有发布版本不被覆盖。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交（commit）决定了控制器如何获取框架。

- **包注册表。** 在工作区导入器（workspace importer）中声明 `@omnitron-dev/omnitron`。
  控制器会解析项目的注册表配置，将原始归档文件与锁文件中的 SHA-512 摘要进行核对，
  验证它们的共同源码提交，并检查已安装的包文件。无需在旁维护一个同级 Omnitron
  检出副本。归档文件必须包含完整的 `gitHead`；缺少该凭证的较旧包无法确立其框架提交。
  注册表凭据属于包管理器配置，而非发布清单。
- **已提交的框架归档文件。** 工作区可以在 Git 中固定本地框架 tarball 压缩包。
  使用 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，
  将包内容与归档文件进行比较，检查其锁文件 SHA-512 摘要，并验证已安装的包文件。
  不强制要求特定的代码托管提供商或分支名称。仅凭消费方项目编写的清单本身无法确立包的来源。
- **链接的本地检出。** 进行框架开发时，请将工作区链接指向单个 Omnitron 检出目录。
  控制器会从其干净的克隆中构建所链接的包。混用链接的框架包和注册表框架包会导致构建失败。

### 解读构建结果 {#read-the-build-result}

保留下来的清单只表示打包已完成，并不意味着该发布版本通过了所有检查。
CLI 和 Console 会以相同的方式解读记录的门禁与产物结果。
仅当所有记录的检查均通过且没有任何产物失败时，`release build` 才会以 **0** 退出；
如果存在失败的检查或产物则以 **1** 退出；当检查缺失或未完成（包括使用 `--skip-gates`、
超时以及被终止的检查）时则以 **2** 退出。失败状态优先于未完成的检查。
信号中断以及更早阶段发生的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、
清单、日志以及各项单独结果以供诊断。构建检查通过并不直接授权部署：
在选择发布版本时，仍会执行目标环境、源码、运行时、角色及生命周期准入检查。

### 选择 SDK 源码 {#choose-an-sdk-source}

仓库位置与信任度是两个独立的问题。Omnitron 使用 Git 而非代码托管提供商的 API
来检查源码历史。GitHub、GitLab、私有服务器、镜像站和本地仓库均采用相同的契约。
官方包的仓库地址仅是其元数据提供的默认值，并非平台强制要求。

在工作区 `package.json` 中现有的发布门禁旁保留项目默认配置：

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` 用于指定实际的 SDK 源码。`ref` 为可选项：完整的 `refs/heads/...`
要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其必须匹配该标签。
省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。选择遵循统一顺序：
构建覆盖项、已提交的 `omnitron.framework`，最后是锁定框架包的仓库元数据。
没有仓库元数据的旧版包将使用构建器包所声明的仓库。链接开发模式默认使用其链接的检出目录，
除非显式指定了其他源码。无效的显式配置会直接失败，而不会静默改选其他源码。

在单次构建中显式指定的覆盖配置将替代上述选择：

通过 Console 或 RPC 选择另一个 SDK 仓库或提供任何非空的环境变量覆盖项时，
必须在构建开始前拥有有效的当前管理员会话以及持久化的审计意图记录。
用于 Git、包管理器或解释器的源码脚本和环境设置可能会以控制器操作系统用户的身份执行代码。
审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。
操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册的项目。
本地 CLI 以调用方操作系统用户的现有权限运行，但环境变量校验仍然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成程序与浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数
`parseFrameworkSource` 来校验相同的请求。它会返回 `FrameworkSource` 契约，
并拒绝未知字段、含糊的引用（ref）以及凭据信息；该函数本身不会拉取代码或授予构建权限。

Console 的构建对话框在 **SDK source**（SDK 源码）下公开了相同的选项。
普通构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、ref 以及精确提交。
覆盖项会随构建请求一并记录，生成的清单则会保留解析后的仓库、精确提交以及任何必需的 ref。
当缺少当前管理员权限或旧版控制器未报告支持此功能时，Console 会禁用覆盖选项；
这些控制器将保留其原有的源码选择行为。
凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

注册表下载使用 pnpm 自身的配置、认证机制和 HTTP 客户端。
所选的干净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，
包括仅限用户的 `tokenHelper` 命令。作用域（scope）注册表、TLS 和代理选项遵循与冻结安装
（frozen install）相同的优先级顺序。下载验证绝不会执行包生命周期脚本或 `.pnpmfile` 钩子。
原始压缩字节流必须先与已提交的 SHA-512 匹配，其内容才能用于确立包身份。

请在普通环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY`
之类的 Git 仓库或对象目录重定向。源码验证会拒绝这些覆盖项，因为它们可能会改变实际接受检查的仓库。
发布执行器会继承环境中的环境变量键。需要在启动工作进程前移除某个键的内部注册表请求将被拒绝；
部分保留的环境不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出副本即可提供其所选提交；克隆这些本地输入并不需要可访问的项目托管服务。
当 SDK 提交仅在构建机器上可用时，请显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净的克隆、执行冻结安装与声明的门禁，并验证归档文件内容。
此过程仍需要预先准备好的依赖项或可访问的注册表；选择本地 Git 并不会使缺失的包凭空可用。
若需完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具（fixtures）。

源码是否已发布是一项独立的构建时观测状态。本地仓库无需发布到远程即可作为有效的构建输入。
网络故障或无法获取祖先提交历史属于 **未验证（unverified）**，而不能作为提交未发布的证据。
仅凭缓存的远程跟踪分支本身也无法证明其已发布。部署时是否要求确认已发布到远程，
由应用栈的 `release.requireOnRemote` 策略决定。当省略或设为 `false` 时，
远程发布不是前置条件；但发布版本仍须满足其他所有要求。
若显式设为 `true`，则会强制执行该要求，包括导入的生产方（imported producers）。
源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不代表应用正在何处运行。
离线使用同样要求所选源码、依赖项以及声明的门禁在该环境中均可用。

在 Console 中，**Releases → Built with**（发布 → 构建环境）以及 CLI 命令
`omnitron release show` 会标明框架源码与包数量。在 CLI 中使用 `--json`
可查看记录的 npm 版本和完整性摘要。在远程应用栈上，基于注册表的发布需要经过验证的执行所有者
（execution owner）以及兼容的 Node 目标环境。其应用 SDK 仍保持为生产方所标识的精确打包依赖图，
不必与执行所有者使用相同的 SDK 提交。单独升级后端可能会使旧版执行所有者继续掌管相关应用。

发布准入通过与安装过程相同的已注册 SSH 凭据、主机验证及私有 Netron 端点来获取原生凭证。
它不会根据公开的守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。
当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则会在本地主机上验证其常驻执行所有者及原生可执行文件。
执行所有者或控制器授权一旦发生变更，该证明即告失效。若存在不可用的执行所有者、
不完整的目标环境或耦合的守护进程，系统会在执行任何迁移或应用重启之前予以拒绝。
请修复提示的条件并重新执行发布检查；仅更改构建时间戳无法确立兼容性。

固定 `--project-commit` 可复现构建。对于链接的源码，`--omni-commit`
用于选择修订版本；对于注册表包，它用于校验其归档文件中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含该应用栈网关环境所需的静态资源包。部署会保留正在运行和已停止的网关所挂载的构建目录，
包括直接挂载某个构建的旧版网关。缺失 `current-<project>-<stack>` 链接不会指向其他构建：
原有的挂载点仍受保护，不会被保留策略清理。当发布较新构建时，
已打开的浏览器标签页仍可继续访问其带内容哈希的资源。

`--keep-source` 会在构建成功后保留构建克隆。`--skip-gates` 会将门禁记录为未运行；
它不会生成适用于要求通过这些门禁的应用栈的已验证发布版本。

若要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。
例如，当两个脚本都存在时，可设置
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。
每个脚本会按顺序通过 `pnpm run` 运行，并受单门禁超时限制（`1..1440` 整分钟；
未列出的门禁默认为 `120` 分钟，且每个 `GateOutcome` 均会记录 `timeoutMs`）。
未知的门禁名称或超出范围的超时时间会导致预览和构建均告失败，
且构建器会在每个门禁执行前重新校验由 Git 固定的门禁策略及脚本正文。
脚本失败或被中断时，后续每个门禁都会被标记为 `not-run`。每个工作区仅限使用一种门禁定义。
同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请查看门禁结果与产物列表。清单描述了构建的内容；
守护进程的审计跟踪记录则描述了应用栈采用了哪个发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈。发布（release）是一个可部署到多个栈的已存储构建版本；构建或下载发布并不会启动任何应用。请将这些观测维度区分开来：

| 证据 | 它所证明的内容 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁和打包构件 |
| 当前栈清单（inventory） | 观测到的进程状态、应用数量和节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明 | 探针在哪个栈、何时测量了什么指标 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的源仓库（origin） |

在 Console 中，选择项目并打开 **Releases（发布）**。**Deployment state（部署状态）** 会列出其栈、部署位置、运行中/已配置的应用数量以及最近一次记录的部署。发布详情和栈详情页面中也会显示相同的视图，且栈链接与发布链接会将这些视图关联起来。构件列表统计的是所选项目过滤条件内控制器上的存储占用，而非活跃部署的数量。**High host load（高主机负载）** 记录了检查完成时构建主机的五分钟平均负载高于其 CPU 核心数的情况；门禁结果仍保持独立。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中只有远程栈正在运行。`test` 旁边显示的历史发布版本并不能证明这些进程在后续更新之后仍然使用该构建。更新后的所有者（owner）会上报已验证的启动凭据：发布 ID、原始清单 SHA-256、构件 SHA-256、启动 ID 和验证时间会随每次进程观测一起传递。仅当观测到的每一个正在运行的应用都具备完整且一致的启动证据时，Console 才会显示 **Launch release verified（启动发布已验证）**。缺失的对等节点、旧版所有者、相互冲突的清单以及混合发布都会被明确标出。凭据用于标识在启动时准入的构件；它不会持续检查已加载到内存中的代码。切勿根据最近一次审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单查询请求会保持为未知状态，而不会显示为已停止或空状态。启动凭据信任节点、其进程所有者及本地文件系统；它们并非针对已遭入侵主机或拥有相同操作系统用户权限的另一进程的签名远程证明。

所有者还会独立于凭据中的 `launchId` 上报应用当前的 `generation`。当所有者提供代次时，共享读取器要求两者保持一致。这涵盖了线程工作器、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不意味着此类应用已停止。子工作器或子进程的替换会使当前凭据失效。对于已安装的应用，自动替换会在派生新实例前重复执行原始可执行文件和加载器环境验证。当成员关系稳定后，所有者会再次检查已安装的发布，并仅确认在此次检查全过程中观测到的准确、存活的监控器子进程及进程池工作器。文件变更、准入失败、工作器缺失或并发停止都会将原因明确保持为 **未报告（unreported）**。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的凭据。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍作为独立观测项保留。

过期或格式错误的代次无法通过正整数 PID 来挽救。不提供代次的旧版所有者保留其基于 PID 的读取方式；没有主 PID 的应用将保持为 **未报告（unreported）**，直到更新后的所有者能够观测其启动过程。仅靠更新后端无法凭空补造这些缺失的证据。对于分布式栈，每个物理副本都携带各自的代次和凭据；聚合行绝不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

这条只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以得出完整报告；`2` 表示证据不完整，包括当前发布未报告或历史/清单不可用；`1` 表示命令执行失败。JSON 输出会将 `inventory`、`history` 和每个栈的 `runningRelease` 分开呈现。旧版的 `list` 和 `show` JSON 输出为了兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动证据缺失或安装内容可能已发生变化时，请在栈的“部署状态”行上使用 **Inspect installed files（检查已安装文件）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者开放的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取操作绑定到所有者对进程、启动时间和入口点的最新观测上，然后计算保留归档与当前引导程序的哈希值。控制器会将归档的 SHA-256 **以及字节数**与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布与已安装的修改区分开来。发生变更的引导程序或不同的已报告框架构建版本会被标记为 **已修改（modified）**。复用的构件可能匹配多个发布：所有候选发布都会保持可见，并标记为存在歧义。匹配的引导程序仅属于部分安装检查；其他文件和已加载到内存中的内容尚未得到验证。磁盘观测绝不会生成启动凭据。缺失的归档、不受支持的节点后端、不可用的构建时间戳、目录错误以及检查期间发生的变更都会被明确记录，而不会产生误匹配。JSON 会新增一个独立的 `installed` 集合而不修改 `runningRelease`；存在修改、歧义或检查不完整时同样返回退出码 `2`。

检查范围受以下上限约束：每个节点一次扫描，最多 32 个应用句柄，每次安装最多 8 个归档，单个归档不超过 512 MiB，每个节点归档输入总量不超过 2 GiB。归档子进程有 10 秒超时限制和输出上限；节点的磁盘操作有 45 秒超时限制。一个栈最多以 4 个并发请求检查 16 个节点，并会报告因时间预算而被排除的所有节点。更大规模的安装或缺失的源码需要进行单独的完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **History: test（历史记录：test）** 标签表示一次已记录的部署。**Git: publication recorded（Git：已记录发布）** 表示清单记录了正面的源码发布结果。**Git: unpublished source（Git：未发布源码）** 表示记录了负面结果，包括明确标记为本地的源码。**Git: unverified（Git：未验证）** 表示构建器无法确认发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、构件存储的上传状态或 Git 服务器当前的可用性。

新的构建会查询所声明源仓库当前的分支和标签。仅凭缓存的远程引用无法确立发布状态。较旧的清单会保留其构建器当时作出的较弱远程跟踪观测结果；升级 Console 不会强化或重写这些凭据。如需获取新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级导致已固定的发布或回滚操作静默失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间与规范的项目/栈关联起来，并选择最新的记录。相互冲突的记录或无效的时间戳会保留为明确的不确定状态；无需额外注册项目。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合使用现有的栈和审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份标识 {#dependency-identity}

进行本地 SDK 开发时，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置中，相对路径的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交到仓库的归档包请使用 `omnitron sdk vendored`。

本地构件包会携带工作区包和本地 `file:` 归档覆盖项。它会向 pnpm 查询实际生效的覆盖项，校验每个归档的包名，并将其版本与 SHA-256 记录在 `BUNDLE.json` 中。目标环境会安装完全相同的字节内容。若归档缺失或位于其源工作区之外，构建将直接失败，而不是静默选用已发布的包。在构建包完成之前会再次校验副本；打包期间修改归档同样会导致构建失败。归档内容、解析配置以及锁文件也都会参与应用构建缓存计算，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖项。注册表版本覆盖项也会被保留。特定于平台的二进制文件会在目标环境上安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux。将依赖发布到 npm 后，请在部署前更新其版本和锁文件，移除其本地归档覆盖项，并验证全新安装是否正常。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接收的上传、分发标签与可下载的 tarball 可能会在不同时间点可见。请从全新缓存中按包名和精确版本下载，以使用与实际安装相同的索引。如果在 npm 接收上传后此读取操作返回 `ETARGET`，请保留原始凭据，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 同时与注册表完整性校验值及准备凭据进行比对（Omnitron 0.4.45 固定使用 Xec `0.13.11` 和 Kysera `0.10.8`）。当整批包全部匹配后，一并更新清单与锁文件。请将任何最短发布时长例外限制在已验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标环境，从两个独立的干净检出目录运行两次构建。比对运行时、应用归档和静态资源，然后针对目标运行时测试生成归档的准入情况。线上已注册的发布版本会继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **Deployments（部署）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开 **Transfer details（传输详情）** 可复制该 ID、时间戳或所选发布。共享同一台主机和同一应用名称的两个栈各自拥有独立的观测记录。每个栈、节点和应用的最新报告都保存在控制器内存中。早期版本的控制器可能会提供不含工作区标识的报告，Console 会将此类报告收纳在显式控件之后。使用 **Audit（审计）** 查看已记录的启动操作，使用 **Releases（发布）** 查看进程所加载构件的证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发阶段的应用可以共享一个同级的 Omnitron 检出目录。发布构建器会使用固定提交的干净克隆来复现这种相对目录布局。应用工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点执行相同的验证：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖无需同级检出布局。切勿用允许的链接数量来替代此项验证：新增框架模块并不会改变某个布局是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

验证声明记录了探针在指定应用栈上针对某个发布版本的测量结果。仅凭构建成功并不足以证明已部署的应用能够正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在应用栈所在的节点上暂存该发布版本自带的探针，并在其部署租约下运行这些探针。探针的具体实现由项目自身提供。守护进程会记录探针结果以及探针来源的溯源信息。

如需改为提交已收集完成的结果，请运行：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请二选一使用输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查验证声明的时效性。已记录的探针失败仍视为失败；保存该结果并不会将其变为通过的门禁检查。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中配置 `releaseStore`，并将其凭证保存在凭证库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在将接收到的发布版本设为本地可用之前对其进行校验。`--root <dir>` 用于更改本地发布版本根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

单个 S3 存储桶可以服务位于不同机器上的构建器。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点。在其他构建器上，请在守护进程配置中添加通往同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输开启一个私有转发套接字。CLI、构建任务和 Console 共用同一套配置。

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

该 SSH 服务账户仅需具备到所声明数值型回环地址与端口的本地转发权限，请将其密钥限制为仅允许访问该目标。保持禁用 Shell 会话、代理转发、PTY 以及远程转发。加密私钥可以在 `ssh.passphrase` 中指定一个凭证库条目。在启用该路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限。应将写入方的权限范围限制为其所属项目的对象，并仅向读取方授予获取已验证发布版本所需的最小权限。

运行 `omnitron release preflight` 或打开 Console 中的 **Releases → Build a release** 即可查看已配置的目标地址。该检查仅读取配置信息。请通过发布一个已校验的发布版本、在另一台主机上将其拉取并比对索引 SHA-256 来确认实际交付是否正常。关闭的 SSH 路由会中止传输。重复执行该操作会检查 S3 索引。除非配置了相应路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2 索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭证，并向其使用方签发只读凭证。仅授予写入方对其所属项目对象的条件 PUT 和 GET 权限。将管理身份保留在存储主机上。在分配工作配置文件之前，使用合成发布版本验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且针对已知索引的匿名 GET 请求必须失败。在每台参与主机上拉取完成后以及传输中断后，比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账户可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。为该账户禁用 Unix 套接字和反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账户对授权公钥文件具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试允许的目标和被拒绝的目标。将 SSH 凭证和 S3 凭证分别保存在各自节点的凭证库中。

除了确认 S3 服务器对条件写入的兼容性外，还应检查其安全支持状态。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的无签名尾部写入。隔离的存储桶与私有网络并不会校验请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

未指定 `--yes` 时，`prune` 仅报告将会移除的内容。通过 RPC（`OmnitronRelease.prune`）以及在 Console 的 **Releases → Prune** 中执行删除时，必须提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 会被拒绝），并且支持按项目划分作用域。应用清理操作时，会保护最新部署记录以及活跃应用栈选择所引用的发布版本（包括 `selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及 worker 或使用方证据）。如果该历史记录不可用，或某条已记录的发布版本缺少标识，常规的应用清理会拒绝执行。此项保护并不验证当前运行进程的真实身份；在执行删除之前，请显式保留用于恢复的制品，并排查是否存在带外部署。

保留制品只是故障恢复的一部分。旧版应用仍须与当前数据库模式保持兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账户工具归属于应用仓库。Omnitron 提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间源自已注册的项目名称，转换为全大写并将标点符号替换为下划线。环境变量的值使用该应用栈实际的容器前缀。因此，即使容器使用了自定义前缀，名为 `sample` 的项目仍会收到 `SAMPLE_PG_CONTAINER`。

这项约定使私有应用能够作为集成测试床，而无需将其自身身份耦合进框架内部。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器端构建产物，并交由守护进程在其凭证库中保管传输凭证。常规的 CLI 与 Console 流水线仍然是运行和跟踪部署的标准接口。

### 验证部署回执 {#deployment-target}

Pipeline 在完成构建暂存后可能显示执行成功。要判断它是否也激活了目标应用，请分别检查已保存的目标配置和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从单个无重试、无依赖的无条件 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、应用栈、节点 ID、运维提交、修订版本以及制品摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的审核摘要。参数化运行不符合此条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行和该单个 Xec 步骤均成功完成、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 以及匹配的 `deployment`。 |

对作用域发现的前两条结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关记录行。已保存的路由不授予任何权限。要了解当前进程状态，请参阅[运行中的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定版本的项目与运行时提交 |
| `omnitron release list` | 列出控制器制品及已记录的部署历史 |
| `omnitron release status <project>` | 查看应用栈部署位置、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交记录、门禁检查和制品 |
| `omnitron release attest <id>` | 记录某个应用栈的探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并验证已存储的发布版本 |
| `omnitron release prune` | 预览或应用制品保留清理 |

在任意命令后加上 `--help` 可查看其完整选项列表。

## 在不破坏运行中版本的情况下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用由包版本和制品摘要标识的独立目录。重新安装某个包版本不会清空当前正在运行的目录。传输失败、归档校验失败或目标检查失败都会将现有应用文件保留在原位。经校验的发布版本在到达目标节点时绝不会临时安装依赖包。显式的旧版开发包路径具备独立的安装与引擎检查；它不会作为被拒绝的校验发布版本的回退路径。

安装回执会记录未变更的应用 SDK 与负载、生产者和消费者身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全一致，复用其他所有者的回执也会被拒绝。准备阶段不会求值执行任何应用模块。已安装条目必须先通过回执检查，才能执行引导自省或脚本运行；缺失或被修改的回执不会静默将其转换为开发应用。

对于每个节点，所有选定的制品都必须先成功完成安装和迁移，然后才能发布新的启动定义。只要有一次准备失败，该节点上的任何候选版本都不会被激活。先前成功的迁移可能已经提交：这并非跨多个应用数据库的事务。请使用向后兼容的架构变更并配合经过验证的数据库备份。

发布过程会保留所选部署范围之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不证明运行中的进程已回滚；请检查应用健康状况及部署结果。

### 领先于运行中检出代码的构建 {#published-source}

假设一个干净的已注册检出目录需要停留在修订版本 A，而其已发布分支已经准备好构建修订版本 B。针对单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放入一个 `publishedSource` 对象。它仅接受以下三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，必须是派生自 A 的另一个提交。本地远程跟踪引用与远程仓库公布的分支必须同时指向 B。 |
| `remoteSha256` | 已批准获取 URL 的小写 SHA-256，末尾不带换行符。该远程仓库必须仅有一个获取 URL 和一个完全相同的推送 URL。 |

签发器会从已验证的跟踪引用构建一个干净快照，并将已注册的检出目录及其依赖保持原样。在分发之前，对任一修订版本或远程仓库的修改都会阻止此次更新。在丢失响应后的审查、准备、激活以及对账过程中，请始终保持相同的策略。后续的分支变更无法说明已分发的操作是否实际运行过；在做出下一步决策前，请先检查其回执。

此模式会排除 `--watch`。省略 `publishedSource` 则会跟随本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发器构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建之前，预览在指定修订版本上将运行的测试门禁：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 可将构建绑定到该精确选择；注意，缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门禁的项目会公开 `scripts/gates.mjs --only=...`。导入生产者制品的栈也可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发器构建与离线注册表包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委派给已登记的签发器节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问实时注册表的 Linux x64 签发器构建，可通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：** `inspectReleaseArtifact` 会同时验证用于静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及用于原生制品的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置 SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 将干净的 Omnitron 修订版本内置化，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费者栈切换至新的注册表 SDK 发布版本之前，请使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 准备其回滚快照。

### 不可变静态资源池 {#immutable-static-asset-pools}

为了防止用户在前端跨部署期间保持标签页打开时遇到 `ChunkLoadError`，请将旧的带哈希资源保留在主机位于 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可变资源池中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每个请求都会声明 `(project, stack, app)` 所有者以及完整目录的 SHA-256 清单。发布过程会拒绝字节不同的 URL 冲突，记录用于崩溃恢复的持久化待处理清单，并对不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页）。服务端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限定所有者作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 和 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点提供流量服务时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已构建且带有经审查应用策略的控制器检出目录中，在准备阶段暂停以检查结果，然后再进行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的同时验证候选目录树。已有的准备状态会保留其原始输入。在激活阶段，`preserve` 转换会检查运行中的基础设施以及经审查的源目录树与目标目录树。回退操作同样会检查所选代次。

如果该发布版本修改了一个现有的 OpenResty 模块，则双方节点都必须支持 `--stage-gateway-lua`。请在首次准备时将其与 `--stage-direct-gateway` 一同包含在内。挂载目录树中仅允许修改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须保持以只读方式挂载在同一个网关容器中。

在保留停止期间，接收端会验证挂载的字节内容、测试配置并在验证通过后允许一次重载。它必须观察到同一主进程下稳定的替换工作进程。网关维护隔离机制在部署键和通知键上使用 Redis Lua 比较并交换（CAS），且主机升级与应用发布都会在同一个网关代次和探测令牌下验证 `/` 与 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退响应）。应用发布分发使用 `OmnitronProject.dispatchReviewedRelease`（绑定单次使用的控制器尝试计数器，使中断的分发能够安全恢复一次，要求至少间隔 5 秒的 3 次全新健康观测，并验证 `builder.sdk` 与工作池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果响应缺失或工作进程发生漂移，请保留两个构建版本、停止记录以及接收端日志。在执行其他操作前先对该操作进行对账，不要重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出，并保留接收端日志而不修改线上选择器或运行中的应用。控制器和接收端 CLI 都可以对单次仅静态内容的重试进行审查：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审查和重试时请省略 `--stage-direct-gateway` 与 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始的暂存输入。审查会验证原始请求、接收端上两个已安装的应用目录树、线上选择器以及拒绝证据（协议 1 会检查匹配归档大小和 SHA-256 的单个未修改被拒上传文件；协议 2 会验证类型化的拒绝封印）。重试仅会暂存静态目录树，不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，了解如何对照 Git 提交和实时挂载文件来审查并证明单个本地 `lua/*.lua` 变更。在没有活动基础设施监视器的已禁用本地栈上完成冷启动后，请先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审查保留的容器（该命令会标记 `coldGateway: true` 并要求显式的 `--review <digest>` 以记录 `retainedGatewaySha256`），然后再运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会使应用保持停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动应用、更新 SDK、执行备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变公共资源。请选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者和固定的源清单。回执会报告新增和复用的文件数量。这可以确保旧的带哈希分块在切换后仍可供浏览器访问。

部署协议使用以已登记服务账户身份运行的隐藏接收端命令，并在发布前使用私有 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 限制）以及描述符身份检查：`omnitron fleet verify-published` 会验证两个已安装的应用目录树和所有者证据；`omnitron fleet probe-static` 会检查服务账户和私有锁目录；`omnitron fleet receive-static` 会通过标准输入流式传输并校验归档；`omnitron fleet review-static` 会以只读方式检查拒绝证据；`omnitron fleet select-static` 会检查或切换直连选择器；`omnitron fleet gateway-operation` 会处理已批准的发布。请运行经过审查的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退发布版本（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已登记 PostgreSQL 数据所有者（`xec migrate-release`）的增量 PostgreSQL 迁移，请参阅[经审查的增量 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控的守护进程升级之前，Omnitron 会将当前服务的清单与全新守护进程从磁盘加载的配置进行对比。缺失的应用或陈旧的发布路径会在停止守护进程之前使预检失败。派生的守护进程所使用的实际 Node 可执行文件会被捕获并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后必须通过特定于应用的健康检查。

没有运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有运行时。在升级运行着其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或监控器配置。
