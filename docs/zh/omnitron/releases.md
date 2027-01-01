---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目提交和运行时提交进行构建，验证制品，在栈上完成证明，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建制品与部署制品解耦。每次发布都会记录用于构建其应用的**项目提交（project commit）**和 **Omnitron 提交（Omnitron commit）**。构建过程在干净的克隆副本中运行，并保存其门禁检查结果、制品及清单文件。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器配置独立的读取器。在创建发布前，请先验证所固定的版本均可用。

在 pnpm catalog 以及由此生成的注册表锁文件中提交精确的平台版本。在存在本地框架检出的情况下，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm 钩子。请提交该钩子及更新后的锁文件。在切换已安装依赖之前，先停止工作区树中的应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在工作区各个导入方中的物理路径解析。`.omnitron/dev-sdk` 下的私有配置文件会为常规安装、测试命令及 IDE 提供本地覆盖配置和 pnpm 锁信息。在编辑平台代码期间请保持该命令处于运行状态。它会监听源码变更、等待构建成功，然后刷新具名本地栈中启用了监听策略且受影响的在线应用。Vite 前端可以通过其常规 HMR 路径提供所选包的已构建模块。省略 `--stack` 可由你自行控制应用重载；使用 `--no-watch` 可单独安装该配置文件；使用 `omnitron sdk dev --stack dev` 可恢复运行。已保存的包选择会持久保留，但监听器是一个前台进程：当该命令退出时，监听也会随之停止。

更改所选包时，系统会先将当前的依赖安装内容与构建输出保留在 `OMNITRON_DEV_CACHE` 中。该恢复副本独立于应用数据库备份：它允许 `sdk recover` 在不重新构建或不重新解析依赖的情况下，精确还原之前的 SDK 字节内容。请将该缓存放在具备足够空间的开发卷上，以容纳报告的保留字节数。当所选包已处于激活状态时，显式的一次性重新构建或经审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时给出已完成阶段的耗时以及总耗时。清点（Inventory）阶段负责统计所选文件；保留（Retention）阶段负责复制这些文件并校验副本；验证（Verification）阶段负责重新校验原始文件并保存恢复证明。报告的 MiB 计数涵盖依赖项与生成的输出文件。

文件读取、输入检查、回执哈希计算、归档校验以及独立复制均以受控并发方式执行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程进行哈希计算，并在已安装框架归档校验期间共享文件描述符预算）。在 `retain` 阶段，进度行最多每 2 秒报告一次已完成的常规文件数、符号链接数和逻辑 MiB 数，并在 `verify` 阶段报告一次（统计范围为逻辑字节数，包含已丢弃的缓存候选项和克隆文件，而非物理磁盘占用）。恢复证明按确定性顺序记录文件内容、权限模式和符号链接。如果复制失败，所有活跃写入操作会先完成，随后再删除私有暂存目录。若存在外部修改或无法确认归属的中断写入，恢复流程将拒绝执行。请在恢复前停止源码使用方；超时并不能证明旧写入进程已经停止。

对于有意停止的工作区树栈，请先确认其上次停止时保留了基础设施。针对该停止状态获取一次新的启动审查，然后将审查摘要传给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该停止状态发起一次启动请求。首批确认的应用代次将建立对应的 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会被单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源以及已验证的导入数量。
添加 `--explain` 可执行离线诊断，无需联系执行所有者（`admission: "not-checked"`）即可比对本地注册表元数据、检出修订版本/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（将较旧的 macOS 回执识别为 `device-changed-without-uuid` —— 新版 macOS 回执会绑定 APFS 卷 UUID + inode，从而使重新挂载后仍可验证，且 `verifyPreparedRegistryInputs` 支持从较旧的设备号回执迁移）。
添加 `--stack dev` 可对照所有者当前的代次检查现有回执，包括通过经审查的本地运行时准备期间记录的只读 `registrySdk` 基线所验证的已接受 `local-sync` 运行时更新链（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，且绝不会修改安装回执或授权 SDK 选择/恢复）。
若要在不触及其他栈的情况下，针对未变更的已接受注册表 SDK 确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），请运行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 和 SDK 转换中的使用方仓库修订版本接受与 `--show-object-format=storage` 相匹配的完整小写 Git 对象 ID，格式为 **SHA-1（40 位十六进制）**或 **SHA-256（64 位十六进制）** —— 短哈希和标签均会被拒绝，转换或静态审查中的两个检出副本必须使用相同的使用方对象格式，而框架/运行时修订版本（`--omni-commit`、`--reader-commit`、`framework`）仍保持为 40 个字符的 SHA-1。
在执行 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的同级本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**作用域注册表转换（使用 `--prepare` 或 `--prepared --start-stopped` 运行 `omnitron sdk registry --previous-registry-artifacts --stack <name>`，且此前不存在 SDK 启动回执）中，规划器在对最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）执行严格的纯 LF 文本精确替换内存验证后，可保留一个位于 `patches/<name>.patch` 下、已精确提交的 `@omnitron-dev/prism@<semver>` 补丁（常规 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；经过验证的补丁会显示在 `plan.before.rollbackPatch` 下（包含在审查摘要中），而候选发布版本必须切换到不同的 `@omnitron-dev/prism` 版本和框架提交，且**不得**包含任何 `@omnitron-dev/*` 补丁。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md)。
在停止使用开发 SDK 的应用后，请根据项目锁文件中的分发方式选择对应的命令。

| 项目分发方式 | 从开发模式切回 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本与 SHA-512 哈希值与冻结的注册表锁文件一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装包文件及传递框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本以及用于复现的源码仓库。构建器会在安装项目之前校验归档包。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建制品 {#rebuilding-an-artifact}

定向构建解析的栈名称与守护进程一致。它会从干净检出副本中的已注册目录读取 `omnitron.stacks.json`，然后应用生态配置文件中的声明（发生名称冲突时以生态配置文件优先）。制品选择、数据库迁移程序和网关静态资源均使用该解析后的映射表。无效的栈文件会导致构建中止。

请注册包含生态配置文件的目录。构建器会在所选提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，构建器会向上查找到仓库根目录为止最近的已提交 `pnpm-lock.yaml`。该锁文件所在的目录负责依赖安装、工作区构建以及门禁检查。嵌套配置可以共享 monorepo 锁文件。清单文件会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，该检查会在写入归档包之前失败。

请使用已签入的锁文件及其固定的包管理器，基于干净的项目提交和框架提交进行构建。干净框架包中的构建时间戳即为其提交时间；而发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出包可通过以整 Unix 秒数表示的 `SOURCE_DATE_EPOCH` 来提供构建时间戳。CI 会比对两个独立编译并打包的归档包的 SHA-256 哈希值，并验证更改文件内容或可执行权限会使哈希值发生变化。

归档哈希值相等仅能表明所交付的字节内容一致，其本身并不能标识正在运行的进程，也无法证明针对 macOS 构建的原生依赖能够在 Linux 上运行。在检查栈状态时，请使用启动回执和目标环境的运行时信息。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、制品检查和清理操作均共用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。在控制器和 CLI 的环境变量中同时设置该变量，即可将源码检出、已安装的构建依赖、日志和制品存放在专用磁盘上。

请先在已挂载的构建磁盘上创建目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已预先存在。磁盘不可用时操作将直接失败；Omnitron 不会创建替代挂载路径，也不会回退到系统磁盘。临时构建输出会使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会分配到该私有目录；在正常完成、失败或取消时，系统会将其删除。如果构建进程异常终止，可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储路径选择由宿主机决定，单次构建的环境变量覆盖无法更改这些路径。更改目录不会自动迁移现有的发布目录：请妥善保留其中的制品和注册信息，并与正在进行的构建和部署协调任何迁移操作。正在运行的控制器必须通过其常规且经审查的激活流程来接收相同的设置。

### 验证独立工作副本 {#qualify-a-separate-working-copy}

在每个检出副本中，使用项目指定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。如果使用符号链接指向另一个检出副本的整个 `node_modules`，也会一并复用那个检出副本的工作区状态和链接；仅凭 lockfile 一致并不能使其成为当前检出副本的安装结果。请改为共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出副本上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需包时，安装时请使用 `--offline`。缺少任何包都视为前置条件失败。请保持 lockfile、归档完整性检查以及允许的构建脚本配置完好。直接运行底层测试二进制文件有助于诊断故障，但不能证明常规包管理器入口已通过检查。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行时实际存在的文件。要制作发布版本，请先提交目标源码并使用现有构建器。构建器会创建全新克隆，从冻结的 lockfile 安装依赖，并记录声明的门禁与产物。对于随仓库提供的框架归档，请提供其完整源码修订版本以及包含该修订版本的本地仓库；构建器会重现并验证其字节内容。重现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`，包括所有辅助生成或声明步骤，而不会用部分任务列表加以替代。在运行应用安装或门禁之前，构建结果必须与每个已提交归档的 SHA-512 一致。本地 Git 仓库也是受支持的源，无需提前推送。

当前 SDK 包的构建会从工作区 lockfile 中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含所固定 Node.js 发行版自带的 npm CLI。在验证完整发布版本之前，请使用相同的镜像、相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执会标识所生成的产物。

隔离的控制器目录可以将验证注册记录和输出与正在运行的控制器的注册表分离开。为本次尝试创建一个新目录，保持其守护进程处于停止状态，并对以下两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

请注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（在固定提交中必须是一个常规 Git blob 对象）来声明门禁，但切勿同时使用两者。可选的 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射到整分钟的超时期限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装之后以及**每个**门禁脚本运行之前，对照固定 Git 提交核验 `package.json` 中的门禁名称、超时设置、`omnitronEsbuildRecovery` Git 输入和脚本正文——以及 `scripts/gates.mjs` 的存在性与类型——从而防止生命周期钩子在检出后篡改门禁策略。如果两者均未提供，清单将记录为 `not-run`；仅有产物并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过检查的发布版本会保留从冻结的 lockfile 安装的生产依赖图。构建复用会对生效的 pnpm override 规则、规则顺序以及本地 override 归档内容计算哈希。因此，带版本限定的文件、别名、限定父级的选择器以及依赖移除都会参与同一个构建标识的计算，而无需转换为其他包管理器的规则。更改同一路径下的归档字节会使复用失效；而在另一个临时路径下的相同检出副本则不会。本地 override 归档必须位于所选工作区内部，并保留其经过验证的字节内容。

可由 npm 安装的源码包属于另一种输出形式，其支持的 override 形式更为有限。特别是，pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套 override 还会影响更深层的后代依赖。Omnitron 会直接拒绝不支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样要求使用经检查的发布路径：

```bash
omnitron release build <project>
```

该命令会为所选目标打包经过验证的已安装依赖图，并不会放宽源码、lockfile、归档或运行时准入检查。请参阅原生的 [pnpm override 语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm bundle override 语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 和导出的清单中。请使用 Git 凭据助手或 SSH agent 进行身份认证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍然受支持。

现有的不安全或格式错误的清单会被报告为**无效清单（invalid manifest）**，并附带安全的拒绝原因，而不会被显示为未完成的构建。目录（catalog）会扣留其原始元数据，包括嵌入的生产者清单。准入检查会验证相同的标识信息，而不会更改其固定字节。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新的发布版本；直接编辑所选清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的**发布（Releases）→ 构建（Build）**提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间标识该任务。关闭客户端后，作业仍会继续在控制器的监管下运行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可以查看已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容只有一个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业 ID；可以使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单 CPU 构建器上则为一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘和测试服务容量。后续项目会按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都有各自独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的**发布（Releases）**视图中。全局工作区会展示跨项目的活跃作业。操作员可以取消单个作业，查看者可以查看其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称但省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断并可供检查。如需重试，请重新发起一次新的提交。

#### 部署经验证的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台的 `release build` 入口支持在没有运行中控制器的隔离 CI 构建器上执行。配置好的共享 S3 兼容发布存储用于在构建器和控制器之间传递经验证的发布版本。索引会在所有字节传输完成后再发布。当前的写入器会按 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交格式 2 索引。即使并发发布者在同一 ID 下发布不同的构建，也无法覆盖已胜出的载荷。同一构建的并发测量结果会与当前索引合并。读取器在安装发布版本之前会验证每个载荷和清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取器也兼容格式 1。未修改的旧索引会保持格式 1；更新其内容或执行修复操作则会发布经过验证的格式 2 快照。已安装的应用继续使用其本地选定版本。S3 服务端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**发布（Releases）→ 构建发布版本（Build a release）**会提供**将已验证构建发布到共享存储（Publish verified build to shared store）**选项。两个客户端提交的是同一个作业。在所有门禁通过且请求的产物构建完成后，发布流程随即开始。最终回执会包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，并从已配置的机器通过 `release push` 发布其经过检查的目录。

**发布（Releases）→ 部署（Deploy）**以及栈的发布对话框均支持选择目录中的发布版本或直接输入精确的发布 ID。初始检查为只读操作。**获取并验证（Fetch and verify）**会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档文件。不同栈上的操作员如果请求同一个缺失的发布版本，会共享该次下载。未完成的本地目录会保留原样以便排查。显式执行 `stack start --release` 时可自行从已配置的存储中拉取发布版本。自动恢复则使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会实时显示所选项目、栈和发布版本的节点及应用观测状态变化。当执行仍在进行时，对话框可以打开该栈视图。传输完成或进度信息流不可用并不意味着启动已经完成。部署完成后，请检查启动回执和应用就绪状态。回滚会通过相同的准入检查和启动操作使用上一个经验证的发布版本。当迁移更改了持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位和部署租约保护不同的资源。在不重叠的节点上，各项目可独立部署。不可变部署在共享节点上最多会等待五分钟，以待已识别的写入者释放租约。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有该租约的栈。在等待期间，其他已获取的节点租约会被释放。争用解除后、执行首次变更之前，会重新进行一次准入检查。未解决的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须可达。

控制面设计文档描述了共享宿主机上的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不含 `migrations` 的注册表。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库归属关系和栈覆盖配置。指定 `--for <stack>` 时，它会记录该栈的声明；未选定栈时，它会合并已配置的各个栈并拒绝存在冲突的绑定。它在不执行应用或迁移代码的情况下验证物理文件和已提交的源码字节。

程序溯源并不能证明数据库中运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；它的指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留构建方的记录。较旧产物中缺少记录表示 **未知（unknown）**，且空的迁移文件映射并不证明不存在迁移程序。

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

请独立于被检查的存储，从经审阅的发布选择中获取 `trustedManifestSha256`。返回结果包括消费端产物、其原始构建方与目标平台、经验证的闭包，以及每个请求文件的大小和 SHA-256。默认存储路径可通过 `releasesRoot` 覆盖。

检查过程会复用发布加载、有界解压和完整闭包验证逻辑。它接受与执行检查的机器不同的目标平台，并且绝不会导入应用代码、启动执行所有者（owner）或记录安装状态。请求的文件必须是物理常规成员。哈希计算以流式方式执行；启用 `includeContents` 时，单个文件最多读取 4 MiB，单次请求总计最多 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有的全树验证器资源限制仍然适用。

这证明了归档相对于受信任清单的完整性，但并不代表具备部署权限、已通过发布门禁、应用行为正确或迁移安全。缺少已记录的编译启动入口、闭包或目标平台信息的旧版归档将被拒绝。共享加载器会验证所选发布中的所有归档，因此如果同级产物缺失或损坏，检查同样会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其编译后代码、生产依赖、已安装的可选包以及解析后的对等依赖（peer dependencies）。构建时请使用目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **发布（Releases）→ 构建环境（Built with）** 会显示该目标平台；较旧的清单会显示 *未记录目标（Target not recorded）*。JSON 输出中还包含 Node 可执行文件的摘要。

应用自身拥有完整的 SDK 和引导适配器。本地安装和远程安装都会保留相同的归档依赖图：包字节、对等依赖、可选依赖和模块标识均保持构建准入时的状态。独立更新的执行所有者负责提供进程监管以及精确的 Node 可执行文件，而不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与执行所有者提交是相互独立的标识，两者可以不同。

两条路径均使用相同的有界归档解压和闭包验证。在执行前，它们会验证归档摘要与大小、已编译的启动入口、私有包依赖图、完整载荷、目标平台以及允许的 Node 选项。受检交付以离线方式运行，不安装依赖也不重新绑定依赖图。一旦发生不匹配，操作将被拒绝并给出原因；请针对所需目标重新构建，或修复声明的输入，而不要直接修改已安装的归档。

远程准入和受检交付使用同一套经过身份认证的原生执行所有者探针。它会验证已注册的监管器、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探针使用执行所有者实际的 Node 可执行文件来测量目标环境，独立于控制器和 SSH 登录 Shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个产物的构建环境进行比对。匹配的框架提交不能替代这项证据；不同的框架提交是允许的。

接收端后端从其经过鉴证的运行时提供解压器；执行所有者提供执行绑定。在交付、注册和启动前，都会检查执行所有者 ID、PID 和控制器纪元（epoch）。未知协议、耦合守护进程或已变更的授权都会拒绝该操作。这些检查保留了现有的角色与接收方隔离（recipient-fencing）要求；它们并非跨节点的分布式事务。较旧的执行所有者可以运行应用自身兼容的 SDK，而无需声明较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载项无法通过鉴证。启动后，执行所有者会验证应用入口点、运行时和已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际正在运行的发布版本区分开来。

### 在应答丢失后研判远程启动状态 {#remote-start-evidence}

连接中断会留下两个相互独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行的是哪个发布版本？在重新执行启动之前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 应答丢失后，控制器可以读取接收方作用域内的诊断信息。它能够区分结果待定、超时、守护进程连接丢失以及配置已变更等情况。部分启动状态中可能包含已在线的应用数量。原始 CLI 输出会保留在接收节点上。

当唯一尚未完成的检查是首次 Docker 健康探测时，资源配置（provisioning）最多可等待两分钟。在安装应用之前，它会检查相同的容器标识以及完整的配置结果。

### 固定本地栈版本 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者工作区检出目录分开维护。其选定的发布版本决定了后续启动时使用的归档和清单。已注册项目的配置仍负责提供工作目录、环境、数据位置和基础设施。从未选定过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标均会参与检查：仅更改链接本身无法静默切换到当前字节内容相同的另一份配置。每一个被使用的链接（包括目录路径中的链接）都必须受 Git 跟踪；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、从仓库外部导入的代码，以及位于没有自身已验证绑定的 Git 子模块内的源码，均会被拒绝准入。

输入清单错误会中止准备工作，而不会静默缩减受检文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行比对验证。这一例外不会使被忽略的导入代码或被使用符号链接所指向的被忽略目标获得准入资格。源码回执并不对受信任配置代码可能读取的每一个外部文件或服务进行鉴证。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个打包入口以及完整的生产依赖图。引导应用（Bootstrap apps）必须自行解析其兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会验证归档并将其暂存到私有目录中，且可在栈正常提供流量服务期间运行。一次成功的准备可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示文件已就绪，但当前活跃的应用仍在使用旧代码。对于独立管理的本地栈，`declarations: "refresh-required"` 表示控制器在审查保留策略前需要来自该特定候选版本的声明。管理员可在当前部署继续提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`，并排查任何单应用采集失败的情况。再次检查准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审查实际资源。仍需停机处理的部署位置依然会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选择，并商定应用维护窗口。若需保持数据库及其他栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 执行同一模式。这会停止应用、禁用自动恢复，并保留基础设施归属权与所选发布版本。请先确认每一份停止回执再继续操作。仅当经审阅的计划包含容器移除时才省略 `--keep-infrastructure`。请保留上一个发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定源的健康检查。后续的普通启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，执行所有者会保持应用处于隔离（fenced）状态。如果在切换过程中执行所有者丢失了确认消息，请先检查栈状态，然后再发出显式启动命令以完成操作。发布内容发生变更或缺失将会阻止启动。

在测试控制器崩溃恢复之前，请检查新一代实例的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的证书失效。若在下一份证书生成前发生崩溃，常驻执行所有者将继续为其应用提供服务，而监管器则会等待协调恢复。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，然后使用上一个发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入及到达的事件需要单独的兼容性与恢复方案；代码回滚无法恢复这些数据。

固定本地栈版本要求在 macOS 或 Linux 上已连接独立的执行所有者，且构建时已记录 Node 可执行文件摘要。由另一个控制器管理的分配资源会从该控制器获取其发布版本。为可变工作树静态目录提供服务的本地网关无法使用此发布选择机制。依赖于归档外部脚本或符号链接的应用，必须先将该依赖打包后才能被固定版本。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布版准备、经审核的停止以及显式启动流程。未固定版本的开发栈会对其已注册配置使用相同的所有者契约。所有者必须声明支持 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册项将被停用退役。旧版所有者会在选定发布版变更之前报告所需的所有者升级要求。

1. 保留先前的配置、发布版及数据恢复方案。准备新的配置与发布版，包括任何导入应用的完整生产方归档包。仅靠共享 Worker 的脚本哈希并不能锁定其导入的 SDK。
2. 审核并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版。所有者会校验确切的已停止代际，销毁过时的源码监听，更新保留的定义，并注销目标图之外的注册项。随后它会准入按正常依赖顺序进行的启动。日志、产物和基础设施均会保留。
4. 验证每个应用观测到的发布版与健康状态。在控制器中断后，检查所有者的实际状态并显式重试已选定的启动操作。冷恢复会读取同一个 SQLite 选择记录。引导启动与自动恢复绝不会自行移除保留的应用。

若需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版。先前退役的注册项会从那些原始封装产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻塞该转换过程；系统不会将其视为成功移除。

对于在声明支持 `stoppedStackReconciliation` 的接收方上执行的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 支持 `--infrastructure preserve --add-application <name>`（用于单个无启动依赖或迁移的独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`），以实现干净回退。

这样，独立的开发栈便可以提供 HMR，而共享服务栈则保留其封装的生产方图。拆分现有的混合栈仍需要对属于该旧栈的所有应用执行一次经审核的停止操作。这并不提供持久化的公共单应用停止或源码选择能力，也无法在未审核所受影响共享服务的情况下使整栈切换变得安全。

### 开发模式与选定发布版 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定发布版。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true` 并不意味着正在运行的代码来自该检出目录。请检查每个应用观测到的发布版标识与入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录也无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用的后续启动方式，并且需要对整个栈执行一次经审核的停止操作。`project reread` 会保留已选定的发布版。目前尚无在工作树代码与发布版代码之间进行持久化单应用切换的机制。切勿私自替换已安装的载荷或重新定义所有者入口来模拟这种切换：这样做会绕过选择机制，并且可能在恢复时丢失。

可靠的单应用切换需要在启动、重读与诊断中保持一致的持久化源码选择，并配合仅限于所选应用范围的所有者切换。它必须保留其他进程标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能将包含共享科研或生产服务的栈切换至开发模式来作为前端修复手段。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以固定引用来自独立构建的生产方发布版中的某个应用。该生产方发布版必须已存在于控制器发布版存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费方配置中：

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

通过常规的 `omnitron release build` 命令构建消费方。它会检查生产方门控、归档包大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧归档包无法导入。消费方别名仅更改该应用在其栈中的名称，不会重新构建归档包或替换生产方的 SDK。消费方携带确切的生产方清单字节及其归档包，因此即便后续从存储中移除了独立的生产方发布版，消费方依然保持自包含。嵌套导入会保留每一级生产方引用及其独立的门控结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产方仓库与提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出会显示相同的单应用来源信息。消费方的顶层源码字段仍描述其自身的构建。这些是已记录的构建输入；当前的启动观测结果仍位于 **Deployment state** 中。

导入的应用目前使用经验证的**本地**发布版安装方式。请按照上述步骤准备并选择消费方发布版。生产方的 Node 可执行文件、ABI 和平台必须与本地执行所有者匹配，且其自身的适配器与依赖项必须保留在归档包内。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但绝不能重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产方引导逻辑的情况下校验代码。前置条件和拓扑细节在通过正常应用生命周期获取其声明之前处于未知状态；未解析的导入会被显式报告。替换选定发布版时，迁移检查会比对实际的生产方包及其现有的迁移文件。缺失先前的溯源信息或修改已应用的迁移都会阻塞更新。

导入应用的远程部署会在置备或注册项变更之前被拒绝。远程部署需要生产方捕获的部署声明以及兼容的远程所有者；本地导入并不授予这些能力。旧版本地所有者可能会运行经过校验的包而不报告启动回执。选定发布版和已检查的文件仍是有效证据，但两者均不会被呈现为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布版产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用应用产物中所包含的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布版构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费方发布版无需正在运行的栈或现有的消费方安装。

在启动栈之前，请准备并选择消费方发布版。Omnitron 会校验已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会指明仍在等待选择的应用、服务和目标路径。拓扑视图可以在产物安装前显示已声明的服务。

### 读取正在执行应用的来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公共的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与批准其启动的字节关联起来。正常的 Omnitron 引导程序会在急切提供者（eager providers）初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会使 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个明确的状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译入口、已安装载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执相匹配。 | 随新输出一起记录生产方和消费方标识。 |
| `unavailable` | 开发环境或旧版安装没有兼容的来源契约。 | 报告来源未知或拒绝需要该来源的操作。 |

格式错误的元数据、被更改的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用（`unavailable`）上下文。经过验证的引导子进程必须从同一个经过检查的安装目录加载编译后的模块。工作树开发模式保留其常规加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产方的发布版、清单、归档包、项目提交和 SDK 提交。消费方则单独记录选定发布版和应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的所有者验证消费方绑定时，CLI 和 Console 会将其应用归类到该选定发布版下，并在展开的证据中保留每个原始生产方。因此，同一个消费方发布版中的不同生产方不会被误判为冲突部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍受上述部署限制的约束。

`ownerAttestation` 明确为 `null`：启动载荷校验既不是进程所有者的启动回执，也不是对运行中内存的持续校验。旧版所有者可以执行应用，但其启动标识将保持未报告状态。应用 SDK 无法添加所有者不支持的能力。

对于独立编译的脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会校验实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析仅验证这六个标识字段；它既不准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前使用该上下文提交一个摄取会话，并在整个下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时去重新标记历史行或其他生产方的消息。请将缺失的历史证据保持为显式状态。

### 打包项目特定的发布版 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生产物时，请使用无头入口点 `@omnitron-dev/omnitron/release-archive`。先将经过批准的文件填充到全新的暂存目录中，然后在添加清单之前生成哈希。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，独占创建机制会保护已存在的发布版。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定了控制器获取框架的方式。

- **包注册表。** 在工作区导入器中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照锁文件的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。此时无需同级 Omnitron 检出目录。归档包必须包含完整的 `gitHead`；缺少该依据的旧版包无法确认其框架提交。注册表凭据属于包管理器配置，而非发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tar 包。请通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档包进行比对，检查其锁文件 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管服务商或分支名称。使用方项目自行编写的清单本身无法证明包的来源。
- **链接检出。** 进行框架开发时，可将工作区链接指向单个 Omnitron 检出目录。控制器会从其纯净克隆中构建这些链接包。混合使用链接的框架包与注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留的清单仅表示打包已完成，并不意味着发布通过了检查。CLI 和 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录的检查均通过且没有产物失败时，`release build` 才会以 **0** 退出；存在检查或产物失败时返回 **1**；当检查缺失或未完成（包括 `--skip-gates`、超时以及被终止的检查）时返回 **2**。失败的优先级高于未完成的检查。进程信号和更早阶段的构建异常则保留其常规非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物原因，并保留其发布 ID、清单、日志及各项单独结果以供排查诊断。构建检查通过并不直接授予部署权限：选择该发布时，仍会执行目标、源码、运行时、角色及生命周期准入检查。

### 选择 SDK 源码 {#choose-an-sdk-source}

仓库位置与信任机制是彼此独立的关注点。Omnitron 使用 Git 而非托管服务商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库和本地仓库都遵循同一套契约。官方包的仓库地址仅是其元数据提供的默认值，并非平台强制要求。

可在工作区 `package.json` 中将项目默认值保存在其现有发布门禁旁：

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

`repository` 用于指定实际的 SDK 源码。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不意味着默认使用 `main`。配置会从所选的项目提交中读取。源码选择遵循固定顺序：首先是构建覆盖配置，其次是已提交的 `omnitron.framework`，最后是锁定的框架包的仓库元数据。缺少仓库元数据的旧版包将使用构建器包所声明的仓库。除非显式选择了其他源码，否则链接开发模式会使用其链接的检出目录。无效的显式配置会直接失败，而不会静默改选其他源码。

有意识的单次构建覆盖配置会替换上述选择：

通过 Console 或 RPC 选择另一个 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备当前的管理员会话并记录持久化审计意图。针对 Git、包管理器或解释器的源码脚本和环境设置可能会以控制器所在操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空环境对象不构成覆盖。运维人员仍可使用已提交的源码设置和现有的控制器环境来构建已注册项目。本地 CLI 则以调用方操作系统用户的现有权限运行，但环境变量校验依然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成组件和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验同一请求。它会返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据信息；该函数不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下提供了相同选项。常规构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用以及精确提交。覆盖配置会随构建请求一并记录，生成的清单则会保留解析后的仓库、精确提交以及任何必需的引用。若当前没有管理员权限，或旧版控制器未报告支持该功能，Console 会禁用覆盖选项；此类控制器将保留其先前的源码选择行为。
凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

注册表下载使用 pnpm 自身的配置、认证机制和 HTTP 客户端。所选的纯净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置则提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 和代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 匹配，其内容才能用于确认包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象重定向环境变量。源码校验会拒绝这些覆盖设置，因为它们可能改变实际接受检查的仓库。发布执行器会继承环境中的现有键值。如果内部注册表请求需要移除某个键，该请求会在启动工作进程前被拒绝；部分环境变量不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录会提供其所选提交；克隆这些本地输入时无需能够连通项目托管服务。当 SDK 提交仅存在于构建机上时，可显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建纯净克隆、执行冻结安装与声明的门禁，并校验归档包内容。这一过程需要预先准备好的依赖项或可访问的注册表；选择本地 Git 并不会让缺失的包变得可用。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即便尚未发布到远程，也可以作为有效的构建输入。网络故障或无法获取祖先提交属于**未验证**状态，不能作为提交未发布的证据。仅凭缓存的远程跟踪分支也无法证明其已发布。部署时是否需要已确认的远程发布状态，由堆栈的 `release.requireOnRemote` 策略决定。当该项省略或为 `false` 时，远程发布不是前置条件；但发布仍必须满足其他所有要求。显式设置为 `true` 时将严格执行，对导入的生成方同样适用。源码覆盖配置不会跳过门禁、校验和检查或该策略。这些状态从不表示应用正在何处运行。离线使用时，还要求所选源码、依赖项和声明的门禁均已在该环境中就绪。

在 Console 中，**Releases → Built with** 以及 CLI 命令 `omnitron release show` 会标明框架源码和包数量。在 CLI 中使用 `--json` 可查看记录的 npm 版本和完整性摘要。在远程堆栈上，注册表发布需要经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 仍保持为生成方所标识的精确打包依赖图，无需与所有者的 SDK 提交一致。仅升级后端可能会使旧版所有者继续管理这些应用。

发布准入通过与安装过程相同的已注册 SSH 凭据、主机验证和私有 Netron 端点来获取原生凭证。它不会从公共守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则会在本地主机上验证其常驻所有者和原生可执行文件。所有者或控制器授权发生变更会使该证明失效。在执行任何迁移或应用重启之前，若所有者不可用、目标环境不完整或守护进程处于耦合状态，准入都会直接拒绝。请修复指出的问题并重新执行发布检查；仅更改构建标记无法建立兼容性。

固定 `--project-commit` 可复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表包，它用于校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含适用于该堆栈网关环境的静态资源包。部署会保留正在运行和已停止的网关所挂载的构建目录，包括直接挂载构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向另一个构建：原有挂载仍受保护，不会被保留清理策略清除。当发布更新的构建时，已打开的浏览器标签页仍可继续访问其带有内容哈希的资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它无法生成适用于要求执行这些门禁的堆栈的已验证发布。

要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当这两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个门禁都会按顺序通过 `pnpm run` 执行，并受各自的超时时限约束（`1..1440` 整分钟；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 都会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时设置都会导致预览和构建同时失败，且构建器会在每个门禁执行前重新验证由 Git 固定的门禁策略和脚本正文。任何失败或被中断的脚本都会使其后的所有门禁标记为 `not-run`。每个工作区只能使用一种门禁定义。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请查阅门禁结果和产物列表。清单描述了构建的内容；守护进程的审计跟踪则记录了堆栈实际采用的发布版本。

## 理解已构建内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈。发布版本（release）是可部署到多个栈的已存储构建产物；构建或下载发布版本并不会启动任何应用。请将这些观测维度区分开来：

| 证据 | 确立的事实 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁和打包产物 |
| 当前栈清单 | 观测到的进程状态、应用数量和节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个栈、什么时间测量了什么 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询声明的源仓库（origin） |

在 Console 中选择项目并打开**发布（Releases）**。**部署状态（Deployment state）**会列出其各个栈、部署位置、运行中/已配置的应用数量以及最近一次记录的部署。同样的视图也会出现在发布版本详情和栈详情页面中。栈链接与发布版本链接将这些视图关联在一起。产物列表统计的是所选项目筛选范围内控制器上的存储情况，它并非活跃部署的数量。**主机高负载（High host load）**记录的是检查完成时构建主机五分钟平均负载高于其 CPU 核心数的情况；门禁结果仍保持独立。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中只有远端栈正在运行。`test` 旁边的历史发布版本并不能证明在后续更新之后，这些进程仍在使用该构建。更新后的进程属主（owner）会上报已验证的启动回执：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 和验证时间会随每次进程观测一同传递。仅当每个被观测到的运行中应用都具备完整且一致的启动证据时，Console 才会显示**启动发布已验证（Launch release verified）**。缺失的对等节点、旧版属主、相互冲突的清单以及混合发布版本都会明确呈现。回执仅标识在启动时准入的产物，而不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求状态仍为未知，而不是已停止或空。启动回执信任节点本身、其进程属主和本地文件系统；它们并非用于防范已遭攻陷的主机或具有相同操作系统用户权限的另一进程的签名远程证明。

属主还会独立于回执的 `launchId`，上报应用当前的 `generation`。当属主提供了 generation 时，共享读取器要求这些信息相互匹配。这涵盖了线程工作器、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不意味着此类应用已停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生新进程前重新执行原始可执行文件与加载器环境验证。当成员关系稳定后，属主会再次检查已安装的发布版本，并仅确认在此次检查全过程中观测到的精确且存活的监控子进程与池工作器。文件变更、准入失败、工作器缺失或并发停止都会将原因明确保持为**未上报（unreported）**。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍然是相互独立的观测项。

过时或格式错误的 generation 无法通过正数 PID 来补救。不带 generation 的旧版属主会保留基于 PID 的读取方式；没有主 PID 的应用在更新后的属主能够观测到其启动之前，会保持为**未上报（unreported）**。仅靠后端更新无法凭空补充这一缺失的证据。对于分布式栈，每个物理副本都带有各自的 generation 和回执；聚合行绝不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测信息足以解析报告；`2` 表示证据不完整，包括当前发布版本未上报或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出将 `inventory`、`history` 与每个栈的 `runningRelease` 分开呈现。旧版 `list` 和 `show` 的 JSON 为保持兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动证据缺失或安装内容可能发生变化时，可在栈的“部署状态”行中使用**检查已安装文件（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者开放的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取操作绑定到属主对进程、启动时间和入口点的最新观测上，然后对保留的归档文件和当前引导文件（bootstrap）计算哈希。控制器会将归档的 SHA-256 **和字节数**与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装内容的修改区分开来。引导文件发生变更或上报的框架构建不一致时，状态为**已修改（modified）**。复用的产物可能会匹配多个发布版本：所有候选项都会保持可见并标记为存在歧义。引导文件匹配仅属于部分安装检查；其他文件和已加载的内存尚未得到验证。磁盘观测绝不会创建启动回执。缺失的归档文件、不受支持的节点后端、不可用的构建时间戳、目录错误以及检查期间发生的变更都会明确呈现，而不会变成误匹配。JSON 会在不改变 `runningRelease` 的情况下增加一个独立的 `installed` 集合；存在修改、歧义或检查不完整时同样会以退出码 `2` 退出。

检查规模设有上限：每个节点执行一次扫描，最多处理 32 个应用句柄、每次安装最多 8 个归档文件、每个归档文件上限 512 MiB，且每个节点的归档输入总计上限 2 GiB。归档子进程有 10 秒的超时限制和受限输出；节点的磁盘工作有 45 秒的超时限制。一个栈最多检查 16 个节点（并发请求数为 4），并会报告因时间预算而被排除的任何节点。更大规模的安装或缺失源码的情况需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的**历史记录：test（History: test）**标签表示一次已记录的部署。**Git：已记录发布（Git: publication recorded）**表示清单记录了正面的源码发布结果。**Git：未发布源码（Git: unpublished source）**表示清单记录了负面结果，包括显式使用本地源码的情况。**Git：未验证（Git: unverified）**表示构建器无法确认发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、产物存储的上传状态或 Git 服务器的当前可用性。

新构建会查询所声明源仓库（origin）当前的分支和标签。仅凭缓存的远端引用无法确立发布状态。较旧的清单会保留其构建器当时作出的较弱的远端跟踪观测；升级 Console 不会强化或重写这些回执。如需获得新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级无声地使固定发布版本失效或破坏回滚。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的 project/stack，并选取最新的记录。相互冲突的记录或无效时间戳会明确保持为不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈与审计 API，不会配置、启动、停止或部署任何内容。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。对于已发布的包，请使用 `omnitron sdk registry`；对于已提交的归档文件，请使用 `omnitron sdk vendored`。

本地打包产物（bundle）包含工作区包以及本地 `file:` 归档覆盖项。它会向 pnpm 查询实际生效的覆盖配置，校验每个归档文件的包名，并在 `BUNDLE.json` 中记录其版本和 SHA-256。目标环境安装的正是这些相同的字节内容。如果归档文件缺失或位于其源工作区之外，构建将直接失败，而不会静默选用已发布的包。在打包完成前，副本会再次接受校验；在打包过程中修改归档文件会导致构建失败。归档内容、解析配置以及锁文件同样会参与应用构建缓存，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖配置。注册表版本覆盖项也会被保留。特定平台的二进制文件会在目标环境上安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖发布到 npm 后，请在部署前更新其版本和锁文件、移除本地归档覆盖项，并验证一次全新的干净安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接收的上传、分发标签（distribution tag）和可下载的 tarball 可能会在不同时间变为可见。请使用全新的缓存按包名和精确版本下载，以验证与安装过程一致的索引路径。如果在 npm 接收上传后此读取返回 `ETARGET`，请保留原始回执，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 与注册表完整性校验值及准备回执进行比对（Omnitron 0.4.46 固定了 Xec `0.13.11` 和 Kysera `0.10.8`）。待整批内容全部匹配后，一并更新清单与锁文件。请将任何最小发布时间豁免（minimum-release-age exception）限制在经过验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录分别运行两次构建。比对运行时、应用归档文件和静态资源，然后针对目标运行时测试所生成归档文件的准入。线上发布注册记录将继续指向其原始摘要。

### 跟踪远端传输 {#following-a-remote-transfer}

在项目工作区中打开**部署（Deployments）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远端栈启动都会为其跨节点的置备与分发分配一个操作 ID。展开**传输详情（Transfer details）**即可复制该 ID、时间戳或所选的发布版本。共享同一台主机和应用名称的两个栈会拥有相互独立的观测记录。每个栈、节点和应用的最新报告都保存在控制器内存中。较早版本的控制器可能会提供不带工作区身份信息的报告。Console 会将这些报告置于显式控件之后。使用**审计（Audit）**查看已记录的启动操作，使用**发布（Releases）**查看进程加载了哪个产物的证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用可以共享同级目录的 Omnitron 检出。发布构建器会使用固定提交的干净克隆来复现该相对目录布局。应用工具可以通过仅限 Node 环境的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝存在多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具还必须检查已安装的链接与包清单是否存在。已发布的依赖无需同级检出布局。切勿使用允许的链接数量来替代此项验证：新增框架模块并不会改变布局是否可复现。

在首次作用域注册表迁移期间验证带有补丁的前序锁文件时，`@omnitron-dev/omnitron/source-layout` 还导出了 `previousPrismLayout(lockfile, selector, digest)`（要求使用精确的 `'@omnitron-dev/prism@<semver>'` 选择器以及与锁文件的 `patchedDependencies` 和每个 Prism 快照的 `patch_hash` 相匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 会继续拒绝候选发布版本上的所有本地 `@omnitron-dev/*` 补丁。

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

证明（attestation）记录了探针在指定栈（stack）上针对某个发布版本（release）的测量结果。
仅构建成功并不能证明已部署的应用程序能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会将该发布版本自带的探针暂存到栈所在节点上，并在其部署租约（deployment lease）下运行。探针的具体实现由项目自身提供。
守护进程会记录执行结果以及探针来源的溯源信息。

如需提交已收集到的结果，请使用：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请二选一使用输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查证明的时效性。已记录的探针失败结果仍为失败；将结果存入系统并不会将其变为通过的门禁（gate）。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

请在守护进程配置中设置 `releaseStore`，并将其凭据保存在保管库（vault）中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作（pull）会在将接收到的发布版本设为本地可用之前对其进行校验。
`--root <dir>` 用于更改本地发布根目录。当检测到存储受损时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

同一个 S3 存储桶可以服务于不同机器上的构建器（builder）。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；而在其他构建器上，则需在守护进程配置中添加到同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 共用同一套配置。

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

SSH 服务账号仅需拥有向所声明的数字回环地址和端口进行本地转发的权限，请将其密钥限制为仅允许访问该目标。保持禁用 Shell 会话、代理转发（agent forwarding）、PTY 和远程转发。加密的私钥可以在 `ssh.passphrase` 中指定一个保管库条目。在启用该路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：请将写入方（writer）的权限限定为其所属项目的对象，并仅向读取方（reader）授予获取已验证发布版本所需的最小访问权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 即可查看已配置的目标位置。该检查操作仅读取配置。要确认实际交付是否正常，请发布一个经过校验的发布版本，在另一台主机上将其拉取下来，并比对索引的 SHA-256 值。关闭的 SSH 路由会中止传输。重复执行该操作时会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并向其使用方签发只读凭据。授予写入方对其所属项目对象的条件 PUT（conditional PUT）和 GET 权限。将管理身份保留在存储主机上。在分配正式工作配置文件之前，先使用合成发布版本（synthetic release）验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机完成拉取后以及传输中断后，比对实际的索引摘要和归档字节内容。

仅用于转发的 OpenSSH 账号可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账号对已授权的公钥文件具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试允许访问和拒绝访问的目标。将 SSH 凭据和 S3 凭据分别存放在各自节点的保管库中。

请同时检查 S3 服务器的安全性支持及其对条件写入（conditional writes）的兼容性。在厂商安全公告所述的条件下，2025 年 9 月归档的 MinIO Community 镜像会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络本身并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，prune 会报告将要移除的内容。通过 RPC（`OmnitronRelease.prune`）或在 Console **Releases → Prune** 中执行删除时，必须提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 会被拒绝），并且支持按项目限定范围。实际执行清理（pruning）时会保护最新部署记录以及当前活动栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作节点或消费者证据）所引用的发布版本。如果该历史记录不可用，或已记录的发布版本缺少标识，常规清理操作将拒绝执行。此保护机制并不证明当前运行进程的真实身份；在删除之前，请显式保留用于恢复的制品，并排查是否存在带外（out-of-band）部署。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前数据库 Schema 保持兼容。请参阅[生产就绪性](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用程序的探针和账号工具属于应用程序代码仓库。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来源于已注册的项目名称（全部转为大写，标点符号替换为下划线）。变量值使用该栈实际的容器前缀。因此，即使名为 `sample` 的项目为其容器使用了自定义前缀，它接收到的环境变量仍为 `SAMPLE_PG_CONTAINER`。

这一契约使私有应用程序能够继续作为集成测试平台，而无需将其自身身份写入框架之中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器构建产物中，并交由守护进程在其保管库中保管传输凭据。常规 CLI 和 Console 流水线（Pipeline）仍然是运行和跟踪部署的标准界面。

### 验证部署回执 {#deployment-target}

流水线在暂存构建产物后即可成功结束。要判断它是否同时激活了目标应用程序，需要分别检查已保存的目标信息与执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由目标吗？ | `registeredDeploymentTarget` 从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交（operator commit）、修订版本（revision）和制品摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和流水线 ID、预期的定义修订版本、目标以及可选的审核摘要。参数化运行（parameterized run）不符合条件。 |
| 它是否报告了激活？ | `deploymentConfirmed` 要求整个运行和该单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 及匹配的 `deployment`。 |

对按范围发现（scoped discovery）的前两项结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该范围的旧版控制器的无关记录。已保存的路由不授予任何权限。要了解当前进程状态，请参阅[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目提交和运行时提交 |
| `omnitron release list` | 列出控制器制品和已记录的部署历史 |
| `omnitron release status <project>` | 查看栈部署位置、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品信息 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并验证已存储的发布版本 |
| `omnitron release prune` | 预览或应用保留策略 |

对任意命令使用 `--help` 即可查看其完整选项列表。

## 在不破坏运行中版本的前提下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装会使用由包版本与产物摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输失败、归档校验失败或目标检查失败时，现有应用文件都会保持原样。经过校验的发布版本在到达时绝不会现场安装包。显式的旧版开发捆绑包路径具有独立的安装和引擎检查机制；它不会作为被拒绝的校验发布版本的回退路径。

安装凭据记录了未变更的应用 SDK 与负载、生产者和消费者身份、精确执行目标以及物理所有者绑定关系。即使 SDK 字节完全一致，系统也会拒绝复用其他所有者的凭据。准备阶段不会求值任何应用模块。在执行引导内省或脚本之前，已安装的条目必须通过其凭据检查；缺失或被篡改的凭据无法将其静默降级为开发应用。

对于每个节点，所有选定的产物都必须先成功完成安装和迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨越多个应用数据库的事务。请使用向后兼容的模式变更，并做好经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，更新显式主机升级契约中的发布路径并保留其钩子，同时通过原子文件替换写入私有启动文件。节点本地的私有注册快照支持在发布或注册失败后恢复之前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不证明正在运行的进程已经回滚；请检查应用健康状况及部署结果。

### 超前于运行中检出版本进行构建 {#published-source}

假设一个干净的已注册检出目录需要保持在修订版本 A，而其已发布分支已准备好进入修订版本 B。对于单次 `xec update stack-auto` 操作，可以在单独的私有策略中于 `builder` 下放置一个 `publishedSource` 对象。该对象严格接收三个字段。

| 字段 | 所需凭据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，它是源自 A 的不同提交。本地远程跟踪引用与远程仓库通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256 值（不含尾部换行符）。该远程仓库必须只有一个拉取 URL 和一个完全相同的推送 URL。 |

签发器会从已验证的跟踪引用构建干净的快照，同时保持已注册检出目录及其依赖项原地不动。在派发前，任一修订版本或远程仓库发生变更都会阻塞此次更新。在审核、准备、激活以及应答丢失后的对账阶段，请始终保持使用同一份策略。后续的分支变更无法告诉你先前派发的操作是否已经执行。在做出下一步决策前，请先检查其凭据。

此模式与 `--watch` 互斥。省略 `publishedSource` 即可跟随本地分支。若涉及后端交接，请单独验证所有[历史挂载凭据](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发器构建与离线捆绑包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，预览固定修订版本上将要运行哪些测试门控：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 可将构建精确绑定到该选择集；注意缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门控的项目会暴露 `scripts/gates.mjs --only=...`。导入生产者产物的技术栈还可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发器构建与离线包注册表捆绑包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发器节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问在线包注册表的 Linux x64 签发器构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 校验：**
  `inspectReleaseArtifact` 会同时校验静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内嵌（Vendored）SDK 接入与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 打包一个干净的 Omnitron 修订版本，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 接入该版本。在将消费者技术栈切换到新的包注册表 SDK 发布版本之前，请使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 准备其回滚快照。

### 不可变静态资源池 {#immutable-static-asset-pools}

为了避免用户在跨越前端部署期间一直保持标签页打开时遭遇 `ChunkLoadError`，请将旧版带哈希的资源保留在主机位于 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可变资源池中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每次请求都会声明 `(project, stack, app)` 所有者及完整目录的 SHA-256 清单。发布过程会拒绝字节内容不同的 URL 冲突，为崩溃恢复记录持久化的待处理清单，并对不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页）。服务端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（按所有者限定作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 以及 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点继续提供服务时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在带有已审核应用策略的已构建控制器检出目录中，先在准备阶段停止以检查结果，然后再执行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线运行的同时校验候选目录树。已存在的准备状态会保留其原始输入。在激活阶段，`preserve` 转换会检查运行中的基础设施以及已审核的源目录树和目标目录树。回退操作同样会检查所选代际。

如果本次发布修改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。请在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载目录树中仅允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须继续以只读方式挂载在同一个网关容器中。

在保留停止期间，接收方会校验挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一主进程下替换后的工作进程保持稳定。网关维护隔离机制会对部署键和通知键使用 Redis Lua 比较并交换（compare-and-set），并且主机升级与应用上线都会在同一网关代际和探测令牌下验证 `/` 与 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退页）。应用上线派发使用 `OmnitronProject.dispatchReviewedRelease`（绑定一次性控制器尝试计数器，使中断的派发能够安全恢复一次，要求至少间隔 5 秒获得 3 次全新健康观测结果，并校验 `builder.sdk` 与工作池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果应答丢失或工作进程状态漂移，请保留两个构建版本、停止记录和接收方日志。在采取其他操作前先对该操作进行对账。切勿重复重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，而不会修改线上选择器或正在运行的应用。控制器与接收端 CLI 均可审核一次仅限静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审核和重试时请省略 `--stage-direct-gateway` 与 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审核会验证原始请求、接收方上的两个已安装应用目录树、线上选择器以及拒绝凭据（协议 1 会检查唯一未被触碰的被拒上传文件是否匹配归档大小和 SHA-256；协议 2 会校验带类型的拒绝封签）。重试仅暂存静态目录树，不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树技术栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，了解如何对照 Git 提交和实时挂载文件审核并证明单处本地 `lua/*.lua` 变更。在没有活动基础设施监控器且已禁用的本地技术栈冷启动后，请先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审核保留的容器（该命令会标记 `coldGateway: true` 并要求显式传入 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会使应用保持停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动应用、更新 SDK、执行备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者与固定源清单。回执会报告新增和复用的文件数量。这可以让旧版带哈希的分块文件在切换前后持续供浏览器访问。

部署协议会使用以已注册服务账号身份运行的隐藏接收端命令，并在发布前结合私有 `0600` 归档文件描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）与描述符身份检查：`omnitron fleet verify-published` 校验两个已安装应用目录树和所有者凭据，`omnitron fleet probe-static` 检查服务账号和私有锁目录，`omnitron fleet receive-static` 通过标准输入流式接收并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝凭据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过审核的部署工作流，切勿手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退版本（`xec recovery-handlers`）、验证历史包注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经过审核的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控的守护进程升级之前，Omnitron 会将当前正在提供服务的清单与全新守护进程从磁盘加载的配置进行比对。如果存在缺失的应用或陈旧的发布路径，预检将在停止守护进程之前直接失败。派生（forked）守护进程实际使用的 Node 可执行文件会被捕获并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留已捕获单元的运行时绑定。恢复后必须通过特定于应用的健康检查。

未安装运行时的新节点默认使用 Node 22.23.4。部署过程不会全局替换现有运行时。在升级同时运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
