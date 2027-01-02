---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目与运行时提交进行构建，验证产物，在栈上完成证明并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建产物与部署产物分离。一次发布会记录用于构建其应用的**项目提交**与 **Omnitron 提交**。构建过程在干净的克隆中运行，并保存其门禁检查、产物及清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

[为您的工作区配置注册表](../getting-started/package-registry.md#project)。为构建运行器分配一个独立的读取器。在创建发布前，请验证固定的版本均已可用。

在您的 pnpm catalog 中提交确切的平台版本及其生成的注册表锁文件。若使用本地框架检出，`omnitron sdk init` 会为使用方仓库准备一个小型 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装的依赖之前，先停止工作树中的应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各个工作区导入方中的物理路径解析。位于 `.omnitron/dev-sdk` 下的私有配置文件会向常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm 锁文件。编辑平台代码期间请保持该命令运行。它会监听源码变更、等待构建成功，然后刷新已命名本地栈中启用了监听策略的受影响在线应用。Vite 前端可通过常规 HMR 路径提供所选包的构建模块。省略 `--stack` 可自行接管应用重载；使用 `--no-watch` 可单独安装配置文件。通过 `omnitron sdk dev --stack dev` 恢复运行。所保存的选择配置会持久化保留，但监听器是前台进程：该命令退出时监听器即停止。

更改选择配置时，会先将当前的依赖安装和构建输出保留到 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它允许 `sdk recover` 在无需重新构建或重新解析依赖的情况下，精确还原此前的 SDK 字节。请将该缓存置于具备足够空间的开发卷上，以容纳报告的保留字节数。当选择配置已处于激活状态时，显式的一次性重建或经过审核的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

对于 `8 MiB` 及以上的 `node_modules` 目录树，开发及注册表恢复快照使用 **SDK 恢复镜像格式 1**——包含两个私有文件（作为顺序流的 `data`，以及记录逐页 SHA-256 摘要、文件摘要、权限模式、时间戳、目录和符号链接的 `index`）。还原格式 1 快照需要支持镜像格式 1 的 CLI（早期的目录快照仍然可读）。`omnitron sdk dev --prepared` 会并发读取实时安装目录与恢复镜像；`preflightRuntimeRegistrySdks` 会预先检查 Git 状态，并发验证最多三个独立的 SDK 根目录（`REGISTRY_PROJECT_CONCURRENCY = 3`），在每次完成及分配新槽位前进行跨对等方的注册链接复检，在读取器之间共享确定性的已解析归档证据（`archiveScope`），并在较短的检查完成后，允许长目录遍历在运行边界（剩余条目 `>= 128`）动态借用空闲工作线程。

自 Omnitron 0.4.13 起，每行 SDK 进度信息都会标明下一阶段名称，并同时给出已完成阶段的耗时与总耗时。清单统计（Inventory）会测量所选文件；保留阶段（Retention）会复制这些文件并校验副本；验证阶段（Verification）会复检原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成输出。

文件读取、输入检查、回执哈希计算、归档验证以及独立复制均以受限并发执行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程哈希计算，并在已安装框架归档验证期间共享文件描述符预算）。在 `retain` 阶段，进度行最多每 2 秒报告一次已完成的常规文件数、符号链接数及逻辑 MiB；在 `verify` 阶段报告一次（涵盖逻辑字节数，包括已丢弃的缓存候选文件与克隆文件，而非物理磁盘占用）。该证明按确定性顺序记录文件内容、权限模式与符号链接。如果复制失败，所有活跃写入器都会先完成操作，然后才会删除私有暂存目录。恢复操作会拒绝外部修改或无法确认归属的中断写入。在恢复之前请先停止源码使用方；超时并不能证明旧的写入器已停止。

对于刻意停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取新的启动审核，然后将其摘要提供给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并为该已停止状态请求一次启动。首批确认的应用代次（generations）将建立 SDK 回执。如果响应丢失，请先检查报告的状态再重试。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审核的启动。

`omnitron --json sdk status` 会报告当前激活来源和已验证的导入数量。添加 `--explain` 可进行离线诊断，在不联系执行所有者的情况下（`admission: "not-checked"`），对比本地注册表元数据、检出修订/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（将较旧的 macOS 回执标识为 `device-changed-without-uuid`——新版 macOS 回执绑定了 APFS 卷 UUID + inode，使重新挂载后仍可验证，且 `verifyPreparedRegistryInputs` 支持从旧版设备号回执迁移）。添加 `--stack dev` 可对照执行所有者当前的代次检查现有回执，包括通过经审核本地运行时准备期间记录的只读 `registrySdk` 基线所验证的连续已接受 `local-sync` 运行时更新链（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，绝不会修改安装回执或授权 SDK 选择/恢复）。若要在不触及其他栈的情况下，针对未更改的已接受注册表 SDK 确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），请运行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。`sdk reattest` 和 SDK 转换中的使用方仓库修订版接受符合 `--show-object-format=storage` 的完整小写 Git 对象 ID，格式为 **SHA-1（40 位十六进制）** 或 **SHA-256（64 位十六进制）**——简写哈希和标签均会被拒绝，转换或静态审核中的两个检出必须使用相同的使用方对象格式，而框架/运行时修订版（`--omni-commit`、`--reader-commit`、`framework`）仍保持为 40 位字符的 SHA-1。在 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**作用域注册表转换时（通过 `--prepare` 或 `--prepared --start-stopped` 执行 `omnitron sdk registry --previous-registry-artifacts --stack <name>`，且此前不存在 SDK 启动回执），规划器可在对最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）中的精确 LF 文本替换完成严格的内存验证后，保留位于 `patches/<name>.patch` 下一个精确提交的 `@omnitron-dev/prism@<semver>` 补丁（常规 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；已验证的补丁会出现在 `plan.before.rollbackPatch` 下（包含在审核摘要中），而候选发布必须切换至不同的 `@omnitron-dev/prism` 版本和框架提交，且**不含**任何 `@omnitron-dev/*` 补丁。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md)。在停止使用开发版 SDK 的应用后，选择与项目锁文件中分发方式相匹配的命令。

| 项目分发方式 | 从开发模式切回 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本与 SHA-512 匹配冻结的注册表锁文件。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装的文件包及传递框架依赖均匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本及用于复现的源码仓库。构建器会在安装项目之前校验归档。若分发切换过程意外中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出中的已注册目录读取 `omnitron.stacks.json`，然后应用来自 ecosystem 文件的声明，并在名称冲突时以 ecosystem 文件为优先。产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射。无效的栈文件会中止构建。

注册包含 ecosystem 配置的目录。构建器会在选定的提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，它会向上查找到达仓库根目录为止最近的已提交 `pnpm-lock.yaml`。该锁文件所在的目录负责依赖安装、工作区构建和门禁检查。嵌套配置可以共享 monorepo 锁文件。清单会在 `project.directory` 中记录其相对路径。

将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父工作区提供，此检查将在写入归档之前失败。

使用已签入的锁文件及其固定的包管理器，从干净的项目提交与框架提交进行构建。跨构建、工作区解析、测试预览（`previewTests`）、产物检查、恢复资格验证（`probeCommit`）、远程放置及 Console 对话框的项目提交接受完整小写 Git OID，格式为 **SHA-1（40 位十六进制）** 或 **SHA-256（64 位十六进制）**（由 `@omnitron-dev/omnitron/release-reading` 导出的 `isGitOid` 校验），并使用 `--no-replace-objects`、精确提交相等性（因此 40 位十六进制 SHA-1 无法前缀匹配 64 位十六进制 SHA-256 提交）以及 `projectCommit` 与 `testBase` 之间匹配的对象格式加以强制约束；框架提交仍保持为 40 位字符的 SHA-1。干净框架包中的构建时间戳即为提交时间；发布记录则记录构建实际运行的时间。不含 Git 元数据的源码导出可以通过整秒 Unix 时间戳提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两个独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限都会改变该哈希值。

相同的归档哈希用于标识交付的字节内容。它们本身并不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖可在 Linux 上运行。检查栈时请结合启动回执与目标环境运行时。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布版本将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）中。在控制器和 CLI 的环境中设置此变量，可将源码检出、已安装的构建依赖项、日志和产物存放在专用磁盘上。

请先在已挂载的构建磁盘上创建目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且必须已存在。若磁盘不可用，操作将直接失败；Omnitron 不会创建替代挂载路径，也不会回退到系统磁盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会获得该私有目录；正常完成、失败和取消时都会将其删除。构建进程异常终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径较短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择属于主机配置。单次构建的环境变量覆盖无法更改这些路径。更改目录不会迁移现有目录中的内容：请保留其产物与注册信息，并将任何迁移工作与正在进行的构建和部署协调一致。运行中的控制器必须通过常规的、经过审核的激活流程来接收相同的设置。

### 验证独立工作副本 {#qualify-a-separate-working-copy}

在每个检出副本中使用项目固定的 Node 目标版本和 pnpm 版本安装依赖项。保持 `verifyDepsBeforeRun: error`。将其他检出副本的整个 `node_modules` 进行符号链接同样会复用那个检出副本的工作区状态和链接；仅凭锁文件匹配并不足以使其成为当前检出副本的安装环境。请改为共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出副本上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的软件包时，可使用 `--offline` 进行安装。缺失软件包属于前置条件失败。请保持锁文件、归档完整性校验以及允许的构建脚本完整无损。直接运行底层测试二进制文件有助于诊断失败原因，但并不能证明常规的包管理器入口点已通过。原生依赖项必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。对于正式发布，请提交目标源码并使用现有构建器。它会创建全新克隆，从冻结的锁文件进行安装，并记录声明的门禁与产物。对于随附（vendored）的框架归档，请提供其完整源码修订版本以及包含该修订版本的本地仓库；构建器将复现并验证其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括任何辅助生成/声明步骤），而不会用部分任务列表替代。在应用程序安装或门禁运行之前，构建结果必须与每个已提交归档的 SHA-512 完全匹配。本地 Git 仓库也是受支持的源，无需执行推送。

当前 SDK 软件包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 上保留该修订版本所需的构建工具。如果其构建脚本调用 `npx`，请确保包含与所固定 Node.js 分发版捆绑的 npm CLI。在验证完整发布之前，请在相同的镜像中，使用相同的 `PATH` 和网络策略运行该软件包声明的构建。完整构建的回执会标识所生成的产物。

隔离的控制器目录可将验证注册信息和输出与正在运行的控制器注册表隔离开来。请为该次尝试创建一个全新目录，保持其守护进程处于停止状态，并对两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录（该目录可以嵌套在 monorepo 中）。通过工作区 `package.json` 中的 `omnitron.release.gates` 或其现有的 `scripts/gates.mjs`（必须是固定提交中的常规 Git blob 对象）来声明门禁，切勿两者同时使用。可选的 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射到以整分钟为单位的截止时间（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装之后以及**每个**门禁脚本运行之前，对照固定的 Git 提交核验 `package.json` 的门禁名称、超时设置、`omnitronEsbuildRecovery` Git 输入和脚本正文——以及 `scripts/gates.mjs` 的存在性和类型——以确保生命周期钩子无法在检出后篡改门禁策略。如果两者均未声明，清单会记录 `not-run`；产物本身并不能作为测试通过的证明。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请针对项目的检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发行版会保留从其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm 覆盖（override）规则、其顺序以及本地覆盖归档的内容计算哈希。因此，带版本限定的文件、别名、限定父级选择器以及依赖移除都会参与同一构建标识的计算，而无需转换为其他包管理器的规则。更改同一路径下的归档字节会使复用失效；而在另一个临时路径下进行完全相同的检出则不会失效。本地覆盖归档必须保留在所选工作区内，并保持其经过验证的字节内容。

可通过 npm 安装的源码包是另一种输出产物。其支持的覆盖形式更窄。具体而言，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样需要经过校验的发行版路径：

```bash
omnitron release build <project>
```

这会为所选目标打包经过验证的已安装依赖图，不会放宽源码、锁文件、归档或运行时准入检查。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 和导出的清单中成为公开的构建溯源信息。请使用 Git 凭据助手或 SSH 代理进行身份验证。发行版构建会在克隆或记录远程仓库地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规 SSH 用户名和本地仓库路径仍受支持。

已存在的不安全或格式错误的清单会被报告为 **无效清单**，并附带安全的拒绝原因，而不会被显示为未完成的构建。目录会保留并隐藏其原始元数据，包括内嵌的生产者清单。准入检查会验证相同的标识，而不会修改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新发行版；编辑已选定的清单会使其摘要失效。

### 独立的项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **发行版 → 构建** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间标识该任务。关闭客户端后，作业仍会继续由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可查看已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅配备单一独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单 CPU 构建器上则为一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘和测试服务容量。其余项目将按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有各自独立的源码目录、日志、进程组以及取消信号。

排队中和运行中的作业会显示在项目的 **发行版** 视图中。全局工作区则会显示跨项目的活动作业。操作员可以取消单个作业，查看者可以检查其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称，但省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断，并可供排查。如需重试，请重新提交作业。

#### 部署合格的发行版 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台 `release build` 入口支持在没有可用控制器的隔离 CI 构建器上运行。配置好的共享 S3 兼容发行版存储用于在构建器与控制器之间传递合格的发行版。索引会在所有字节传输完成后发布。当前的写入器按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交格式 2 索引。同一 ID 下具有不同构建的并发发布者无法覆盖胜出的负载。针对同一构建的并发度量结果会与当前索引合并。读取器在安装发行版前会验证每个负载以及清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取器也兼容格式 1。未发生变更的旧索引会保持格式 1；更新其内容或执行修复操作则会发布经过验证的格式 2 快照。已安装的应用将继续使用其本地选定的版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标位置时，**发行版 → 构建发行版** 会提供 **将已验证的构建发布到共享存储** 选项。两个客户端提交的是同一个作业。所有门禁检查通过且所需产物构建完成后，即开始发布。最终回执包含索引 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 来协调并补全已完成的构建。隔离的构建器仍可运行前台构建，并从已配置的机器上使用 `release push` 发布其经过校验的目录。

**发行版 → 部署** 以及堆栈的发行版对话框支持从目录选择或输入精确的发行版 ID。初始检查为只读操作。**拉取并验证** 会将缺失的发行版传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地堆栈暂存已安装的归档。请求同一缺失发行版的不同堆栈操作员会共享同一次下载。未完成的本地目录会保持原样以便排查。显式执行 `stack start --release` 可以自行从已配置的存储拉取发行版。自动恢复则使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会显示所选项目、堆栈和发行版的节点及应用状态变化观测信息。执行继续进行期间，对话框可以打开该堆栈。传输完成或进度源不可用并不代表启动已经完成。部署完成后，请检查启动回执以及应用就绪状态。回滚会通过相同的准入与启动操作使用上一个经过验证的发行版。当迁移会修改持久化数据时，请检查数据库兼容性并保留特定于堆栈的恢复点。

构建槽位和部署租约保护的是不同的资源。在不相交的节点上，各项目可以独立部署。不可变部署在共享节点上最多会等待五分钟，以等待已识别的写入者释放。可在堆栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值。设为 0 会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有租约的堆栈。等待期间会释放已获取的其他节点。发生争用后的首次变更之前会执行一次新的准入检查。未解决的远程命令需要人工排查。执行不可变部署时，所有目标节点都必须处于可达状态才能获取其租约。

控制平面设计文档详细说明了共享主机上的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源信息 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 则用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表模块。

每个声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和堆栈覆盖配置。指定 `--for <stack>` 时，会记录该堆栈的声明；未指定所选堆栈时，则会合并已配置的堆栈并拒绝存在冲突的绑定。该过程只验证物理文件和已提交的源码字节，不会求值或执行应用代码或迁移代码。

程序溯源信息并不能证明数据库中已运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版产物中缺少记录表示 **未知**，且空的迁移文件映射并不能证明不存在迁移程序。

### 在不运行归档的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查编译后的模块、原生二进制文件或静态资源时，请使用公共的 `@omnitron-dev/omnitron/release-archive` 入口：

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

请独立于被检查的存储，从经过评审的发行版选定版本中获取 `trustedManifestSha256`。检查结果包含消费者产物、其原始生产者与目标平台、已验证的闭包，以及每个请求文件的大小和 SHA-256。可以通过 `releasesRoot` 覆盖默认存储路径。

检查过程会复用发行版加载、受限解压以及完整闭包验证逻辑。它支持不同于检查机器的目标平台，且绝不会导入应用代码、启动所有者进程或记录安装状态。请求的文件必须是物理常规成员。哈希计算采用流式处理；`includeContents` 选项允许按需包含文件内容，每个文件上限为 4 MiB，每次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有的全树验证器资源限制仍然适用。

这仅能证明归档相对于受信任清单的完整性，并不能证明部署权限、是否通过发行版门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标平台的旧版归档将被拒绝。共享加载器会验证所选发行版中的所有归档，因此同级产物的缺失或损坏同样会导致检查被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其已编译代码、生产依赖、已安装的可选包以及已解析的对等依赖。请使用目标操作系统、架构、Node 二进制文件和 libc 来构建该归档。`omnitron release show <release>` 和 **发布（Releases）→ 构建环境（Built with）** 会显示该构建目标。较旧的清单会显示*未记录目标*。JSON 输出中还会包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装和远程安装都会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的所属进程负责提供进程监控以及精确匹配的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所属进程提交是相互独立的标识，二者可以不同。

这两种路径都使用相同的有界归档解包和闭包验证。在执行之前，它们会验证归档摘要与大小、已编译的启动入口、私有包依赖图、完整负载、执行目标以及允许的 Node 选项。受检交付以离线方式运行，不会安装依赖或重新绑定依赖图。一旦发生不匹配，系统会拒绝该操作并给出原因；请针对所需目标重新构建或修复声明的输入，而不要直接修改已安装的归档。

远程准入和受检交付使用相同的经过身份验证的原生所属进程探测。它会验证已注册的监控器、存活进程、封装运行时以及私有 Netron 常驻执行协议 1。该探测使用所属进程实际的 Node 可执行文件来测定执行目标，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个产物的生成方进行比对。匹配的框架提交不能替代这项证据；不同的框架提交是允许的。

接收端后端从其经过认证的运行时提供解包器；所属进程提供执行绑定。在交付、注册和启动之前，系统都会检查所属进程 ID、PID 和控制器纪元。遇到未知协议、耦合守护进程或已变更的授权时，操作将被拒绝。这些检查保留了现有的角色和接收方隔离要求；它们并非跨节点事务。较旧的所属进程可以运行其应用自身兼容的 SDK，而无需声明支持较新的启动回执功能。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器和预加载项无法通过认证。发布引导验证会按有界批次检查 Git 树，冻结应用验证会在单次遍历中计算 `treeSha256`（而经典启动会跳过冗余的预内省验证），并且在启动后，所属进程会验证应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际正在运行的发布版本区分开来。

### 在响应丢失后解读远程启动 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认正在运行的是哪个发布版本？在重复执行启动之前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方的作用域诊断信息。它能够区分挂起的结果、超时、守护进程连接丢失以及配置变更。部分启动的结果中可能包含在线应用数量。原始 CLI 输出保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探测时，资源配置最多可等待两分钟。在安装应用之前，它会检查相同的容器标识以及完整的资源配置结果。

### 固定本地堆栈 {#pin-a-local-stack}

本地堆栈可以将其应用代码与开发者的检出目录分离开来。其选定的发布版本标识了后续启动时使用的归档和清单。已注册项目的配置仍然负责提供工作目录、环境、数据位置和基础设施。从未选定过发布版本的堆栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可以引用同一仓库内任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。所使用到的符号链接及其解析后的目标均会参与检查：仅更改链接而保持当前字节内容完全相同，无法静默选中另一份配置。每一个使用到的链接都必须被跟踪，包括目录路径中的链接；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同的规则也适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部导入的代码，以及没有自身经过验证绑定的 Git 子模块内的源码，都会被拒绝准入。

输入清单错误会中止准备阶段，而不会静默缩减受检文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行比对验证。这一例外不会使被忽略的导入代码或所用符号链接的被忽略目标获得准入资格。源码回执并不对受信任配置代码可读取的所有外部文件或服务提供认证。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个打包后的入口以及完整的生产依赖图。引导应用必须解析其自身兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。设置应用的 `releaseEntry` 可选择其包内其他已编译的 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备过程会验证归档并将其暂存到私有目录中，该操作可以在堆栈提供流量服务期间运行。成功的准备可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活动应用仍在使用旧代码。对于独立所属的本地堆栈，`declarations: "refresh-required"` 表示控制器在审核保留策略之前，需要先获取该特定候选版本的声明。管理员可在当前部署提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请检查任何单应用的捕获失败项。再次检查准入状态，并在安排停止之前运行 `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` 以查看实际资源。需要停止的部署位置仍会报告该状态。
3. 从 `omnitron --json stack status <project> <stack>` 记录当前选定状态，并商定应用维护窗口。若要保持数据库和其他堆栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 执行相同模式。这会停止应用、禁用自动恢复，并保留基础设施所有权和选定的发布版本。在继续之前请确认每一份停止回执。仅当经审查的计划中包含容器移除时，才省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便用于恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及针对特定源码的健康检查。随后的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器将选定的 ID 和清单 SHA-256 存储在 SQLite 中。在应用定义变更期间，所属进程会持续对应用保持隔离保护。如果所属进程在切换期间丢失了确认消息，请先检查堆栈状态，再发出显式启动以完成操作。发布内容发生变更或缺失将会阻止启动。

在测试控制器崩溃恢复之前，请检查新一代的 `execution.recovery.status` 是否为 `ready`。停止或启动应用都会使先前的证书失效。如果在生成下一份证书之前发生崩溃，常驻所属进程将继续为其应用提供服务，而监控器则会等待协调恢复。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

若要回滚，请确认受影响的应用已停止，并使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入以及到达的事件需要各自独立的兼容性和恢复方案；代码回滚不会恢复这些数据。

本地固定需要 macOS 或 Linux 上已连接的独立执行所属进程，以及构建时记录的 Node 可执行文件摘要。由其他控制器拥有的分配资源会从该控制器获取其发布版本。为可变工作树静态目录提供服务的本地网关无法使用此发布版本选择机制。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能被固定。

### 更改本地堆栈的应用 {#changing-a-local-stacks-applications}

当本地堆栈添加或移除应用时，请使用相同的发布准备、经审查的停止和显式启动流程。未固定的开发堆栈会对其已注册配置使用相同的所属进程契约。所属进程必须声明支持 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册项将被退役。较旧的所属进程会在选定发布版本变更之前报告所需的所属进程升级。

1. 保留先前的配置、发布版本和数据恢复计划。准备新的配置和发布版本，包括任何导入应用的完整生成方归档。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审查并完成对**整个旧堆栈**的停止操作。其保留清单中包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。所属进程会验证精确的已停止代次、清理过时的源码监听、更新保留的定义，并将目标图之外的注册项退役。随后，它会准入正常的按依赖顺序启动流程。日志、产物和基础设施都会得到保留。
4. 验证每个应用的观测发布版本与健康状态。控制器中断后，请检查实际的所属进程状态，并显式重试选定的启动操作。冷恢复会读取相同的 SQLite 选定状态。系统引导和自动恢复绝不会自行移除保留的应用。

若要回滚，请停止当前堆栈、恢复先前的配置，并显式选择其先前的发布版本。先前已退役的注册项会从原始封装产物中重新创建。过期的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换过程，不会被视为成功移除。

对于在声明支持 `stoppedStackReconciliation` 的接收方上执行的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（适用于无启动依赖或迁移的单个独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样一来，独立的开发堆栈可以提供 HMR，同时共享服务堆栈保持其封装的生成方依赖图。拆分现有的混合堆栈仍然需要对属于该旧堆栈的所有应用执行一次经审查的停止操作。这并不提供持久的公开单应用停止或源码选择能力，也不会在未审查其所影响共享服务的情况下使整栈切换变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用观测到的发布版本标识和入口点。打包后的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录中的代码无法更新该服务器。

当前的持久化选择适用于**整个栈**。`stack start --working-tree` 会改变其所有应用后续的启动方式，并且需要对该栈执行经过审核的停止操作。`project reread` 会保留选定的发布版本。目前尚无在工作树代码与发布版本代码之间按应用进行持久化切换的机制。切勿私自替换已安装的载荷或重新定义拥有者条目来模拟此类切换：这会绕过版本选择机制，并且可能在恢复过程中丢失。

可靠的按应用切换机制需要在启动、重读和诊断流程中保持相同的持久化源码选择，并配合仅限于所选应用的拥有者切换操作。该机制必须保留其他进程标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约尚未实现并通过验证之前，不得将包含共享科研服务或生产服务的栈切换为开发模式，以此作为前端问题的临时修复手段。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以固定使用来自独立构建的生产方发布版本中的某个应用。该生产方发布版本必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；控制台也会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。在消费方配置中记录这两个值：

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

通过常规的 `omnitron release build` 命令构建消费方。该命令会检查生产方门禁、归档文件大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧归档文件无法被导入。消费方别名会更改应用在其栈中的名称；它不会重新构建归档文件，也不会替换生产方的 SDK。消费方会携带精确的生产方清单字节及其归档文件，因此即使后续从存储中移除了独立的生产方发布版本，消费方仍能保持自包含。嵌套导入会保留每一个生产方引用及其独立的门禁结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产方仓库和提交记录、SDK 提交记录、目标平台以及清单链。CLI 文本和 JSON 输出均会显示相同的逐应用来源信息。消费方的顶层来源字段仍然描述其自身的构建信息。这些均属于已记录的构建输入；当前的启动观测结果仍保存在 **Deployment state** 中。

导入的应用目前使用经过验证的**本地**发布版本安装方式。请按前文所述准备并选择消费方发布版本。生产方的 Node 可执行文件、ABI 和平台必须与本地执行拥有者匹配，且其自身的适配器与依赖项必须保留在归档文件内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产方引导程序的情况下验证代码。在通过正常应用生命周期获取其声明之前，前置条件和拓扑详情将保持未知状态；未解析的导入会被明确报告。替换选定发布版本时，迁移检查会比对实际的生产方包及其现有的迁移文件。若缺少先前的来源信息或已应用的迁移发生变更，更新将被阻止。

导入应用的远程部署会在进行置备或注册更改之前被拒绝。远程部署需要由生产方捕获的部署声明以及兼容的远程拥有者；本地导入并不授予这些能力。较旧的本地拥有者可能会运行经过验证的包但不报告启动回执。选定发布版本和经过检查的文件仍是有效的证据，但两者都不会被视为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布制品 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用应用制品中随附的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关提供其文件且栈不应启动任何 web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的制品、检查挂载声明并记录所有已声明的迁移程序。构建首个消费方发布版本不需要正在运行的栈或现有的消费方安装。

在启动栈之前，请先准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和控制台中的栈诊断会列出仍在等待选择的应用、服务和目标路径。拓扑视图可以在制品安装之前就显示已声明的服务。

### 读取正在执行的应用的来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公共入口点 `@omnitron-dev/omnitron/runtime`，将其持久化输出与批准其启动的字节内容关联起来。正常的 Omnitron 引导程序会在急切提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会让 Titan 本身新增对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执一致。 | 随新输出一并记录生产方和消费方标识。 |
| `unavailable` | 开发环境或旧版安装没有兼容的来源契约。 | 报告未知来源或拒绝需要该来源的操作。 |

格式错误的元数据、发生变更的载荷或不匹配的运行时都会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用上下文。经过验证的引导子进程必须从同一个经过检查的安装中加载已编译模块。工作树开发模式则保留其常规的加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的制品会保留原始生产方的发布版本、清单、归档文件、项目提交记录和 SDK 提交记录。消费方则会单独记录选定发布版本和应用别名。本地准备阶段与远程回执生成阶段使用相同的来源映射。当兼容的拥有者验证了消费方绑定后，CLI 和控制台会将其应用归组到该选定发布版本下，并在展开的证据中保留各个原始生产方信息。因此，同一个消费方发布版本内的不同生产方不会被误判为相互冲突的部署。缺失或格式错误的消费方证据绝不会被视为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍受前述部署限制的约束。

`ownerAttestation` 明确为 `null`：启动时的载荷验证既不是进程拥有者的启动回执，也不是对运行中内存的持续验证。较旧的拥有者可能会执行该应用，而其启动标识仍处于未报告状态。应用 SDK 无法添加拥有者本身不支持的能力。

对于独立的已编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代品。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析操作仅验证六个标识字段，它既不会准入制品，也不会证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用此上下文提交摄取会话，并在整个下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时来重新标记历史数据行或其他生产方的消息。请将缺失的历史证据保持为显式状态。

### 打包项目专属发布版本 {#package-a-project-specific-release}

当项目需要添加自己的签名清单或原生制品时，请使用无界面的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，独占式创建可保护已有的发布版本不被覆盖。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定控制器如何获取框架。

- **包注册表。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照锁文件中的 SHA-512 摘要校验原始归档文件，验证它们共同的源码提交，并检查已安装的包文件。此时无需准备同级的 Omnitron 检出目录。归档文件必须包含完整的 `gitHead`；缺乏该依据的旧版包无法确立其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **随库提交的框架归档。** 工作区可以在 Git 中固定本地框架 tarball。请使用 `--omni-commit <sha>` 提供确切的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档文件进行比较，检查其锁文件 SHA-512 摘要，并验证已安装的包文件。无需强制指定托管平台或分支名称。仅由使用方项目编写的清单本身无法确立包来源。
- **链接检出目录。** 在进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净克隆中构建这些链接包。混合使用链接框架包和注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留了清单仅表示打包已完成，并不意味着发布已通过检查。CLI 与 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录检查均通过且没有任何产物失败时，`release build` 才以 **0** 退出；若有检查或产物失败则以 **1** 退出；若检查缺失或未完成（包括 `--skip-gates`、超时以及被终止的检查）则以 **2** 退出。失败状态优先于未完成的检查。信号中断和更早阶段的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志及各项结果以供诊断。构建检查通过并不等于授权部署：在选择发布时，仍会执行目标环境、源码、运行时、角色与生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任是两个独立的问题。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像与本地仓库遵循相同的契约。官方包的仓库只是其元数据提供的默认值，而非平台强制要求。

请在工作区 `package.json` 中将项目默认设置与现有的发布门禁放在一起：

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

`repository` 用于选择实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求确切提交必须属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。选择遵循单一优先级顺序：构建覆盖项、随库提交的 `omnitron.framework`，最后是锁定的框架包中的仓库元数据。没有仓库元数据的旧版包会使用构建器包所声明的仓库。除非显式选择了其他来源，否则链接开发模式会使用其链接的检出目录。无效的显式配置会直接失败，而不会静默选择其他来源。

按次构建的显式覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，在构建开始前必须具备当前有效的管理员会话以及持久化的审计意图记录。Git、包管理器或解释器的源码脚本与环境设置可能会以控制器操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境对象不构成覆盖。运维人员仍可使用随库提交的源码设置和现有的控制器环境来构建已注册项目。本地 CLI 使用调用方操作系统用户的现有权限运行；环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成服务与浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验同一请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的 ref 以及凭据信息；它不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下提供了相同选项。普通构建无需填写额外字段。CLI 与 Console 会在构建进度中报告所选仓库、ref 以及确切提交。覆盖配置会随构建请求一并记录，生成的清单则会保留已解析的仓库、确切提交以及任何必需的 ref。若不具备当前管理员权限，或旧版控制器未报告支持此功能，Console 会禁用覆盖选项；此类控制器将沿用其原有的来源选择行为。
凭据必须保留在 Git 的 SSH agent 或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求之前被拒绝。

注册表下载使用 pnpm 自身的配置、身份认证与 HTTP 客户端。干净的所选工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 与代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须与已提交的 SHA-512 匹配，其内容才能确立包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向。源码验证会拒绝此类覆盖，因为它们可能改变实际被检查的仓库。发布执行器会继承环境中的现有键。若某项内部注册表请求需要移除某个键，系统会在启动工作进程前拒绝该请求；部分环境变量不会被视为隔离的进程环境。Git 凭据助手与 SSH 配置仍然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录提供其所选提交；克隆这些本地输入无需可访问的项目托管服务。当 SDK 提交仅存在于构建机上时，请显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净的克隆、执行冻结安装与声明的门禁，并验证归档内容。已准备好的依赖项或可访问的注册表仍是必需的；选择本地 Git 并不会自动提供缺失的包。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即使未发布到远程，也可以作为有效的构建输入。网络故障或祖先关系不可用属于 **unverified**（未验证），而非证明某提交未发布。仅靠缓存的远程跟踪分支本身无法确立发布状态。栈的 `release.requireOnRemote` 策略决定部署时是否要求已确认的远程发布状态。当该项省略或设为 `false` 时，远程发布不是前置条件；但发布仍必须满足其他所有要求。显式设为 `true` 时则会强制执行该要求，导入的生产方同样受此约束。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不指示应用正在何处运行。离线使用同样要求所选源码、依赖项与声明的门禁均在该环境中可用。

在 Console 中，**Releases → Built with** 与 CLI 命令 `omnitron release show` 会标识框架来源和包数量。在 CLI 中使用 `--json` 可查看记录的 npm 版本与完整性摘要。在远程栈上，注册表发布要求具备经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 仍保持为由生产方所标识的确切打包依赖图，无需与所有者的 SDK 提交一致。仅升级后端可能会让旧版所有者继续管理这些应用。

发布准入通过与安装相同的已注册 SSH 凭据、主机验证与私有 Netron 端点获取原生依据。它不会根据公开守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程受管所有者探测支持 Linux systemd 安装方式；本地安装则在本地主机上验证其常驻所有者与原生可执行文件。所有者或控制器授权发生变化会使该证明失效。不可用的所有者、不完整的目标环境或耦合的守护进程会在任何迁移或应用重启之前触发拒绝。请修复所指出的问题并重新执行发布检查；仅更改构建戳记无法确立兼容性。

固定 `--project-commit` 可复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表包，它会检查其归档中已固定的确切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含用于该栈网关环境的静态资源包。部署会保留运行中与已停止网关所挂载的构建目录，包括直接挂载某个构建的旧版网关。缺失的 `current-<project>-<stack>` 链接不会指向其他构建：原挂载仍受保护，不会在保留期清理中被移除。当新版本构建发布时，现有浏览器标签页仍可继续访问其带内容哈希的资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布。

要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个脚本都会通过 `pnpm run` 按顺序执行，并带有单门禁超时上限（`1..1440` 整分钟；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时设置都会导致预览与构建失败，且构建器会在每个门禁执行前重新验证由 Git 固定的门禁策略及脚本正文。失败或中断的脚本会使其后的每个门禁均标记为 `not-run`。每个工作区请只使用一种门禁定义方式。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

请在部署前阅读门禁结果与产物列表。清单描述构建了什么；守护进程的审计日志记录栈采纳了哪个发布。

## 了解构建内容与运行状态 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个技术栈。发布（release）是一个已存储的构建产物，可以部署到多个技术栈；构建或下载它并不会启动任何应用程序。请将这些观测维度区分开来：

| 证据 | 所确立的事实 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁及打包产物 |
| 当前技术栈清单 | 观测到的进程状态、应用程序数量及节点可达性 |
| 最近一次记录的部署 | 该技术栈最新的 `stack.start` 审计记录 |
| 认证证明（Attestation） | 探针在哪个技术栈、何时测量了什么指标 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询声明的 origin |

在 Console 中选择项目并打开 **发布**。**部署状态** 列出了项目的各个技术栈、部署位置、运行中/已配置的应用程序数量以及最近一次记录的部署。发布详情和技术栈详情中也会显示相同的视图。技术栈和发布链接将这些视图关联起来。产物列表统计的是在所选项目过滤条件下控制器上的存储数量，而不是活跃部署的数量。**高主机负载** 记录的是检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的技术栈，其中仅远程技术栈正在运行。`test` 旁边的历史发布记录并不能证明经过后续更新后，这些进程仍然在使用该构建。已更新的所有者（owner）会上报经验证的启动回执：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 和验证时间会随每次进程观测一并上报。只有当每个观测到的运行中应用程序都具有完整且一致的启动证据时，Console 才会显示 **启动发布已验证**。缺失的对等节点、旧版所有者、冲突的清单以及混合发布都会明确呈现。回执用于标识在启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求状态仍为未知，而不是已停止或空。启动回执信任节点、其进程所有者及本地文件系统；它们并非针对已遭入侵的主机或具有相同操作系统用户权限的其他进程的签名远程认证。

所有者还会独立于回执中的 `launchId` 上报应用程序当前的 `generation`。当所有者提供 generation 时，共享读取器要求两者相匹配。这涵盖了线程工作器、进程池以及没有单一主 PID 的纯工作器应用程序；`pid: null` 并不意味着此类应用程序已停止。子进程替换会使当前回执失效。对于已安装的应用程序，自动替换会在派生前重复执行原始可执行文件和加载器环境验证。成员关系稳定后，所有者会再次检查已安装的发布，并仅确认在整个检查过程中观测到的确切、存活的监控子进程和池工作器。文件变更、准入失败、工作器缺失或并发停止都会将原因明确保持为 **未报告**。因此，正常的工作器回收无需重启整个应用程序即可重新获得经验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态和请求的工作器数量仍作为独立的观测项保留。

陈旧或格式错误的 generation 无法通过正数 PID 来补救。不带 generation 的旧版所有者保留其基于 PID 的读取方式；没有主 PID 的应用程序将保持 **未报告** 状态，直到更新后的所有者能够观测到其启动。仅更新后端无法凭空生成这一缺失的证据。对于分布式技术栈，每个物理副本都携带各自的 generation 和回执；聚合行绝不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测数据足以解析报告；`2` 表示证据不完整，包括当前发布未报告或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出将 `inventory`、`history` 和按技术栈划分的 `runningRelease` 分开呈现。较旧的 `list` 和 `show` JSON 为保持兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 来标明其含义。

当启动证据缺失或安装内容可能发生变化时，请在该技术栈的“部署状态”行中使用 **检查已安装文件**，或在 CLI 中使用 `--inspect-installed`。这是一个可供查看者执行的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用程序。节点将其读取操作绑定到所有者对进程、启动时间和入口点的最新观测数据，随后对保留的归档文件和当前引导程序（bootstrap）计算哈希值。控制器会将归档的 SHA-256 **及字节数** 与每个匹配的项目清单进行比对。

结果会将保留的基础发布与已安装的修改项区分开来。引导程序发生变更或上报的框架构建不同会被标记为 **已修改**。复用的产物可能匹配多个发布：所有候选项都会作为不明确项保留可见。在冻结的安装上，`InstalledArtifactObservation` 最多还可能携带两个 `retentionPins`（来自私有 v2 回执的 `{ releaseId, manifestSha256 }`，在 `changed-during-inspection` 时清除），仅作为正向保留提示——绝非已加载代码的证明，也绝非允许删除未固定发布的许可。引导程序匹配仅代表部分安装检查；其他文件和已加载的内存尚未得到验证。磁盘观测绝不会创建启动回执。缺失归档、不支持的节点后端、不可用的构建时间戳、目录错误以及检查期间的变更都会被明确记录，而不会造成误匹配。JSON 会在不改变 `runningRelease` 的情况下添加一个独立的 `installed` 集合；存在修改、不明确项或检查不完整时，退出码同样为 `2`。

检查具有严格边界：每个节点扫描一次，最多 32 个应用程序句柄，每次安装最多 8 个归档，每个归档不超过 512 MiB，每个节点的归档输入总计不超过 2 GiB。归档子进程有 10 秒超时限制和受限输出；节点的磁盘工作有 45 秒超时限制。每个技术栈最多检查 16 个节点（并发请求数为 4），并会报告因时间预算而被排除的任何节点。更大规模的安装或缺失源码的情况需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **历史：test** 标签表示一条已记录的部署。**Git：已记录发布** 表示清单记录了正向的源码发布结果。**Git：未发布源码** 表示清单记录了负向结果，包括明确指向本地的源码。**Git：未验证** 表示构建器无法确认发布状态。这些标签描述的是源码证据，而不是在 localhost 上的执行情况、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 当前的分支和标签。仅凭缓存的远程引用无法确立发布状态。较旧的清单保留了其构建器所做的较弱的远程跟踪观测结果；升级 Console 不会强化或重写这些回执。请重新构建以获取新的观测结果。现有的 `requireOnRemote` 技术栈策略会继续评估已记录的结果，从而确保升级不会悄然使已固定的发布或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/技术栈，并选择最新的记录。冲突的记录或无效的时间戳仍会明确标记为不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `isGitOid`、`readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的技术栈和审计 API，而不会置备、启动、停止或部署任何内容；当签发者或部署运行的步骤报告 `remoteOutcome === 'unconfirmed'` 时，`preparationFromRun` 和 `deploymentConfirmed` 会将其拒绝。

## 依赖身份标识 {#dependency-identity}

进行本地 SDK 开发时，运行 `omnitron sdk init` 来安装或升级托管的 pnpm 钩子。在开发配置文件中，相对的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。使用 `omnitron sdk registry` 来切换为已发布的包，或使用 `omnitron sdk vendored` 来切换为已提交的归档包。

本地捆绑包携带工作区包以及本地 `file:` 归档覆盖配置。它会向 pnpm 查询有效的覆盖配置，验证每个归档的包名，并将其版本和 SHA-256 记录在 `BUNDLE.json` 中。目标端将安装这些完全相同的字节。缺失归档或位于其源工作区之外的归档会导致构建失败，而不会静默选择已发布的包。在捆绑包完成之前还会再次验证副本；在打包期间更改归档会导致构建失败。归档内容、解析配置以及锁文件同样参与应用程序构建缓存，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖配置。注册表版本覆盖配置也会一并保留。特定于平台的二进制文件会在目标端安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖项发布到 npm 后，请更新其版本和锁文件，移除其本地归档覆盖配置，并在部署前验证全新安装。

### 验证来自注册表的依赖 {#promoting-a-dependency-from-npm}

对于协同进行的 Xec 或 Kysera 发布，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签以及可下载的 tarball 可能会在不同时间变得可见。请从全新缓存中按包名和精确版本下载，以测试与安装时相同的索引。如果在 npm 接受上传后此读取返回 `ETARGET`，请保留原始回执并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将已下载字节的 SHA-512 与注册表完整性信息以及准备回执进行比对（Omnitron 0.4.49 固定了 Xec `0.13.11` 和 Kysera `0.10.8`）。当整批包均匹配后，一并更新清单和锁文件。任何最小发布期限（minimum-release-age）例外都应仅限定于精确、经过验证的包版本。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录运行两次构建。比对运行时、应用程序归档和静态资源，随后针对目标运行时测试所得归档的准入。在线发布注册记录将继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **部署**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程启动技术栈都会为其跨节点的置备和交付分配一个操作 ID。展开 **传输详情** 即可复制该 ID、时间戳或所选发布。共享同一主机和应用程序名称的两个技术栈拥有各自独立的观测记录。每个技术栈、节点和应用程序的最新报告保存在控制器内存中。较早版本的控制器可能会提供不带工作区身份标识的报告。Console 会将这些报告置于显式控件之后。使用 **审计** 查看已记录的启动操作，并使用 **发布** 查看进程加载了哪个产物的证据。

## 验证关联的源码检出 {#validate-linked-source-checkouts}

开发阶段的应用程序可以共享同级目录的 Omnitron 源码检出。发布构建器会通过固定提交的干净克隆来复现该相对布局。应用工具链也可以通过仅限 Node 的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的校验逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具还必须检查已安装的链接和包清单是否存在。已发布的依赖不需要同级源码检出布局。请勿用允许的链接数量来替代此校验：新增一个框架模块并不会改变布局是否可复现。

在首次带作用域的注册表迁移期间校验已打补丁的前驱锁文件时，`@omnitron-dev/omnitron/source-layout` 还会导出 `previousPrismLayout(lockfile, selector, digest)`（要求提供精确的 `'@omnitron-dev/prism@<semver>'` 选择器，以及与锁文件 `patchedDependencies` 和每个 Prism 快照的 `patch_hash` 相匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 仍会拒绝候选发布上的所有本地 `@omnitron-dev/*` 补丁。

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

证明（attestation）记录了探针在指定栈上对某个发布的测量结果。仅凭构建成功并不能证明已部署的应用程序能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会将该发布自身的探针暂存到栈所在节点上，并在其部署租约下运行。探针的具体实现由项目提供。守护进程会记录探针结果以及探针来源的溯源信息。

如果要提交已采集好的结果，请使用：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请只选择一种输入模式：`--on-node` 或 `--from`。守护进程会结合部署历史校验认证的时效性。已记录的探针失败仍为失败状态；存储该结果并不会将其变为通过的门禁。

## 在机器之间迁移发布 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将对应凭据保存在保险库（vault）中。传输命令使用该产物存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在本地使其可用之前校验收到的发布。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

单个 S3 存储桶可以服务于不同机器上的构建器。如果构建器可以直接访问，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上为构建器配置本地端点；在其他构建器上，则在守护进程配置中添加通往同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一条私有转发套接字。CLI、构建任务和 Console 共用同一套配置。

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

该 SSH 服务账号只需要对声明的数字回环地址和端口进行本地转发的权限，请将其密钥限制为仅允许该目标地址。保持 Shell 会话、代理转发（agent forwarding）、PTY 和远程转发处于禁用状态。加密的私钥可以在 `ssh.passphrase` 中指定一个保险库条目。在启用该路由之前，请通过节点注册信息或其他受信任通道核验 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方限制在其自身项目的对象范围内，并为读取方仅授予拉取已验证发布所需的权限。

运行 `omnitron release preflight` 或打开 **发布 → 构建发布** 即可查看已配置的目标位置。此检查仅读取配置。要确认实际交付能力，请发布一个经过检查的发布，在另一台主机上拉取它，并比对索引的 SHA-256。关闭的 SSH 路由会中止传输。重复该操作会核对 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入凭据，并为其消费方签发只读凭据。授予写入方对其项目对象的条件 PUT 和 GET 权限，并将管理员身份保留在存储主机上。在分配工作配置文件之前，请使用合成发布验证访问控制：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且匿名 GET 已知索引必须失败。在每台参与主机上拉取后以及传输中断后，均应比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。同时为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 和 PTY 分配。为每个节点签发单独的密钥，并确保该账号可以读取授权公钥。确认生效的 `sshd -T -C` 策略，并分别测试允许的目标和被拒绝的目标。将 SSH 凭据和 S3 凭据分别保存在各自节点的保险库中。

除了与条件写入的兼容性之外，还需核查 S3 服务器的安全支持状态。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的无签名尾部（unsigned-trailer）写入。仅靠隔离的存储桶和私有网络并不能验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的产物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，清理（prune）命令仅报告将被移除的内容。通过 RPC（`OmnitronRelease.prune`）以及在 Console 的 **发布 → 清理** 中执行删除时，需要提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 会被拒绝），并支持按项目范围执行。应用清理会保护最新部署记录以及活跃栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作进程或消费方证据）中所引用的发布。如果该历史不可用，或某条已记录的发布没有身份信息，常规的应用清理将会拒绝执行。此类保护并不证明当前进程的身份；在删除前请显式保留恢复产物并排查带外（out-of-band）部署。

保留产物只是恢复工作的一部分。旧版应用程序还必须与当前数据库模式兼容，请参阅[生产就绪](../deployment/production-readiness.md)。

### 确认后归档退役 {#post-confirmation-archive-retirement}

在控制器的默认守护进程私有发布存储中（只要设置了 `OMNITRON_RELEASES_DIR`、存在正在运行或排队的构建、审计不可用，或者任何栈存在未完成的操作、不完整的放置证据或未确认的应用发布，则会跳过），一次新的已确认部署或交接会自动退役未被引用的过时应用归档：

- **受保护集合：** 按物理项目（`project` + `omni` 标识）保留最新的 5 个完整构建，以及活跃栈选择、启动确认、活跃部署目标与回滚发布、工作进程/消费方发布、导入的生产方链、带有 `src/` 的源码检出和活跃的 `files:job:*` 传输任务。
- **已消费的授权释放：** 仅当沿未中断的已确认部署链向后追溯至少两次已确认替换（`depth >= 2`，以保留回滚能力），并对照物理发布目录 inode 验证唯一的已完成传输任务后，才会释放已消费的 Files 发布授权。
- **原子分离与接收方回收：** 在 SQLite 写锁保护下重新检查所有权，将 `<release>/artifacts` 原子重命名为 `<release>/.retired-artifacts`，并且仅取消链接经过验证的 `.tar.gz` 归档（对损坏或不完整的归档进行隔离，而不是直接擦除未经验证的字节）。发布目录、`statics/` 网关路径、`manifest.json` 和准备日志均保持完整，已安装的工作进程目录树不受影响，已退役的发布会从可部署列表中移除（`loadRelease` 会以 `'The release archives have been retired'` 拒绝加载），其结果会作为 `release.retention.archived` 或 `release.retention.deferred` 记录到审计日志。在已确认的控制器晋升在本地退役过时归档后，控制器还会通过 `OmnitronFileNode.confirmArchiveRetirement` 通知空闲的接收从节点（当未设置 `OMNITRON_RELEASES_DIR` 时），通过 `O_NOFOLLOW` 描述符遍历安全分离并移除已验证的过时发布归档及已确认停止的安装目录树（审计记录为 `release.retention.recipient-archived` 或 `release.retention.recipient-deferred`），并在后续已确认启动时重新处理最多 4 个最旧的延迟接收方清理任务。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调和容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。其命名空间取自已注册的项目名称，转为大写并将标点符号替换为下划线。环境变量的值使用该栈实际的容器前缀。因此，名为 `sample` 的项目会收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

这一契约使私有应用既可以作为集成测试床，又无需将其身份信息写入框架内部。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器构建产物中，并交由守护进程在其保险库中保管传输凭据。常规 CLI 和 Console 流水线仍然是运行和跟踪部署的入口界面。

### 验证部署回执 {#deployment-target}

流水线可能在暂存构建后成功结束。要判断它是否也激活了目标应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数回答了三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、操作员提交、修订版本和产物摘要。节点必须与该步骤匹配。 |
| 这是经过评审的请求吗？ | `matchesDeploymentRequest` 比较运行 ID 与流水线 ID、预期的定义修订版本、目标以及可选的评审摘要。参数化运行不符合条件。 |
| 是否报告了激活状态？ | `deploymentConfirmed` 要求整个运行和单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 及匹配的 `deployment`。 |

对带作用域发现的前两项结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关行。已保存的路由本身不授予任何权限。有关当前进程状态，请参阅[正在运行的发布](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定版本的项目与运行时提交 |
| `omnitron release list` | 列出控制器产物及已记录的部署历史 |
| `omnitron release status <project>` | 查看栈放置情况、进程状态及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁与产物 |
| `omnitron release attest <id>` | 记录某个栈的探针结果 |
| `omnitron release push <id>` | 上传至已配置的产物存储 |
| `omnitron release pull <id>` | 拉取并验证已存储的发布 |
| `omnitron release prune` | 预览或执行保留清理 |

在任意命令后使用 `--help` 可查看其完整选项列表。

## 在不破坏运行中发布版本的情况下准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个按包版本与产物摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。重新打开一个已准备好的远程发布版本会复用其记录的应用路径（包括主路径 `directory`/`treeSha256` 以及托管交接路径 `requestDirectory`/`requestTreeSha256` 加上 `installationDigest`），并在提取或触碰任何应用**之前**校验完整的目录、账号和配对映射——拒绝任何已变更的配对或目录不匹配，而不是额外分配 UUID 冲突目录。失败的传输、归档校验或目标检查都会将现有应用文件保留在原位。受检发布版本在到达时绝不会安装包。显式的旧版开发包路径具有单独的安装和引擎检查；它不是被拒绝的受检发布版本的回退方案。

安装回执记录了未变更的应用 SDK 与载荷、生产方和消费方身份、精确的执行目标以及物理所有者绑定。即使另一个所有者的回执具有相同的 SDK 字节，复用它也会被拒绝。准备阶段不会求值应用模块。已安装的条目在引导自省或脚本执行之前必须通过其回执检查；缺失或被修改的回执无法静默地将其转换为开发应用。

对于每个节点，所有选定的产物都必须成功安装并迁移，然后才能发布新的启动定义。如果某一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更并备有经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明运行中的进程已回滚；请检查应用健康状态以及部署结果。

### 超前于当前运行检出构建 {#published-source}

假设一个干净的已注册检出需要保持在修订版 A，而其已发布分支已准备好用于修订版 B。对于单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它只接受以下三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的不同提交。本地远程跟踪引用以及远程通告的分支都必须指向 B。 |
| `remoteSha256` | 经批准的拉取 URL 的小写 SHA-256，末尾无换行符。该远程必须只有一个拉取 URL 和一个完全相同的推送 URL。 |

签发方会从经过验证的跟踪引用构建一个干净快照，同时保持已注册检出及其依赖项原封不动。在分发之前对任一修订版或远程的变更都会阻止此次更新。在审查、准备、激活以及回复丢失后的对账阶段，请始终保持相同的策略。事后的分支变更无法告诉你已分发的操作是否已经运行。在做出其他决定之前，请先检查其回执。

该模式排除 `--watch`。省略 `publishedSource` 则会跟随本地分支。对于后端交接，请单独验证任何[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发方构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，先在固定的修订版上预览构建将会运行哪些测试门禁：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 会将该构建绑定到该精确选择；请注意，没有 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门禁的项目会公开 `scripts/gates.mjs --only=...`。导入生产方产物的栈还可以在 `StackReleaseRequirements` 中强制执行 `release.requiredProducerGates`。
- **签发方构建与离线注册表包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布版本构建委托给已注册的签发方节点（在解析测试基线前先校验 `--run-id`，在校验签发方构建回执前排空完整的 stdout 流，并且只要任何远程步骤以 `remoteOutcome === 'unconfirmed'` 结束就扣留 `releaseBuild`；或者使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于没有实时注册表访问权限的 Linux x64 签发方构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 校验：**
  `inspectReleaseArtifact` 会同时校验静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置（Vendored）SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 内置一个干净的 Omnitron 修订版，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费方栈切换到新的注册表 SDK 发布版本之前，先使用 `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` 准备其回滚快照，然后使用 `omnitron sdk registry --prepared <token> [--start-stopped] --check` 检查生成的已准备令牌（`--prepare` 与 `--check` 互斥，且 `--previous` 需要配合 `--registry-artifacts` 使用）。

### 不可变静态资源池 {#immutable-static-asset-pools}

为防止用户在前端部署期间保持打开的标签页时出现 `ChunkLoadError`，请将先前带哈希的资源保留在主机位于 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可变资源池中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每个请求都会声明 `(project, stack, app)` 所有者以及完整目录的 SHA-256 清单。发布过程会拒绝字节不同的 URL 冲突，为崩溃恢复记录持久的待处理清单，并为缺失的资源提供带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页）。服务器端部署脚本可以使用 `@omnitron-dev/omnitron/operations` 中的 `RemoteDeployer.carryPreviousBuildForward`（作用域限定于所有者）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 以及 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点提供流量期间暂存网关 {#prepare-gateway}

对于直连网关，请在**首次**文件投递期间请求暂存。从已构建且带有经审查应用策略的控制器检出出发，停留在准备阶段以在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线时校验候选目录树。已有的准备状态会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及经审查的源目录树和目标目录树。回退操作也会检查所选代次。

如果发布版本更改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。请在首次准备时将其与 `--stage-direct-gateway` 一同包含。在已挂载的目录树中，仅允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须以只读方式保持挂载在同一个网关容器中。

在保留的停机状态期间，接收方会校验已挂载的字节，测试配置，并在校验通过后允许执行一次重载。它必须观察到同一个 master 进程下稳定的替换 worker 进程。网关维护隔离（fencing）在部署和通知键上使用 Redis Lua 比较并交换（compare-and-set），并且主机升级和应用发布都会在同一个网关代次与探针令牌下校验 `/` 和 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退页）。应用发布分发使用 `OmnitronProject.dispatchReviewedRelease`（绑定单次使用的控制器尝试计数器，使中断的分发可以安全地恢复一次，要求至少间隔 5 秒的 3 次全新健康观测，并校验 `builder.sdk` 和 worker 池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果回复缺失或 worker 发生漂移，请保留两个构建版本、停止记录以及接收方日志。在执行其他操作之前先对账该操作。切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，而不修改线上选择器或运行中的应用。控制器和接收端 CLI 都可以审查单次仅限静态内容的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审查和重试时省略 `--stage-direct-gateway` 与 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审查会校验原始请求、接收方上两个已安装的应用目录树、线上选择器以及拒绝证据（协议 1 会检查与归档大小和 SHA-256 匹配的单个未触动被拒上传；协议 2 会校验带类型的拒绝印章）。重试仅会暂存静态目录树，而不会重新安装应用、切换选择器或重载网关。

对于保留容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和实时挂载文件审查并认证单次本地 `lua/*.lua` 变更。在没有活动基础设施监视器的已禁用本地栈冷启动后，首先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审查保留的容器（该命令会标记 `coldGateway: true` 并要求显式的 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关后，应用会保持停止状态（`savedStart: null`，`launch: "separate-review-required"`），且不会授权启动、SDK 更新、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并提供包含所有者和固定源清单的 `--request`。回执会报告新增和复用的文件。这可以在跨版本切换时为浏览器保留旧的带哈希分块。

该部署协议使用作为已注册服务账号运行的隐藏接收方命令，配合私有的 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 限制）并在发布前执行描述符身份检查：`omnitron fleet verify-published` 校验两个已安装的应用目录树及所有者证据，`omnitron fleet probe-static` 检查服务账号与私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理经批准的发布。请运行经审查的部署工作流，而不要手动调用这些工作器。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同版本 SDK 回退发布（`xec recovery-handlers`）、校验历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控的守护进程升级之前，Omnitron 会将当前正在提供服务的应用清单与新守护进程从磁盘加载的配置进行比对。如果发现缺失的应用或过期的发布路径，预检将在停止守护进程前失败。分叉守护进程实际使用的 Node 可执行文件会被捕获并在受控重启时复用，而不会修改宿主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复完成后，特定于应用的健康检查必须通过。

未配置运行时的新节点默认使用 Node 22.23.4。部署操作不会全局替换现有的运行时。在升级运行其他软件的宿主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
