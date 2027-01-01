---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目提交与运行时提交进行构建，验证产物，在栈上完成鉴证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建产物与部署产物分离开来。每次发布都会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆副本中运行，并存储其门禁、产物和清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器提供单独的读取器。在创建发布前，请验证所固定的版本是否可用。

在你的 pnpm catalog 及生成的注册表锁文件中提交精确的平台版本。如果有本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个小型的 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装依赖之前，请先停止工作树中的应用程序。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选的包，并在所有工作区导入方中验证它们的物理路径解析。`.omnitron/dev-sdk` 下的私有配置文件会向常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm 锁文件。在编辑平台代码期间请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新所指定的本地栈中启用了监听策略的受影响在线应用。Vite 前端可以通过常规的 HMR 路径来提供所选包已构建的模块。如果省略 `--stack`，则由你自己负责应用的重载。使用 `--no-watch` 可单独安装该配置文件。可通过 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化保留，但监听器是一个前台进程：当该命令退出时，监听也会停止。

更改选择时，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它允许 `sdk recover` 在不重新构建或重新解析依赖的情况下，按字节精确还原之前的 SDK。请将缓存放在空间充足的开发卷上，以容纳报告的保留字节数。当选择已处于激活状态时，显式的单次重建或经审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

从 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并给出已完成阶段的耗时以及总耗时。清点（Inventory）阶段会统计所选文件；保留（Retention）阶段会复制这些文件并检查副本；验证（Verification）阶段会再次核查原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项和生成输出。

文件读取、输入检查、回执哈希计算、归档验证以及独立复制均以受限并发方式运行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程进行哈希计算，并在验证已安装框架归档时共享文件描述符配额）。进度行在 `retain` 阶段最多每 2 秒报告一次、在 `verify` 阶段报告一次已完成的常规文件数、符号链接数和逻辑 MiB 数（涵盖包括已丢弃缓存候选项和克隆文件在内的逻辑字节数，而非物理磁盘占用）。证明文件会按确定性顺序记录文件内容、权限模式和符号链接。如果复制失败，所有活跃的写入操作都会先完成后再移除私有暂存目录。恢复操作会拒绝外部编辑或无法确定归属的中断写入。执行恢复前请停止源码使用方进程；超时并不能证明旧的写入进程已经停止。

对于有意停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审查，然后将其摘要传给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK，并为该次停止请求一次启动。首批确认的应用代次会建立 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源以及已验证的导入数量。
添加 `--explain` 可执行离线诊断，在不联系执行所有者（`admission: "not-checked"`）的情况下，对比本地注册表元数据、检出修订版/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（将较旧的 macOS 回执识别为 `device-changed-without-uuid`——新的 macOS 回执会绑定 APFS 卷 UUID + inode，从而使重新挂载后仍可验证，且 `verifyPreparedRegistryInputs` 支持从较旧的设备号回执迁移）。
添加 `--stack dev` 可对照所有者当前的代次检查现有回执，包括通过经审查的本地运行时准备期间所记录的只读 `registrySdk` 基线来验证的一系列已接受 `local-sync` 运行时更新链（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，且绝不会修改安装回执或授权 SDK 选择/恢复）。
要在不触及其他栈的情况下，基于未变更的已接受注册表 SDK 确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），请运行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 和 SDK 转换中的使用方仓库修订版接受匹配 `--show-object-format=storage` 的完整小写 Git 对象 ID，格式为 **SHA-1（40 位十六进制）**或 **SHA-256（64 位十六进制）**——缩写哈希和标签会被拒绝，转换或静态审查中的两个检出必须使用相同的使用方对象格式，而框架/运行时修订版（`--omni-commit`、`--reader-commit`、`framework`）仍为 40 个字符的 SHA-1。
在执行 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的同级本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**带作用域的注册表转换中（即使用 `--prepare` 或 `--prepared --start-stopped` 运行 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 且尚无先前 SDK 启动回执时），规划器可以在对最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）中的精确 LF 文本替换进行严格的内存内验证后，保留 `patches/<name>.patch` 下的一个已提交的精确 `@omnitron-dev/prism@<semver>` 补丁（常规 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；经过验证的补丁会显示在 `plan.before.rollbackPatch` 下（包含在审查摘要中），而候选发布版本必须迁移到不同的 `@omnitron-dev/prism` 版本和框架提交，且**不能**包含任何 `@omnitron-dev/*` 补丁。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md)。
停止使用开发 SDK 的应用后，请选择与项目锁文件中的分发方式相匹配的命令。

| 项目分发方式 | 从开发环境切回 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本和 SHA-512 与冻结的注册表锁文件相匹配。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档的 Git blob、锁文件哈希、已安装的包文件以及传递性框架依赖相匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版，并提供用于复现的源码仓库。构建器会在安装项目之前检查归档文件。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出副本中的已注册目录读取 `omnitron.stacks.json`，然后应用来自 ecosystem 文件的声明，并在发生名称冲突时以后者优先。产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射。无效的栈文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在所选提交处克隆整个仓库，并从其已注册路径读取该配置。以此为起点，它会向仓库根目录方向查找最近的已提交 `pnpm-lock.yaml`。该锁文件所在的目录负责依赖安装、工作区构建和门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，则会在写入归档之前就无法通过此检查。

使用已签入的锁文件及其固定的包管理器，从干净的项目提交和框架提交开始构建。干净框架包中的构建时间戳即为其提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出可以通过整 Unix 秒数的 `SOURCE_DATE_EPOCH` 提供构建时间戳。CI 会比较两个独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限会使哈希发生变化。

相同的归档哈希仅标识所交付的字节内容。它们本身并不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖可以在 Linux 上运行。检查栈时，请结合启动回执和目标环境的运行时进行核查。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理操作均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。请在控制器和 CLI 的环境中同时设置该变量，以将源码检出、已安装的构建依赖、日志和产物放置在专用磁盘上。

请先在已挂载的构建磁盘上创建目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代的挂载路径，也不会回退到系统盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会获取该私有目录；正常完成、失败或取消时均会将其移除。构建进程意外终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择归属于宿主机。单次构建的环境变量覆盖无法更改这些路径。更改目录并不会迁移现有目录：请保留其产物和注册信息，并与正在进行的构建和部署协调任何迁移操作。正在运行的控制器必须通过常规的、经审查的激活流程来接收相同的设置。

### 对独立工作副本进行资格验证 {#qualify-a-separate-working-copy}

在每个检出副本中使用项目固定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error` 设置。指向另一个检出副本整个 `node_modules` 的符号链接也会复用那个检出副本的工作区状态和链接；仅凭锁文件匹配并不能使其成为当前检出副本的安装。请改为共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出副本上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，安装请使用 `--offline`。缺失任何包都属于前提条件失败。请保持锁文件、归档完整性校验和允许的构建脚本完整无损。直接运行底层测试二进制文件有助于诊断故障，但不能证明正常的包管理器入口已通过。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查涵盖该次运行期间存在的文件。对于发布版本，请提交预期源码并使用现有的构建器。构建器会创建全新克隆，从冻结锁文件执行安装，并记录声明的门禁与产物。对于随库内置（vendored）的框架归档，请提供其完整源码修订版本以及包含该修订版本的本地仓库；构建器会复现并验证其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括任何辅助生成/声明步骤），而不会以部分任务列表替代。在应用安装或门禁运行之前，复现结果必须与每个已提交归档的 SHA-512 一致。本地 Git 仓库是受支持的来源，无需执行推送。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含随固定 Node.js 发行版捆绑的 npm CLI。在对完整发布版本进行资格验证之前，请在同一镜像中以相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执会标识最终生成的产物。

隔离的控制器目录可将资格验证的注册信息与输出排除在运行中控制器的注册表之外。请为本次尝试创建一个全新目录，保持其守护进程处于停止状态，并对以下两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录（该目录可嵌套在 monorepo 中）。通过工作区 `package.json` 中的 `omnitron.release.gates` 或其现有的 `scripts/gates.mjs`（在固定提交中必须为常规 Git blob 对象）来声明门禁，两者不可同时使用。可选的 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射为整分钟超时期限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装完成后以及**每个**门禁脚本执行前，对照固定 Git 提交校验 `package.json` 中的门禁名称、超时设置、`omnitronEsbuildRecovery` Git 输入和脚本主体——以及 `scripts/gates.mjs` 的存在性与类型——从而防止生命周期钩子在检出后篡改门禁策略。如果两者均未声明，清单会记录为 `not-run`；产物本身不能作为测试通过的证据。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm 覆盖规则、规则顺序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、特定父级选择器以及依赖移除都会参与同一个构建标识，而不会被转换为其他包管理器的规则。更改同一路径下的归档字节内容会使复用失效；而在另一个临时路径下进行相同检出则不会。本地覆盖归档必须保留在所选工作区内，并维持其已验证的字节内容。

可通过 npm 安装的源码捆绑包是另一种输出形式，其支持的覆盖形式更窄。具体而言，pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会拒绝不受支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样要求采用经过校验的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包已验证的安装依赖图，但不会放宽源码、锁文件、归档或运行时准入校验。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 捆绑包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开构建溯源信息出现在 CLI、Console 和导出的清单中。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或 URL 片段的远程 URL。常规 SSH 用户名和本地仓库路径仍受支持。

现有的不安全或格式错误的清单会被报告为**无效清单**（**invalid manifest**），并附带安全的拒绝原因；它不会被显示为未完成的构建。目录会扣留其原始元数据（包括内嵌的生成方清单）。准入检查会校验相同的标识，而不会更改其固定字节。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新的发布版本；编辑所选清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者均提交至同一 Netron 服务。返回的作业 ID 可跨客户端标识该任务。关闭客户端后，作业仍由控制器继续监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位和发布支持情况。Console 构建对话框读取相同的能力信息，并兼容仅具有单个独占构建器的旧版控制器。不同项目可以同时构建。重复提交会被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则启动一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务容量。后续项目按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员（Operator）可以取消单个作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称但省略其值。控制器重启后，最终清单会恢复对应结果。未完成的作业会被标记为已中断（interrupted）并可供检查；如需重试，请发起新的提交。

#### 部署经过资格验证的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台 `release build` 入口支持在没有运行中控制器的隔离 CI 构建器上运行。配置好的共享 S3 兼容发布存储用于在构建器与控制器之间传递经过资格验证的发布版本。索引会在所有字节传输完成后发布。当前的写入方通过 SHA-256 寻址每个有效载荷，并使用条件 S3 PUT 提交 format 2 索引。同一 ID 下具有不同构建的并发发布方无法覆盖胜出的有效载荷；同一构建的并发度量结果则会与当前索引合并。读取方在安装发布版本之前会校验每个有效载荷及清单。

在启用 format 2 写入之前，请先升级从共享存储发布或拉取的控制器。当前的读取方也兼容 format 1。未发生变更的旧索引会保持 format 1；更新其内容或执行修复操作则会发布经过校验的 format 2 快照。已安装的应用继续使用其本地选定版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两种客户端提交的是同一作业。在所有门禁通过且请求的产物构建完成后，即开始发布。最终回执包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，并从已配置的机器通过 `release push` 发布其经过校验的目录。

**Releases → Deploy** 以及栈的发布对话框支持选择目录项或精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版本传输至控制器目录并重新执行目标准入校验。准备阶段还会为本地栈暂存已安装的归档。不同栈上的操作员请求同一个缺失的发布版本时，会共享该次下载。未完成的本地目录会保留原状以便排查。显式执行 `stack start --release` 可以直接从已配置的存储中拉取。自动恢复则使用已安装的选定版本。

在启动期间，交互式 CLI 和 Console 会显示所选项目、栈和发布版本的动态节点及应用观测状态。执行继续期间，对话框可以打开对应栈页面。传输完成或进度反馈不可用并不意味着启动已完成。部署完成后，请检查启动回执和应用就绪状态。回滚会通过相同的准入校验和启动操作使用上一个经过验证的发布版本。当迁移会更改持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位与部署租约保护不同的资源。在不相交的节点上，各项目可以独立部署。对于共享节点上已知的写入方，不可变部署最多等待五分钟。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设置为 0 会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有该租约的栈。等待期间会释放已获取的其他节点。发生争用后，在首次变更前会执行一次新的准入校验。未解决的远程命令需要人工检查。对于不可变部署，所有目标节点都必须可达，才能获取各自的租约。

控制平面设计文档描述了共享主机的所有权边界及故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移来源 {#inspect-migration-provenance}

应用制品会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不含 `migrations` 的注册表。

每个声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和堆栈覆盖配置。指定 `--for <stack>` 时，它会记录该堆栈的声明；未选定堆栈时，它会合并已配置的堆栈并拒绝存在冲突的绑定。构建器会在不执行应用或迁移代码的情况下验证物理文件和已提交的源码字节。

程序来源记录并不能证明数据库中实际运行过哪些迁移，也不会清点所有导入的源文件。添加迁移时注册表可能会发生变化，因此其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版制品中缺少记录意味着状态为**未知**，而空的迁移文件映射也不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查编译后的模块、原生二进制文件或静态资源时，请使用公开入口 `@omnitron-dev/omnitron/release-archive`：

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

请从已审核的发布选择中独立于被检查的存储获取 `trustedManifestSha256`。返回结果包括消费者制品、其原始生产者和目标环境、已验证的闭包，以及每个请求文件的大小和 SHA-256。可以使用 `releasesRoot` 覆盖默认存储路径。

检查过程会复用发布加载、有界解包和完整闭包校验逻辑。它接受与执行检查的机器不同的目标平台，并且绝不会导入应用代码、启动执行所有者（owner）或记录安装。请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 时，单个文件最多读取 4 MiB，单次请求总计最多读取 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有全树校验器的资源限制仍然适用。

该检查仅证明归档相对于受信任清单的完整性，并不能证明部署权限、是否通过发布门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标环境的旧版归档将被拒绝。共享加载器会校验所选发布中的所有归档，因此如果同级制品缺失或损坏，检查也会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经校验的应用归档包含其编译后的代码、生产依赖、已安装的可选包以及已解析的对等依赖（peer dependencies）。构建时应针对目标操作系统、架构、Node 二进制文件和 libc 进行构建。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标信息。较旧的清单会显示 *Target not recorded*（未记录目标）。JSON 输出中还包含 Node 可执行文件摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装与远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建准入时的状态。独立更新的执行所有者负责提供进程监控和精确的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，可以不同。

两条路径均使用相同的有界归档解包和闭包校验机制。在执行前，它们会校验归档摘要和大小、已编译的启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。经校验的分发过程完全离线运行，不会安装依赖或重新绑定依赖图。一旦发生不匹配，操作将被拒绝并给出原因；请针对所需目标重新构建，或修复声明的输入，而不要修改已安装的归档。

远程准入和经校验的分发使用相同的经过身份验证的原生所有者探针。它会校验已注册的监控器、存活进程、封装运行时以及私有 Netron 常驻执行协议 1。该探针使用所有者的实际 Node 可执行文件来测定目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个制品的生产环境进行比对。匹配的框架提交不能替代这项证据；不同的框架提交是允许的。

接收端后端从其经过认证的运行时提供解包器；所有者提供执行绑定。在分发、注册和启动之前，系统会检查所有者 ID、PID 和控制器纪元（epoch）。未知协议、耦合的守护进程或已变更的授权都会导致操作被拒绝。这些检查保留了现有的角色与接收端隔离要求；它们并非跨节点事务。较旧的所有者可以运行应用自身兼容的 SDK，而无需声明具备较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器和预加载项无法通过认证。启动后，所有者会校验应用入口点、运行时和已安装的文件树。启动回执使 CLI 和 Console 能够将分发历史与进程实际运行的发布版本区分开来。

### 在响应丢失后判读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行哪个发布版本？在重试启动之前，请先检查接收端的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收端的作用域诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更。部分启动结果中可能包含在线应用的数量。原始 CLI 输出会保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探针时，置备（provisioning）最多可等待两分钟。在安装应用之前，它会检查相同的容器标识以及完整的置备结果。

### 固定本地堆栈 {#pin-a-local-stack}

本地堆栈可以将其应用代码与开发者的检出目录分开保存。其选定的发布版本决定了后续启动时使用的归档和清单。已注册项目的配置仍负责提供其工作目录、环境、数据位置和基础设施。从未选定过发布版本的堆栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可以访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。所使用的符号链接及其解析后的目标都会参与检查：仅更改链接无法在当前字节相同时静默切换到另一份配置。所有使用的链接都必须处于版本跟踪之中，包括目录路径中的链接；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未跟踪的链接、越界链接、指向被忽略目标的链接、从仓库外部导入的代码，以及位于没有独立已验证绑定的 Git 子模块内的源码，都会被拒绝准入。

输入清单错误会直接中止准备过程，而不会静默缩减待检查文件的集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入处理，其字节内容不会与发布提交进行比对校验。此例外情况并不会使被忽略的导入代码或所用符号链接指向的被忽略目标获得准入资格。源码回执并不对受信任配置代码可能读取的所有外部文件或服务提供认证。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个打包入口和完整的生产依赖图。引导应用必须自行解析兼容的 Titan 和 Omnitron 适配器。默认情况下，打包的引导入口为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他已编译的 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中，该操作可以在堆栈提供流量服务期间运行。准备成功后可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示文件已就绪，但活动应用仍在使用旧代码。对于独立拥有的本地堆栈，`declarations: "refresh-required"` 表示控制器需要从这个特定候选版本获取声明，然后才能审核基础设施保留方案。管理员可在当前部署提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`，并检查是否存在按应用划分的捕获失败。重新检查准入状态，并运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，在安排停机之前审核实际资源。需要停机的部署放置仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并协商确定应用维护窗口。若需保持数据库和其他堆栈容器继续运行，请先审核 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 以相同模式执行。此操作会停止应用、禁用自动恢复，并保留基础设施所有权和已选定的发布版本。在继续下一步之前，请确认所有停止回执。仅当经审核的计划包含移除容器时才省略 `--keep-infrastructure`。请保留上一个发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定于来源的健康检查。此后的常规启动（包括控制器恢复）都会选择相同的清单。项目重载会保留物理发布入口。

控制器会将选定的 ID 和清单 SHA-256 存储在 SQLite 中。在应用定义变更期间，所有者会保持对应用的隔离。如果在切换期间所有者丢失了确认消息，请先检查堆栈状态，再发出显式启动命令以完成操作。发布内容若发生变更或缺失，将阻止启动。

在测试控制器崩溃恢复之前，请确认新代次的 `execution.recovery.status` 为 `ready`。停止或启动应用会使先前的证书失效。如果在下一个证书签发前发生崩溃，常驻所有者将继续为应用提供服务，而监控器则会等待协调对账。参见[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，然后使用上一个发布 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入以及到达的事件需要单独的兼容性与恢复方案，代码回滚不会恢复这些数据。

本地固定需要在 macOS 或 Linux 上连接独立执行所有者，并在构建时记录 Node 可执行文件摘要。由其他控制器拥有的分配实例会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布选择机制。依赖归档外部脚本或符号链接的应用，必须先将该依赖项打包后才能进行固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布版本准备、经审查的停止与显式启动流程。未固定版本的开发栈同样使用与其已注册配置对应的属主契约。属主必须声明支持 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册项将被退役。较旧版本的属主会在所选发布版本发生变更之前报告所需的属主升级。

1. 保留先前的配置、发布版本以及数据恢复计划。准备新的配置和发布版本，其中需包含所有导入应用的完整生产者归档。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审查并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库及其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。属主会验证精确的已停止代次，释放过时的源码监听，更新保留的定义，并退役目标依赖图之外的注册项，随后准许按正常依赖顺序启动。日志、产物和基础设施均会保留。
4. 验证每个应用观测到的发布版本与健康状态。若控制器发生中断，请检查实际的属主状态并显式重试所选启动。冷恢复会读取相同的 SQLite 选择记录。引导启动与自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版本。先前退役的注册项会基于那些原始封存产物重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻断该转换，而不会被视为成功移除。

对于在声明支持 `stoppedStackReconciliation` 的接收端上执行的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 支持 `--infrastructure preserve --add-application <name>`（适用于无启动依赖且无迁移的单个独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样，独立的开发栈便能提供 HMR，而共享服务栈则保留其已封存的生产者依赖图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审查的停止操作。这并不提供持久化的公共单应用停止或源码选择能力，也无法在未审查所影响共享服务的情况下使整栈切换变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、作为 `cwd` 使用的项目检出目录以及 `watch: true`，并不意味着正在运行的代码来自该检出目录。请检查每个应用观测到的发布版本标识和入口点。打包后的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择适用于**整个栈**。`stack start --working-tree` 会更改该栈所有应用后续的启动方式，并且需要对栈执行经审查的停止操作。`project reread` 会保留已选定的发布版本。目前尚无在工作树代码与发布版本代码之间按应用单独切换的持久化开关。请勿私自替换已安装的载荷或重定义属主入口来模拟此类切换：这会绕过版本选择机制，且可能在恢复时丢失。

可靠的单应用切换需要在启动、重读与诊断中保持一致的持久化源码选择，并配合仅作用于所选应用的属主转换。它必须保留其他进程标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约尚未实现并通过验证之前，绝不能为了修复前端问题而将包含共享科研服务或生产服务的栈切换为开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以固定来自独立构建的生产者发布版本中的某个应用。该生产者发布版本必须已存在于控制器的发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费方配置中：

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

通过常规的 `omnitron release build` 命令构建消费方。该命令会检查生产者门禁、归档大小与摘要、冻结入口、包源码以及执行目标。缺少这些记录的旧归档无法被导入。消费方别名只会更改应用在其栈中的名称，不会重新构建归档，也不会替换生产者的 SDK。消费方会携带精确的生产者清单字节及其归档，因此即使独立的生产者发布版本日后从存储中被移除，它依然保持自包含。嵌套导入会保留每一层生产者引用及其各自的门禁结果。

在 **Releases → Artifacts** 中展开应用的源码信息，即可查看其生产者仓库与提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出均会显示相同的单应用来源信息。消费方的顶层源码字段仍用于描述其自身的构建。这些均为记录在案的构建输入；当前的启动观测信息仍位于 **Deployment state** 中。

导入的应用目前使用经验证的**本地**发布版本安装。请按上述流程准备并选择消费方发布版本。生产者的 Node 可执行文件、ABI 及平台必须与本地执行属主匹配，且其自身的适配器与依赖必须保留在归档内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但绝不能重新引入来自开发检出目录的运行时代码或依赖。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产者引导程序的前提下验证代码。在通过正常应用生命周期获取其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被显式报告。替换已选定的发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺少先前的来源记录或已应用的迁移发生变更都会阻断更新。

导入应用的远程部署会在任何置备或注册变更之前被拒绝。远程部署需要由生产者捕获的部署声明以及兼容的远程属主；本地导入并不会授予这些能力。较旧的本地属主可能会运行已验证的包，但不上报启动回执。已选定的发布版本与经过检查的文件仍是有用的证据，但两者都不会被呈现为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用随应用产物一同分发的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定应用中的 `dist/public` 目录：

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

请在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动任何 web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费方发布版本不需要正在运行的栈或已有的消费方安装。

在启动栈之前，请先准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待版本选择的应用、服务和目标路径。在产物安装之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用来源 {#read-the-executing-applications-origin}

已打包的应用可以使用公共入口点 `@omnitron-dev/omnitron/runtime`，将其持久化输出与获准启动的字节内容关联起来。正常的 Omnitron 引导流程会在急切（eager）提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会使 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执匹配。 | 随新输出一起记录生产者与消费方标识。 |
| `unavailable` | 开发环境或旧版安装没有兼容的来源契约。 | 报告来源未知，或拒绝需要该来源的操作。 |

格式错误的元数据、被篡改的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会退化为 `unavailable` 上下文。经验证的引导子进程必须从同一已校验安装中加载编译后的模块。工作树开发则保留其常规的加载路径。

经验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产者的发布版本、清单、归档、项目提交和 SDK 提交。消费方则会单独记录所选发布版本与应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的属主验证消费方绑定时，CLI 和 Console 会将其应用归类到该选定发布版本下，并在展开的证据中保留各自的原始生产者。因此，同一消费方发布版本中的不同生产者不会被误判为冲突部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍受上述部署限制的约束。

`ownerAttestation` 会被显式设为 `null`：启动载荷验证既不是进程属主的启动回执，也不是对运行中内存的持续验证。较旧的属主可能会执行该应用，同时其启动标识保持未上报状态。应用 SDK 无法增添属主本身不支持的能力。

对于独立的编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能替代它。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析操作仅校验六个标识字段，并不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用此上下文提交一个摄取会话，并在整个下游处理过程中保留该会话标识。请勿使用当前聚合器的运行时重新标记历史数据行或其他生产者的消息。对于缺失的历史证据，请显式保持其缺失状态。

### 打包项目专用发布版本 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生产物时，请使用无头入口点 `@omnitron-dev/omnitron/release-archive`。先将经过批准的文件填充到全新的暂存目录中，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，独占式创建可保护已存在的发布版本不被覆盖。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定了控制器如何获取框架。

- **软件包注册表。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，根据锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需在同级目录中准备 Omnitron 检出副本。归档包必须包含完整的 `gitHead`；缺乏该依据的旧版软件包无法确定其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball。使用 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从选定源码独立构建该提交，将包内容与归档包进行比对，检查其锁文件 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管服务商或分支名称。由使用方项目编写的清单本身无法证明软件包的来源。
- **链接检出副本。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出副本。控制器会从其干净克隆中构建所链接的软件包。混用链接和注册表框架软件包会导致构建失败。

### 解读构建结果 {#read-the-build-result}

保留的清单表示打包已完成，但并不意味着该发布通过了各项检查。CLI 与 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录的检查均通过且没有任何产物失败时，`release build` 才会以 **0** 退出；当存在失败的检查或产物时以 **1** 退出；当缺少检查或检查未完成时（包括 `--skip-gates`、超时以及被终止的检查）以 **2** 退出。失败的优先级高于未完成的检查。信号中断和更早阶段的构建异常会保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物原因，并保留其发布 ID、清单、日志以及各项单独结果以供诊断。构建检查通过并不直接授权部署：在选择发布时，目标、源码、运行时、角色与生命周期准入检查仍会执行。

### 选择 SDK 源码 {#choose-an-sdk-source}

仓库位置与信任是两个独立的问题。Omnitron 使用 Git 而非托管服务商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像以及本地仓库遵循相同的契约。官方软件包的仓库只是其元数据提供的默认值，而非平台硬性要求。

将项目默认值放在工作区 `package.json` 中现有发布门禁配置的旁边：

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

`repository` 用于指定实际的 SDK 源码。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。选择遵循固定顺序：构建覆盖参数、已提交的 `omnitron.framework`，最后是锁定的框架软件包中的仓库元数据。没有仓库元数据的旧版软件包会使用构建器软件包声明的仓库。链接开发模式默认使用其链接的检出副本，除非显式指定了其他源码。无效的显式配置会直接失败，而不会静默改选其他源码。

显式指定的单次构建覆盖参数会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的管理员会话和持久化审计意图。Git、包管理器或解释器的源码脚本及环境设置可能会以控制器操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。运维人员仍可使用已提交的源码设置与现有的控制器环境来构建已注册的项目。本地 CLI 以调用方操作系统用户的现有权限运行，但环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验相同的请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、有歧义的引用以及凭据；它不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同的选项。普通构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用以及精确提交。覆盖配置会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及所需的引用。当不具备当前管理员权限，或旧版控制器未报告支持该特性时，Console 会禁用覆盖选项；这些控制器仍保持原有的源码选择行为。
凭据必须保留在 Git 的 SSH agent 或凭据助手（credential helper）中；包含密码或 HTTP 令牌的 URL 在记录请求之前就会被拒绝。

注册表下载使用 pnpm 自身的配置、认证和 HTTP 客户端。选定的干净工作区提供 `pnpm-workspace.yaml` 与 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 和代理选项遵循与冻结安装（frozen install）相同的优先级。下载验证绝不会执行软件包生命周期脚本或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 匹配，其内容才能用于确定软件包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向。源码验证会拒绝这类覆盖变量，因为它们可能会改变实际检查的仓库。发布执行器会继承环境中的变量键。需要移除某个键的内部注册表请求会在启动工作进程前被拒绝；部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置依然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出副本可提供所选提交；克隆这些本地输入并不需要可访问的项目托管服务。当 SDK 提交仅存在于构建机上时，显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净克隆、执行冻结安装与声明的门禁，并验证归档包内容。这要求预先准备好依赖项或拥有可访问的注册表；选择本地 Git 不会凭空提供缺失的软件包。若要进行完全离线构建，请先准备好这些依赖项以及任何门禁所需的测试夹具（fixture）。

源码发布状态是一项独立的构建时观测结果。本地仓库即使未发布到远端，也可以作为有效的构建输入。网络故障或提交祖先不可达会被标记为 **unverified**（未验证），而不能作为提交未发布的证据。仅凭缓存的远程跟踪分支无法证明其已发布。栈的 `release.requireOnRemote` 策略决定了部署是否要求已确认的远端发布状态。当该策略省略或设为 `false` 时，远端发布不是先决条件，但发布仍必须满足其他所有要求。显式设置为 `true` 时将强制执行该要求，包括对导入的构建产物来源同样适用。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不代表应用当前运行在何处。离线使用还要求所选源码、依赖项及声明的门禁均已在该环境中就绪。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 会显示框架来源与软件包数量。在 CLI 中使用 `--json` 可查看记录的 npm 版本和完整性摘要。在远程栈上，基于注册表的发布需要经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 仍保持构建产物来源所标识的精确打包依赖图，而不必与执行所有者共享同一个 SDK 提交。仅升级后端可能会使旧版执行所有者继续管理这些应用。

发布准入检查会通过与安装阶段相同的已注册 SSH 凭据、主机验证和私有 Netron 端点来获取原生依据。它不会根据公开的守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则会在本机验证其常驻执行所有者与原生可执行文件。所有者变更或控制器授权变更都会使该证明失效。不可用的所有者、不完整的目标环境或耦合的守护进程会在执行任何迁移或应用重启之前触发拒绝。请修复指出的问题并重新执行发布检查；修改构建时间戳并不能确立兼容性。

固定 `--project-commit` 可以复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表软件包，它会校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含面向该栈网关环境的静态资源包。部署会保留运行中和已停止网关所挂载的构建目录，包括直接挂载某个构建的旧版网关。缺失的 `current-<project>-<stack>` 链接不会指向其他构建：原始挂载目录仍受保护，不会被保留清理机制清除。当发布新版本构建时，已打开的浏览器标签页仍能继续访问其带有内容哈希的资源。

`--keep-source` 会在构建成功后保留源码克隆目录。`--skip-gates` 会将门禁记录为未运行；对于要求执行这些门禁的栈，该选项不会产出经过验证的发布。

若要将工作区现有的检查脚本作为发布门禁运行，请在工作区 `package.json` 中声明它们的脚本名称。例如，当两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个脚本都会按顺序通过 `pnpm run` 执行，并带有单门禁超时限制（`1..1440` 的整分钟数；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 都会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时设置会导致预览和构建同时失败，并且构建器会在每个门禁执行前重新验证 Git 中固定的门禁策略和脚本正文。失败或被中断的脚本会使其后的每个门禁标记为 `not-run`。每个工作区只能使用一种门禁定义方式。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请查看门禁结果和产物列表。清单描述了构建的内容；守护进程的审计日志记录了栈实际采用的发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是已存储的构建产物，可部署到多个栈；构建或下载发布版本不会启动任何应用。请将以下观测维度区分开来：

| 证据 | 它所确认的内容 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁和打包产物 |
| 当前栈清单 | 观测到的进程状态、应用数量和节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个栈、于何时测量了什么 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询声明的 origin 远端 |

在 Console 中选择项目并打开 **发布**。**部署状态** 会列出其栈、部署位置、正在运行/已配置的应用数量以及最近一次记录的部署。发布版本详情和栈详情中也会显示相同视图，栈链接和发布版本链接会将这些视图串联起来。产物列表统计的是所选项目筛选范围内控制面上的存储情况，而非活跃部署的数量。**主机负载过高** 记录的是检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中仅远端栈正在运行。`test` 旁边的历史发布版本并不能证明在后续更新后这些进程仍在使用该构建。升级后的属主（owner）会上报经验证的启动回执：发布版本 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 以及验证时间会随每次进程观测一并传递。仅当每个被观测到的运行中应用都具备完整且一致的启动证据时，Console 才会显示 **启动版本已验证**。缺失的对等节点、旧版属主、冲突的清单以及混合版本都会明确标出。回执标识的是启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单查询请求会保持为未知状态，而不是已停止或空状态。启动回执信任节点、其进程属主和本地文件系统；它们不是针对已被攻陷的主机或拥有相同操作系统用户权限的其他进程的签名远程证明。

属主还会独立于其回执的 `launchId` 上报应用当前的 `generation`。当属主提供 generation 时，共享读取器要求两者保持一致。这涵盖了线程工作单元（thread workers）、进程池以及没有单一主 PID 的纯工作进程应用；`pid: null` 并不意味着这类应用已经停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生前重复原始的可执行文件与加载器环境验证。成员关系稳定后，属主会再次检查已安装的发布版本，并仅确认在该次检查全过程中观测到的确切存活监督子进程和池工作进程。文件变更、准入失败、工作进程缺失或并发停止都会使原因明确保持为 **未上报**。因此，正常的工作进程回收可以在不重启整个应用的情况下重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的 worker 数量仍然是分开观测的。

正数 PID 无法补救过期或格式错误的 generation。没有 generation 的旧版属主会保留基于 PID 的读取方式；没有主 PID 的应用在升级后的属主能够观测其启动之前会一直保持 **未上报**。仅升级后端无法凭空生成这些缺失的证据。对于分布式栈，每个物理副本都带有各自独立的 generation 和回执；聚合行永远不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

该只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以得出完整报告；`2` 表示证据不完整，包括未上报的当前发布版本或不可用的历史/清单数据；`1` 表示命令失败。JSON 输出会将 `inventory`、`history` 和按栈划分的 `runningRelease` 分开呈现。旧版 `list` 和 `show` 的 JSON 为保持兼容性仍保留 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动证据缺失或安装可能发生变化时，可在栈的“部署状态”行中使用 **检查已安装文件**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者（viewer）开放的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取绑定到属主对进程、启动时间和入口点的最新观测上，然后对保留的归档文件和当前引导程序（bootstrap）计算哈希。控制面会将归档的 SHA-256 **以及字节数** 与每个匹配的项目清单进行比对。

结果会将保留的基础发布版本与已安装的修改区分开来。引导程序发生变更或上报的框架构建不一致会被标记为 **已修改**。复用的产物可能匹配多个发布版本：所有候选项都会作为歧义结果保持可见。匹配的引导程序仅代表部分安装检查；其他文件和已加载的内存尚未得到证明。磁盘观测绝不会创建启动回执。缺失的归档、不受支持的节点后端、不可用的构建戳、目录错误以及检查期间的变更都会明确呈现，而不会变成误匹配。JSON 会在不改变 `runningRelease` 的情况下新增独立的 `installed` 集合；存在修改、歧义或检查不完整时，退出码同样为 `2`。

检查具有资源边界：每个节点扫描一次，最多 32 个应用句柄、每次安装最多 8 个归档、每个归档不超过 512 MiB、每个节点累计归档输入不超过 2 GiB。归档子进程设有 10 秒超时和输出上限；节点的磁盘操作设有 45 秒超时。单个栈最多检查 16 个节点，采用 4 个并发请求，并会上报因时间预算而被排除的节点。更大规模的安装或缺失源码的情况需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **历史：test** 标签表示一次有记录的部署。**Git：已记录发布** 表示清单记录了正面的源码发布结果。**Git：未发布源码** 表示记录了负面结果，包括显式指定为本地的源码。**Git：未验证** 表示构建器未能确认发布状态。这些标签描述的是源码证据，而不是在 localhost 上的执行情况、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 远端当前的分支和标签。仅凭缓存的远端引用无法证明发布状态。较旧的清单会保留其构建器当时作出的较弱的远端跟踪观测结果；升级 Console 不会强化或重写这些回执。需要重新构建以获取新的观测结果。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而确保升级不会静默地使固定发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/栈，并选择最新记录。冲突的记录或无效的时间戳会明确保留为不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈 API 和审计 API，而不会执行任何资源置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交到仓库的归档请使用 `omnitron sdk vendored`。

本地捆绑包（bundle）包含工作区包以及本地 `file:` 归档覆盖项。它会向 pnpm 查询生效的覆盖配置，校验每个归档的包名，并将版本号与 SHA-256 记录在 `BUNDLE.json` 中。目标端会安装完全相同的字节内容。如果归档缺失或位于源工作区之外，构建将会失败，而不是静默选用已发布的包。在捆绑包完成前还会再次校验副本；打包期间修改归档会导致构建失败。归档内容、解析配置和锁文件也会参与应用构建缓存，包括同版本替换的情况。

直接依赖和可选依赖使用与传递使用方相同的覆盖规则。注册表版本覆盖同样会被保留。平台特定的二进制文件会在目标端安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖发布到 npm 后，请在部署前更新其版本和锁文件，移除本地归档覆盖项，并验证一次干净安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签（distribution tag）和可下载的 tarball 可能会在不同时间变为可见。从全新缓存中按包名和精确版本下载，以使用与安装时相同的索引路径。如果在 npm 接受上传后此次读取返回 `ETARGET`，请保留原始回执，并在注册表索引更新时重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将已下载字节的 SHA-512 同时与注册表完整性校验值及准备回执进行比对（Omnitron 0.4.46 固定使用 Xec `0.13.11` 和 Kysera `0.10.8`）。整批校验全部匹配后，一并更新清单和锁文件。将任何最小发布时长例外规则限定在经过验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录各执行一次构建。比对运行时、应用归档与静态资源，然后针对目标运行时测试所生成归档的准入。在线发布版本注册记录会继续指向其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **部署**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开 **传输详情** 即可复制该 ID、时间戳或所选发布版本。共用同一主机和应用名称的两个栈拥有各自独立的观测记录。控制面内存中会保留每个栈、节点和应用的最新报告。较早版本的控制面可能会提供不含工作区标识的报告，Console 会将其收起在显式控件之后。使用 **审计** 查看已记录的启动操作，使用 **发布** 查看进程实际加载了哪个产物的证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用可以共享同级目录的 Omnitron 源码检出。发布构建器会使用固定提交的干净克隆来复现该相对目录布局。应用工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点执行相同的验证：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖无需同级源码检出布局。切勿用允许的链接数量上限来替代此项验证：新增一个框架模块并不会改变布局是否可复现。

在首次作用域注册表迁移期间验证带有补丁的前置锁文件时，`@omnitron-dev/omnitron/source-layout` 还会导出 `previousPrismLayout(lockfile, selector, digest)`（要求提供精确的 `'@omnitron-dev/prism@<semver>'` 选择器以及与锁文件 `patchedDependencies` 和每个 Prism 快照 `patch_hash` 匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 会继续拒绝候选发布版本上的所有本地 `@omnitron-dev/*` 补丁。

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

验证证明记录了探针对指定栈上某个发布版本的测量结果。仅靠构建成功并不能证明已部署的应用能够正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该栈所在的节点上暂存该发布版本自带的探针，并在其部署租约下运行。项目自身提供探针实现，守护进程则负责记录探测结果以及探针来源的溯源信息。

如需改为提交已收集的结果，可执行：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请选用一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查验证证明的时效性。已记录的探针失败结果仍为失败；存储该结果并不会将其转化为通过门禁的状态。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将其凭据保存在密钥库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会先校验收到的发布版本，再使其在本地可用。`--root <dir>` 用于更改本地发布版本根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以为不同机器上的构建器提供服务。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上为构建器配置其本地端点。在其他构建器上，则在守护进程配置中添加到同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建任务和 Console 共用同一套配置。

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

SSH 服务账号仅需具备向所声明的数字回环地址和端口进行本地转发的权限，请将其密钥限制为仅限该目标。保持禁用 Shell 会话、代理转发、PTY 和远程转发。加密私钥可以在 `ssh.passphrase` 中指定密钥库条目。启用路由前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方限制在其所属项目的对象范围内，并且仅向读取方授予拉取已验证发布版本所需的权限。

运行 `omnitron release preflight` 或打开 **发布 → 构建发布版本** 即可查看已配置的目标位置。此项检查仅读取配置。要确认实际交付能力，请发布一个经过检查的发布版本，在另一台主机上拉取它，并比对索引的 SHA-256。关闭 SSH 路由会中止传输；重复该操作则会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，应为每个项目的前缀签发独立的写入方凭据，并为其使用方签发只读凭据。向写入方授予其项目对象的条件 PUT 和 GET 权限，并将管理员身份保留在存储主机上。在分配工作配置文件之前，使用合成发布版本验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 必须失败。在每台参与的主机上拉取后以及传输中断后，均需比对实际的索引摘要和归档字节内容。

仅用于转发的 OpenSSH 账号可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 和 PTY 分配。为每个节点签发单独的密钥，并确保该账号对已授权的公钥文件具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试允许的目标和被拒绝的目标。将 SSH 凭据和 S3 凭据分别保存在各自节点的密钥库中。

请检查 S3 服务器的安全支持状态及其对条件写入的兼容性。在厂商安全公告所述的条件下，2025 年 9 月归档的 MinIO Community 镜像会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，prune 会报告将要移除的内容。通过 RPC（`OmnitronRelease.prune`）和在 Console 的 **发布 → 清理** 中执行删除时，需要提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 会被拒绝），并支持按项目限定范围。应用清理时，会保护最新部署记录以及活动栈选择项（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作进程或使用方证据）所指定的发布版本。如果该历史记录不可用，或所记录的发布版本缺少标识，常规的应用清理将拒绝执行。此项保护机制并不证明当前进程的身份；在删除之前，请显式保留恢复制品并排查带外部署情况。

保留制品只是恢复工作的一部分。旧版应用仍需与当前模式保持兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调和容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间取自已注册的项目名称，转换为全大写并将标点符号替换为下划线。环境变量的值使用该栈实际的容器前缀。因此，名为 `sample` 的项目会获得 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

这一契约使私有应用可以作为集成测试平台，而无需将其身份硬编码进框架中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请避免将其打入浏览器构建包中，并让守护进程将传输凭据保留在其密钥库内。常规的 CLI 和 Console 流水线仍然是运行和跟踪部署的标准接口。

### 验证部署回执 {#deployment-target}

Pipeline 在暂存构建后可能会显示成功完成。要判断它是否同时激活了目标应用，请分别检查保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数可回答三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无重试、无依赖的无条件 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、操作员提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过审阅的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的审阅摘要。参数化运行不符合条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行和单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 以及匹配的 `deployment`。 |

对作用域发现的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略作用域的旧版控制器的无关行。已保存的路由不授予任何权限。有关当前进程状态，请遵循[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建已固定的项目和运行时提交 |
| `omnitron release list` | 列出控制器制品和已记录的部署历史 |
| `omnitron release status <project>` | 查看栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或应用保留清理策略 |

对命令使用 `--help` 可查看其完整选项集。

## 在不破坏正在运行的发布版本的情况下进行准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用由包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。失败的传输、归档校验或目标检查都会将现有应用文件保留在原位。经过检查的发布版本在到达时绝不会安装依赖包。显式的旧版开发包路径具有独立的安装与引擎检查；它不是被拒绝的已检查发布版本的回退路径。

安装回执会记录未更改的应用 SDK 和负载、生产方与使用方身份、确切的执行目标以及物理所有者绑定。即使其 SDK 字节完全相同，也会拒绝复用另一个所有者的回执。准备阶段不会对应用模块求值。已安装的条目必须在引导自省或脚本执行之前通过回执检查；缺失或被修改的回执无法静默地将其转换为开发应用。

对于每个节点，所有选定的制品都必须先成功完成安装和迁移，然后才会发布新的启动定义。如果其中一项准备失败，该节点上将不会激活任何候选项。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更和经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布或注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明正在运行的进程已回滚；请检查应用健康状况和部署结果。

### 超前于当前运行检出进行构建 {#published-source}

假设一个干净的已注册检出需要保持在修订版本 A，而其已发布的分支已准备好使用修订版本 B。对于单次 `xec update stack-auto` 操作，请在单独的私有策略的 `builder` 下放置一个 `publishedSource` 对象。它恰好接收三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用和 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，即派生自 A 的另一个提交。本地远程跟踪引用和远程仓库通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256，末尾不带换行符。该远程仓库必须只有一个拉取 URL 和一个完全相同的推送 URL。 |

签发方会从经过验证的跟踪引用构建一个干净的快照，同时将已注册的检出及其依赖项保留在原位。在派发前对任一修订版本或远程仓库的更改都会阻止此次更新。在丢失响应后的审阅、准备、激活与核对过程中，请保持使用同一策略。后续的分支变更无法说明已派发的操作是否执行过。在做出下一步决策前，请先检查其回执。

此模式不包含 `--watch`。省略 `publishedSource` 则跟随本地分支。对于后端交接，请单独核验任何[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发方构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建之前，预览在固定修订版本下构建将运行的测试门禁：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 可将构建绑定到该精确选择；注意，缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门禁的项目会暴露 `scripts/gates.mjs --only=...`。导入生产方产物的技术栈还可以在 `StackReleaseRequirements` 中强制执行 `release.requiredProducerGates`。
- **签发方构建与离线注册表包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问实时注册表的 Linux x64 签发方构建，可通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }`
  以及原生构建产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置 SDK 接入与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  导出一个干净的 Omnitron 修订版本，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 接入它。
  在将消费方技术栈切换到新的注册表 SDK 发布版本之前，使用
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  准备其回滚快照，然后使用
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  检查生成的准备令牌（`--prepare` 和 `--check` 互斥，且 `--previous` 需要配合 `--registry-artifacts`）。

### 不可变静态资源池 {#immutable-static-asset-pools}

为防止用户在前端部署期间保留已打开的标签页时遇到 `ChunkLoadError`，请将旧的带哈希资源保留在主机位于
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可变资源池中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每次请求都会声明 `(project, stack, app)` 归属方以及完整目录的 SHA-256 清单。发布过程会拒绝字节内容不同的 URL 冲突，记录用于崩溃恢复的持久化待处理清单，并对不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页）。服务端部署脚本可以使用来自
`@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（归属方作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 和
`verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点仍提供流量服务时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次**文件交付期间请求暂存。在已构建且包含经审查应用策略的控制器检出目录中，先在准备阶段停止以检查结果，然后再进行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的同时验证候选目录树。已有的准备记录会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及经审查的源目录树和目标目录树。回退操作也会检查所选代次。

如果该发布修改了一个现有的 OpenResty 模块，两端都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载目录树中仅允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须继续以只读方式挂载在同一个网关容器中。

在保留基础设施的停止期间，接收端会验证挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须在同一个 master 进程下观察到稳定的替换 worker 进程。网关维护隔离在 deploy 和 notice 键上使用 Redis Lua 比较并交换（compare-and-set），且主机升级和应用发布都会在同一个网关代次与探测令牌下验证 `/` 和 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退页）。应用发布调度使用
`OmnitronProject.dispatchReviewedRelease`（绑定一次性控制器尝试计数器，使中断的调度可以安全地恢复一次，要求至少间隔 5 秒的 3 次全新健康观测，并验证 `builder.sdk` 与工作池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果缺少响应或 worker 发生漂移，请保留两个构建、停止记录和接收端日志。在执行其他操作之前先对账协调该操作，切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收端日志，而不会修改线上选择器或正在运行的应用。控制器和接收端 CLI 都可以审查一次仅限静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审查和重试时省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审查会验证原始请求、接收端上两个已安装的应用目录树、线上选择器以及拒绝证据（协议 1 检查归档大小和 SHA-256 匹配的单个未改动被拒上传；协议 2 验证类型化拒绝封印）。重试仅会暂存静态目录树，而不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树技术栈，请参阅
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，对照 Git 提交与实时挂载文件审查并认证单个本地 `lua/*.lua` 变更。在没有活跃基础设施监控器的已禁用本地技术栈冷启动后，首先使用
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审查保留的容器（这会标记 `coldGateway: true` 并需要显式传入 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会保持应用处于停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动、SDK 更新、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供归属方与固定的源清单。回执会报告新增和复用的文件。这可以让旧的带哈希代码块（chunk）在切换期间继续供浏览器访问。

该部署协议使用以已注册服务账号身份运行的隐藏接收端命令，配合私有 `0600` 归档文件描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）以及发布前的描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用目录树和归属方证据，`omnitron fleet probe-static` 检查服务账号和私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经审查的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容的同 SDK 回退发布（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据归属方（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控守护进程升级之前，Omnitron 会将当前提供服务的清单与新守护进程从磁盘加载的配置进行比对。如果缺少应用或存在过时的发布路径，预检将在停止守护进程之前失败。派生（fork）守护进程的实际 Node 可执行文件会被捕获并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，各应用特定的健康检查必须通过。

未安装运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。升级运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
