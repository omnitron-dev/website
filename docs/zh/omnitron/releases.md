---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目与运行时提交进行构建，验证构建产物，在栈上完成证明，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建产物与部署产物分离开来。一次发布会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建过程在干净的克隆环境中运行，并保存其检查门禁、构建产物及清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器分配一个独立的读取器。在创建发布之前，验证所锁定的版本是否可用。

在你的 pnpm catalog 中提交确切的平台版本，以及由此生成的注册表锁文件。在本地框架检出环境中，`omnitron sdk init` 会为使用方仓库准备一个小型 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装依赖之前，先停止工作树中的应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选的包，并验证它们在工作区导入方中的物理路径解析。`.omnitron/dev-sdk` 下的私有配置会为常规安装、测试命令和 IDE 提供本地覆写和 pnpm 锁信息。编辑平台代码时请保持该命令处于运行状态。它会监听源码变更，等待构建成功，然后刷新已命名本地栈中启用了监听策略的受影响在线应用。Vite 前端可以通过常规的 HMR 路径提供所选包的已构建模块。省略 `--stack` 可自行控制应用重载。使用 `--no-watch` 可单独安装该配置。使用 `omnitron sdk dev --stack dev` 可恢复运行。已保存的选择会持久化，但监听程序是一个前台进程：当该命令退出时，它会随之停止。

更改选择时，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。这份恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或再次解析依赖，即可恢复先前的精确 SDK 字节内容。请将缓存放在空间足以容纳所报告保留字节数的开发卷上。当某个选择已处于激活状态时，显式的单次重建或经审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

对于 `8 MiB` 及以上的 `node_modules` 目录树，开发版和注册表恢复快照会使用 **SDK 恢复镜像格式 1**——由两个私有文件组成（`data` 作为顺序流，而 `index` 记录每页的 SHA-256 摘要、文件摘要、权限模式、时间戳、目录和符号链接）。还原格式 1 的快照需要支持镜像格式 1 的 CLI（早期目录快照仍然可读）。`omnitron sdk dev --prepared` 会并发读取实时安装目录和恢复镜像；`preflightRuntimeRegistrySdks` 会提前检查 Git 状态，并发验证最多三个独立的 SDK 根目录（`REGISTRY_PROJECT_CONCURRENCY = 3`），在每次完成时以及分配每个新槽位之前重新检查跨对等方的注册链接，在读取器之间共享确定性的已解析归档证据（`archiveScope`），并允许长目录遍历在较短检查完成时在运行边界（剩余 `>= 128` 个条目）动态借用空闲的工作线程。

自 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时给出已完成阶段的耗时与总耗时。清单盘点负责统计所选文件；保留阶段负责复制文件并校验副本；验证阶段负责复查原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项和生成的输出产物。

文件读取、输入检查、凭据哈希计算、归档验证以及独立副本复制均采用有界并发执行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程哈希计算，以及在验证已安装框架归档时共享文件描述符预算）。进度行在 `retain` 阶段至多每 2 秒报告一次、在 `verify` 阶段报告一次已完成的常规文件数、符号链接数和逻辑 MiB（涵盖包括已丢弃缓存候选项和克隆文件在内的逻辑字节数，而非物理磁盘占用）。恢复证明会按确定性顺序记录内容、权限模式和符号链接。如果复制失败，所有活动写入方会在删除私有暂存目录之前完成运行。恢复操作会拒绝外部修改，或无法确定归属的中断写入。在执行恢复前请停止源码使用方；超时并不能证明旧写入方已经停止。

对于有意停止的工作树栈，请先确认其上次停止保留了基础设施。针对该停止状态获取一份新的启动审查，然后将其摘要提供给 SDK 监听程序：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

监听程序会构建 SDK 并针对该停止状态请求一次启动。首批确认的应用代次将确立 SDK 凭据。如果响应丢失，请在重试前检查报告的状态。自行管理 HMR（`watch: false`）的应用会单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源和已验证的导入计数。添加 `--explain` 可执行离线诊断，对比本地注册表元数据、检出修订/树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（将较早的 macOS 凭据识别为 `device-changed-without-uuid`——新版 macOS 凭据会绑定 APFS 卷 UUID 与 inode，以便在重新挂载后仍可验证，并且 `verifyPreparedRegistryInputs` 支持从较早的设备号凭据迁移），而无需联系执行所有者（`admission: "not-checked"`）。
添加 `--stack dev` 可对照执行所有者当前的代次检查现有凭据，包括通过经审查的本地运行时准备期间记录的只读 `registrySdk` 基线验证的一系列已接受 `local-sync` 运行时更新（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，且绝不会修改安装凭据或授权 SDK 选择/恢复）。
若要在不触及其他栈的情况下，在未更改的已接受注册表 SDK 上确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的更改），请运行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
当带有已接受 `scopedReview` 的使用方检出推进到干净提交时，`xec update local-auto` 还可以在准备之前和激活之前分别通过 `omnitron --json sdk status --project-dir <root> --stack <stack>` 验证同一执行所有者上独立接受的 `stack-reattest`。
`sdk reattest` 和 SDK 过渡中的使用方仓库修订版接受与 `--show-object-format=storage` 匹配的 **SHA-1（40 位十六进制）** 或 **SHA-256（64 位十六进制）** 完整小写 Git 对象 ID——缩写哈希和标签会被拒绝，一次过渡或静态审查中的两个检出必须使用相同的使用方对象格式，而框架/运行时修订版（`--omni-commit`、`--reader-commit`、`framework`）仍保持为 40 个字符的 SHA-1。
在 `sdk registry --prepare/--check/--review` 期间检查锁定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**作用域注册表过渡时（使用 `--prepare` 或 `--prepared --start-stopped` 且没有先前的 SDK 启动凭据的 `omnitron sdk registry --previous-registry-artifacts --stack <name>`），规划器在跨最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）执行严格的精确 LF 文本替换内存验证后，可以在 `patches/<name>.patch` 下保留一个确切的已提交 `@omnitron-dev/prism@<semver>` 补丁（`<= 1 MiB` 的常规 Git blob，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；经验证的补丁会出现在 `plan.before.rollbackPatch` 下（包含在审查摘要中），而候选发布版本必须迁移到不同的 `@omnitron-dev/prism` 版本和框架提交，且**不包含**任何 `@omnitron-dev/*` 补丁。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md)。
在停止使用开发版 SDK 的应用后，选择与项目锁文件中的分发方式相匹配的命令。

| 项目分发方式 | 从开发状态恢复 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本和 SHA-512 与冻结的注册表锁文件一致。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装包文件以及传递框架依赖项均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，即可要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源码仓库。构建器会在安装项目之前检查归档文件。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重建构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出中的已注册目录读取 `omnitron.stacks.json`，然后应用生态配置文件中的声明，并在名称冲突时以生态配置文件为准。构建产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射。无效的栈文件会中止构建。

注册包含生态配置的目录。构建器会在所选提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，它会向仓库根目录方向查找最近的已提交 `pnpm-lock.yaml`。该锁文件所在的目录负责管理依赖安装、工作区构建和检查门禁。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖项。在打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖项仅由父工作区提供，则该检查会在写入归档之前失败。

使用已检入的锁文件及其锁定的包管理器，基于干净的项目和框架提交进行构建。跨构建、工作区解析、测试预览（`previewTests`）、构建产物检查、恢复资格验证（`probeCommit`）、远程部署和 Console 对话框的项目提交均接受完整的 **SHA-1（40 位十六进制）** 或 **SHA-256（64 位十六进制）** 小写 Git OID（由 `@omnitron-dev/omnitron/release-reading` 导出的 `isGitOid` 校验），并通过 `--no-replace-objects`、精确提交相等性校验（因此 40 位十六进制 SHA-1 无法前缀匹配 64 位十六进制 SHA-256 提交）以及要求 `projectCommit` 与 `testBase` 具有相同对象格式来强制实施；框架提交仍保持为 40 个字符的 SHA-1。干净框架包中的构建时间戳即为提交时间；发布记录会记载构建实际运行的时间。不含 Git 元数据的源码导出可以通过整秒级 Unix 时间戳提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比较两个独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限会导致哈希值发生变化。

相同的归档哈希用于标识所交付的字节内容。它们本身并不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖项可以在 Linux 上运行。在检查栈时，请使用启动凭据以及目标环境的运行时进行确认。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理功能均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容将存放在 `$OMNITRON_HOME/releases`（默认为 `~/.omnitron/releases`）。请在控制器和 CLI 的环境中同时设置该变量，以便将源码检出、已安装的构建依赖、日志和产物存放在专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是已存在的绝对路径。若磁盘不可用，操作将直接失败；Omnitron 不会创建替代挂载路径，也不会回退到系统盘。临时构建输出会使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会获得该私有目录；在正常完成、失败或取消时均会将其删除。若构建进程意外终止，可能会留下临时暂存数据。当测试需要创建 Unix 套接字时，请确保临时根目录路径尽量简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择归属于宿主机，单次构建的环境变量覆盖无法更改这些路径。更改目录不会自动迁移现有发布目录：请保留其中的产物与注册记录，并与正在进行的构建和部署协调任何迁移操作。运行中的控制器必须通过常规的、经过审核的激活流程来接收相同的配置。

### 验证独立工作副本 {#qualify-a-separate-working-copy}

在每个检出副本中，请使用项目锁定的 Node 目标版本和 pnpm 版本安装依赖，并保持 `verifyDepsBeforeRun: error`。将整个 `node_modules` 符号链接到另一个检出副本也会复用那个检出副本的工作区状态与链接；仅凭锁文件一致并不能使之成为当前检出副本的安装。请改为共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出的副本上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，请在安装时使用 `--offline`。缺少任何包都视为前置条件失败。请保持锁文件、压缩包完整性校验以及允许的构建脚本配置完好无损。直接运行底层测试二进制文件有助于诊断故障，但并不能证明常规的包管理器入口已通过检查。原生依赖项必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。若要进行发布，请提交预期的源码并使用现有的构建器。它会创建全新的克隆、从冻结的锁文件安装依赖，并记录已声明的关卡与产物。对于内置（vendored）的框架归档包，请提供其完整的源码修订版本以及包含该版本的本地仓库；构建器会重现并校验其字节内容。重现过程会在禁用 Turbo 缓存读取的情况下，执行框架声明的 `pnpm run build`（包括任何辅助生成/声明步骤），而不会替换为部分任务列表。在执行应用安装或运行关卡之前，重现结果必须与每个已提交归档包的 `SHA-512` 校验和相匹配。本地 Git 仓库也是受支持的源码来源，无需执行推送。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请将该修订版本所需的构建工具保留在隔离构建器的 `PATH` 中。如果其构建脚本会调用 `npx`，请一并包含与锁定的 Node.js 发行版捆绑的 npm CLI。在验证完整发布之前，请在相同的镜像中、使用相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执会标识所生成的产物。

隔离的控制器目录可将验证注册信息与输出排除在运行中控制器的注册表之外。请为该次尝试创建一个全新目录，保持其守护进程处于停止状态，并对两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

请注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 Monorepo 中。可通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（其必须是锁定提交中的常规 Git blob 对象）来声明关卡，但切勿同时使用两者。可选的 `omnitron.release.gateTimeoutMinutes` 将已声明的 `omnitron.release.gates` 名称映射到整分钟的超时期限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。在安装完成后以及**每个**关卡脚本运行前，构建器都会对照锁定的 Git 提交校验 `package.json` 中的关卡名称、超时设置、`omnitronEsbuildRecovery` Git 输入及脚本正文，以及 `scripts/gates.mjs` 的存在性与类型，以确保生命周期钩子无法在检出后篡改关卡策略。若两者均未声明，清单将记录为 `not-run`；存在产物并不代表测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的检查单独配置这些资源。

### 保留包管理器的解析语义 {#keep-package-manager-resolution-semantics}

经过检查的版本（checked release）会保留从其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm override 规则、规则顺序以及本地覆盖归档内容计算哈希。因此，带版本限定的文件、别名、特定父级选择器和依赖移除都会参与同一个构建标识的计算，而无需转换为其他包管理器的规则。在同一路径下更改归档字节会使复用失效；而在另一临时路径下使用完全相同的检出（checkout）则不会。本地覆盖归档必须保留在所选工作区内，并保持其已验证的字节内容不变。

可通过 npm 安装的源码包属于另一种输出格式，其支持的 override 形式更窄。具体而言，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套 override 还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样需要经过检查的版本路径：

```bash
omnitron release build <project>
```

该命令会为所选目标打包已验证的已安装依赖图，并不会放宽源码、锁文件、归档或运行时准入检查。请参阅原生的 [pnpm override 语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm bundle override 语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 和导出的清单中。请使用 Git 凭据助手或 SSH 代理进行身份验证。版本构建在克隆或记录远程地址之前，会拒绝包含 HTTP 用户信息、密码、查询参数或片段（fragment）的远程 URL。常规 SSH 用户名和本地仓库路径仍受支持。

已存在的不安全或格式错误的清单会被报告为 **无效清单（invalid manifest）**，并附带安全的拒绝原因，而不会被显示为未完成的构建。目录（catalog）会扣留其原始元数据，包括内嵌的生产者清单。准入检查会校验相同的标识，但不会更改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程地址创建新版本；直接编辑已选定的清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build（发布 → 构建）** 提交控制器构建任务。两者均向同一个 Netron 服务提交请求。返回的作业 ID 可在不同客户端之间唯一标识该任务。关闭客户端后，作业仍会继续在控制器的监管下运行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位和发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交将被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建任务，在单核 CPU 构建器上则为一个。可在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务的容量。其余项目将按提交顺序排队等待。取消排队中的作业会在依赖安装或执行之前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases（发布）** 视图中。全局工作区会展示跨项目的活跃作业。操作员可以取消单个作业，查看者可以查看作业进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称但省略其值。控制器重启后，最终清单会恢复构建结果；未完成的作业会被标记为已中断（interrupted）并可供检查，如需重试请发起新的提交。

#### 部署合格的版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台入口 `release build` 支持没有可用控制器的隔离 CI 构建器。配置好的共享 S3 兼容版本存储用于在构建器与控制器之间传输合格的版本。索引会在所有字节都到达之后再发布。当前的写入端通过 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交格式 2 索引。在相同 ID 下并发发布不同构建时，后发者无法覆盖胜出的载荷；对同一构建的并发度量（measurement）则会与当前索引合并。读取端在安装版本前会验证每个载荷和清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取端也兼容格式 1。未发生变更的旧索引会保持为格式 1；更新其内容或执行修复操作时，会发布经过验证的格式 2 快照。已安装的应用继续使用其本地选定的版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**Releases → Build a release（发布 → 构建版本）** 会提供 **Publish verified build to shared store（将已验证构建发布到共享存储）** 选项。两个客户端提交的是同一作业。所有门禁检查通过且所需产物构建完成后，即会开始发布。最终回执中包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 来对账已完成的构建。隔离的构建器仍然可以执行前台构建，并通过已配置机器上的 `release push` 发布其经过检查的目录。

**Releases → Deploy（发布 → 部署）** 以及堆栈的版本对话框均支持选择目录中的版本或输入精确的版本 ID。初始检查为只读操作。**Fetch and verify（拉取并验证）** 会将缺失的版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地堆栈暂存已安装的归档文件。不同堆栈上的操作员请求同一个缺失版本时，会共享同一次下载。未完成的本地目录会保留原样以便排查问题。显式执行 `stack start --release` 时，命令本身可从已配置的存储中拉取版本；而自动恢复则使用本地已安装选定的版本。

在启动过程中，交互式 CLI 和 Console 会显示所选项目、堆栈和版本的节点及应用实时观测状态。执行期间可以通过对话框打开堆栈。传输完成或进度源不可用并不代表启动已完成。部署完成后，请检查启动回执和应用就绪状态。回滚操作通过相同的准入检查和启动流程恢复至上一个已验证的版本。当迁移修改了持久化数据时，请检查数据库兼容性并保留堆栈专用的恢复点。

构建槽位与部署租约保护的是不同的资源。在互不重叠的节点上，各项目可独立部署。对于共享节点上的不可变部署，如果存在已识别的写入方，最多会等待 5 分钟。可在堆栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 时会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有租约的堆栈。等待期间会释放其他已获取的节点。争用解除后，在执行第一次变更之前会重新进行准入检查。未解决的远程命令需要进行排查。对于不可变部署，所有目标节点必须均可达，才能成功获取其租约。

控制面设计文档详细说明了共享主机上的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物在 `artifacts[].packageSource` 中记录了其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表。

每个声明的入口都会记录源文件路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和堆栈覆盖配置。指定 `--for <stack>` 时，会记录该堆栈的声明；未指定堆栈时，则会合并已配置的堆栈并拒绝存在冲突的绑定。该过程仅验证物理文件和已提交的源码字节，而不会求值运行应用或迁移代码。

程序溯源信息并不证明数据库中实际运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化，因此其指纹与不可变的迁移文件映射是分开记录的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版产物中缺失记录表示 **未知（unknown）**，而空的迁移文件映射并不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查编译后的模块、原生二进制文件或静态资源时，请使用公开的 `@omnitron-dev/omnitron/release-archive` 入口：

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

请从经过审查的版本选择中独立于待检查的存储获取 `trustedManifestSha256`。返回结果包括消费方产物、其原始生产者和目标环境、已验证的闭包，以及每个请求文件的大小和 SHA-256。可以使用 `releasesRoot` 覆盖默认存储路径。

检查过程会复用版本加载、有界解压和完整闭包验证逻辑。它允许目标环境与执行检查的机器不同，并且绝不会导入应用代码、启动执行所有者或记录安装。请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 时，单个文件最多读取 4 MiB，单次请求最多读取 16 MiB。除启动入口外，每次最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有的全树验证器资源限制仍然适用。

这仅能证明归档相对于受信任清单的完整性，并不能证明部署权限、版本门禁是否通过、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标环境的旧版归档将被拒绝。共享加载器会验证所选版本中的所有归档，因此如果存在缺失或损坏的同级产物，检查同样会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其编译后的代码、生产依赖、已安装的可选包以及已解析的对等依赖。构建时需匹配目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标。较旧的清单会显示 *Target not recorded*。JSON 输出中还包含 Node 可执行文件的摘要。

应用自身拥有完整的 SDK 和引导适配器。本地安装和远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖以及模块标识均保持构建准入时的状态。独立更新的执行所有者负责提供进程监管以及精确的 Node 可执行文件，而不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，可以不同。

两条路径均使用相同的有界归档解压与闭包验证机制。在执行前，它们会验证归档摘要与大小、编译后的启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。受检交付以离线方式运行，不会安装依赖或重新绑定依赖图。若出现不匹配，系统会拒绝该操作并说明原因；此时应针对所需目标重新构建，或修复声明的输入，而不要直接修改已安装的归档。

远程准入和受检交付使用同一套经过身份验证的原生所有者探测。它会验证已注册的监管器、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探测使用所有者实际的 Node 可执行文件来度量目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与各产物的生产方进行比对。框架提交一致不能替代这些证据；不同的框架提交是有效且允许的。

接收端后端从其经过认证的运行时提供解压器；所有者提供执行绑定。在交付、注册和启动前，系统会检查所有者 ID、PID 和控制器纪元。若遇到未知协议、耦合的守护进程或已变更的授权，系统会拒绝该操作。这些检查保留了现有的角色和接收方隔离要求，它们并不构成跨节点事务。较旧的所有者可以运行应用自身兼容的 SDK，而无需声明支持较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载无法通过认证。发布引导验证会按有界批次检查 Git 树，冻结应用验证会在单次遍历中计算 `treeSha256`（而经典启动会跳过冗余的预内省验证），启动后所有者还会验证应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际运行的发布版本区分开来。

### 在响应丢失后解读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已经启动了应用？控制器能否确认当前正在运行的是哪个发布版本？在重复执行启动前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方作用域内的诊断信息。它能够区分等待中的结果、超时、守护进程连接丢失以及配置变更。部分启动信息中可能包含在线应用数量。原始 CLI 输出保留在接收节点上。

当唯一尚未完成的检查项是首批 Docker 健康探测时，资源配置最多可等待两分钟。在安装应用前，它会校验相同的容器标识以及完整的配置结果。

### 固定本地栈 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者签出目录分离开来。所选的发布版本决定了后续启动所使用的归档和清单。已注册项目的配置仍会提供其工作目录、环境、数据位置和基础设施。从未选择过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标均会参与检查：仅更改链接无法在当前字节内容相同的情况下静默切换到另一份配置。每一个被使用的链接（包括目录路径中的链接）都必须处于跟踪状态；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同规则同样适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部的导入代码，以及缺少自身已验证绑定的 Git 子模块内的源码，都会被拒绝准入。

输入清单错误会中止准备阶段，而不会静默缩减待检查文件集合。由配置显式读取的普通被忽略运行时文件（例如本机密钥）仍属于运行时输入，其字节内容不会与发布提交进行比对验证。该例外不会使被忽略的导入代码或被使用符号链接的被忽略目标获得准入资格。源码回执并不对受信任配置代码可能读取的每一个外部文件或服务进行认证。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个打包入口以及完整的生产依赖图。引导应用必须自行解析兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内不同的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会验证归档并将其暂存到私有目录中。该操作可在栈正常提供流量服务期间运行。一次成功的准备操作可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但当前活跃应用仍在使用旧代码。对于独立拥有的本地栈，`declarations: "refresh-required"` 表示控制器需要来自该特定候选版本的声明，才能审阅基础设施保留方案。管理员可在当前部署继续提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请排查是否存在单个应用的捕获失败，重新检查准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审阅实际资源。需要停机的部署编排仍会报告该状态。
3. 从 `omnitron --json stack status <project> <stack>` 中记录当前选择，并确定应用维护窗口。若需保持数据库和其他栈容器继续运行，请先审阅 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 以相同模式执行。这会停止应用、禁用自动恢复，并保留基础设施所有权以及所选的发布版本。在继续下一步前，请确认每份停止回执。仅当已审阅的计划中包含容器移除时，才省略 `--keep-infrastructure`。请保留上一个发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及各来源特定的健康检查。后续的普通启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选 ID 和清单 SHA-256 存储在 SQLite 中。在应用定义变更期间，所有者会使应用保持隔离状态。如果在切换期间所有者丢失了确认消息，请先检查栈状态，再发出显式启动命令以完成操作。发布内容发生变更或缺失时，系统会阻止启动。

在测试控制器崩溃恢复前，请确认新代次的 `execution.recovery.status` 为 `ready`。停止或启动应用会使之前的证书失效。如果在生成下一个证书前发生崩溃，常驻所有者将继续为其应用提供服务，而监管器则会等待协调。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，并使用上一个发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续的重启行为。停机期间发生的数据库迁移、外部写入以及到达的事件需要单独的兼容性与恢复方案；代码回滚无法恢复这些数据。

本地固定需要在 macOS 或 Linux 上连接独立的执行所有者，并提供构建时记录的 Node 可执行文件摘要。由另一个控制器拥有的分配会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用这种发布选择机制。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能被固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、审阅后停止及显式启动流程。未固定的开发栈会在其已注册配置下使用相同的所有者契约。所有者必须通告支持 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 与 Console 的发布准入界面会显示哪些保留的注册项将被退役。较旧的所有者会在所选发布版本变更前报告所需的所有者升级。

1. 保留原有的配置、发布版本及数据恢复方案。准备新的配置和发布版本，包括所有导入应用的完整生产方归档。仅凭共享 worker 的脚本哈希无法固定其所导入的 SDK。
2. 审阅并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。所有者会验证精确的已停止代次、释放过时的源码监听、更新保留的定义，并退役目标图之外的注册项，随后准许按依赖顺序正常启动。日志、产物和基础设施均会得到保留。
4. 验证每个应用观测到的发布版本和健康状态。在控制器中断后，请检查实际的所有者状态并显式重试所选的启动操作。冷恢复会读取相同的 SQLite 选择记录。引导启动与自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复之前的配置并显式选择其上一个发布版本。之前被退役的注册项会从那些原始的密封产物重新创建。过期的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换；系统不会将其视为成功移除。

对于通告支持 `stoppedStackReconciliation` 的接收方，若要进行可逆的单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 支持使用 `--infrastructure preserve --add-application <name>`（适用于无启动依赖且无迁移的单个独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样一来，独立的开发栈即可提供 HMR，而共享服务栈则能保持其密封的生产方依赖图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次审阅后的停止操作。该机制并不提供持久化的公共单应用停止或源码选择能力，也无法在未审阅其所影响共享服务的情况下保证整栈切换的安全性。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。使用本地主机、将项目检出目录设为 `cwd`，以及设置 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用实测到的发布版本身份和入口点。打包后的静态 Web 服务器不会运行 Vite，也不提供 HMR；修改检出目录中的文件无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会改变其中所有应用的后续启动方式，并要求先对该栈执行经过审核的停止操作。`project reread` 会保留已选定的发布版本。目前尚无跨重启持久化的单应用工作树与发布代码切换机制。切勿私自替换已安装的有效载荷或重定义所属进程（owner）入口来模拟此类切换：这会绕过版本选择机制，且可能在恢复时丢失。

可靠的单应用切换需要在启动、重读和诊断中使用同一套持久化源码选择状态，并配合仅作用于所选应用的所属进程切换。它必须保留其他进程的身份，在控制器中断后依然有效，并保留先前源码以便回滚。在该契约实现并通过验证之前，严禁为修复前端问题而将包含共享科研服务或生产服务的栈切换至开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

使用方可以固定引用某个独立构建的生产方发布版本中的单个应用。该生产方发布版本必须已存在于控制器的发布版本存储中。可通过 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；控制台也会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。请将这两个值记录在使用方配置中：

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

通过常规的 `omnitron release build` 命令构建使用方。该命令会检查生产方门禁、归档大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧归档无法导入。使用方别名会更改应用在其栈中的名称，但不会重新构建归档，也不会替换生产方的 SDK。使用方会完整携带生产方清单字节及其归档，因此即使后续从存储中移除独立的生产方发布版本，使用方仍然保持自包含。嵌套导入会保留每一层生产方引用及其独立的门禁结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产方仓库与提交、SDK 提交、目标环境以及清单链。CLI 文本和 JSON 输出同样会显示每个应用的来源信息。使用方的顶层来源字段仍用于描述其自身的构建。这些均为记录下来的构建输入；当前启动时的实测情况仍保留在 **Deployment state** 中。

导入的应用目前采用经过验证的**本地**发布版本安装方式。请按前文所述准备并选定使用方发布版本。生产方的 Node 可执行文件、ABI 和平台必须与本地执行所属进程相匹配，且其自身的适配器与依赖项必须保留在归档内。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆写 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用文件监视器。

准备阶段会在不执行生产方引导程序的情况下验证代码。在通过正常应用生命周期获取到其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被明确报告。替换已选定的发布版本时，迁移检查会比对实际的生产方包及其现有的迁移文件。若缺少先前溯源信息或已应用的迁移发生变更，更新将被阻止。

导入应用的远程部署会在任何资源置备或注册变更之前遭到拒绝。它需要由生产方捕获的部署声明以及兼容的远程所属进程；本地导入并不授予这些能力。较旧的本地所属进程可能可以运行经过验证的包，但不会上报启动回执。已选定的发布版本和经检查的文件仍是有价值的证据，但二者都不会被视为已确认的当前进程身份。

### 在本地 Docker 服务中挂载发布制品 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用随应用制品一同分发的静态文件时，可以使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定引用应用下的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布版本构建器会包含所引用的制品、检查挂载声明，并记录所有已声明的迁移程序。构建首个使用方发布版本无需正在运行的栈或现有的使用方安装实例。

在启动栈之前，请先准备并选定使用方发布版本。Omnitron 会验证已安装的有效载荷，并将其目录以只读方式挂载到 `target`。CLI 和控制台中的栈诊断会指明仍在等待版本选择的应用、服务和目标路径。在制品尚未安装之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用的来源信息 {#read-the-executing-applications-origin}

打包后的应用可以通过公共入口点 `@omnitron-dev/omnitron/runtime`，将其持久化输出与启动时准入的程序字节关联起来。在急切初始化提供者（eager providers）初始化之前，正常的 Omnitron 引导程序会通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会使 Titan 本身产生对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两种明确的状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的有效载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执相匹配。 | 将生产方与使用方身份随新输出一并记录。 |
| `unavailable` | 开发环境或旧版安装缺少兼容的来源契约。 | 报告来源未知，或拒绝需要来源信息的操作。 |

格式错误的元数据、被修改的有效载荷或不匹配的运行时都会抛出 `RuntimeOriginVerificationError`。这些失败情况绝不会降级为不可用上下文（`unavailable`）。经过验证的引导子进程必须从同一已校验安装中加载编译后的模块。工作树开发模式则保留其常规的加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的制品会保留原始生产方的发布版本、清单、归档、项目提交和 SDK 提交。使用方则会单独记录选定的发布版本和应用别名。本地准备与远程回执生成使用同一套来源映射。当兼容的所属进程验证某个使用方绑定时，CLI 和控制台会将其应用归组到该选定发布版本下，并在展开的证据中保留各自的原始生产方。因此，同一个使用方发布版本中的不同生产方不会被误判为冲突部署。缺失或格式错误的使用方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。远程导入仍受前述部署限制约束。

`ownerAttestation` 明确为 `null`：启动时的有效载荷验证既不是进程所属方启动回执，也不是对运行中内存的持续验证。较旧的所属进程可能会执行该应用，但不会上报其启动身份。应用 SDK 无法增添所属进程本身不支持的能力。

对于独立编译的脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本均不能替代该验证。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需引入文件系统或进程 API。解析操作仅校验六个身份字段；它既不会准入制品，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前先使用此上下文提交一个摄取会话，并在整个下游处理过程中保留该会话身份。切勿使用当前聚合器的运行时去重新标记历史数据行或其他生产方的消息。请将缺失的历史证据保持为显式状态。

### 打包项目专属发布版本 {#package-a-project-specific-release}

当项目需要添加自有的签名清单或原生制品时，请使用无界面的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接，会对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他创建机制会保护已存在的发布版本不被覆盖。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选定的项目提交将决定控制器获取框架的方式。

- **包注册表。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，依据锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需在同级目录准备 Omnitron 检出副本。归档包必须包含完整的 `gitHead`；缺少该证据的旧版本包无法确立其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball。使用 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从选定源码独立构建该提交，将包内容与归档包进行比对，校验锁文件中的 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管平台或分支名称。消费项目编写的清单本身无法证明包来源。
- **链接的检出副本。** 在框架开发期间，可将工作区链接指向单个 Omnitron 检出副本。控制器会从其干净克隆中构建所链接的包。混合使用链接的框架包与注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留下来的清单表示打包已完成，但并不表示该发布通过了检查。CLI 和 Console 都会解析相同的已记录门禁与产物结果。`release build` 仅在所有已记录检查均通过且没有任何产物失败时以 **0** 退出；若有检查或产物失败则以 **1** 退出；若存在缺失或未完成的检查（包括 `--skip-gates`、超时以及被终止的检查），则以 **2** 退出。失败的优先级高于未完成的检查。信号中断及更早阶段的构建异常会保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志以及各项结果以供诊断。构建检查通过并不意味着已获得部署授权：在选择发布版本时，仍会执行目标环境、来源、运行时、角色及生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个独立的关注点。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像和本地仓库都遵循同一套契约。官方包的仓库地址只是其元数据提供的默认值，而非平台硬性要求。

将项目默认配置与其现有的发布门禁一起保存在工作区 `package.json` 中：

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

`repository` 用于选择实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不代表默认使用 `main`。配置从选定的项目提交中读取。选择遵循以下唯一顺序：构建覆盖选项、已提交的 `omnitron.framework`，最后是已锁定框架包的仓库元数据。缺少仓库元数据的旧版本包会使用构建器包所声明的仓库。链接开发模式会使用其链接的检出副本，除非显式选择了其他来源。无效的显式配置会直接失败，而不会静默切换到其他来源。

在单次构建中有意指定的覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的管理员会话以及持久化审计意图。针对 Git、包管理器或解释器的源码脚本及环境设置可以控制器操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册的项目。本地 CLI 以调用方操作系统用户的现有权限运行；环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成服务和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验同一份请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据；它不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下暴露了相同的选项。普通构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用和精确提交。覆盖配置会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及任何必需的引用。若当前没有管理员访问权限，或旧版控制器未声明支持该功能，Console 会禁用覆盖选项；这些控制器会保留原有的来源选择行为。
凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求之前被拒绝。

注册表下载使用 pnpm 自身的配置、身份认证和 HTTP 客户端。干净的选定工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 和代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包的生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须在用于确立包身份之前与已提交的 SHA-512 匹配。

请在未设置 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 仓库/对象重定向的常规环境中运行控制器。源码校验会拒绝这些覆盖，因为它们可能改变被检查的仓库对象。发布执行器会继承环境中的键。若内部注册表请求需要移除某个键，系统会在启动工作进程之前拒绝该请求；部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置依然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出副本会提供其选定的提交；克隆这些本地输入并不需要可达的项目托管服务。当 SDK 提交仅在构建机上可用时，显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净克隆、执行冻结安装与已声明的门禁，并校验归档包内容。这仍要求具备预先准备好的依赖项或可访问的注册表；选择本地 Git 并不会凭空提供缺失的包。如需完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具。

源码是否已公开发布是一项独立的构建时观测状态。本地仓库即使未在远端发布，也可以成为有效的构建输入。网络故障或祖先关系不可用属于**未验证**，而不是该提交未发布的证据。仅凭缓存的远端跟踪分支本身不足以证明已发布。堆栈的 `release.requireOnRemote` 策略决定了部署是否要求确认已发布到远端。当该项省略或为 `false` 时，发布状态不是前置条件；但发布版本仍必须满足所有其他要求。显式设置为 `true` 时会强制执行该策略，包括导入的生产者。来源覆盖不会跳过门禁、校验和检查或该策略。这些状态从不指示应用程序正在何处运行。离线使用还要求所选源码、依赖项及已声明的门禁在该环境中均可用。

在 Console 的 **Releases → Built with** 页面以及 CLI 命令 `omnitron release show` 中，均可查看框架来源和包数量。在 CLI 中使用 `--json` 可检查记录的 npm 版本和完整性摘要。在远程堆栈上，基于注册表的发布版本需要经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 保持为生产者所标识的精确打包依赖图；无需与执行所有者使用相同的 SDK 提交。仅升级后端可能会让旧版执行所有者继续管理应用。

发布准入通过与安装相同的已注册 SSH 凭据、主机验证以及私有 Netron 端点获取原生证据。它不会依据公开的守护进程版本推断兼容性，也不会要求应用使用控制器的 SDK。当前的远程托管所有者探针支持 Linux systemd 安装；本地安装则会在本机验证其驻留所有者和原生可执行文件。变更所有者或控制器授权都会使该证明失效。不可用的所有者、不完整的目标环境或耦合的守护进程都会在执行任何迁移或应用重启之前触发拒绝。请修复所述条件并重新执行发布检查；修改构建时间戳无法确立兼容性。

固定 `--project-commit` 可复现构建。对于链接来源，`--omni-commit` 用于选择修订版本。对于注册表包，它会校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会为该堆栈的网关环境包含静态资源包。部署会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载某个构建的旧版网关。缺失的 `current-<project>-<stack>` 链接不会指向其他构建：原挂载点仍会受到保护，不会被保留清理机制删除。当新版本构建发布时，现有浏览器标签页仍可继续访问其带内容哈希的资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的堆栈的已验证发布版本。

要将工作区现有的检查脚本作为发布门禁运行，请在工作区 `package.json` 中声明这些脚本的名称。例如，当两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个脚本都会通过 `pnpm run` 按顺序运行，并受单门禁超时限制（`1..1440` 个整分钟；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 都会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时时间会导致预览和构建均失败，且构建器会在每个门禁执行前重新验证由 Git 固定的门禁策略和脚本正文。若某个脚本失败或被中断，后续每个门禁都会被标记为 `not-run`。每个工作区只应使用一种门禁定义。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请先阅读门禁结果和产物列表。清单描述了构建的内容；守护进程的审计跟踪记录了堆栈实际采用的发布版本。

## 了解构建产物与运行状态 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个堆栈（stack）。发布版本（release）是一个可部署到多个堆栈的已存储构建产物；构建或下载发布版本并不会启动任何应用。请将以下观察项区分开来：

| 证据 | 所确立的事实 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁及打包制品 |
| 当前堆栈清单（Current stack inventory） | 观测到的进程状态、应用数量与节点可达性 |
| 最近记录的部署 | 该堆栈最近一条 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个堆栈、什么时间测量了哪些指标 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的远端仓库（origin） |

在 Console 中选择项目并打开 **发布版本（Releases）**。**部署状态（Deployment state）** 会列出其堆栈、放置位置、运行中/已配置的应用数量以及最近记录的部署。同样的视图也出现在发布版本详情和堆栈详情中。堆栈链接和发布版本链接将这些视图关联起来。制品列表统计的是控制器上在所选项目过滤条件下的存储数量，而不是活跃部署的数量。**主机高负载（High host load）** 记录检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的堆栈，其中仅远程堆栈处于运行状态。`test` 旁边的历史发布版本并不能证明在后续更新之后，这些进程仍在使用该构建。更新后的进程属主（owner）会上报经过验证的启动回执（launch receipt）：发布版本 ID、原始清单 SHA-256、制品 SHA-256、启动 ID 和验证时间会随每次进程观测一并传递。只有当每个观测到的运行中应用都具有完整、一致的启动证据时，Console 才会显示 **启动发布版本已验证（Launch release verified）**。缺失的对等节点、旧版属主、冲突的清单以及混合的发布版本都会保持明确显示。回执标识的是在启动时准入的制品，它不会持续检查已经加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达节点或失败的清单请求仍保持未知状态，而非已停止或为空。启动回执信任节点、其进程属主和本地文件系统；它们并非针对被攻陷主机或具有相同操作系统用户权限的其他进程的签名远程证明。

属主还会独立于其回执的 `launchId` 上报应用当前的 `generation`。当属主提供 generation 时，共享读取器要求两者必须匹配。这涵盖了线程工作器（thread worker）、进程池以及没有单一主 PID 的纯工作器（worker-only）应用；`pid: null` 并不意味着此类应用已停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生前重复原始的可执行文件与加载器环境验证。成员关系稳定后，属主会再次检查已安装的发布版本，并仅确认在整个检查过程中观测到的准确、存活的监控器（supervisor）子进程和进程池工作器。文件变更、准入失败、工作器缺失或并发停止都会使原因明确保持为 **未上报（unreported）**。因此，正常的工作器回收可以在不重启整个应用的情况下重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍是相互独立的观测项。

过时或格式错误的 generation 无法通过正数 PID 来挽救。没有 generation 的旧版属主会保留基于 PID 的读取方式；没有主 PID 的应用将保持为 **未上报（unreported）**，直到更新后的属主能够观测其启动为止。仅更新后端无法凭空生成这一缺失的证据。对于分布式堆栈，每个物理副本都携带各自的 generation 和回执；聚合行绝不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测结果足以得出报告；`2` 表示证据不完整，包括当前发布版本未上报或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出将 `inventory`、`history` 和按堆栈划分的 `runningRelease` 分开。旧版 `list` 和 `show` 的 JSON 为保持兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当缺少启动证据或安装内容可能已发生变更时，请使用堆栈“部署状态”行上的 **检查已安装文件（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。这是一个供查看者使用的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取操作绑定到关于进程、启动时间和入口点的最新属主观测结果，然后计算保留归档与当前引导程序（bootstrap）的哈希值。控制器会将归档的 SHA-256 **及字节数** 与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装的修改区分开来。引导程序发生变更或上报的框架构建不同，均标记为 **已修改（modified）**。复用的制品可能匹配多个发布版本：所有候选版本都会以存在歧义的形式保持可见。在冻结安装（frozen installation）上，`InstalledArtifactObservation` 还可能携带最多两个 `retentionPins`（来自私有 v2 回执的 `{ releaseId, manifestSha256 }`，在 `changed-during-inspection` 时会被清除），仅作为正向保留提示——绝不作为已加载代码的证明，也绝不代表允许删除未固定的发布版本。匹配的引导程序只是部分安装检查；其他文件和已加载的内存尚未得到证明。磁盘观测绝不会创建启动回执。缺失的归档、不受支持的节点后端、不可用的构建标记、目录错误以及检查期间的变更都会保持明确报告，而不会变成错误匹配。JSON 会增加一个单独的 `installed` 集合，同时不改变 `runningRelease`；存在修改、歧义或检查不完整时同样以 `2` 退出。

检查操作设有边界限制：每个节点扫描一次，最多 32 个应用句柄，每次安装最多 8 个归档，单个归档最大 512 MiB，每个节点归档输入总量最大 2 GiB。归档子进程具有 10 秒超时限制和受限的输出；节点的磁盘工作具有 45 秒超时限制。一个堆栈最多通过 4 个并发请求检查 16 个节点，并会报告因时间预算而被排除的任何节点。更大规模的安装或缺失源需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **历史记录：test（History: test）** 标签表示一条已记录的部署。**Git：已记录发布（Git: publication recorded）** 表示清单记录了正向的源码发布结果。**Git：未发布源码（Git: unpublished source）** 表示清单记录了负向结果，包括显式的本地源码。**Git：未验证（Git: unverified）** 表示构建器无法确立发布状态。这些标签描述的是源码证据，而非 localhost 上的执行情况、制品库上传状态或 Git 服务器当前的可用性。

新构建会查询所声明远端仓库（origin）当前的分支和标签。仅凭缓存的远程引用（remote refs）无法确立发布状态。旧版清单会保留其构建器所做的较弱的远程跟踪观测结果；升级 Console 不会强化或重写这些回执。如需获取新的观测结果，请重新构建。现有的 `requireOnRemote` 堆栈策略会继续评估已记录的结果，从而确保升级不会静默地使固定发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/堆栈，并选择最新的记录。冲突的记录或无效的时间戳会保留为明确的不确定性；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `isGitOid`、`readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合使用现有的堆栈和审计 API，而不会置备、启动、停止或部署任何内容；对于步骤中报告了 `remoteOutcome === 'unconfirmed'` 的签发或部署运行，`preparationFromRun` 和 `deploymentConfirmed` 会将其拒绝。

## 依赖项标识 {#dependency-identity}

对于本地 SDK 开发，运行 `omnitron sdk init` 以安装或升级托管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档请使用 `omnitron sdk vendored`。

本地捆绑包包含工作区包以及本地 `file:` 归档覆盖项。它会向 pnpm 查询生效的覆盖配置，验证每个归档的包名，并在 `BUNDLE.json` 中记录其版本和 SHA-256。目标端会安装这些完全相同的字节。缺失归档或位于其源工作区之外的归档会导致构建失败，而不是静默选择已发布的包。在捆绑包完成之前会再次验证副本；在打包期间更改归档会导致构建失败。归档内容、解析配置和锁文件也会参与应用构建缓存计算，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖配置。注册表版本覆盖配置也会被保留。特定于平台的二进制文件会在目标端安装；绝不会将 macOS 的 `node_modules` 目录树复制到 Linux。将依赖项发布到 npm 后，请在部署前更新其版本和锁文件，移除其本地归档覆盖项，并验证干净安装。

### 验证来自注册表的依赖项 {#promoting-a-dependency-from-npm}

对于协同的 Xec 或 Kysera 发布，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签（distribution tag）和可下载的 tarball 可能会在不同时间变为可见状态。请从全新缓存中按包名和精确版本下载，以走一遍与安装相同的索引路径。如果在 npm 接受上传后此读取操作返回 `ETARGET`，请保留原始回执并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 同时与注册表完整性信息以及准备回执进行比对（Omnitron 0.4.51 固定了 Xec `0.13.11` 和 Kysera `0.10.8`）。待整批全部匹配后，一起更新清单和锁文件。将任何最小发布时间（minimum-release-age）例外限制在经过验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标，从两个独立的干净检出副本运行两次构建。比对运行时、应用归档和静态资产，然后针对目标运行时测试所得归档的准入。在线发布版本注册记录会继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **部署（Deployments）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程堆栈启动都会为其跨节点的置备和交付分配一个操作 ID。展开 **传输详情（Transfer details）** 可复制该 ID、时间戳或所选的发布版本。共享同一主机和应用名称的两个堆栈拥有各自独立的观测结果。每个堆栈、节点和应用的最新报告保存在控制器内存中。较早版本的控制器可能会提供不带工作区标识的报告，Console 会将这些报告放在一个显式控件之后。使用 **审计（Audit）** 查看已记录的启动，使用 **发布版本（Releases）** 查看进程加载了哪个制品的证据。

## 验证关联的源码检出 {#validate-linked-source-checkouts}

开发中的应用可以共享同级目录下的 Omnitron 源码检出。发布构建器会通过固定提交的干净克隆来复现该相对目录布局。应用工具链也可以通过仅限 Node 环境的 `@omnitron-dev/omnitron/source-layout` 入口使用相同的校验逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝包含多个外部源码根目录、非工作区目标以及超出隔离构建目录范围的布局。工具链还必须检查已安装的链接与包清单是否存在。已发布的依赖包不需要同级检出布局。切勿用允许的链接数量上限来替代此校验：新增一个框架模块并不会改变布局是否可复现。

在首次迁移至带作用域（scoped）的包仓库并验证打了补丁的前驱锁文件时，`@omnitron-dev/omnitron/source-layout` 还会导出 `previousPrismLayout(lockfile, selector, digest)`（要求提供精确的 `'@omnitron-dev/prism@<semver>'` 选择器，以及与锁文件 `patchedDependencies` 和每个 Prism 快照的 `patch_hash` 相匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 仍会继续拒绝候选发布中所有本地的 `@omnitron-dev/*` 补丁。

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

证明（attestation）记录了探针在指定栈上对某个发布的测量结果。仅构建成功并不足以证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会将该发布自带的探针暂存到栈所在节点上，并在其部署租约下运行。探针的具体实现由项目提供。守护进程会记录测量结果以及探针源码的溯源信息。

如需提交已经收集好的结果，可使用：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请只选择一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史记录检查证明的时效性。已记录的探针失败结果仍属于失败；将其存入系统并不会使其变成通过的门禁检查。

## 在机器之间迁移发布 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将其凭据保存在密钥库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使发布在本地可用之前先对其进行校验。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

单个 S3 存储桶可以服务于不同机器上的构建器。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定在回环地址上的 MinIO 服务，请在存储主机上的构建器中配置其本地端点。在其他构建器上，则在守护进程配置中添加通往同一存储桶的 SSH 路由。Omnitron 会通过 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 共用同一套配置。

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

SSH 服务账号仅需拥有转发至所声明的数字回环地址和端口的本地转发权限。请将其密钥限制为仅允许访问该目标，同时禁用 shell 会话、代理转发、PTY 以及远程转发。加密的私钥可以在 `ssh.passphrase` 中指定一个密钥库条目。启用路由前，请通过节点注册信息或其他受信任渠道核验 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方的权限限定在其所属项目的对象范围内，并仅向读取方授予获取已验证发布所需的最小权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 即可查看已配置的目标位置。该检查仅读取配置信息。请通过发布一个经过校验的版本、在另一台主机上拉取并比对索引的 SHA-256 来确认实际传输是否正常。关闭的 SSH 路由会中止传输；重复执行该操作则会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并向其消费方签发只读凭据。仅授予写入方对其项目对象的条件 PUT 和 GET 权限，并将管理员身份保留在存储主机上。在分配工作配置文件之前，请先使用合成发布验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上执行拉取后以及传输中断后，均应比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为此账号禁用 Unix 套接字转发、反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发单独的密钥，并确保该账号对已授权的公钥文件具有读取权限。确认实际生效的 `sshd -T -C` 策略，并分别测试允许访问和拒绝访问的目标。将 SSH 凭据与 S3 凭据分别存放在各自节点的密钥库中。

除了检查 S3 服务器对条件写入的兼容性外，还应核查其安全支持状态。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不能验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若不带 `--yes`，prune 会报告其将要移除的内容。通过 RPC（`OmnitronRelease.prune`）以及在 Console 的 **Releases → Prune** 中执行删除时，需要提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 参数将被拒绝），并支持按项目作用域筛选。应用清理（applied pruning）会保护最新部署记录及活跃栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及 worker 或消费方证据）所引用的发布。如果该历史记录不可用或已记录的发布缺少身份标识，常规的应用清理将拒绝执行。此保护机制并不证明当前运行进程的身份；请显式保留用于恢复的制品，并在删除前排查带外（out-of-band）部署。

保留制品只是恢复工作的一部分。旧版应用仍须与当前数据库模式兼容。参见[生产就绪](../deployment/production-readiness.md)。

### 确认后的归档退役 {#post-confirmation-archive-retirement}

在控制器默认的守护进程私有发布存储中（只要设置了 `OMNITRON_RELEASES_DIR`、存在正在运行或排队的构建、审计不可用，或者任何栈存在未完成的操作、不完整的分布证据或未确认的应用发布，就会跳过此步骤），一次新的已确认部署或交接会自动退役未被引用的过时应用归档：

- **受保护集合：** 按物理项目（`project` + `omni` 标识）保留最新的 5 个完整构建，同时保留活跃栈选择、启动确认、活跃部署目标和回滚发布、worker/消费方发布、已导入的生产方链路、带有 `src/` 的检出目录以及活跃的 `files:job:*` 传输任务。
- **已消费授权的释放：** 仅当沿连续未中断的已确认部署链向前回溯至少两次已确认的替换（`depth >= 2`，以保留回滚能力），并对照物理发布目录的 inode 验证单个已完成的传输作业后，才会释放已消费的 Files 发布授权。
- **原子分离与接收方回收：** 在 SQLite 写入锁保护下，重新检查所有权，将 `<release>/artifacts` 原子重命名为 `<release>/.retired-artifacts`，并仅解除链接经过验证的 `.tar.gz` 归档（隔离损坏或不完整的归档，而非直接抹除未验证的数据）。发布目录、`statics/` 网关路径、`manifest.json` 和准备日志均保持完整，已安装的 worker 目录树不受影响，已退役的发布会从可部署列表中移除（`loadRelease` 会以 `'The release archives have been retired'` 拒绝加载），结果会被审计记录为 `release.retention.archived` 或 `release.retention.deferred`。当已确认的控制器晋升在本地退役了过时归档后，控制器还会通过 `OmnitronFileNode.confirmArchiveRetirement` 通知空闲的接收端从节点（当未设置 `OMNITRON_RELEASES_DIR` 时），通过 `O_NOFOLLOW` 文件描述符遍历安全地分离并删除已验证的过时发布归档及确认已停止的安装目录树（审计记录为 `release.retention.recipient-archived` 或 `release.retention.recipient-deferred`），并在后续的已确认启动时重新访问最多 4 个最早延迟的接收方清理任务。

## 项目工具集成 {#project-tool-integration}

应用专用的探针与账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调和容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间取自已注册的项目名称，将其转换为大写并将标点符号替换为下划线。变量值使用该栈实际的容器前缀。因此，即使名为 `sample` 的项目其容器使用了自定义前缀，它接收到的变量名依然是 `SAMPLE_PG_CONTAINER`。

这一契约使私有应用既能充当集成测试平台，又不会使其身份标识成为框架的一部分。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口：请勿将其打包进浏览器构建产物，并交由守护进程在其密钥库中保存传输凭据。常规的 CLI 和 Console 流水线仍然是运行与跟踪部署的标准界面。

### 验证部署回执 {#deployment-target}

Pipeline 在暂存构建产物后可能会以成功状态结束。要判断它是否同时激活了目标应用，需分别检查保存的目标与执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、操作员提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过审阅的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的审阅摘要。参数化运行不符合条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行及单个 Xec 步骤均成功、退出码为零，且最终 JSON 行仅包含 `status: "confirmed"` 及匹配的 `deployment`。 |

对带作用域发现的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关行。保存的路由本身不授予任何权限。如需了解当前进程状态，请参阅[正在运行的发布](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目与运行时提交 |
| `omnitron release list` | 列出控制器制品与已记录的部署历史 |
| `omnitron release status <project>` | 查看栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁与制品 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布 |
| `omnitron release prune` | 预览或应用保留策略 |

在任意命令后加上 `--help` 即可查看其完整选项列表。

## 在不损坏运行中版本的情况下进行准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个由包版本和产物摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。重新打开一个已准备好的远程发布时，会复用其记录的应用路径（包括主路径 `directory`/`treeSha256`，以及托管交接路径 `requestDirectory`/`requestTreeSha256` 和 `installationDigest`），并在解压或修改任何应用**之前**验证完整目录、账户和配对映射——对于任何发生变化的配对或目录不匹配，都会直接拒绝，而不会额外分配 UUID 冲突目录。失败的传输、归档验证或目标检查都会使现有应用文件保持原样。受检版本在到达时绝不会安装包。显式的旧版开发包路径具有独立的安装和引擎检查；它不能作为被拒绝的受检版本的回退方案。

安装回执记录了未更改的应用 SDK 与载荷、生产方和消费方身份、精确的执行目标以及物理所有者绑定。即使另一个所有者的 SDK 字节完全匹配，复用其回执也会被拒绝。准备阶段不会对应用模块求值。已安装的条目必须在引导自省或脚本执行前通过其回执检查；缺失或被修改的回执无法静默将其转换为开发应用。

对于每个节点，所有选定的产物都必须成功安装并完成迁移，然后才能发布新的引导定义。如果其中一项准备失败，该节点上的任何候选版本都不会被激活。先前成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更和经过验证的数据库备份。

发布操作会保留所选部署之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子，并通过原子文件替换写入私有引导文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。恢复配置本身并不能证明运行中的进程已回滚；请检查应用健康状况和部署结果。

### 领先于运行中检出的构建 {#published-source}

假设一个干净的已注册检出需要保持在修订版 A，而其已发布分支已准备好构建修订版 B。对于单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它严格接受三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。检出分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的不同提交。本地远程跟踪引用和远程通告的分支都必须指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256，不带尾部换行符。远程仓库必须具有一个拉取 URL 和一个完全相同的推送 URL。 |

签发器会从经过验证的跟踪引用构建一个干净的快照，同时保留已注册检出及其依赖项不变。在分发前对任一修订版或远程仓库的更改都会阻止本次更新。在丢失响应后的审查、准备、激活以及对账过程中，请始终保持同一份策略。后续的分支更改无法告诉你已分发的操​​作是否运行。在做出下一个决定之前，请先检查其回执。

此模式不支持 `--watch`。省略 `publishedSource` 即会跟随本地分支。对于后端交接，请单独验证任何[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发器构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，预览在固定修订版上会运行哪些测试门控：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 会将构建绑定到该精确选择；请注意，没有 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门控的项目会暴露 `scripts/gates.mjs --only=...`。导入生产方产物的技术栈还可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发器构建与离线 Registry 包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将版本构建委托给已注册的签发器节点（在解析测试基线之前验证 `--run-id`，在验证签发器构建回执之前排空完整的标准输出流，并在任何远程步骤以 `remoteOutcome === 'unconfirmed'` 结束时扣留 `releaseBuild`；或者使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问在线 Registry 的 Linux x64 签发器构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证用于静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及用于原生产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置 SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 打包一个干净的 Omnitron 修订版，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费方技术栈切换到新的 Registry SDK 版本之前，请使用
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  准备其回滚快照，然后使用
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  检查生成的已准备令牌（`--prepare` 与 `--check` 互斥，且 `--previous` 需要配合 `--registry-artifacts` 使用）。

### 不可变静态资源池 {#immutable-static-asset-pools}

为防止用户在前端部署期间保持标签页打开时出现 `ChunkLoadError`，请在主机的不可变资源池 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 中保留先前的带哈希资源：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每次请求都会声明 `(project, stack, app)` 所有者以及完整的目录 SHA-256 清单。发布操作会拒绝字节不同但 URL 冲突的情况，记录一个用于崩溃恢复的持久化待处理清单，并为不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退）。服务端部署脚本可以使用 `@omnitron-dev/omnitron/operations` 中的 `RemoteDeployer.carryPreviousBuildForward`（限定所有者作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 和 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点提供服务期间暂存网关 {#prepare-gateway}

对于直接网关，请在**首次**文件交付期间请求暂存。在已构建的控制器检出中配合经过审查的应用策略，在准备阶段暂停以在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的情况下验证候选目录树。现有准备会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及经过审查的源目录树和目标目录树。回退操作也会检查所选代际。

如果该版本更改了一个现有的 OpenResty 模块，则双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同包含在内。在已挂载的目录树中，仅允许更改一个权限为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须以只读方式保持挂载在同一个网关容器中。

在保留停止期间，接收方会验证已挂载的字节、测试配置并在验证后允许执行一次重载。它必须观察到在同一个主进程下的稳定替换工作进程。网关维护防护在部署键和通知键上使用 Redis Lua 比较并交换（compare-and-set），并且主机升级和应用发布都会在同一个网关代际和探测令牌下验证 `/` 与 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退）。应用发布分发使用 `OmnitronProject.dispatchReviewedRelease`（绑定单次使用的控制器尝试计数器，以便中断的分发可以安全恢复一次；要求连续 3 次间隔至少 5 秒的健康观测，并验证 `builder.sdk` 和工作进程池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果响应丢失或工作进程发生漂移，请保留两个构建、停止记录以及接收方日志。在采取下一步操作前先对该操作进行对账。不要重复执行重载。

如果直接网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出，并保留接收方日志而不修改在线选择器或运行中的应用。控制器和接收端 CLI 都可以审查单次仅静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审查和重试时省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审查会验证原始请求、接收方上两个已安装的应用目录树、在线选择器以及拒绝证据（协议 1 检查与归档大小和 SHA-256 匹配的单个未改动被拒上传；协议 2 验证类型化拒绝密封）。重试仅会暂存静态目录树，而不会重新安装应用、切换选择器或重载网关。

对于具有保留容器的本地工作树技术栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和实时挂载文件来审查和证明单个本地 `lua/*.lua` 更改。在没有活跃基础设施监控器的已禁用本地技术栈冷启动后，首先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审查保留的容器（这会标记 `coldGateway: true` 并需要显式传入 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会使应用保持停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动、SDK 更新、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变公共资源。选择一个节点 ID 或 `--local`，并提供包含所有者和固定源清单的 `--request`。回执会报告新增和复用的文件。这可以在切换期间让浏览器继续访问旧的带哈希分块。

部署协议使用隐藏的接收方命令，这些命令以已注册的服务账户运行，并在发布前使用私有的 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 限制）和描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用目录树和所有者证据，`omnitron fleet probe-static` 检查服务账户和私有锁目录，`omnitron fleet receive-static` 通过标准输入流式传输并验证归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直接选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过审查的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容的同 SDK 回退版本（`xec recovery-handlers`）、验证历史 Registry 迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下次守护进程启动 {#verify-daemon-startup}

在受控升级守护进程之前，Omnitron 会将当前正在提供服务的清单与全新守护进程将从磁盘加载的配置进行对比。如果存在缺失的应用或过时的发布路径，预检将在停止守护进程前失败。由 fork 启动的守护进程实际使用的 Node 可执行文件会被捕获并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须通过。

没有运行时的全新节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。升级运行着其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
