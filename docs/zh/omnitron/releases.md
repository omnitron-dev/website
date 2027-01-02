---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "从固定的项目提交和运行时提交构建产物，验证产物，在栈上认证并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建产物与部署产物分离。每次发布都会记录用于构建其应用的**项目提交（project commit）**和 **Omnitron 提交（Omnitron commit）**。构建在干净的克隆副本中运行，并保存其门禁检查结果、产物和清单文件。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置包注册表](../getting-started/package-registry.md#project)。为构建运行器提供单独的读取器（reader）。在创建发布前，验证所固定的版本是否可用。

在你的 pnpm catalog 及生成的注册表锁文件中提交精确的平台版本。对于本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个小型 pnpm 钩子（hook）。请提交该钩子及其更新后的锁文件。在切换已安装依赖项之前，先停止工作树中的运行应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并在工作区各导入方之间验证其物理路径解析结果。`.omnitron/dev-sdk` 下的私有配置文件会为常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm 锁文件。在编辑平台代码时请保持该命令持续运行。它会监听源码变更，等待构建成功，然后刷新指定本地栈中已启用监听策略的受影响在线应用。Vite 前端可以通过其常规 HMR 路径提供所选包的构建模块。省略 `--stack` 可由你自行控制应用重载；使用 `--no-watch` 可单独安装配置文件。之后可通过 `omnitron sdk dev --stack dev` 恢复运行。已保存的选择配置会持久化保留，但监听器是前台进程：当该命令退出时，监听也会停止。

更改选择配置时，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或再次解析依赖即可还原先前精确的 SDK 字节内容。请将缓存放置在具有足够空间的开发卷上，以容纳报告的保留字节数。当当前选择配置已处于激活状态时，显式单次重建或经审查的启动同样会保留恢复副本。命中 Turbo 缓存仍可能替换输出目录中的文件。

对于达到或超过 `8 MiB` 的 `node_modules` 目录树，开发与注册表恢复快照会采用 **SDK 恢复镜像格式 1（SDK recovery image format 1）**——即两个私有文件（作为顺序流的 `data`，以及记录分页 SHA-256 摘要、文件摘要、权限模式、时间戳、目录和符号链接的 `index`）。还原格式 1 快照需要支持镜像格式 1 的 CLI（早期目录格式快照仍可读取）。`omnitron sdk dev --prepared` 会并发读取实时安装目录与恢复镜像；`preflightRuntimeRegistrySdks` 会预先检查 Git 状态，并发验证最多三个独立的 SDK 根目录（`REGISTRY_PROJECT_CONCURRENCY = 3`），在每次完成以及分配每个新槽位之前执行跨对等注册链接的复检，在读取器之间共享确定性的已解析归档凭据（`archiveScope`），并在较短的检查完成后，允许耗时较长的目录遍历在运行边界（剩余 `>= 128` 个条目时）动态借用空闲工作线程。

自 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时显示已完成阶段的耗时与总耗时。清单盘点阶段会统计所选文件；保留阶段会复制这些文件并校验副本；验证阶段则会复检原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项及生成的输出文件。

文件读取、输入检查、回执哈希计算、归档验证以及独立复制均在受限并发下执行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程哈希计算，并在验证已安装框架归档时共享文件描述符配额）。进度行在 `retain` 阶段至多每 2 秒报告一次，并在 `verify` 阶段报告一次已完成的常规文件数、符号链接数及逻辑 MiB（统计的是逻辑字节数，包含被丢弃的缓存候选文件和克隆文件，而非物理磁盘占用）。恢复证明按确定性顺序记录文件内容、权限模式和符号链接。如果复制失败，所有活跃的写入器都会先完成操作，然后再移除私有暂存目录。恢复操作会拒绝外部修改或无法确认归属权的中断写入。在执行恢复前请先停止源端使用方；超时并不意味着旧的写入进程已经停止。

对于有意停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审查，然后将审查摘要提供给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该次停止状态发起一次启动请求。首批确认的应用代次（generation）将建立 SDK 回执。如果响应丢失，请在重试前检查所报告的状态。自行管理 HMR 的应用（`watch: false`）会被单独报告。添加 `--no-watch` 可仅执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入数量。添加 `--explain` 可运行离线诊断，在不联系执行所有者（`admission: "not-checked"`）的情况下比对本地注册表元数据、检出修订版本/树、锁文件/输入、解析后的 SDK 版本以及 `previous.identity`（将旧版 macOS 回执识别为 `device-changed-without-uuid`——新版 macOS 回执会绑定 APFS 卷 UUID + inode，从而使重新挂载后依然可验证，且 `verifyPreparedRegistryInputs` 支持从旧版设备号回执迁移）。添加 `--stack dev` 可对照执行所有者当前的代次检查现有回执，其中包括通过经审查的本地运行时准备期间记录的只读 `registrySdk` 基线所验证的已接受 `local-sync` 运行时更新链（该基线会将已链接的 `registeredPath` 边界解析为其物理 `root`，且从不修改安装回执或授权 SDK 选择/恢复）。若要在不触及其他栈的前提下，针对未变更的已接受注册表 SDK 确认一次新的 `preserve` 启动（或仅限于已声明的 `staticCheckoutFiles` 的变更），请运行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。`sdk reattest` 和 SDK 转换中的使用方仓库修订版本接受匹配 `--show-object-format=storage` 的完整小写 Git 对象 ID，格式可为 **SHA-1（40 位十六进制）** 或 **SHA-256（64 位十六进制）**——简写哈希和标签会被拒绝，转换或静态审查中的两个检出目录必须使用相同的使用方对象格式，而框架/运行时修订版本（`--omni-commit`、`--reader-commit`、`framework`）仍保持为 40 位 SHA-1。在 `sdk registry --prepare/--check/--review` 期间检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 可执行文件的绝对路径。在**首次**限定范围的注册表转换（使用 `--prepare` 或 `--prepared --start-stopped` 运行 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 且尚无先前的 SDK 启动回执）中，规划器在对最多 16 个 `dist/**/*.js` / `dist/**/*.d.ts` 文件（总计 `<= 8 MiB`）执行严格的内存内精确 LF 文本替换验证后，可以保留一个位于 `patches/<name>.patch` 下且已提交的精确 `@omnitron-dev/prism@<semver>` 补丁（常规 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 引用并在锁文件中通过 SHA-256 固定）用于回滚；经验证的补丁会显示在 `plan.before.rollbackPatch` 下（包含在审查摘要中），而候选发布版本必须升级到不同的 `@omnitron-dev/prism` 版本和框架提交，且**不得包含**任何 `@omnitron-dev/*` 补丁。请参阅 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md)。在停止使用开发版 SDK 的应用后，请选择与项目锁文件中分发方式相匹配的命令。

| 项目分发方式 | 从开发模式还原 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本和 SHA-512 与冻结的注册表锁文件一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装包文件及传递性框架依赖项均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入源。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本以及用于复现的源码仓库。构建器会在安装项目之前检查这些归档包。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出目录中的已注册目录读取 `omnitron.stacks.json`，然后应用生态系统文件中的声明，并在发生名称冲突时以生态系统文件中的声明为准。产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射表。无效的栈配置文件会中止构建。

请注册包含生态系统配置的目录。构建器会在所选提交处克隆整个仓库，并从其已注册路径读取该配置。随后，它会从该位置向上一直查找到仓库根目录，寻找最近一个已提交的 `pnpm-lock.yaml`。该锁文件所在的目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单文件会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖项。在打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖项仅由父级工作区提供，则会先于归档写入之前在此检查中失败。

使用已检入的锁文件及其固定的包管理器，从干净的项目提交和框架提交进行构建。干净框架包中的构建时间戳为该提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出包可以提供以整数 Unix 秒表示的 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两次独立编译并打包的归档文件的 SHA-256，并验证修改文件内容或可执行权限会导致哈希值发生变化。

相同的归档哈希仅代表交付的字节内容一致，其本身并不能标识正在运行的进程，也不能证明针对 macOS 构建的原生依赖项可以在 Linux 上运行。检查栈状态时，请使用启动回执和目标环境的运行时信息。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、产物检查和清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布数据将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）中。在控制器和 CLI 的环境中同时设置此变量，即可将源码检出、已安装的构建依赖、日志和产物存放在专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且必须已经存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统磁盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会接收该私有目录；正常完成、失败或取消时都会将其移除。构建进程异常终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径尽量简短。`--keep-source` 会保留源码检出目录，但不会保留临时文件。

存储位置的选择归属于宿主机，单次构建的环境变量覆盖无法更改这些路径。更改目录不会自动迁移现有的发布目录：请保留其产物与注册记录，并与正在进行的构建和部署协调迁移工作。正在运行的控制器必须通过常规的、经审查的激活流程来接收相同的设置。

### 验证独立的工作副本 {#qualify-a-separate-working-copy}

在每个检出副本中，使用项目固定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。将符号链接指向另一个检出副本的整个 `node_modules`，也会一并复用该检出副本的工作区状态和链接；仅凭锁文件匹配并不足以将其视为当前检出副本的安装环境。请改为共享包管理器的[内容寻址存储（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新检出副本上，正常执行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，安装时使用 `--offline`。缺失任何包都意味着前置条件失败。请完整保留锁文件、归档完整性校验和允许的构建脚本。直接运行底层测试二进制文件有助于诊断失败原因，但不能证明通过正常的包管理器入口点执行也能通过。原生依赖必须与所选的 Node、操作系统及架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。若要进行发布，请提交目标源码并使用现有的构建器。它会创建全新的克隆，从冻结的锁文件安装依赖，并记录声明的门控（gates）和制品（artifacts）。对于内嵌（vendored）的框架归档文件，请提供其完整的源码修订版本以及包含该版本的本地仓库；构建器会复现并校验其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括所有辅助生成和声明步骤），而不会以部分任务列表替代。在应用安装或门控运行之前，生成结果必须与每一个已提交归档文件的 SHA-512 校验和完全一致。本地 Git 仓库也是受支持的源，无需提前推送。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含与所固定 Node.js 发行版捆绑的 npm CLI。在验证完整发布之前，请在相同的镜像中使用相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执（receipt）会标识最终生成的制品。

使用独立的控制器目录可以将验证注册记录和输出与正在运行的控制器注册表隔离开来。请为该次尝试创建一个新目录，保持其守护进程处于停止状态，并对以下两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

请注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（在固定提交中必须是常规 Git blob 对象）来声明门控，但切勿同时使用两者。可选的 `omnitron.release.gateTimeoutMinutes` 将声明的 `omnitron.release.gates` 名称映射为整分钟超时期限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在依赖安装之后以及**每个**门控脚本运行之前，对照固定的 Git 提交核验 `package.json` 中的门控名称、超时设置、`omnitronEsbuildRecovery` Git 输入及脚本主体，以及 `scripts/gates.mjs` 的存在性与类型，从而防止生命周期钩子在检出后篡改门控策略。若两者均未配置，清单（manifest）将记录为 `not-run`；制品本身并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的各项检查单独配置这些资源。

### 保持包管理器的解析语义 {#keep-package-manager-resolution-semantics}

经过验证的发布版本会保留从冻结锁文件安装的生产依赖图。构建复用机制会对生效的 pnpm 覆盖（override）规则、规则顺序以及本地覆盖归档文件的内容计算哈希。因此，带版本限定的文件、别名、特定父级选择器以及依赖移除都会直接参与同一构建标识的计算，而不会被转换为其他包管理器的规则。在同一路径下修改归档文件的字节内容会使复用失效；而在另一个临时路径下使用完全相同的检出副本则不会失效。本地覆盖归档文件必须保留在所选工作区内，并保持其经过验证的字节内容不变。

可通过 npm 安装的源码包（npm-installable source bundle）属于另一种输出格式，其支持的覆盖规则形式更为有限。具体而言，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层级的后代依赖。Omnitron 会拒绝不受支持的转换，而不会擅自扩大其影响范围。带版本限定的本地归档文件同样需要经过验证的发布路径：

```bash
omnitron release build <project>
```

该命令会为所选目标打包经过验证的已安装依赖图，但不会放宽对源码、锁文件、归档文件或运行时准入的检查。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 和导出的清单中作为公开的构建溯源信息呈现。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或 URL 片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍受支持。

现有的不安全或格式错误的清单会被报告为 **invalid manifest**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录（catalog）会扣留其原始元数据，包括内嵌的构建方清单（producer manifests）。准入检查会核验相同的标识，而不会更改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新发布版本；直接编辑已选定的清单会导致其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者都会提交至同一个 Netron 服务。返回的作业 ID 可在各个客户端之间唯一标识该任务。关闭客户端后，作业仍会继续由控制器监管执行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时构建。重复提交会被拒绝并返回现有的作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务容量。后续项目会按提交顺序排队等待。取消排队中的作业会在依赖安装或执行前将其移除。每个正在运行的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和正在运行的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活动作业。操作员（Operators）可以取消单个作业，查看者（Viewers）可以查看其进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称但省略其值。控制器重启后，最终清单会用于恢复构建结果。未完成的作业会被标记为已中断（interrupted）并可供检查。如需重试，请重新提交新的作业。

#### 部署经过验证的发布版本 {#deploy-a-qualified-release}

请在与执行目标环境（包括 Node 可执行文件、ABI 和 libc）相匹配的机器上进行构建。前台 `release build` 入口点支持没有运行中控制器的隔离 CI 构建器。配置好的共享 S3 兼容发布存储会在构建器与控制器之间传递经过验证的发布版本。索引会在所有字节传输完成后发布。当前写入端按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交 format 2 索引。即使多个并发发布端使用相同的 ID 提交不同的构建，也无法覆盖已胜出的负载。针对同一构建的并发度量结果会与当前索引合并。读取端在安装发布版本前会逐一校验每个负载和清单。

在启用 format 2 写入之前，请先升级从共享存储发布或拉取的控制器。当前读取端也兼容 format 1。未发生变更的旧索引会保持为 format 1；更新其内容或执行修复操作时，会发布经过验证的 format 2 快照。已安装的应用仍使用其本地选定的版本。S3 端点必须支持条件 PUT（conditional PUT）和强 ETag。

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

当控制器声明已配置目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两种客户端提交的都是相同的作业。所有门控通过且请求的制品构建完成后，发布才会开始。最终回执包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建执行状态对齐。隔离构建器仍可运行前台构建，并从已配置的机器上使用 `release push` 发布其经过检查的目录。

**Releases → Deploy** 以及栈（stack）的发布对话框均支持从目录中选择或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档文件。不同栈的操作员如果请求同一个缺失的发布版本，将共享该次下载。未完成的本地目录会完整保留以便排查。显式执行 `stack start --release` 可直接从已配置的存储中拉取版本；自动恢复则会使用本地已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会实时显示所选项目、栈及发布版本的节点与应用观测状态变化。在执行继续进行期间，对话框可以打开该栈视图。传输完成或进度信息流不可用并不代表启动已经完成。部署后，请检查启动回执和应用就绪状态。回滚操作会通过相同的准入检查和启动流程使用上一个经过验证的发布版本。当迁移更改了持久化数据时，请检查数据库兼容性并保留特定于该栈的恢复点。

构建槽位与部署租约（deployment leases）分别保护不同的资源。在互不重叠的节点上，各项目可独立部署。在共享节点上执行不可变部署时，会针对已识别的写入方最多等待五分钟。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设置为 0 将立即报告资源争用。`stack progress` 与 Console 部署视图会显示被占用的节点以及持有该节点的栈。在等待期间，其他已获取的节点租约会被释放。争用结束后、首次变更执行前，系统会重新执行一次准入检查。任何未解决的远程命令都需要人工排查。执行不可变部署时，所有目标节点必须均可达，才能获取其租约。

控制平面设计文档阐述了共享主机的所有权边界及故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用制品会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不含 `migrations` 的注册表模块。

每个声明的条目都会记录源路径、Git blob 与 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和栈覆盖配置。指定 `--for <stack>` 时，它会记录该栈的声明；未选定栈时，它会合并已配置的栈并拒绝存在冲突的绑定。它只校验物理文件和已提交的源码字节，而不会求值执行应用或迁移代码。

程序溯源既不能证明数据库中运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；其指纹独立于不可变的迁移文件映射。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生成方的记录。旧制品中缺失记录意味着**未知**，而空的迁移文件映射并不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具需要离线检查已编译模块、原生二进制文件或静态资源时，请使用公共的 `@omnitron-dev/omnitron/release-archive` 入口点：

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

请独立于被检查的存储，从经过审核的发布版本选择中获取 `trustedManifestSha256`。返回结果包含消费方制品、其原始生成方与目标环境、已校验的闭包，以及每个请求文件的大小和 SHA-256。默认存储位置可通过 `releasesRoot` 覆盖。

检查过程会复用发布加载、有界解压和完整闭包校验逻辑。它接受与执行检查的机器不同的目标环境，且绝不会导入应用代码、启动所有者或记录安装。请求的文件必须是物理常规文件成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清理。现有的全量文件树校验器资源限制仍然适用。

这只能证明归档相对于受信任清单的完整性，并不能证明部署权限、已通过发布门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标环境的旧版归档将被拒绝。共享加载器会校验所选发布版本中的所有归档，因此如果同级制品缺失或损坏，同样会拒绝检查。

### 匹配执行目标 {#match-the-execution-target}

受检的应用归档包含其已编译代码、生产依赖、已安装的可选包以及已解析的对等依赖。请使用目标操作系统、架构、Node 二进制文件和 libc 进行构建。`omnitron release show <release>` 与 **Releases → Built with** 会显示该目标环境。较早的清单会显示 *Target not recorded*（未记录目标）。JSON 输出中还包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 与引导适配器。本地安装和远程安装都会保留相同的已归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的所有者负责提供进程监管以及精确匹配的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，可以有所不同。

两条路径均使用相同的有界归档解压与闭包校验。在执行之前，它们会校验归档摘要与大小、已编译启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。受检交付采用离线运行方式，不会安装依赖或重新绑定依赖图。一旦发现不匹配，就会拒绝该操作并给出原因；此时应针对所需目标重新构建或修复声明的输入，而不要修改已安装的归档。

远程准入与受检交付使用相同的经身份验证的原生所有者探针。它会校验已注册的监管器、存活进程、密封运行时以及私有的 Netron 驻留执行协议 1。该探针独立于控制器和 SSH 登录 shell，直接通过所有者实际使用的 Node 可执行文件来测量目标环境。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 和 libc 与每个制品的生成方进行比对。相同的框架提交不能替代这项证据；不同的框架提交同样有效。

接收端后端从其经过证明的运行时中提供解压器；所有者提供执行绑定。在交付、注册和启动之前，都会检查所有者 ID、PID 与控制器纪元。未知协议、耦合守护进程或已变更的授权都会导致操作被拒绝。这些检查保留了现有的角色与接收方隔离（fencing）要求；它们并不是跨节点的事务。较旧的所有者可以运行其应用自带的兼容 SDK，而无需声明较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载项无法获得证明。发布引导校验会以有界批次检查 Git 树，冻结应用校验会通过单次遍历计算 `treeSha256`（而经典启动会跳过冗余的自省前校验），启动后所有者还会校验应用入口点、运行时和已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际运行的发布版本区分开来。

### 在响应丢失后解读远程启动 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行哪个发布版本？在重新发起启动之前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方限定作用域的诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更。部分启动的情况可能会包含已在线的应用数量。原始 CLI 输出保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探针时，置备过程最多可等待两分钟。在安装应用之前，它会核对相同的容器标识以及完整的置备结果。

### 固定本地栈 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者的检出目录隔离开来。其选定的发布版本标识了后续启动时使用的归档与清单。已注册项目的配置仍负责提供工作目录、环境、数据位置以及基础设施。从未选定发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。使用到的符号链接及其解析后的目标均会参与其中：仅更改链接无法在当前字节完全相同的情况下静默切换到另一份配置。每一个使用到的链接都必须受 Git 跟踪，包括目录路径中的链接；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同的规则也适用于随附配置文件所使用的链接。未受跟踪的链接、越界链接、被忽略的目标、位于仓库外部的导入代码，以及位于未具备自身已校验绑定的 Git 子模块中的源码，均会导致准入被拒绝。

输入清点错误会中止准备工作，而不会静默缩减待检查文件的集合。常规的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入保留，其字节不会与发布提交进行比对校验。此例外并不会使被忽略的导入代码或被使用符号链接的被忽略目标获得准入资格。源码回执并不能为受信任配置代码可能读取的每一个外部文件或服务提供证明。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个打包后的入口以及完整的生产依赖图。引导应用（bootstrap app）必须解析其自身兼容的 Titan 和 Omnitron 适配器。默认情况下，打包的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内的其他已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中。该操作可在栈提供流量的同时运行。成功的准备操作可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活跃应用仍在使用旧代码。对于独立拥有的本地栈，`declarations: "refresh-required"` 表示控制器在审核基础设施保留方案之前，需要先从该特定候选版本获取声明。管理员可在当前部署提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请检查所有按应用的捕获失败详情。再次检查准入情况，并在安排停止之前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审核实际资源。需要停机的部署位置仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选择，并协商确定应用维护窗口。若需保持数据库和其他栈容器继续运行，请先审核 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，随后使用 `--review <digest>` 执行相同模式。这会停止应用、禁用自动恢复，并保留基础设施所有权和已选定的发布版本。继续之前请确认每一份停止回执。仅当经审核的计划中包含容器移除时才可省略 `--keep-infrastructure`。请保留上一个发布版本或工作树以备恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定来源的健康检查。此后的普通启动（包括控制器恢复）都会选择同一清单。项目重载会保留物理发布入口。

控制器会将选定的 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，所有者会保持应用处于隔离（fenced）状态。如果所有者在切换期间丢失了确认消息，请在显式发出启动命令以完成操作之前先检查栈状态。发生变更或缺失的发布内容会阻止启动。

在测试控制器崩溃恢复之前，请检查新世代的 `execution.recovery.status` 是否为 `ready`。停止或启动应用都会使上一张证书失效。如果在下一张证书签发前发生崩溃，驻留所有者将继续为其应用提供服务，而监管器则会等待协调对账。参见[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，并使用上一个发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间到达的数据库迁移、外部写入与事件需要各自独立的兼容性与恢复计划。代码回滚无法恢复这些数据。

本地固定需要在 macOS 或 Linux 上连接独立的执行所有者，并在构建时记录 Node 可执行文件摘要。由其他控制器拥有的分配资源会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布版本选择。依赖归档外部脚本或符号链接的应用必须先打包该依赖项，然后才能被固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经审核的停止和显式启动流程。未固定版本的开发栈对其已注册配置使用相同的拥有者契约。拥有者必须声明 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 和 Console 的发布准入视图会显示哪些保留的注册项将被退役。较旧的拥有者在选定发布版本更改之前会报告所需的拥有者升级。

1. 保留先前的配置、发布版本和数据恢复计划。准备新的配置和发布版本，包括任何导入应用的完整生产方归档。仅靠共享 worker 的脚本哈希无法固定其导入的 SDK。
2. 审核并完成对**整个旧栈**的停止操作。其保留清单包括已从目标配置中移除的应用。当其数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。拥有者会验证确切的已停止代次，清理过时的源码监听，更新保留的定义，并将目标图之外的注册项退役。随后，它会准入按依赖顺序进行的正常启动。日志、产物和基础设施都会得到保留。
4. 验证每个应用的观测发布版本和健康状态。在控制器中断后，检查实际的拥有者状态，并显式重试选定的启动操作。冷恢复会读取相同的 SQLite 选择记录。引导启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版本。先前退役的注册项会从那些原始的密封产物重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换；系统不会将其视为成功移除。

对于在声明了 `stoppedStackReconciliation` 的接收方上执行的可逆单应用扩展，`omnitron stack check-release` 和 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（针对一个没有启动依赖项或迁移的独立应用）以及 `--return-expansion <digest>`（配合 `--deployment-review`）以实现干净回退。

这样，单独的开发栈就可以提供 HMR，而共享服务栈则保留其密封的生产方图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审核的停止。这并不提供持久化的公开单应用停止或源码选择能力，也不能使全栈切换在未审核其影响的共享服务的情况下变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true` 并不意味着正在运行的代码来自该检出目录。请检查每个应用的观测发布身份和入口点。打包后的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择适用于**整个栈**。`stack start --working-tree` 会更改其所有应用后续的启动方式，并且需要对该栈执行一次经审核的停止。`project reread` 会保留选定的发布版本。目前尚无在工作树代码和发布版本代码之间进行持久化单应用切换的机制。请勿私自替换已安装的载荷或重定义拥有者条目来模拟此类切换：这会绕过选择机制，并且可能在恢复时丢失。

可靠的单应用转换需要在启动、重读和诊断中采用相同的持久化源码选择，同时需要仅作用于所选应用的拥有者转换。它必须保留其他进程身份，在控制器中断后能够恢复，并保留先前的源码以便回滚。在该契约实现并经过验证之前，绝不能将包含共享科学或生产服务的栈切换为开发模式来作为前端修复手段。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以固定来自独立构建的生产方发布版本中的某个应用。该生产方发布版本必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和确切的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。在消费方配置中记录这两个值：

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

通过常规的 `omnitron release build` 命令构建消费方。它会检查生产方门禁、归档大小和摘要、冻结入口、包来源以及执行目标。没有这些记录的旧归档无法导入。消费方别名会更改应用在其栈中的名称；它不会重建归档或替换生产方的 SDK。消费方会携带确切的生产方清单字节及其归档，因此即使独立的生产方发布版本随后从存储中移除，它仍然保持自包含。嵌套导入会保留每个生产方引用及其独立的门禁结果。

在 **Releases → Artifacts** 中，展开某个应用的来源可以查看其生产方仓库和提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 会显示相同的逐应用来源信息。消费方的顶层来源字段仍然描述其自身的构建。这些都是已记录的构建输入；当前的启动观测结果仍然保存在 **Deployment state** 中。

导入的应用目前使用经过验证的**本地**发布安装。请按照上述步骤准备并选择消费方发布版本。生产方的 Node 可执行文件、ABI 和平台必须与本地执行拥有者匹配，且其自身的适配器和依赖项必须保留在归档内。其默认工作目录是已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但绝不能重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备工作会验证代码，而不会执行生产方引导流程。在通过正常的应用生命周期获取其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被显式报告。替换选定的发布版本时，迁移检查会比较实际的生产方包及其现有的迁移文件。缺少先前的溯源信息或已应用的迁移发生变更都会阻止更新。

导入应用的远程部署会在任何资源配置或注册更改之前被拒绝。它需要由生产方捕获的部署声明以及兼容的远程拥有者；本地导入不会授予这些能力。较旧的本地拥有者可能会运行已验证的包，同时不报告任何启动回执。选定的发布版本和检查过的文件仍然是有用的证据，但两者都不会被呈现为已确认的当前进程身份。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当诸如网关之类的服务需要访问应用产物中所包含的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用中的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当网关提供其文件且栈不应启动任何 web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物，检查挂载声明并记录任何已声明的迁移程序。构建首个消费方发布版本不需要正在运行的栈或现有的消费方安装。

在启动栈之前，请先准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待选择的应用、服务和目标。在产物安装之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用的来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与准入启动时所用的字节关联起来。正常的 Omnitron 引导过程会在急切提供者（eager providers）初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会为 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件以及允许的选项均与私有安装回执匹配。 | 将生产方和消费方身份随新输出一起记录。 |
| `unavailable` | 开发环境或旧版安装没有兼容的来源契约。 | 报告未知溯源或拒绝需要该溯源的操作。 |

格式错误的元数据、变更过的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用上下文。经过验证的引导子进程必须从同一个经过检查的安装加载已编译模块。工作树开发模式则保留其常规加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产方的发布版本、清单、归档、项目提交和 SDK 提交。消费方会单独记录选定的发布版本和应用别名。本地准备和远程回执生成使用相同的来源映射。当兼容的拥有者验证消费方绑定时，CLI 和 Console 会将其应用归类在该选定发布版本下，并在展开的证据中保留每个原始生产方。因此，同一个消费方发布版本中的不同生产方不会被误认为存在冲突的部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍然受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动载荷验证不是进程拥有者启动回执，也不是对运行中内存的持续验证。较旧的拥有者可能会执行该应用，而其启动身份仍保持未报告状态。应用 SDK 无法添加拥有者不支持的能力。

对于独立的编译脚本，请在开始工作之前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号都不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析只会验证六个身份字段；它不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前使用此上下文提交摄取会话，并在下游处理过程中保留该会话身份。请勿使用当前聚合器的运行时去重新标记历史行或其他生产方的消息。请将缺失的历史证据保持为显式状态。

### 打包项目专属发布版本 {#package-a-project-specific-release}

当项目添加其自身签名的清单或原生产物时，请使用无头的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加你的清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定了控制器如何获取框架。

- **包注册表。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照 lockfile 中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需在同级目录下准备 Omnitron 检出副本。归档包必须包含完整的 `gitHead`；缺少该凭证的旧版包无法确定其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档包。** 工作区可以将本地框架 tarball 固定在 Git 中。通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从选定源码独立构建该提交，将包内容与归档包进行比对，检查其 lockfile SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管平台或分支名称。仅凭消费方项目自行编写的清单无法确立包来源。
- **链接检出。** 进行框架开发时，可将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净克隆中构建这些链接包。混合使用链接框架包与注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留了清单仅表示打包已完成，并不表示该发布版本已通过所有检查。CLI 与 Console 会解读相同的已记录门禁和产物结果。仅当所有已记录检查均通过且没有任何产物失败时，`release build` 才会以 **0** 退出；若有检查或产物失败，则以 **1** 退出；当缺少检查或存在未完成的检查（包括 `--skip-gates`、超时以及被终止的检查）时，以 **2** 退出。失败状态优先于未完成的检查。信号中断以及更早阶段的构建异常则保持其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物原因，并保留其发布 ID、清单、日志以及各项单独结果以供诊断。构建检查通过并不代表已授权部署：在选择该发布版本时，仍会执行目标环境、来源、运行时、角色及生命周期准入检查。

### 选择 SDK 源码来源 {#choose-an-sdk-source}

仓库位置与信任是两个独立的问题。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像以及本地仓库均遵循同一契约。官方包的仓库地址只是其元数据提供的默认值，而非平台强制要求。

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

`repository` 用于选择实际的 SDK 源码仓库。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交属于该分支；完整的 `refs/tags/...` 要求精确提交匹配该标签。省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。选择遵循固定顺序：构建覆盖参数、已提交的 `omnitron.framework`，最后是锁定的框架包中的仓库元数据。不含仓库元数据的旧版包将使用构建器包所声明的仓库。除非显式选择了其他来源，否则链接开发模式会使用其链接的检出目录。无效的显式配置会直接失败，而不会静默改用其他来源。

按次构建显式传入的覆盖参数会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空的环境变量覆盖，在构建开始前都必须拥有有效的管理员会话并记录持久化的审计意图。Git、包管理器或解释器的源码脚本及环境设置可以以控制器的操作系统用户身份执行代码。审计仅记录环境变量名，绝不记录其值。空的环境变量对象不构成覆盖。操作人员仍可使用已提交的源码设置和现有控制器环境来构建已注册的项目。本地 CLI 以调用方操作系统用户的现有权限运行；环境变量校验依然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 验证同一请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的 ref 以及凭据；它不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同选项。常规构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、ref 以及精确提交。覆盖参数会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及所需的 ref。在没有当前管理员权限，或旧版控制器未报告支持该特性时，Console 会禁用覆盖选项；此类控制器将保持其先前的源码选择行为。
凭据必须保存在 Git 的 SSH agent 或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

注册表下载使用 pnpm 自身的配置、认证及 HTTP 客户端。干净的选定工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户级的 `tokenHelper` 命令。Scoped 注册表、TLS 及代理选项遵循与 frozen install 相同的优先级。下载验证绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。在原始压缩字节可用于确立包身份之前，其必须先与已提交的 SHA-512 摘要匹配。

请在未设置 Git 仓库或对象重定向（如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY`）的常规环境中运行控制器。源码验证会拒绝此类覆盖，因为它们会改变实际被检查的仓库。发布执行器会继承环境中的环境变量键。如果内部注册表请求需要移除某个键，系统会在启动 worker 之前拒绝该请求；部分环境变量配置不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出提供了其所选提交；克隆这些本地输入并不需要可访问的项目托管服务。当某提交仅存在于构建机器上时，可显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净克隆、执行 frozen install 与已声明的门禁检查，并验证归档包内容。这仍要求具备已准备好的依赖项或可访问的注册表；选择本地 Git 并不会使缺失的包变得可用。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁所需的测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即使未发布到远程，也可以作为有效的构建输入。网络故障或无法获取祖先提交记录会被记为 **unverified**，而非提交未发布的证据。仅凭缓存的远程跟踪分支本身无法证明其已发布。由栈的 `release.requireOnRemote` 策略决定部署时是否要求确认已在远程发布。当省略该配置或设为 `false` 时，远程发布不是前置条件；但发布版本仍必须满足其他所有要求。显式设为 `true` 时会强制执行该检查，对导入的生产方亦然。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不指示应用程序正在何处运行。离线使用同样要求所选源码、依赖项及已声明的门禁在该环境中可用。

在 Console 中，**Releases → Built with** 以及 CLI 命令 `omnitron release show` 会标识框架来源与包数量。在 CLI 上使用 `--json` 可查看记录的 npm 版本与完整性摘要。在远程栈上，注册表发布版本需要经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 保持为生产方所标识的精确打包依赖图，不必与执行所有者使用同一 SDK 提交。仅升级后端可能会使旧版执行所有者继续负责管理这些应用。

发布准入通过与安装过程相同的已注册 SSH 凭据、主机验证及私有 Netron 端点获取原生证据。它不会从公共守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管执行所有者探针支持 Linux systemd 安装；本地安装则验证其本地主机上的常驻执行所有者和原生可执行文件。若执行所有者或控制器授权发生变更，该证明即告失效。不可用的执行所有者、不完整的目标环境或耦合的守护进程都会在任何迁移或应用重启之前触发拒绝。请修复提示的条件并重新执行发布检查；更改构建时间戳并不能确立兼容性。

固定 `--project-commit` 可复现一次构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表包，它会核对归档包中已经固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含面向该栈网关环境的静态资源包。部署会保留运行中和已停止网关所挂载的构建目录，包括直接挂载某个构建的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向另一个构建：原始挂载仍受保护而不会被保留清理机制清除。当发布更新的构建时，现有浏览器标签页仍可继续访问其带有内容哈希的资源。

`--keep-source` 会在成功后保留构建克隆。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布版本。

要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个门禁都会通过 `pnpm run` 按顺序执行，并带有单门禁超时限制（`1..1440` 整数分钟；未列出的门禁默认为 `120` 分钟，每个 `GateOutcome` 会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时设置都会导致预览与构建失败，并且构建器会在每次运行门禁前重新验证 Git 中固定的门禁策略及脚本主体。如果某个脚本失败或被中断，后续每个门禁都会被标记为 `not-run`。每个工作区只应使用一种门禁定义。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过验证。

请在部署前阅读门禁结果与产物列表。清单描述了构建的内容；守护进程的审计跟踪记录了栈实际采用了哪个发布版本。

## 了解已构建内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是已存储的构建产物，可部署到多个栈；构建或下载发布版本不会启动任何应用。请将以下观测信息区分开：

| 证据 | 所确立的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁及打包产物 |
| 当前栈清单（Current stack inventory） | 观测到的进程状态、应用数量与节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在何时、对哪个栈测量了什么 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin |

在 Console 中选择项目并打开**发布（Releases）**。**部署状态（Deployment state）**会列出该项目下的各个栈、部署位置、运行中/已配置的应用数量以及最近一次记录的部署。发布版本详情页和栈详情页中也会显示相同的视图，并通过栈与发布版本链接将这些视图关联起来。产物列表统计的是所选项目筛选范围内控制器上的存储占用，而非活跃部署的数量。**主机高负载（High host load）**记录的是检查完成时构建主机的五分钟平均负载高于其 CPU 核心数；门禁结果仍独立记录。

例如，`dev: stopped, Apps 0/6` 与 `test: running, Apps 6/6` 描述了两个已配置栈，其中仅远程栈正在运行。`test` 旁显示的历史发布版本并不能证明在后续更新之后，这些进程仍在使用该构建。已更新的进程属主（owner）会上报经过验证的启动回执（launch receipt）：发布版本 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 与验证时间会随每条进程观测记录一并传递。仅当观测到的每一个运行中应用都具备完整且一致的启动证据时，Console 才会显示**启动发布版本已验证（Launch release verified）**。缺失的对等节点、旧版属主、相互冲突的清单以及混合发布版本均会明确标出。回执标识的是启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最近一次审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求仍保持为未知状态，而不会显示为已停止或空。启动回执信任节点、其进程属主及本地文件系统；它们并非用于防范已遭入侵主机或同操作系统用户权限进程的可签名远程证明。

进程属主还会独立于回执的 `launchId` 上报应用当前的 `generation`。当属主提供 generation 时，共享读取器要求两者匹配。这覆盖了没有单一主 PID 的线程工作器、进程池以及纯工作器应用；`pid: null` 并不意味着这类应用已停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生前重复执行原始可执行文件与加载器环境验证。成员关系稳定后，属主会再次检查已安装的发布版本，并且仅确认在此次检查全过程中观测到的确切、存活的监控器子进程和池工作器。文件变更、准入失败、工作器缺失或并发停止都会将原因明确保持为**未上报（unreported）**。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍作为独立观测项保留。

过期或格式错误的 generation 无法通过正值 PID 来补救。没有 generation 的旧版属主仍保留基于 PID 的读取方式；没有主 PID 的应用在更新后的属主能够观测其启动之前会保持为**未上报（unreported）**。仅更新后端无法凭空补全这一缺失的证据。对于分布式栈，每个物理副本都携带各自独立的 generation 与回执；聚合行绝不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

该只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测结果已足以确定报告；`2` 表示证据不完整，包括当前发布版本未上报或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出会将 `inventory`、`history` 以及各栈的 `runningRelease` 分开呈现。较旧的 `list` 和 `show` JSON 输出出于兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动证据缺失或安装内容可能已发生变化时，请在该栈的部署状态行上使用**检查已安装文件（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者（viewer）开放的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取绑定到属主对进程、启动时间和入口点的最新观测上，随后对保留的归档文件及当前引导程序（bootstrap）计算哈希。控制器会将归档的 SHA-256 **及字节数**与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装修改区分开来。发生变更的引导程序或上报的不同框架构建会被标记为**已修改（modified）**。被复用的产物可能匹配多个发布版本：所有候选版本都会以存在歧义的形式保留可见。在冻结安装（frozen installation）上，`InstalledArtifactObservation` 还可能携带最多两个 `retentionPins`（来自私有 v2 回执的 `{ releaseId, manifestSha256 }`，在发生 `changed-during-inspection` 时会被清除），仅作为正向保留提示——绝不作为已加载代码的证明，也绝不构成删除未固定发布版本的依据。引导程序匹配仅属于部分安装检查；其余文件与已加载的内存尚未得到验证。磁盘观测绝不会创建启动回执。缺失的归档、不受支持的节点后端、不可用的构建时间戳、目录错误以及检查期间的变更都会明确呈现，而不会成为错误匹配。JSON 会在不改变 `runningRelease` 的前提下添加独立的 `installed` 集合；存在修改、歧义或不完整检查时同样会以退出码 `2` 退出。

检查范围受限于以下配额：每个节点扫描一次，最多 32 个应用句柄、每次安装 8 个归档、每个归档 512 MiB 以及每个节点 2 GiB 的归档输入总量。归档子进程具有 10 秒超时上限和受限输出；节点的磁盘操作具有 45 秒超时上限。单个栈最多检查 16 个节点（并发请求数为 4），并会报告因时间预算而被排除的节点。更大规模的安装或缺失源码的情况需要另行开展完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的**历史：test（History: test）**标签表示一次已记录的部署。**Git：已记录发布（Git: publication recorded）**表示清单记录了正面的源码发布结果。**Git：未发布源码（Git: unpublished source）**表示记录了负面结果，包括显式的本地源码。**Git：未验证（Git: unverified）**表示构建器无法确认发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、产物存储的上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 当前的分支与标签。仅凭缓存的远程引用（ref）无法确立发布状态。较旧的清单会保留其构建器所做的较弱远程跟踪观测；升级 Console 不会强化或重写这些回执。请重新构建以获取新的观测结果。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级悄然使已固定发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联至规范的 project/stack，并选择最新的记录。相互冲突的记录或无效时间戳会明确保留为不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 与 `readSourcePublication`。它组合调用现有的栈与审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

在进行本地 SDK 开发时，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆写会从使用方工作区进行解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档请使用 `omnitron sdk vendored`。

本地捆绑包（bundle）包含工作区包以及本地 `file:` 归档覆写。它会向 pnpm 查询生效的覆写配置，验证每个归档的包名，并将其版本与 SHA-256 记录在 `BUNDLE.json` 中。目标端会安装完全相同的字节内容。如果归档缺失或位于源工作区之外，构建将会失败，而不会静默改选已发布的包。在捆绑包完成之前会再次验证副本；在打包期间修改归档也会导致构建失败。归档内容、解析配置以及锁文件同样会参与应用构建缓存，包括同版本替换。

直接依赖与可选依赖使用与传递使用方相同的覆写。注册表版本覆写同样会被保留。平台特定的二进制文件会在目标端安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖发布到 npm 后，请在部署前更新其版本与锁文件，移除其本地归档覆写，并验证一次干净安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接收的上传、分发标签以及可下载的 tarball 可能会在不同时间点变为可见。请使用全新的缓存按包名和精确版本下载，以验证与实际安装相同的索引。如果在 npm 接收上传后该读取返回 `ETARGET`，请保留原始回执并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 与注册表完整性校验值及准备回执同时进行比对（Omnitron 0.4.48 固定了 Xec `0.13.11` 和 Kysera `0.10.8`）。整批校验全部匹配后，一并更新清单与锁文件。请将任何最小发布期（minimum-release-age）例外限制在精确、已验证的包版本范围内。使用相同的 Node 可执行文件、pnpm 版本与目标平台，从两个独立的干净检出目录各执行一次构建。比对运行时、应用归档及静态资源，然后针对目标运行时测试所生成归档的准入。在线发布注册记录会继续指向其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开**部署（Deployments）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开**传输详情（Transfer details）**即可复制该 ID、时间戳或所选发布版本。共享同一主机与应用名称的两个栈拥有各自独立的观测记录。每个栈、节点和应用的最新报告都保存在控制器内存中。早期版本的控制器可能会提供不含工作区标识的报告，Console 会将这些报告置于显式控件之后。请使用**审计（Audit）**查看已记录的启动操作，并使用**发布（Releases）**查看进程所加载产物的相关证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发应用可以共享一个同级的 Omnitron 检出目录。发布构建器会使用固定提交的干净克隆来复现该相对布局。应用工具可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具还必须检查已安装的链接和包清单是否存在。已发布的依赖项不需要同级检出布局。不要用允许的链接数量来替代此验证：添加框架模块并不会改变布局是否可复现。

在首次作用域注册表过渡期间验证已打补丁的前驱锁文件时，`@omnitron-dev/omnitron/source-layout` 还会导出 `previousPrismLayout(lockfile, selector, digest)`（要求提供精确的 `'@omnitron-dev/prism@<semver>'` 选择器以及与锁文件的 `patchedDependencies` 和每个 Prism 快照的 `patch_hash` 相匹配的 64 位十六进制 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 会继续拒绝候选发布版本上的所有本地 `@omnitron-dev/*` 补丁。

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

证明记录（attestation）用于记录探针对指定技术栈上某个发布版本的测量结果。仅凭构建成功并不足以证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该技术栈的节点上暂存发布版本自带的探针，并在其部署租约下运行它们。项目负责提供自身的探针实现。守护进程会记录探针结果以及探针来源的溯源信息。

如需改为提交已收集的结果，可执行：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请使用其中一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查证明记录的新鲜度。已记录的探针失败依然是失败；存储该结果并不会将其变成通过的门禁。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将凭据保存在凭据库（vault）中。传输命令会使用制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使接收到的发布版本在本地可用之前对其进行检查。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以服务于不同机器上的构建器。当构建器可以直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；在其他构建器上，则在守护进程配置中添加指向同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 都使用同一套配置。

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

SSH 服务账号仅需具备指向所声明数字回环地址和端口的本地转发权限。请将密钥限制为仅可访问该目标。保持禁用 shell 会话、代理转发、PTY 和远程转发。加密私钥可以在 `ssh.passphrase` 中指定一个凭据库条目。在启用该路由之前，请通过节点注册或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限。将写入方的权限限定在其所属项目的对象范围内，并仅向读取方授予拉取已验证发布版本所需的权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 以查看已配置的目标地址。该检查仅读取配置。请通过发布一个经过校验的发布版本、在另一台主机上拉取它并比对索引 SHA-256 来确认实际交付情况。关闭的 SSH 路由会中止传输。重复该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并为其消费方签发只读凭据。向写入方授予其项目对象的条件 PUT 和 GET 权限。将管理身份保留在存储主机上。在分配工作配置文件之前，使用合成发布版本验证访问权限。读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上完成拉取以及在传输中断后，比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可以使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。为该账号禁用 Unix 套接字转发和反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账号对已授权公钥具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试一个允许的目标和一个被拒绝的目标。将 SSH 凭据和 S3 凭据保存在各自节点的凭据库中。

请检查 S3 服务器的安全支持情况及其对条件写入的兼容性。2025 年 9 月已归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，prune 会报告将要移除的内容。通过 RPC（`OmnitronRelease.prune`）以及在 Console 的 **Releases → Prune** 中执行删除时，需要提供预览返回的 64 位十六进制 `review` 摘要（旧版 `apply: true` 会被拒绝），并且支持按项目限定范围。实际执行的清理会保护最新部署记录及活动技术栈选择中指定的发布版本（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作节点或消费方证据）。如果该历史记录不可用，或已记录的发布版本没有身份标识，常规的清理执行将会拒绝操作。此保护机制并不证明当前进程的身份；在删除前请显式保留恢复制品并排查带外部署。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前的数据库模式兼容。请参阅[生产就绪性](../deployment/production-readiness.md)。

### 确认后的归档退役 {#post-confirmation-archive-retirement}

在控制器的默认守护进程私有发布存储中（只要设置了 `OMNITRON_RELEASES_DIR`、存在正在运行或排队中的构建、审计不可用，或者任何技术栈存在未完成的操作、不完整的放置证据或未确认的应用发布版本，都会跳过此流程），一次新的已确认部署或交接会自动退役未被引用的过时应用归档：

- **受保护集合：** 为每个物理项目（`project` + `omni` 标识）保留最新的 5 个完整构建、活动技术栈选择、启动确认、活动部署目标及回滚发布版本、工作节点/消费方发布版本、已导入的生产方链、包含 `src/` 的检出目录，以及正在进行的 `files:job:*` 传输任务。
- **释放已消耗的授权：** 仅在沿一条连续不断的已确认部署链向前回溯至少两次已确认的替换（`depth >= 2`，以保留回滚能力），并对照物理发布目录 inode 验证了该次已完成的单个传输作业后，才会释放已消耗的 Files 发布授权。
- **原子分离：** 在 SQLite 写入锁下重新检查所有权，将 `<release>/artifacts` 原子重命名为 `<release>/.retired-artifacts`，并仅取消链接经过验证的 `.tar.gz` 归档文件。发布目录、`statics/` 网关路径、`manifest.json` 和准备日志均保持完整，已安装的工作节点目录树不受影响，已退役的发布版本会从可部署列表中移除（`loadRelease` 会以 `'The release archives have been retired'` 拒绝加载），且结果会被审计记录为 `release.retention.archived` 或 `release.retention.deferred`。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来自已注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用技术栈的实际容器前缀。因此，名为 `sample` 的项目会收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

该契约使私有应用能够作为集成测试平台运行，同时无需将其身份标识纳入框架之中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器产物中，并由守护进程在其凭据库中保留传输凭据。常规 CLI 和 Console 流水线仍然是运行和跟踪部署的接口。

### 验证部署回执 {#deployment-target}

流水线（Pipeline）在暂存构建后可能会成功结束。要判断它是否也激活了预期的应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、技术栈、节点 ID、操作员提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的审核摘要。参数化运行不符合条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行和单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 和匹配的 `deployment`。 |

对按范围发现的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该范围的旧版控制器的不相关行。已保存的路由不授予任何权限。有关当前进程状态，请查看[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目和运行时提交 |
| `omnitron release list` | 列出控制器制品及已记录的部署历史 |
| `omnitron release status <project>` | 查看技术栈放置位置、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品 |
| `omnitron release attest <id>` | 为技术栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并验证已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留清理策略 |

对命令使用 `--help` 可查看其完整选项集。

## 在不破坏运行中版本的情况下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用按包版本和产物摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。重新打开已准备好的远程发布时，会复用其已记录的应用路径（包括主路径 `directory`/`treeSha256` 以及托管交接路径 `requestDirectory`/`requestTreeSha256` 和 `installationDigest`），并在解压或修改任何应用**之前**验证完整的目录、账户和配对映射——如果任何配对发生变化或目录不匹配，则会直接拒绝，而不是分配额外的 UUID 冲突目录。传输失败、归档校验失败或目标检查失败均会保留现有应用文件不动。经过校验的发行版在到达节点时绝不会立即安装包。显式的旧版开发包路径有单独的安装和引擎检查，不能作为被拒绝的已校验发行版的回退方案。

安装回执记录了未更改的应用 SDK 和负载、生产方与消费方身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全一致，也不允许复用其他所有者的回执。准备阶段不会对应用模块求值。已安装的条目在执行引导内省或脚本之前，必须先通过回执检查；缺失或被修改的回执绝不会静默将其转换为开发应用。

对于每个节点，所有选定的产物都必须先成功安装并完成迁移，之后才会发布新的引导定义。只要其中有一项准备失败，该节点上就不会激活任何候选版本。此前已成功的迁移可能已经提交：这并非跨越多个应用数据库的事务。请务必使用向后兼容的架构变更，并保留经过验证的数据库备份。

发布操作会保留所选部署之外的应用定义，在保留钩子的同时更新显式主机升级契约的发布路径，并通过原子文件替换写入私有引导文件。节点本地的私有注册快照支持在发布或注册失败后恢复先前的配置。多文件发布过程可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明正在运行的进程已回滚；请检查应用健康状态以及部署结果。

### 基于领先于运行检出的源进行构建 {#published-source}

假设一个干净的已注册检出需要保持在修订版本 A，而其已发布的分支已准备好切换至修订版本 B。对于单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。该对象严格包含以下三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的另一个提交。本地远程跟踪引用和远程仓库通告的分支必须均指向 B。 |
| `remoteSha256` | 已批准的拉取 URL 的小写 SHA-256 值（不含尾随换行符）。该远程仓库必须仅有一个拉取 URL 和一个完全相同的推送 URL。 |

签发方会基于经过验证的跟踪引用构建一个干净的快照，同时保持已注册的检出及其依赖项原地不动。在派发之前，如果任一修订版本或远程仓库发生变化，都会阻止此次更新。在评审、准备、激活以及响应丢失后的对账阶段，请始终保持使用同一份策略。后续的分支变更无法告诉你已派发的操作是否执行过。在做出下一步决定前，请先检查其回执。

此模式与 `--watch` 互斥。省略 `publishedSource` 则会跟踪本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发方构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，预览固定修订版本下构建将运行哪些测试关卡：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 可将构建绑定到该精确的选择范围；注意，没有 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性关卡的项目会暴露 `scripts/gates.mjs --only=...`。导入生产方产物的堆栈还可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发方构建与离线注册表包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发行版构建委托给已注册的签发节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法在线访问注册表的 Linux x64 签发方构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生产物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内嵌 SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 打包一个干净的 Omnitron 修订版本，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费方堆栈切换到新的注册表 SDK 发行版之前，使用 `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` 准备其回滚快照，随后使用 `omnitron sdk registry --prepared <token> [--start-stopped] --check` 检查生成的准备令牌（`--prepare` 与 `--check` 互斥，且使用 `--previous` 时必须提供 `--registry-artifacts`）。

### 不可变静态资产池 {#immutable-static-asset-pools}

为了避免用户在前端部署期间保持浏览器标签页打开时出现 `ChunkLoadError`，请将之前带哈希的静态资产保留在主机的不可变资产池 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每个请求都会声明 `(project, stack, app)` 所有者以及完整的目录 SHA-256 清单。发布过程会拒绝字节不同的 URL 冲突，记录用于崩溃恢复的持久化待处理清单，并对不存在的资产返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不回退到 SPA HTML）。服务端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（按所有者限定作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 以及 `verifyLocalAssets`（`LocalAssetProof`）。

### 在旧站点提供流量服务期间暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已构建的控制端检出环境中使用经过评审的应用策略，并在准备阶段停下来检查结果，然后再执行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点继续提供服务的同时验证候选文件树。已有的准备记录会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及经过评审的源树和目标树。回退操作也会检查所选的代际。

如果该发行版修改了某个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时，请将其与 `--stage-direct-gateway` 一同传入。在挂载的文件树中，仅允许修改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须在同一个网关容器中保持只读挂载。

在保留停止期间，接收方会验证已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一主进程下稳定的替换工作进程。网关维护隔离在部署键和通知键上使用 Redis Lua 比较并交换，且主机升级和应用发布都会在同一个网关代际和探测令牌下验证 `/` 和 `/api/main/health`（要求返回 JSON `status: "online"` 并拒绝 SPA HTML 回退）。应用发布派发使用 `OmnitronProject.dispatchReviewedRelease`（绑定单次使用的控制端尝试计数器，以便中断的派发可以安全地恢复一次，并要求间隔至少 5 秒取得 3 次全新的健康观测结果，同时验证 `builder.sdk` 和工作进程池句柄）；无人值守的 Linux 部署也可以通过 `pnpm exec xec update deploy <policy>` 驱动。如果响应丢失或工作进程发生漂移，请保留两个构建版本、停止记录以及接收方日志。在执行其他操作前先对账该操作。切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，而不会修改线上选择器或正在运行的应用。控制端和接收端 CLI 均可以评审一次仅针对静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在评审和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始的暂存输入。评审会验证原始请求、接收方上两个已安装的应用文件树、线上选择器以及拒绝证据（协议 1 检查未被修改且与归档大小和 SHA-256 匹配的单个被拒上传；协议 2 验证带类型的拒绝印章）。重试仅会暂存静态文件树，而不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树堆栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，了解如何对照 Git 提交和线上挂载文件来评审并认证单个本地 `lua/*.lua` 变更。在没有活动基础设施监控器的已禁用本地堆栈冷启动后，请先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 评审保留的容器（该操作会标记 `coldGateway: true` 并要求显式传入 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会保持应用处于停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动应用、更新 SDK、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共静态资产。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者和固定的源清单。回执会报告新增和复用的文件。这可以让旧的带哈希代码块在切换后继续对浏览器可用。

部署协议使用以已注册服务账户身份运行的隐藏接收方命令，并在发布前使用私有 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 限制）和描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用文件树和所有者证据，`omnitron fleet probe-static` 检查服务账户和私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式接收并验证归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过评审的部署工作流，切勿手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退发行版（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经过评审的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控守护进程升级之前，Omnitron 会将当前服务清单与新守护进程从磁盘加载的配置进行比对。如果存在缺失的应用或过时的发布路径，预检会在停止守护进程之前失败。系统会捕获派生守护进程实际使用的 Node 可执行文件，并在受控重启时加以复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留已捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须通过。

未配置运行时的新节点默认使用 Node 22.23.4。部署操作不会全局替换现有运行时。在升级运行其他软件的主机时，请检查应用引擎的兼容性，并使用显式限定作用域的运行时或 supervisor 配置。
