---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目与运行时提交构建产物，验证产物并在栈上进行证明，同时保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将产物的构建与部署分离开来。一次发布记录了用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆中运行，并存储其门禁检查结果、产物和清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置包注册表](../getting-started/package-registry.md#project)。为构建运行器配置独立的读取器。在创建发布之前，请验证所固定的版本是否可用。

在你的 pnpm catalog 及生成的注册表锁文件中提交确切的平台版本。在拥有本地框架检出目录的情况下，`omnitron sdk init` 会为消费端仓库准备一个小型 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装依赖之前，先停止工作树中的应用。在消费端工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在工作区各导入方之间的物理路径解析。`.omnitron/dev-sdk` 下的私有配置文件会为常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm 锁文件。在编辑平台代码期间，请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新所指定的本地栈中已启用监听策略的受影响在线应用。Vite 前端可以通过其正常的 HMR 路径来提供所选包已构建的模块。省略 `--stack` 可由你自行控制应用重载。使用 `--no-watch` 可单独安装该配置文件。使用 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化保留，但监听器是前台进程：当该命令退出时，它也会停止运行。

更改选择时，会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它允许 `sdk recover` 直接恢复此前完全一致的 SDK 字节内容，而无需重新构建或再次进行依赖解析。请将缓存放在空间足以容纳所报告保留字节数的开发卷上。当选择已处于激活状态时，显式的一次性重新构建或经审核的启动也会保留恢复副本。命中 Turbo 缓存时仍可能替换输出目录中的文件。

对于 `8 MiB` 及以上的 `node_modules` 目录树，开发和注册表恢复快照采用 **SDK 恢复镜像格式 1（SDK recovery image format 1）**——由两个私有文件组成（`data` 作为顺序流，以及 `index` 用于记录每页的 SHA-256 摘要、文件摘要、权限模式、时间戳、目录和符号链接）。恢复格式 1 的快照需要支持镜像格式 1 的 CLI（更早的目录形式快照仍然可读）。`omnitron sdk dev --prepared` 会并发读取实时安装目录与恢复镜像，而 `preflightRuntimeRegistrySdks` 会预先检查 Git 状态、并发验证最多两个 SDK 根目录，并在各个读取器之间共享确定性的已解析归档证据（`archiveScope`）。

从 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时给出已完成阶段的耗时以及总耗时。清点（Inventory）阶段负责统计所选文件；保留（Retention）阶段负责复制这些文件并校验副本；验证（Verification）阶段负责重新校验原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成输出。

文件读取、输入检查、回执哈希计算、归档验证及独立复制均以受限并发方式运行（跨共享通道的并行同级目录树复制、针对非平凡目录树的可取消工作线程哈希计算，以及在已安装框架归档验证期间共享的文件描述符预算）。在 `retain` 阶段，进度行最多每 2 秒报告一次已完成的常规文件数、符号链接数和逻辑 MiB（涵盖包括已丢弃的缓存候选项和克隆文件在内的逻辑字节数，而非物理磁盘占用），并在 `verify` 阶段报告一次。恢复证明会按确定性顺序记录内容、权限模式与符号链接。如果复制失败，所有活跃的写入操作都会先完成，然后再移除私有暂存目录。恢复操作会拒绝外部修改或无法确定归属权的中断写入。请在执行恢复前停止源消费端；超时并不能证明旧的写入器已经停止。

对于有意停止的工作树栈，请先确认其上次停止时保留了基础设施。基于该已停止状态获取一次新的启动审核，然后将其摘要传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK，并针对该次停止状态请求一次启动。首批确认的应用代次（generations）会建立 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审核的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入计数。
添加 `--explain` 可在不联系执行所有者（`admission: "not-checked"`）的情况下进行离线诊断，对比本地注册表元数据、检出修订版/目录树、锁文件/输入、解析后的 SDK 版本以及 `previous.identity`（将较旧的 macOS 回执识别为 `device-changed-without-uuid`——新版 macOS 回执会绑定 APFS 卷 UUID 与 inode，以确保重新挂载后仍可验证，同时 `verifyPreparedRegistryInputs` 支持从较旧的设备号回执迁移）。
添加 `--stack dev` 可对照执行所有者当前的代次检查现有回执，包括通过经审核的本地运行时准备阶段所记录的只读 `registrySdk` 基线验证的一系列已接受 `local-sync` 运行时更新链（该基线会将链接的 `registeredPath` 边界解析为其物理 `root`，且绝不会修改安装回执或授权 SDK 选择/恢复）。
若要在不触及其他栈的情况下，在未变更的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），请运行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 与 SDK 转换中的消费端仓库修订版接受与 `--show-object-format=storage` 相匹配的完整小写 Git 对象 ID，支持 **SHA-1（40 位十六进制）**或 **SHA-256（64 位十六进制）**——缩写哈希和标签会被拒绝，同一次转换或静态审核中的两个检出目录必须使用相同的消费端对象格式，而框架/运行时修订版（`--omni-commit`、`--reader-commit`、`framework`）仍为 40 字符 SHA-1。
在执行 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的同级本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**作用域注册表转换时（带有 `--prepare` 或 `--prepared --start-stopped` 且之前没有 SDK 启动回执的 `omnitron sdk registry --previous-registry-artifacts --stack <name>`），规划器在完成严格的内存内验证——校验最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）中的精确 LF 文本替换——之后，可保留一个位于 `patches/<name>.patch` 下已提交的精确 `@omnitron-dev/prism@<semver>` 补丁（普通 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；经过验证的补丁会出现在 `plan.before.rollbackPatch` 下（受审核摘要覆盖），而候选发布版必须迁移到不同的 `@omnitron-dev/prism` 版本和框架提交，且**不得**包含任何 `@omnitron-dev/*` 补丁。参见 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md)。
在停止使用开发 SDK 的应用后，请根据项目锁文件中的分发方式选择对应的命令。

| 项目分发方式 | 从开发模式切回 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本及 SHA-512 与冻结的注册表锁文件匹配。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装包文件及传递框架依赖均匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版，并提供用于复现的源码仓库。构建器会在安装项目之前检查归档。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出目录中已注册的目录读取 `omnitron.stacks.json`，然后应用生态系统文件中的声明（发生名称冲突时以后者优先）。产物选择、数据库迁移程序和网关静态资源都会使用该解析后的映射表。无效的栈文件会中止构建。

注册包含生态系统配置的目录。构建器会在选定提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，它会向上查找到仓库根目录为止最近的已提交 `pnpm-lock.yaml`。该锁文件所在目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

在每个引导应用的运行时依赖中声明 `@omnitron-dev/titan`。在打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。如果仅由父工作区提供 Titan 依赖，此检查会在写入归档之前失败。

使用已签入的锁文件及其固定的包管理器，基于干净的项目与框架提交进行构建。干净框架包中的构建时间戳即为其提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出可以通过 `SOURCE_DATE_EPOCH`（以整数 Unix 秒为单位）提供构建时间戳。CI 会对比两个独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限会导致哈希值发生变化。

相同的归档哈希仅标识所交付的字节内容相同，其本身并不能标识正在运行的进程，也无法证明针对 macOS 构建的原生依赖能够在 Linux 上运行。检查栈时，请结合启动回执与目标环境的运行时状态进行确认。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、产物检查与清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。请在控制器和 CLI 的环境中同时设置此变量，以将源码检出、已安装的构建依赖、日志和产物存放在专用磁盘上。

请先在已挂载的构建磁盘上创建这些目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代的挂载路径，也不会回退到系统磁盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上的 `TMPDIR`，Windows 上的 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会接收该私有目录；正常完成、失败和取消操作都会将其删除。构建进程意外终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径较短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择属于主机配置。单次构建的环境变量覆盖无法更改这些路径。更改该目录不会自动迁移现有目录数据：请保留其产物与注册信息，并与正在进行的构建和部署协调任何迁移操作。正在运行的控制器必须通过其正常的、经审核的激活流程接收相同的设置。

### 验证独立的工作副本 {#qualify-a-separate-working-copy}

在每个检出目录中，使用项目指定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error` 不变。通过符号链接指向另一个检出目录的整个 `node_modules`，也会复用那个检出目录的工作区状态和链接；仅锁文件一致并不足以使其成为当前检出目录的安装状态。相反，应当共享包管理器的[内容可寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出的目录中，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，可使用 `--offline` 进行安装。缺失任何包即意味着前置条件失败。保持锁文件、归档完整性校验以及允许执行的构建脚本配置不变。直接运行底层测试二进制文件有助于诊断失败原因，但不能证明通过正常的包管理器入口执行时已通过检查。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。对于正式发布，请提交目标源码并使用现有的构建器。构建器会创建全新克隆、基于冻结的锁文件进行安装，并记录声明的门禁检查与构建产物。对于随仓库提供的框架归档，请提供其完整源码修订版本及包含该修订版本的本地仓库；构建器会重现并校验其字节内容。重现过程会在禁用 Turbo 缓存读取的情况下执行该框架声明的 `pnpm run build`，包括所有辅助生成或声明生成步骤，而不会用部分任务列表替代。在安装应用或运行门禁之前，重现结果必须与每个已提交归档的 SHA-512 匹配。本地 Git 仓库是受支持的来源，无需执行推送。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含所固定 Node.js 发行版自带的 npm CLI。在验证完整发布之前，使用相同的镜像、相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执会标识所生成的产物。

独立的控制器目录可将验证注册信息与输出与正在运行的控制器注册表隔离开。为本次验证创建一个全新目录，保持其守护进程处于停止状态，并对以下两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（其在所固定的提交中必须是常规 Git blob）来声明门禁，两者不可同时使用。可选字段 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射到整分钟的超时上限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装之后、**每个**门禁脚本运行之前，对照所固定的 Git 提交校验 `package.json` 中的门禁名称、超时设置、`omnitronEsbuildRecovery` Git 输入及脚本正文，以及 `scripts/gates.mjs` 的存在性和类型，以防止生命周期钩子在检出后篡改门禁策略。如果两者均未提供，清单会记录为 `not-run`；存在构建产物本身不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目检查单独配置这些资源。

### 保持包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm override 规则、规则顺序以及本地 override 归档内容计算哈希。因此，带版本限定的文件、别名、特定父级选择器以及依赖移除都会共同构成同一构建标识，而不会被转换为其他包管理器的规则。更改同一路径下归档的字节内容会使复用失效；而在另一个临时路径下进行相同的检出则不会。本地 override 归档必须位于所选工作区内部，并保持其经过校验的字节内容。

可通过 npm 安装的源码包是另一种不同的输出产物，其支持的 override 形式更为有限。具体而言，pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套 override 还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样需要经过校验的发布路径：

```bash
omnitron release build <project>
```

该命令会为所选目标打包经过校验的已安装依赖图，不会放宽源码、锁文件、归档或运行时准入检查。请参阅原生的 [pnpm override 语义](https://pnpm.io/settings/dependency-resolution#overrides)和 [npm bundle override 语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 以及导出的清单中。请使用 Git 凭据助手或 SSH agent 进行身份认证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍然受支持。

已存在的不安全或格式错误的清单会被报告为 **invalid manifest**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录服务会扣留其原始元数据，包括内嵌的生产者清单。准入检查在不修改其固定字节的前提下验证相同的标识。请恢复经过校验的原始清单，或使用不含凭据的远程仓库创建新发布；直接编辑已选中的清单会使其摘要失效。

### 独立的项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者均提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间唯一标识该构建任务。关闭客户端后，作业仍会继续在控制器监管下运行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可查看已安装工具、构建槽位以及发布支持情况。Console 构建对话框读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时构建。重复提交会被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单 CPU 构建器上则为一个。可在实例配置中设置 `releaseBuildConcurrency` 以匹配 CPU、内存、磁盘和测试服务的容量。后续项目会按提交顺序排队等待。取消排队中的作业会在安装或执行开始前将其移除。每个运行中的作业都有各自独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员可以取消单个作业，查看者可以查看其进度。覆盖环境变量需要管理员权限。作业历史记录会保留环境变量名称但省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断并可供检查，如需重试请发起新的提交。

#### 部署经过验证的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台 `release build` 入口支持在没有可用控制器的隔离 CI 构建器上运行。配置好的共享 S3 兼容发布存储可在构建器与控制器之间传输经过验证的发布版本。索引会在所有字节传输完成后再发布。当前的写入端按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交格式 2 索引。在同一 ID 下使用不同构建进行并发发布的写入端无法覆盖获胜的负载；针对同一构建的并发度量结果则会合并到当前索引中。读取端会在安装发布版本之前校验每个负载及清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取端也兼容格式 1。未发生变更的旧索引会保持为格式 1；更新其内容或执行修复操作时，会发布经过校验的格式 2 快照。已安装的应用继续使用其本地选定的版本。S3 服务端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两个客户端提交的是同一个作业。所有门禁通过且所请求的产物构建完成后即开始发布。最终回执包含索引的 SHA-256。如果控制器丢失了响应，可检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，并从已配置的机器上使用 `release push` 发布其经过校验的目录。

**Releases → Deploy** 以及栈的发布对话框支持从目录中选择或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版本传输到控制器目录中并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档。不同栈上的操作员请求同一个缺失的发布版本时，会共享同一次下载。未完成的本地目录会保留原样以便排查。显式执行 `stack start --release` 可以自行从已配置的存储中拉取发布版本；自动恢复则会使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会显示所选项目、栈和发布版本的实时节点及应用状态观测信息。对话框可以在执行继续期间打开该栈。传输完成或进度信息流不可用并不意味着启动已经完成。部署完成后，请检查启动回执以及应用就绪状态。回滚通过相同的准入和启动操作使用上一个经过验证的发布版本。当数据库迁移会修改持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位与部署租约保护不同的资源。在不相交的节点上，各项目相互独立部署。不可变部署在共享节点上最多等待五分钟，以等待已识别的写入方释放租约。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设置为 0 会立即报告争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有该节点租约的栈。在等待期间，其他已获取的节点租约会被释放。发生争用后，在首次变更前会重新执行一次准入检查。未决的远程命令需要人工排查。对于不可变部署，所有目标节点都必须可达，才能获取其租约。

控制平面设计文档描述了共享主机的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用制品会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射标识了受跟踪的迁移文件；`migrationPrograms` 标识了显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库归属和堆栈覆盖配置。使用 `--for <stack>` 时，它会记录该堆栈的声明。如果未选择堆栈，则会合并已配置的堆栈并拒绝存在冲突的绑定。它在不执行应用代码或迁移代码的情况下，验证物理文件和已提交的源码字节。

程序溯源并不能证明数据库中运行了哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比较。导入的应用会保留生产者的记录。较旧制品中缺失记录表示**未知**，空的迁移文件映射也不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查已编译模块、原生二进制文件或静态资源时，请使用公开的 `@omnitron-dev/omnitron/release-archive` 入口点：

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

请独立于被检查的存储，从经过审核的发布版本选择中获取 `trustedManifestSha256`。返回结果包括消费方制品、其原始生产者和目标环境、已验证的闭包，以及每个请求文件的大小和 SHA-256。可以使用 `releasesRoot` 覆盖默认存储路径。

检查过程会复用发布加载、有界解包和完整闭包验证逻辑。它接受与检查机器不同的目标环境，绝不会导入应用代码、启动 owner 或记录安装信息。请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 后，单文件最多读取 4 MiB，单次请求最多读取 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清理。现有的全树验证器资源限制仍然适用。

这仅能证明归档相对于受信任清单的完整性，而不能证明部署权限、是否通过发布门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标环境的旧版归档将被拒绝。共享加载器会验证所选发布版本中的所有归档，因此如果同级制品缺失或损坏，检查同样会被拒绝。

### 匹配执行目标环境 {#match-the-execution-target}

经过校验的应用归档包含其已编译代码、生产依赖、已安装的可选包以及解析后的对等依赖。请使用目标操作系统、架构、Node 二进制文件和 libc 进行构建。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标环境。较旧的清单会显示 *Target not recorded*。JSON 输出还包含 Node 可执行文件摘要。

应用拥有其完整的 SDK 和引导适配器。本地和远程安装都会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的 owner 负责提供进程监管和精确的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与 owner 提交是彼此独立的身份标识，可以不同。

两种路径使用相同的有界归档解包和闭包验证逻辑。在执行之前，它们会验证归档摘要与大小、已编译启动入口、私有包依赖图、完整载荷、目标环境以及允许的 Node 选项。受检交付在离线状态下运行，不会安装依赖或重新绑定依赖图。若发生不匹配，操作会被拒绝并给出原因；请针对所需目标重新构建或修复声明的输入，而不是直接修改已安装的归档。

远程准入和受检交付使用相同的经过身份验证的原生 owner 探针。它会验证已注册的监督器、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探针使用 owner 实际的 Node 可执行文件来测量目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个制品的生产者进行比对。匹配的框架提交不能替代这项证据；不同的框架提交是允许的。

接收端后端从其经过认证的运行时中提供解包器；owner 提供执行绑定。在交付、注册和启动之前，系统会检查 owner ID、PID 和控制器纪元。未知协议、耦合守护进程或已变更的授权都会导致操作被拒绝。这些检查保留了现有的角色与接收方隔离要求；它们不是跨节点的事务。较旧的 owner 可以运行应用自身兼容的 SDK，而无需声明具备更新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器和预加载项无法通过认证。发布引导验证会按有界批次检查 Git 树，冻结应用验证会在单次遍历中计算 `treeSha256`（而经典启动则会跳过冗余的预内省验证），在启动后，owner 会验证应用入口点、运行时和已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际运行的发布版本区分开来。

### 在回复丢失后解读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行的是哪个发布版本？在重复执行启动前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 回复丢失后，控制器可以读取接收方限定作用域的诊断信息。它能区分挂起的结果、超时、守护进程连接丢失以及配置已变更等情况。部分启动可能包含当前在线的应用数量。原始 CLI 输出保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探针时，置备过程最多可等待两分钟。在安装应用之前，它会检查相同的容器标识和完整的置备结果。

### 固定本地堆栈版本 {#pin-a-local-stack}

本地堆栈可以将应用代码与开发者检出目录分开。其选定的发布版本标识了未来启动时使用的归档和清单。已注册项目的配置仍负责提供其工作目录、环境、数据位置和基础设施。从未选择过发布版本的堆栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会引用同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。使用到的符号链接及其解析后的目标都会参与检查：仅更改链接无法在当前字节内容完全相同的情况下静默选择另一个配置。每个使用到的链接（包括目录路径中的链接）都必须受 Git 跟踪；其解析后的目标必须位于同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未受跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部的导入代码，以及位于没有自身已验证绑定的 Git 子模块内的源码，都会导致准入被拒绝。

输入清单错误会直接中止准备过程，而不会静默缩减受检文件的集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行比对验证。此例外不会使被忽略的导入代码或受用符号链接指向的被忽略目标获得准入资格。源码回执并不对受信任配置代码可能读取的所有外部文件或服务提供证明。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个已打包的入口和完整的生产依赖图。引导应用必须自行解析出兼容的 Titan 和 Omnitron 适配器。默认情况下，打包的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内不同的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会验证归档并将其暂存到私有目录中，该操作可在堆栈提供流量服务期间运行。准备成功时可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`，这表示文件已就绪，但活动应用仍在使用旧代码。对于独立托管的本地堆栈，`declarations: "refresh-required"` 表示控制器在审核资源保留方案前，需要从该特定候选版本获取声明。管理员可在当前部署继续提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`，并排查任何单个应用的捕获失败情况。再次检查准入状态，然后运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在安排停机前审核实际资源。需要停机的放置方案仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并协商确定应用维护窗口。若要保持数据库及其他堆栈容器继续运行，请先审核 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，再使用 `--review <digest>` 执行相同模式。此操作会停止应用、禁用自动恢复，并保留基础设施归属权及选定的发布版本。继续操作前请确认每一份停止回执。仅当审核后的计划包含容器移除时，才应省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以备恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定源的健康检查。后续的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将选定的 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，owner 会保持应用处于隔离状态。如果在切换期间 owner 丢失了确认消息，请先检查堆栈状态，然后再发出显式启动命令以完成操作。发布内容发生变更或缺失会阻止启动。

在测试控制器崩溃恢复之前，请检查新代际的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的证书失效。如果在生成下一张证书之前发生崩溃，常驻 owner 会继续为其应用提供服务，而监督器则会等待协调对账。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，并使用先前的发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入及到达的事件需要独立的兼容性与恢复计划；代码回滚无法恢复这些数据。

本地固定版本需要运行在 macOS 或 Linux 上的已连接独立执行 owner，以及构建时记录的 Node 可执行文件摘要。由其他控制器托管的分配将从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布版本选择。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能进行固定。

### 更改本地栈中的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经审查的停止以及显式启动流程。未固定版本的开发栈也会结合其已注册配置使用同一套所有者契约。所有者必须声明支持 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 与 Console 的发布准入界面会显示哪些保留的注册项将被退役。较旧版本的所有者会在所选发布版本变更前报告所需的所有者升级。

1. 保留先前的配置、发布版本及数据恢复方案。准备新的配置与发布版本，包括所有导入应用的完整生成方（producer）归档。仅凭共享 Worker 的脚本哈希并不足以固定其所导入的 SDK 版本。
2. 审查并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库及其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。所有者会校验已停止的精确代次（generation），释放过时的源码监听（source watch），更新保留的定义，并退役目标拓扑图之外的注册项。随后，它会准入正常的按依赖顺序启动流程。日志、制品（artifact）和基础设施均会被保留。
4. 验证每个应用的实测发布版本与健康状态。如果控制器发生中断，请检查所有者的实际状态并显式重试所选发布版本的启动。冷恢复会读取同一个 SQLite 选择记录。引导启动（boot）和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版本。先前已退役的注册项会从那些原始的已封装制品（sealed artifact）中重新创建。过期的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻断此转换过程；这不会被视为一次成功的移除操作。

对于声明支持 `stoppedStackReconciliation` 的接收端上的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 支持使用 `--infrastructure preserve --add-application <name>`（适用于无启动依赖且无迁移的单个独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样，独立的开发栈即可提供热模块替换（HMR），而共享服务栈仍可保留其已封装的生成方拓扑图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审查的停止操作。这既不提供持久化的公开单应用停止或源码选择能力，也无法使整栈切换在不审查其所影响共享服务的情况下变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树（working tree），也可以运行选定的发布版本。本地主机、将项目检出目录用作 `cwd` 以及设置 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用的实测发布版本标识与入口点。已打包的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用的后续启动方式，并要求先对该栈执行一次经审查的停止操作。`project reread` 会保留已选定的发布版本。目前尚无在工作树代码与发布版本代码之间按应用进行持久化切换的机制。切勿私自替换已安装的载荷（payload）或重定义所有者入口来模拟单应用切换：这会绕过版本选择机制，且在恢复时可能会丢失。

可靠的单应用切换需要在启动、重读（reread）和诊断中采用相同的持久化源码选择机制，并配合作用域限定于所选应用的所有者转换流程。它必须保留其他进程的标识，在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能为了修复前端问题而将包含共享科学计算服务或生产服务的栈切换到开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方（consumer）可以固定来自独立构建的生成方发布版本中的某个应用。该生成方发布版本必须已存在于控制器的发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 在**发布（Releases）→ 构建依据（Built with）→ Manifest SHA-256**下显示相同的摘要。将这两个值记录到消费方配置中：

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

通过常规的 `omnitron release build` 命令构建消费方。该命令会检查生成方准入闸门（gate）、归档大小与摘要、冻结入口（frozen entry）、包来源（package source）以及执行目标（execution target）。缺少这些记录的旧归档无法被导入。消费方别名（alias）只会更改应用在其栈中的名称，不会重新构建归档或替换生成方的 SDK。消费方携带精确的生成方清单字节及其归档，因此即使独立的生成方发布版本之后从存储中被移除，消费方仍可保持自包含。嵌套导入会保留每一个生成方引用及其独立的闸门检查结果。

在**发布（Releases）→ 制品（Artifacts）**中展开某个应用的来源，即可查看其生成方仓库与提交、SDK 提交、目标平台以及清单链（manifest chain）。CLI 文本与 JSON 输出会显示相同的逐应用来源信息。消费方的顶层来源字段仍然描述其自身的构建信息。这些均属于已记录的构建输入；当前的启动实测结果仍保留在**部署状态（Deployment state）**中。

目前，导入的应用使用经过验证的**本地**发布版本安装。请按上述方式准备并选择消费方发布版本。生成方的 Node 可执行文件、ABI 和平台必须与本地执行所有者相匹配，且其自身的适配器及依赖必须保留在归档内部。其默认工作目录为已安装的包目录。显式配置的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器（watcher）。

准备阶段会在不执行生成方引导程序（bootstrap）的情况下验证代码。在通过正常的应用生命周期获取其声明之前，前置条件与拓扑细节保持未知；未解析的导入会被显式报告。替换已选定的发布版本时，迁移检查会比对实际的生成方包及其现有的迁移文件。若缺少先前的来源溯源信息或已应用的迁移发生变更，更新将被阻断。

在执行资源置备（provisioning）或注册变更之前，导入应用的远程部署会被拒绝。远程部署需要由生成方捕获的部署声明以及兼容的远端所有者；本地导入并不授予这些能力。较旧版本的本地所有者可能会运行经过验证的包但不报告启动回执（launch receipt）。已选定的发布版本和已检查的文件仍是有效的佐证，但两者均不会被视为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布制品 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要访问应用制品中包含的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的制品，检查挂载声明，并记录所有已声明的迁移程序。构建首个消费方发布版本无需正在运行的栈或现有的消费方安装。

在启动栈之前，请准备并选择消费方发布版本。Omnitron 会校验已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会指明仍在等待版本选择的应用、服务和目标路径。在制品安装之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用的来源信息 {#read-the-executing-applications-origin}

已打包的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与批准其启动的字节内容关联起来。在急切初始化的提供者（eager provider）初始化之前，正常的 Omnitron 引导流程会通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会让 Titan 本身新增对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执匹配。 | 将生成方和消费方标识随新输出一并记录。 |
| `unavailable` | 开发环境或遗留安装缺少兼容的来源契约。 | 报告未知来源，或拒绝需要来源信息的操作。 |

格式错误的元数据、发生变更的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用（unavailable）上下文。经验证的引导子进程必须从同一个经过校验的安装中加载编译后的模块。工作树开发则保留其常规的加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的制品会保留原始生成方的发布版本、清单、归档、项目提交和 SDK 提交信息。消费方会单独记录所选发布版本及应用别名。本地准备阶段与远端回执生成使用相同的来源映射。当兼容的所有者验证消费方绑定关系时，CLI 和 Console 会将其应用归组到该选定发布版本下，并在展开的佐证详情中保留各自的原始生成方信息。因此，同一个消费方发布版本中的不同生成方不会被误认为部署冲突。缺失或格式错误的消费方佐证绝不会变成已确认的选择；遗留的启动回执保留其原有含义。
远程导入仍然受限于上文所述的部署约束。

`ownerAttestation` 会显式为 `null`：启动载荷校验既不是进程所有者的启动回执，也不是对运行中内存的持续校验。较旧版本的所有者可能会执行该应用，但同时不报告其启动标识。应用 SDK 无法增添所有者本身不支持的能力。

对于独立编译的脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会校验实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以从 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需引入文件系统或进程 API。解析仅校验这六个标识字段；它既不准入制品，也不证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前先使用此上下文提交一个摄取会话（ingestion session），并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时去重新标记历史数据行或其他生成方的消息。对于缺失的历史佐证，请保持其显式缺失状态。

### 打包项目专属发布版本 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生制品时，请使用无头（headless）入口点 `@omnitron-dev/omnitron/release-archive`。先将经过批准的文件填充到全新的暂存目录（staging directory）中，然后再在添加清单前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接，会对条目进行排序，保留可执行权限位，并移除文件系统时间戳。当两个构建器同时完成构建时，独占创建（exclusive creation）机制会保护现有的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交（commit）决定了控制器获取框架的方式。

- **包注册表（Package registry）。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照 lockfile 的 SHA-512 摘要检查原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需同级 Omnitron 检出目录。归档包必须包含完整的 `gitHead`；缺少该证据的旧版包无法确定其框架提交。注册表凭据属于包管理器配置，而不属于发布清单（release manifest）。
- **已提交的框架归档包（Committed framework archives）。** 工作区可以在 Git 中固定本地框架 tarball。通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器（release builder）会从选定源码独立构建该提交，将包内容与归档包进行比对，检查其 lockfile 的 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管提供商或分支名称。由使用方项目编写的清单本身无法证明包的来源。
- **链接的检出目录（Linked checkout）。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净克隆中构建所链接的包。混合使用链接的框架包和注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留的清单意味着打包已完成，但并不代表该发布版本通过了所有检查。CLI 与 Console 会以相同方式解读所记录的门禁（gate）和制品（artifact）结果。仅当每一项已记录的检查都通过且没有制品失败时，`release build` 才会以 **0** 退出；如果某项检查或制品失败，则以 **1** 退出；如果缺少检查或检查未完成（包括 `--skip-gates`、超时以及被终止的检查），则以 **2** 退出。失败状态的优先级高于未完成的检查。信号中断和更早阶段发生的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或制品失败原因，并保留其发布 ID、清单、日志及各项单独结果以供诊断。构建检查通过并不等于已获准部署：在选择发布版本时，仍会执行目标位置、来源、运行时、角色以及生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个相互独立的问题。Omnitron 使用 Git 而非代码托管提供商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库和本地仓库遵循同一套契约。官方包的仓库地址仅是其元数据提供的默认值，并非平台强制要求。

请将项目默认配置保存在工作区 `package.json` 中现有的发布门禁配置旁边：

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

`repository` 用于选择实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求该提交必须匹配该标签。省略该字段并不意味着默认使用 `main`。配置会从所选的项目提交中读取。来源选择遵循固定顺序：首先是构建覆盖参数（build override），其次是已提交的 `omnitron.framework`，最后是被锁定框架包的仓库元数据。缺少仓库元数据的旧版包将使用构建器包声明的仓库。链接开发模式默认使用其链接的检出目录，除非显式指定了其他来源。无效的显式配置会直接失败，而不会静默回退到其他来源。

针对单次构建显式指定的覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的当前管理员会话以及持久化的审计意图记录。用于 Git、包管理器或解释器的源码脚本和环境设置可能会以控制器的操作系统用户身份执行代码。审计记录只会记录环境变量的名称，绝不会记录其值。空的环境对象不构成覆盖。操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册的项目。本地 CLI 使用调用方操作系统用户的现有权限运行，但环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用来自 `@omnitron-dev/omnitron/release-source` 的纯函数 `parseFrameworkSource` 来校验相同的请求。它会返回 `FrameworkSource` 契约，并拒绝未知字段、有歧义的引用以及凭据信息；该函数不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同的选项。常规构建无需填写额外字段。CLI 与 Console 会在构建进度中报告所选的仓库、引用（ref）以及精确提交。覆盖参数会随构建请求一并记录，生成的清单则会保留解析后的仓库、精确提交以及任何必需的引用。若当前没有管理员访问权限，或旧版控制器未声明支持该功能，Console 会禁用覆盖选项；这些旧版控制器将保持原有的来源选择行为。凭据必须保留在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求之前被直接拒绝。

注册表下载使用 pnpm 自身的配置、身份认证和 HTTP 客户端。选定的干净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域（scope）注册表、TLS 与代理选项遵循与冻结安装（frozen install）相同的优先级。下载验证绝不会执行包的生命周期脚本或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 摘要匹配，其内容才能用于确定包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向变量。源码验证会拒绝这类覆盖变量，因为它们可能改变实际被检查的仓库。发布执行器会继承环境中的现有键。如果内部注册表请求需要移除某个环境变量键，则在启动工作进程前就会被拒绝；部分裁剪后的环境不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录会提供其所选定的提交；克隆这些本地输入并不要求项目托管服务网络可达。当某个提交仅存在于构建机上时，请显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净克隆、执行冻结安装与已声明的门禁，并验证归档包内容。这一过程需要已准备好的依赖项或可访问的注册表；选择本地 Git 并不会自动提供缺失的包。若要进行完全离线构建，请事先准备好这些依赖项以及所有门禁测试夹具（fixture）。

源码是否已发布是一项独立的构建时观测状态。即使尚未发布到远端，本地仓库依然可以作为有效的构建输入。网络故障或祖先关系不可用会被标记为 **unverified**（未验证），而非证明提交未发布的证据。仅凭缓存的远程跟踪分支无法证明源码已发布。技术栈（stack）的 `release.requireOnRemote` 策略决定了部署时是否要求确认已发布到远端。当省略该配置或设为 `false` 时，远端发布不是前提条件；但发布版本仍必须满足其他所有要求。显式设为 `true` 时将始终强制执行，对于导入的构建产物来源（imported producers）亦然。来源覆盖不会跳过门禁、校验和检查或该策略。这些状态从不代表应用当前运行在何处。离线使用同样要求所选源码、依赖项和已声明门禁在该环境中均可用。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 均会标明框架来源和包数量。在 CLI 中使用 `--json` 可查看记录的 npm 版本和完整性摘要（integrity digests）。在远程技术栈上，通过注册表发布的版本需要经过验证的执行所有者（execution owner）及兼容的 Node 目标版本。其应用 SDK 保持为构建方所确定的精确打包依赖图，不必与执行所有者的 SDK 提交一致。仅升级后端可能会使旧版执行所有者继续管理这些应用。

发布准入检查会通过与安装过程相同的已注册 SSH 凭据、主机验证及私有 Netron 端点获取原生证据。它不会依据公开的守护进程版本推断兼容性，也不会强制要求应用使用控制器自身的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则会在本机验证常驻执行所有者与原生可执行文件。所有者变更或控制器授权变更都会使该证明失效。所有者不可用、目标不完整或耦合的守护进程都会在执行任何迁移或应用重启前触发拒绝。请修复提示的条件后重新运行发布检查；修改构建标记（build stamp）无法确立兼容性。

固定 `--project-commit` 可复现一次构建。对于链接来源，`--omni-commit` 用于选择修订版本；对于注册表包，它会校验归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含面向该技术栈网关环境的静态资源包。部署过程会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载某个构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向其他构建：原始挂载目录仍受保护，不会被保留清理策略清除。当发布较新构建时，已打开的浏览器标签页仍能继续访问带有内容哈希的资源文件。

`--keep-source` 会在构建成功后保留源码克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的技术栈的已验证发布版本。

若要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明对应的脚本名称。例如，当两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个门禁都会按顺序通过 `pnpm run` 执行，并带有单门禁超时限制（`1..1440` 整分钟；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 都会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时时间会导致预览和构建同时失败，且构建器会在每个门禁执行前重新校验由 Git 固定的门禁策略和脚本正文。脚本失败或被中断时，后续所有门禁都会被标记为 `not-run`。每个工作区只能使用一种门禁定义方式。同时提供此列表（或 `gateTimeoutMinutes`）和 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请阅读门禁结果和制品列表。清单描述了构建的内容；守护进程的审计追踪（audit trail）则记录了技术栈实际采用的发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版（release）是可以部署到多个栈的已存储构建产物；构建或下载发布版并不会启动任何应用程序。请将这些观测维度区分开：

| 证据 | 它所证明的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁和打包产物 |
| 当前栈清单（Current stack inventory） | 观测到的进程状态、应用数量和节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 认证凭据（Attestation） | 探针测量了什么、在哪个栈上以及在何时测量 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询声明的 origin |

在 Console 中选择项目并打开 **Releases**。**部署状态（Deployment state）** 列出了它的栈、部署位置、运行中/已配置的应用数量以及最近一次记录的部署。同样的视图也出现在发布版详情和栈详情页面中。栈和发布版链接将这些视图关联起来。制品列表统计的是控制器上在所选项目过滤条件内的存储情况，而不是活跃部署的数量。**主机高负载（High host load）** 记录了检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中只有远程栈正在运行。`test` 旁边显示的历史发布版并不能证明这些进程在后续更新后仍在使用该构建。已更新的所有者会上报经验证的启动凭据（launch receipt）：发布版 ID、原始清单 SHA-256、制品 SHA-256、启动 ID 和验证时间会随每次进程观测一并传递。仅当观测到的每一个正在运行的应用程序都具备完整且一致的启动证据时，Console 才会显示 **启动发布版已验证（Launch release verified）**。缺失的对等节点、旧版所有者、冲突的清单以及混合发布版都会明确标注。启动凭据标识的是在启动时准入的制品；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求状态仍保持为未知，而非已停止或空。启动凭据信任节点本身、其进程所有者及本地文件系统；它们并非用于防范已遭入侵的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

所有者还会独立于凭据的 `launchId` 上报应用程序当前的 `generation`。当所有者提供 generation 时，共享读取器要求两者保持一致。这涵盖了线程工作器、进程池以及没有单一主 PID 的纯工作器应用程序；`pid: null` 并不意味着此类应用程序已停止。子进程替换会使当前凭据失效。对于已安装的应用程序，自动替换会在派生前重复执行原始可执行文件和加载器环境验证。成员关系稳定后，所有者会再次检查已安装的发布版，并且只确认在整个检查过程中观测到的确切、存活的监控子进程和池工作器。文件变更、准入失败、工作器缺失或并发停止都会使原因明确保持为 **未上报（unreported）**。因此，正常的工作器回收无需重启整个应用程序即可重新获得已验证的凭据。部分完成的扩缩容可以确认实际成员；就绪状态与请求的 worker 数量仍然是分开观测的。

陈旧或格式错误的 generation 无法通过正数 PID 来补救。没有 generation 的旧版所有者会保留其基于 PID 的读取方式；没有主 PID 的应用程序将保持 **未上报（unreported）**，直到更新后的所有者能够观测到其启动。仅更新后端无法凭空生成这些缺失的证据。对于分布式栈，每个物理副本都带有各自的 generation 和凭据；聚合行永远不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

该只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测已解析出完整报告；`2` 表示证据不完整，包括当前发布版未上报或历史记录/清单不可用；`1` 表示命令失败。JSON 输出将 `inventory`、`history` 和按栈划分的 `runningRelease` 分开。旧版 `list` 和 `show` JSON 出于兼容性考虑保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标识其含义。

当启动证据缺失或安装可能已发生变更时，请使用栈的部署状态行上的 **检查已安装文件（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用程序。节点会将其读取操作绑定到所有者对进程、启动时间和入口点的最新观测，然后对保留的归档文件和当前的引导程序计算哈希。控制器会将归档的 SHA-256 **和字节数**与每个匹配的项目清单进行比对。

结果会将保留的基础发布版与已安装的修改区分开来。引导程序发生变更或上报的框架构建不同均会被标记为 **已修改（modified）**。复用的制品可能会匹配多个发布版：所有候选发布版都会保持可见并标记为存在歧义。匹配的引导程序仅属于部分安装检查；其他文件和已加载的内存尚未得到验证。磁盘观测绝不会创建启动凭据。缺失的归档、不支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会明确显示，而不会变成错误匹配。JSON 输出会在不改变 `runningRelease` 的前提下添加一个单独的 `installed` 集合；存在修改、歧义或检查不完整时，命令同样会以 `2` 退出。

检查范围受到严格限制：每个节点一次扫描，最多 32 个应用句柄、每次安装最多 8 个归档文件、每个归档文件最大 512 MiB，且每个节点的归档输入总计不超过 2 GiB。归档子进程具有 10 秒超时限制和受限输出；节点的磁盘工作具有 45 秒超时限制。单个栈最多检查 16 个节点，最多 4 个并发请求，并会报告因时间预算而被排除的任何节点。更大规模的安装或缺失源码的情况需要进行单独的完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **历史记录：test（History: test）** 标签表示一次已记录的部署。**Git：已记录发布（Git: publication recorded）** 表示清单记录了正面的源码发布结果。**Git：未发布源码（Git: unpublished source）** 表示它记录了负面结果，包括显式的本地源码。**Git：未验证（Git: unverified）** 表示构建器无法确认发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、制品库上传状态或 Git 服务器的当前可用性。

新构建会查询所声明的 origin 当前的分支和标签。仅凭缓存的远程引用无法证明源码已发布。较旧的清单会保留其构建器当时作出的较弱的远程跟踪观测结果；升级 Console 不会强化或重写这些凭据。需要重新构建以获取新的观测结果。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级无声地使固定发布版或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/栈，并选择最新的记录。存在冲突的记录或无效的时间戳会明确保留为不确定状态；无需额外的项目注册。

可在浏览器中安全使用的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈和审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 来安装或升级托管的 pnpm 钩子。在开发配置文件中，相对的 `file:` 和 `link:` 覆盖会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交到仓库的归档文件请使用 `omnitron sdk vendored`。

本地捆绑包包含工作区包和本地 `file:` 归档覆盖。它会向 pnpm 查询生效的覆盖配置，验证每个归档的包名，并在 `BUNDLE.json` 中记录其版本和 SHA-256。目标端会安装完全相同的字节内容。如果归档缺失或位于其源工作区之外，构建将会失败，而不会静默改用已发布的包。在完成捆绑包前会再次验证该副本；在打包期间修改归档同样会导致构建失败。归档内容、解析配置以及锁文件也会参与应用程序构建缓存，包括同版本替换的情况。

直接依赖和可选依赖使用与传递依赖使用方相同的覆盖规则。注册表版本覆盖也会保留。特定于平台的二进制文件会在目标端安装；绝不会将 macOS 的 `node_modules` 目录树复制到 Linux。将依赖项发布到 npm 后，请更新其版本和锁文件，移除其本地归档覆盖，并在部署前验证一次干净的安装。

### 从注册表验证依赖项 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签以及可下载的 tarball 可能会在不同时间变为可见。请使用全新的缓存按包名和精确版本下载，以使用与实际安装相同的索引。如果 npm 接受上传后该读取返回 `ETARGET`，请保留原始凭据，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将所下载字节的 SHA-512 同时与注册表完整性信息及准备凭据（Omnitron 0.4.47 固定了 Xec `0.13.11` 和 Kysera `0.10.8`）进行比对。整批包全部匹配后，一起更新清单和锁文件。将任何最小发布时间例外限制在经过验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标环境，从两个独立的干净检出目录各运行一次构建。比对运行时、应用程序归档和静态资源，然后针对目标运行时测试所生成归档的准入。线上发布版注册信息会继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **部署（Deployments）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开 **传输详情（Transfer details）** 可复制该 ID、时间戳或所选发布版。共享同一主机和应用名称的两个栈拥有各自独立的观测记录。控制器内存中会保留每个栈、节点和应用的最新报告。较早版本的控制器可能会提供不含工作区身份的报告，Console 会将其收起在显式控件之后。使用 **审计（Audit）** 查看已记录的启动操作，使用 **发布（Releases）** 查看进程加载了哪个制品的证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用程序可以共享同级目录的 Omnitron 检出。发布构建器会使用固定提交的干净克隆来复现这种相对布局。应用程序工具可以通过仅限 Node 环境的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具还必须检查已安装的链接和包清单是否存在。已发布的依赖项不需要同级检出布局。不要用允许的链接数量来替代此项验证：添加框架模块并不会改变布局是否可复现。

在首次作用域注册表过渡期间验证打了补丁的前代锁文件时，`@omnitron-dev/omnitron/source-layout` 还导出了 `previousPrismLayout(lockfile, selector, digest)`（要求提供精确的 `'@omnitron-dev/prism@<semver>'` 选择器以及与锁文件的 `patchedDependencies` 和每个 Prism 快照的 `patch_hash` 相匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 会继续拒绝候选发布版上的所有本地 `@omnitron-dev/*` 补丁。

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## 验证已部署的系统 {#verify-the-deployed-system}

证明记录了探针在指定栈上对某次发布所测得的结果。
仅构建成功并不能证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该栈的节点上暂存该发布自带的探针，并在其部署租约下运行这些探针。
项目自身负责提供探针实现。
守护进程会记录运行结果以及探针来源的溯源信息。

若改为提交已收集的结果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请仅使用一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查证明的时效性。
已记录的探针失败仍为失败状态；保存该结果并不会使其变为通过门禁。

## 在机器之间迁移发布 {#move-a-release-between-machines}

请在守护进程配置中设置 `releaseStore`，并将其凭据保存在保险库（vault）中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使接收到的发布在本地可用之前对其进行校验。
`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

同一个 S3 存储桶可以服务于不同机器上的构建器。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点。在其他构建器上，请在守护进程配置中为同一存储桶添加 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 共用同一套配置。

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

该 SSH 服务账号仅需具备向所声明的数字回环地址与端口进行本地转发的权限。请将其密钥限制为仅允许访问该目标。保持禁用 Shell 会话、代理转发、PTY 和远程转发。加密的私钥可以在 `ssh.passphrase` 中指定保险库条目名称。在启用该路由之前，请通过节点注册或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：请将写入方限制在其所属项目的对象范围内，并仅向读取方授予拉取已验证发布所需的访问权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 即可查看已配置的目标地址。此检查仅读取配置。要确认实际传输是否正常，请发布一个经过校验的发布，在另一台主机上拉取它，并比对索引的 SHA-256。关闭的 SSH 路由会中止传输。重复该操作时会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并向其使用方签发只读凭据。仅授予写入方对其自身项目对象的条件 PUT 和 GET 权限，并将管理员身份保留在存储主机上。在分配正式配置档之前，请先使用合成发布验证访问控制：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机完成拉取后以及传输中断后，请比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 以及 `MaxSessions 0`。同时为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账号对已授权的公钥文件具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试一个允许的目标和一个被拒绝的目标。将 SSH 凭据与 S3 凭据分别保存在各自节点的保险库中。

请检查 S3 服务器的安全性支持情况及其对条件写入的兼容性。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部写入（unsigned-trailer writes）。隔离的存储桶和私有网络本身并不会校验请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未传入 `--yes`，清理命令（prune）仅报告将会移除的内容。通过 RPC（`OmnitronRelease.prune`）
以及在 Console 的 **Releases → Prune** 中执行删除时，需要提供预览返回的 64 位十六进制 `review`
摘要（旧版 `apply: true` 会被拒绝），并支持按项目限定作用域。实际执行的清理会保护最新部署记录与活跃栈选择所指代的发布（`selectedRelease`、
`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作进程或消费者证据）。如果该历史记录不可用
或已记录的发布缺少身份标识，常规的实际清理将会拒绝执行。此项保护并不证明当前进程的身份；请在删除前显式保留恢复制品，并排查带外（out-of-band）部署。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前的数据库架构保持兼容。请参阅
[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库自身。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、
`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来源于已注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用该栈实际的容器前缀。因此，即使名为 `sample` 的项目其容器使用了自定义前缀，它接收到的环境变量名仍为 `SAMPLE_PG_CONTAINER`。

这一约定使私有应用既可以作为集成测试平台，又无需将其自身标识纳入框架之中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、
`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和
`StackInfrastructureManager`。
这是一个服务端/CLI 入口点：请勿将其打入浏览器构建包中，并应由守护进程在其保险库中保存传输凭据。常规 CLI 和 Console 流水线仍是运行和跟踪部署的接口。

### 验证部署回执 {#deployment-target}

Pipeline 在暂存构建后即可成功结束。要判断它是否同时激活了目标应用，请分别检查保存的目标与执行回执。
`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 会从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交（operator commit）、修订版本以及制品摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 与 Pipeline ID、预期定义修订版本、目标以及可选的审核摘要。参数化运行不符合条件。 |
| 它是否报告了激活？ | `deploymentConfirmed` 要求该次运行及单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 和匹配的 `deployment`。 |

请对限定作用域的发现结果的前两项使用 `checkedDeploymentCatalog`。
它会拒绝来自忽略该作用域的旧版控制器的无关行。
已保存的路由本身不授予任何权限。如需查看当前进程状态，请参阅[正在运行的发布](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目和运行时提交 |
| `omnitron release list` | 列出控制器制品和已记录的部署历史 |
| `omnitron release status <project>` | 观察栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品 |
| `omnitron release attest <id>` | 为栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并验证已存储的发布 |
| `omnitron release prune` | 预览或应用保留策略 |

对任一命令使用 `--help` 可查看其完整选项集。

## 在不破坏正在运行的发布的情况下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装会使用一个由包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。
传输失败、归档校验失败或目标检查失败均会使现有应用文件保持原位。经过校验的发布在到达节点后绝不会执行包安装。
显式的旧版开发包路径拥有独立的安装和引擎检查；它不能作为被拒绝的已校验发布的回退路径。

安装回执会记录未变更的应用 SDK 与载荷、生产者与消费者身份、精确的执行目标以及物理所有者绑定。
即使 SDK 字节完全一致，系统也会拒绝复用其他所有者的回执。准备阶段不会求值加载应用模块。
在执行引导内省（bootstrap introspection）或脚本之前，已安装的条目必须通过其回执检查；
缺失或被修改的回执绝不会静默将其转换为开发态应用。

对于每个节点，所有选定的制品都必须成功完成安装和迁移，然后才会发布新的启动定义。如果其中一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的数据库架构变更以及经过验证的数据库备份。

发布操作会保留选定部署之外的应用定义，在保留钩子的同时更新显式主机升级契约（host-upgrade contract）的发布路径，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布过程可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不证明正在运行的进程已回滚；请检查应用健康状态以及部署结果。

### 超前于当前运行检出进行构建 {#published-source}

假设一个干净的已注册检出需要停留在修订版本 A，而其已发布分支已准备好推进到修订版本 B。
针对单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它接受且仅接受以下三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，且 B 必须是派生自 A 的另一个提交。本地远程跟踪引用与远程仓库通告的分支必须均指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256（不含末尾换行符）。该远程仓库必须仅有一个拉取 URL 和一个与其完全相同的推送 URL。 |

签发方会基于已验证的跟踪引用构建一个干净的快照，同时保持已注册检出及其依赖项原封不动。
在派发前，若任一修订版本或远程仓库发生变更，都会阻止此次更新。在审核、准备、激活以及响应丢失后的核对（reconciliation）阶段，请保持使用同一份策略。
事后的分支变更无法告知您已派发的操作是否已经执行。在做出下一步决定前，请先检查其回执。

此模式不支持与 `--watch` 同时使用。省略 `publishedSource` 则跟随本地分支。如需进行后端交接，请单独验证所有
[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发节点构建与离线捆绑包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建之前，在固定修订版本上预览构建将运行的测试门控：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 会将构建绑定到该精确选择范围；请注意，缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门控的项目会暴露 `scripts/gates.mjs --only=...`。导入生产者产物的技术栈还可以在 `StackReleaseRequirements` 中强制执行 `release.requiredProducerGates`。
- **签发节点构建与离线注册表捆绑包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法直接访问在线注册表的 Linux x64 签发节点构建，可通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **供应商化 SDK 接入与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 将干净的 Omnitron 修订版本供应商化，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 接入。在将消费者技术栈切换到新的注册表 SDK 发布版本之前，先使用 `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` 准备其回滚快照，然后使用 `omnitron sdk registry --prepared <token> [--start-stopped] --check` 检查生成的已准备令牌（`--prepare` 与 `--check` 互斥，且 `--previous` 需要配合 `--registry-artifacts` 使用）。

### 不可变静态资源池 {#immutable-static-asset-pools}

为了防止用户在前端部署期间保持标签页打开时遇到 `ChunkLoadError`，请将旧版带哈希的资源保留在主机的不可变资源池中，路径为 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每个请求都会声明 `(project, stack, app)` 所有者以及完整目录的 SHA-256 清单。发布过程会拒绝字节内容不同的 URL 冲突，记录用于崩溃恢复的持久化待处理清单，并为不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不回退到 SPA HTML）。服务端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（按所有者限定作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 以及 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点持续提供流量时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次**文件交付期间请求暂存。从包含已审阅应用策略的已构建控制器检出目录出发，在准备阶段停止以在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线运行的同时验证候选目录树。已有的准备记录会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及经过审阅的源目录树和目标目录树。回退操作也会检查所选代次。

如果该发布更改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一并传入。在已挂载的目录树中，只能更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须在同一个网关容器中保持以只读方式挂载。

在保留停止期间，接收端会验证已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须在同一个主进程下观察到稳定的替换工作进程。网关维护围栏对部署和通知键使用 Redis Lua 比较并交换，并且主机升级和应用上线都会在同一个网关代次和探测令牌下验证 `/` 与 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退）。应用上线分发使用 `OmnitronProject.dispatchReviewedRelease`（绑定一次性控制器尝试计数器，使中断的分发能够安全地恢复一次，要求至少间隔 5 秒获得 3 次新鲜的健康观测，并验证 `builder.sdk` 和工作进程池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果缺少响应或工作进程发生漂移，请保留两个构建、停止记录以及接收端日志。在执行其他操作之前先调和该操作，切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出，并保留接收端日志，而不会修改当前生效的选择器或运行中的应用。控制器和接收端 CLI 都可以审阅单次仅静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审阅和重试时省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审阅会验证原始请求、接收端上两个已安装的应用目录树、当前生效的选择器以及拒绝证据（协议 1 会检查未触动的单个被拒绝上传是否与归档大小和 SHA-256 匹配；协议 2 会验证类型化的拒绝密封）。重试仅会暂存静态目录树，而不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树技术栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以根据 Git 提交和实时挂载文件审阅并证明单处本地 `lua/*.lua` 变更。在没有活跃基础设施监控的已禁用本地技术栈冷启动后，首先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审阅保留的容器（该命令会标记 `coldGateway: true`，并需要显式传入 `--review <digest>` 来记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会保持应用处于停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动、SDK 更新、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变公共资源。选择一个节点 ID 或 `--local`，并提供包含所有者与固定源清单的 `--request`。回执会报告新增和复用的文件数量。这可以让旧版带哈希的 chunk 在切换期间持续对浏览器可用。

部署协议使用以已注册服务账号运行的隐藏接收端命令，在发布前配备私有 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）以及描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用目录树及所有者证据，`omnitron fleet probe-static` 检查服务账号和私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过审阅的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退发布版本（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审阅的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控守护进程升级之前，Omnitron 会将当前正在提供服务的清单与新守护进程从磁盘加载的配置进行比对。如果缺少应用或存在陈旧的发布路径，预检会在停止守护进程之前失败。分叉守护进程的实际 Node 可执行文件会被捕获并复用于受控重启，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后必须通过特定于应用的健康检查。

没有运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有运行时。在升级运行其他软件的主机时，请检查应用引擎兼容性并使用显式限定作用域的运行时或进程管理器配置。
