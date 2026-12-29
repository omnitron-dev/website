---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目和运行时提交进行构建，验证产物，在栈上完成认证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将产物构建与部署分离。每次发布都会记录用于构建其应用的**项目提交（project commit）**和 **Omnitron 提交（Omnitron commit）**。构建在干净的克隆环境中运行，并保存其门禁检查结果、产物和清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器提供独立的只读凭据（reader）。在创建发布前，验证所固定的版本均可用。

在 pnpm catalog 中提交确切的平台版本，并提交生成的注册表锁文件。若使用本地框架检出，请运行 `omnitron sdk init` 为使用方仓库准备一个小型 pnpm 钩子，并提交该钩子及其更新后的锁文件。在切换已安装依赖之前，先停止工作树中的应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各个工作区导入方中的物理解析路径。位于 `.omnitron/dev-sdk` 下的私有配置档案（profile）会为常规安装、测试命令和 IDE 提供本地覆写及 pnpm 锁。编辑平台代码期间请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新命名本地栈中启用了监听策略的受影响在线应用。Vite 前端可以通过其正常的 HMR 路径提供所选包的已构建模块。省略 `--stack` 可自行控制应用重载。使用 `--no-watch` 可单独安装该配置档案。可通过 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化，但监听器是前台进程：当该命令退出时，监听器也会停止。

更改选择时，系统会先将当前安装的依赖项和构建输出保留到 `OMNITRON_DEV_CACHE` 中。此恢复副本与应用程序数据库备份相互独立：它允许 `sdk recover` 在无需重新构建或重新解析依赖的情况下恢复完全一致的上一版 SDK 字节。请将该缓存放在空间充足的开发卷上，以容纳报告的保留字节数。当某个选择已处于激活状态时，显式单次重建或经审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度输出都会标明下一阶段名称，并在总耗时旁给出已完成阶段的耗时。盘点（Inventory）阶段测量所选文件；保留（Retention）阶段复制文件并校验副本；验证（Verification）阶段复核原始文件并保存恢复证明（recovery proof）。报告的 MiB 数值涵盖依赖项和生成的输出。

文件读取、输入检查、回执哈希计算、归档验证以及独立复制均以受限并发运行（跨共享通道并行复制同级目录树、对非平凡目录树使用可取消的工作线程哈希计算，以及在验证已安装的框架归档时共享文件描述符预算）。在 `retain` 阶段，进度行至多每 2 秒报告一次已完成的常规文件数、符号链接数和逻辑 MiB（覆盖逻辑字节，包括被丢弃的缓存候选项和克隆文件，而非物理磁盘占用），并在 `verify` 阶段报告一次。证明文件按确定性顺序记录内容、权限模式和符号链接。如果复制失败，所有活跃的写入器完成后才会移除私有暂存目录。若发现外部修改或无法确定归属的中断写入，恢复操作将拒绝执行。恢复前请先停止源码使用方进程；超时本身并不能证明旧的写入器已停止。

对于已主动停止的工作树栈，请先确认其上一次停止时保留了基础设施。针对该已停止状态获取新的启动审查，然后将其摘要（digest）传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并为该次停止请求一次启动。首批确认的应用代次（generation）将建立 SDK 回执。如果响应丢失，请在重试前检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源和已验证的导入数量。添加 `--stack dev` 可对照所有者的当前代次检查现有回执，包括通过经审查的本地运行时准备期间记录的只读 `registrySdk` 基线验证的连续已接受 `local-sync` 运行时更新链（该基线会将链接的 `registeredPath` 边界解析为其物理 `root`，且从不修改安装回执或授权 SDK 的选择/恢复）。
在停止使用 dev SDK 的应用后，选择与项目锁文件中的分发方式相匹配的命令。

| 项目分发方式 | 从开发模式切回 | 验证内容 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本与 SHA-512 均匹配冻结的注册表锁文件。 |
| 已提交的 SDK 归档 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装包文件以及传递框架依赖项均匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，可在发布构建时强制要求该输入来源。对于 vendored 发布，需通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源码仓库。构建器会在安装项目之前校验归档。如果分发方式切换过程中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它从干净检出的已注册目录中读取 `omnitron.stacks.json`，然后应用 ecosystem 文件中的声明，名称冲突时以后者为准。产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射。无效的栈文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在所选提交上克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，它向上查找直至仓库根目录，找到最近一个已提交的 `pnpm-lock.yaml`。该锁文件所在目录负责依赖安装、工作区构建和门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，该检查会在写入归档前失败。

使用已签入的锁文件及其固定的包管理器，从干净的项目提交和框架提交进行构建。干净框架包中的构建时间戳为提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出可以通过整数 Unix 秒提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两次独立编译并打包的归档的 SHA-256，并验证修改文件内容或可执行权限会导致哈希变化。

相同的归档哈希仅标识交付的字节，本身并不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖项能在 Linux 上运行。检查栈时，请结合启动回执和目标环境的运行时进行判断。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、产物检查和清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。请在控制器和 CLI 的环境中同时设置该变量，以便将源码检出、已安装的构建依赖、日志和产物放在专用磁盘上。

请先在已挂载的构建磁盘上创建目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统磁盘。临时构建输出使用操作系统临时根目录（macOS/Linux 为 `TMPDIR`，Windows 为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会接收该私有目录；正常完成、失败和取消都会将其清理。构建进程异常终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择属于主机配置，单次构建的环境变量覆写无法更改这些路径。更改该目录不会自动迁移现有目录中的发布记录：请保留其中的产物和注册信息，并在任何迁移操作时与活跃的构建和部署做好协调。运行中的控制器必须通过正常且经审查的激活流程接收相同的设置。

### 资格验证独立的工作副本 {#qualify-a-separate-working-copy}

在每次检出中，使用项目固定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。将另一个检出的整个 `node_modules` 符号链接过来也会复用该检出的工作区状态和链接；仅锁文件匹配并不足以使其成为当前检出的安装。请改为共享包管理器的[内容寻址存储（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新检出上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，可使用 `--offline` 进行安装。缺失任何一个包都会导致前置条件失败。请保持锁文件、归档完整性检查以及允许的构建脚本完好无损。直接运行底层测试二进制文件有助于诊断故障，但不能证明常规的包管理器入口点已通过。原生依赖项必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。对于正式发布，请提交预期源码并使用现有构建器。它会创建全新克隆、从冻结的锁文件安装依赖，并记录声明的门禁检查与产物。对于 vendored 框架归档，请提供其完整的源码修订版本以及包含该修订版本的本地仓库；构建器会复现并验证其字节。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括所有辅助生成/声明步骤），而不会用部分任务列表加以替代。在执行应用安装或门禁检查之前，其结果必须匹配每个已提交归档的 SHA-512。本地 Git 仓库也是受支持的来源，无需先行推送。

当前 SDK 包构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含与所固定 Node.js 分发版捆绑的 npm CLI。在验证完整发布之前，先在相同的镜像、相同的 `PATH` 和网络策略下运行该包声明的构建。完整构建的回执将标识生成的产物。

使用隔离的控制器目录可将资格验证的注册信息和输出与运行中控制器的注册表隔离开来。为本次尝试创建一个全新目录，保持其守护进程处于停止状态，并对两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs`（必须在固定提交中为常规 Git blob）来声明门禁，两者不可同时使用。可选字段 `omnitron.release.gateTimeoutMinutes` 将声明的 `omnitron.release.gates` 名称映射为整分钟超时上限（`1..1440`，默认 `120` 分钟，记录在每个 `GateOutcome.timeoutMs` 中）。构建器会在安装完成之后以及**每个**门禁脚本运行之前，对照固定的 Git 提交校验 `package.json` 中的门禁名称、超时和脚本正文——以及 `scripts/gates.mjs` 的存在性与类型——确保生命周期钩子无法在检出后篡改门禁策略。如果两者均未提供，清单将记录 `not-run`；仅生成产物不能作为测试通过的证明。`OMNITRON_HOME` 仅隔离控制器状态，不会隔离测试数据库、应用端口或外部服务。请为项目的检查单独配置这些资源。

### 保持包管理器解析语义 {#keep-package-manager-resolution-semantics}

经检查的发布版本会保留通过其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm 覆盖（override）规则、规则顺序以及本地覆盖归档文件内容计算哈希。因此，带版本限定的文件、别名、限定父级的选择器以及依赖移除都会共同构成同一构建标识，而无需转换为其他包管理器的规则。更改同一路径下的归档字节内容会使复用失效；而在另一个临时路径下的相同检出则不会。本地覆盖归档必须保留在所选工作区内，并维持其经过验证的字节内容。

可通过 npm 安装的源码包属于另一种输出产物，其支持的覆盖形式更为有限。特别是，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会直接拒绝不支持的转换，而不会擅自扩大其影响范围。带版本限定的本地归档同样要求使用经检查的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包经过验证的已安装依赖图，并不会放宽源码、锁文件、归档或运行时的准入检查。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 与 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 以及导出的清单中。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍受支持。

已存在的不安全或格式错误的清单会被报告为**无效清单（invalid manifest）**，并附带安全的拒绝原因，而不会被展示为未完成的构建。目录会扣留其原始元数据，包括内嵌的生产者清单。准入检查会核验相同的标识，而不会修改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新的发布版本；编辑已选定的清单会使其摘要失效。

### 独立的项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者均会提交至同一 Netron 服务。返回的作业 ID 用于在各客户端间标识该任务。关闭客户端后，作业仍会继续由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅具备单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业 ID；可使用该 ID 跟踪或取消该作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则最多启动一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务的容量。其余项目将按提交顺序排队等待。取消排队中的作业会在其开始安装或执行前将其移除。每个正在运行的作业都拥有独立的源码目录、日志、进程组以及取消信号。

排队中和正在运行的作业会显示在项目的 **Releases** 视图中。全局工作区则会展示跨项目的活跃作业。操作员（Operator）可以取消单个作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称但省略其值。控制器重启后，最终清单会用于恢复构建结果。未完成的作业会被标记为已中断并可供检查；如需重试，请发起新的提交。

#### 部署合格的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 以及 libc。前台 `release build` 入口支持在没有可用控制器的隔离 CI 构建器上运行。已配置的共享 S3 兼容发布存储用于在构建器与控制器之间传输合格的发布版本。索引会在所有字节传输完成后发布。当前的写入方按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交格式 2 索引。在相同 ID 下持有不同构建的并发发布方无法覆盖胜出的负载；针对同一构建的并发度量结果则会与当前索引合并。读取方在安装该发布版本之前会校验每个负载及清单。

在启用格式 2 写入之前，请先升级从共享存储发布或拉取的控制器。当前的读取方同样兼容格式 1。未发生变更的旧版索引会保持为格式 1；更新其内容或执行修复则会发布一个经过校验的格式 2 快照。已安装的应用将继续使用其本地选定的版本。S3 端点必须支持条件 PUT 与强 ETag。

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

当控制器声明已配置目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两种客户端都会提交相同的作业。发布会在所有门控检查通过且所请求的产物构建完成后启动。最终回执包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 来协调并完成已构建版本的发布。隔离的构建器仍可运行前台构建，并从已配置的机器上通过 `release push` 发布其经检查的目录。

**Releases → Deploy** 以及栈的发布对话框支持选择目录中的版本或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版本传输至控制器目录，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档。不同栈上的操作员若请求同一缺失的发布版本，将共享同一次下载。未完成的本地目录会完整保留以便排查。显式执行 `stack start --release` 可直接从已配置的存储中拉取。自动恢复则会使用已安装的选定版本。

在启动过程中，交互式 CLI 与 Console 会实时显示所选项目、栈及发布版本的节点与应用状态观测变化。在执行继续进行的同时，该对话框可打开对应栈视图。传输完成或进度推送不可用并不代表启动已经完成。部署完成后，请检查启动回执与应用就绪状态。回滚会通过相同的准入与启动操作使用上一个经过验证的发布版本。当迁移会修改持久化数据时，请检查数据库兼容性并保留特定于该栈的恢复点。

构建槽位与部署租约分别保护不同的资源。在不相交的节点上，各项目可独立部署。不可变部署在共享节点上最多会等待 5 分钟，以等待已识别的写入方完成。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设为 0 时会立即报告资源争用。`stack progress` 与 Console 部署视图会显示被占用的节点以及持有该租约的栈。在等待期间，其他已获取的节点租约会被释放。发生争用后，在首次变更前会重新执行一次准入检查。未解决的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须处于可达状态。

控制平面设计文档描述了共享主机的所有权边界及故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源信息 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 则标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表模块。

每个已声明的入口都会记录源路径、Git blob 及 SHA-256，以及来自实际打包闭包的编译后路径与 SHA-256。构建器使用与部署相同的数据库所有权与栈覆盖配置。指定 `--for <stack>` 时，它会记录该栈的声明；未选定栈时，则会合并已配置的各个栈并拒绝存在冲突的绑定。它会校验物理文件与已提交的源码字节，而不会求值执行应用或迁移代码。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会列出所有导入的源文件。添加迁移时注册表可能会发生变化，因此其指纹与不可变的迁移文件映射是分开记录的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版产物中缺少记录意味着**未知（unknown）**，而空的迁移文件映射也不能证明不存在迁移程序。

### 在不运行归档的情况下检查其内容 {#inspect-an-archive-without-running-it}

当工具需要离线检查已编译模块、原生二进制文件或静态资源时，请使用公开的 `@omnitron-dev/omnitron/release-archive` 入口：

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

请独立于被检查的存储，从经审查的发布版本选择中获取 `trustedManifestSha256`。返回结果包含消费方产物、其原始生产方与目标、已验证的闭包，以及每个所请求文件的大小和 SHA-256。默认存储路径可通过 `releasesRoot` 覆盖。

该检查会复用发布加载、有界解压以及完整闭包校验流程。它支持目标平台与执行检查的机器不同，且绝不会导入应用代码、启动属主进程或记录安装信息。所请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 时，单个文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有的临时副本都会被清理移除。现有的全树校验器资源限制仍然适用。

这仅能证明相对于受信任清单的完整性，而不能证明部署权限、发布门控已通过、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标的旧版归档会被拒绝。共享加载器会校验所选发布版本中的所有归档，因此缺失或损坏的同级产物同样会导致检查被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用程序归档文件包含其编译后的代码、生产环境依赖、已安装的可选包以及解析后的对等依赖（peer dependencies）。构建时需使用目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标信息。较旧的清单会显示 *Target not recorded*。JSON 输出中还包含 Node 可执行文件摘要。

应用程序拥有其完整的 SDK 和引导适配器。本地安装和远程安装均保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识都保持构建准入时的状态。独立更新的所有者（owner）提供进程监管和精确匹配的 Node 可执行文件；它不会替换应用程序的 Titan 或 Omnitron 包。应用程序 SDK 提交与所有者提交是彼此独立的标识，可以有所不同。

两条路径均使用相同的有界归档解压与闭包验证机制。在执行前，它们会验证归档摘要与大小、编译后的启动入口、私有包图、完整载荷、目标环境以及允许的 Node 选项。经过校验的交付以离线方式运行，不会安装依赖或重新绑定依赖图。一旦发生不匹配，操作会被拒绝并说明原因；此时应针对所需目标重新构建，或修复所声明的输入，而不是修改已安装的归档文件。

远程准入与经过校验的交付使用相同的经过认证的原生所有者探针（native owner probe）。它会验证已注册的监管器、活跃进程、密封运行时以及私有 Netron 常驻执行协议 1。该探针独立于控制器和 SSH 登录 shell，直接通过所有者的实际 Node 可执行文件来检测目标环境。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与每个产物的构建方进行比对。相同的框架提交记录不能替代此项证据；不同的框架提交是允许的。

接收端后端从其经过证明的运行时中提供解压器；所有者则提供执行绑定。在交付、注册和启动之前，系统都会检查所有者 ID、PID 和控制器纪元（controller epoch）。遇到未知协议、耦合守护进程或授权变更时，操作将被拒绝。这些检查保留了现有的角色与接收方隔离（recipient-fencing）要求；它们并非跨节点事务。较旧的所有者可以运行其应用程序自身兼容的 SDK，而无需声明具备较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载项无法得到证明。启动后，所有者会验证应用程序入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程当前实际运行的版本区分开来。

### 在回复丢失后解读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用程序？控制器能否确认正在运行的是哪个版本？在重试启动之前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 回复丢失后，控制器可以读取接收方的作用域诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更。部分启动的状态中可能会包含已上线的应用程序数量。原始 CLI 输出保留在接收节点上。

当唯一未完成的检查仅为首次 Docker 健康探测时，预置（provisioning）过程最多可等待两分钟。在安装应用程序之前，它会核对相同的容器标识和完整的预置结果。

### 固定本地堆栈版本 {#pin-a-local-stack}

本地堆栈可以将其应用程序代码与开发者的检出目录隔离开来。所选版本标识了后续启动时使用的归档文件和清单。已注册项目的配置仍负责提供其工作目录、环境、数据位置以及基础设施。从未选择过版本的堆栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布版本提交进行比对。相对导入可能会引用同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标都会参与检查：仅更改链接本身无法静默切换到当前字节内容完全相同的另一份配置。每一个被使用的链接（包括目录路径中的链接）都必须处于跟踪状态；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部的导入代码，以及缺少自身已验证绑定的 Git 子模块内的源码，都会导致准入被拒绝。

输入清单错误会直接中止准备工作，而不会静默缩减待检查的文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入保留，其字节内容不会与发布版本提交进行比对。此例外并不使被忽略的导入代码或被使用符号链接的被忽略目标获得准入资格。源码回执不会证明受信任的配置代码可能读取的每一个外部文件或服务。

1. 针对本地执行目标构建项目发布版本。每个应用程序都需要一个打包后的入口以及完整的生产环境依赖图。Bootstrap 应用必须解析自身兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导入口为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会验证归档文件并将其暂存到私有目录中，该过程可以在堆栈提供流量服务期间执行。成功完成准备后，结果可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活跃的应用程序仍在使用旧代码。对于独立拥有的本地堆栈，`declarations: "refresh-required"` 表示控制器需要先获取此特定候选版本的声明，才能评估基础设施保留方案。管理员可在当前部署提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。检查是否存在单应用的捕获失败。再次检查准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审查实际资源。需要停机的部署编排仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前所选版本，并协调确定应用维护窗口。若需保持数据库和其他堆栈容器继续运行，请先检查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 的输出，随后携带 `--review <digest>` 以相同模式执行。此操作会停止应用程序、禁用自动恢复，并保留基础设施所有权和所选发布版本。请先确认每一份停止回执，然后再继续后续操作。仅当经过审查的计划包含移除容器时，才应省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及与源码相关的健康检查。随后的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选版本 ID 和清单 SHA-256 存储在 SQLite 中。当应用程序定义发生变化时，所有者会保持应用处于隔离（fenced）状态。如果所有者在切换过程中丢失了确认消息，请先检查堆栈状态，再显式发出启动指令以完成操作。发布版本内容发生变更或缺失时，将阻止启动。

在测试控制器崩溃恢复之前，请检查新代次的 `execution.recovery.status` 是否为 `ready`。停止或启动应用程序会使先前的证书失效。如果在签发下一个证书之前发生崩溃，常驻所有者将继续为应用程序提供服务，而监管器则会等待对账。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用程序已停止，然后使用先前的发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续的重启行为。停机期间发生的数据库迁移、外部写入及到达的事件需要各自独立的兼容与恢复方案，代码回滚不会恢复这些数据。

本地版本固定要求在 macOS 或 Linux 上存在已连接的独立执行所有者，且构建时记录了 Node 可执行文件摘要。由另一个控制器拥有的分配资源将从该控制器获取其发布版本。服务于可变工作树静态目录的本地网关无法使用此版本选择机制。依赖归档外部脚本或符号链接的应用程序，必须先将该依赖打包后才能进行版本固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布版本准备、经审核的停止操作以及显式启动流程。未固定版本的开发栈会使用相同的 owner 契约及其已注册的配置。owner 必须声明 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 和 Console 的发布版本准入界面会显示哪些保留的注册项将被淘汰。在所选发布版本更改之前，旧版 owner 会报告所需的 owner 升级。

1. 保留先前的配置、发布版本以及数据恢复方案。准备新的配置和发布版本，包括所有导入应用的完整生产者归档。仅凭共享 worker 的脚本哈希并不能固定其导入的 SDK。
2. 审核并完成**整个旧栈**的停止操作。其保留的清单包含已从目标配置中移除的应用。当数据库及其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。owner 会验证确切的已停止代次、清理过时的源码监听、更新保留的定义并淘汰目标图谱之外的注册项。随后它会准入正常的按依赖顺序启动流程。日志、产物和基础设施都会保留。
4. 验证每个应用观测到的发布版本与健康状态。在控制器中断后，检查实际的 owner 状态并显式重试所选的启动操作。冷恢复会读取相同的 SQLite 选择记录。引导启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布版本。先前被淘汰的注册项会从那些原始封装产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻塞此次转换；不会将其视为成功移除。

这样，独立的开发栈即可提供 HMR，而共享服务栈则保留其封装的生产者图谱。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审核的停止操作。这并不提供持久化的公共单应用停止或源码选择能力，也不会在不审核所影响共享服务的情况下使全栈切换变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true` 并不意味着运行的代码就来自该检出目录。请检查每个应用观测到的发布版本标识和入口点。已打包的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改其所有应用后续的启动方式，并需要对整个栈执行一次经审核的停止操作。`project reread` 会保留已选定的发布版本。目前尚无在工作树代码与发布版本代码之间进行持久化单应用切换的机制。请勿私自替换已安装的载荷或重新定义 owner 入口来模拟这种切换：这会绕过选择机制，且在恢复时可能会丢失。

可靠的单应用转换需要在启动、重新读取和诊断中保持相同的持久化源码选择，并结合限定于所选应用的 owner 转换。它必须保留其他进程标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约尚未实现并通过验证之前，绝不能为了修复前端问题而将包含共享科学计算服务或生产服务的栈切换到开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费者可以固定来自独立构建的生产者发布版本中的某个应用。该生产者发布版本必须已存在于控制器的发布版本存储中。通过 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费者配置中：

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

通过常规的 `omnitron release build` 命令构建消费者。它会检查生产者门禁、归档大小与摘要、冻结入口、包来源和执行目标。缺少这些记录的旧归档无法导入。消费者别名仅更改应用在其栈中的名称；它不会重建归档，也不会替换生产者的 SDK。消费者携带有精确的生产者清单字节及其归档，因此即使之后从存储中移除了独立的生产者发布版本，消费者依然保持自包含。嵌套导入会保留每一个生产者引用及其独立的门禁结果。

在 **Releases → Artifacts** 中，展开某个应用的来源即可查看其生产者仓库与提交、SDK 提交、目标及清单链。CLI 文本和 JSON 输出会显示相同的单应用来源信息。消费者的顶层来源字段仍描述其自身的构建。这些都是已记录的构建输入；当前的启动观测结果仍位于 **Deployment state** 中。

导入的应用目前使用经过验证的**本地**发布版本安装。请按上文所述准备并选择消费者发布版本。生产者的 Node 可执行文件、ABI 和平台必须与本地执行 owner 匹配，且其自身的适配器与依赖项必须保留在归档内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产者引导程序的情况下验证代码。在通过正常应用生命周期获取其声明之前，前置条件和拓扑细节仍处于未知状态；未解析的导入会被显式报告。替换已选定的发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。若缺少先前的溯源信息或已应用的迁移发生变更，更新将被阻塞。

导入应用的远程部署会在置备或注册变更之前被拒绝。它需要生产者捕获的部署声明以及兼容的远程 owner；本地导入并不赋予这些能力。较旧的本地 owner 可能会运行经过验证的包，但不会报告启动回执。所选发布版本和已检查的文件仍然是有用的证据，但两者都不会被视为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要应用产物中附带的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关提供其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布版本构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费者发布版本不需要正在运行的栈或已有的消费者安装。

在启动栈之前，请准备并选择消费者发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会指出仍在等待选择的应用、服务和目标。在产物安装之前，拓扑视图即可显示已声明的服务。

### 读取正在执行应用的来源 {#read-the-executing-applications-origin}

已打包的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与准入启动的字节关联起来。正常的 Omnitron 引导程序会在急切提供者（eager providers）初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会为 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件以及允许的选项均与私有安装回执匹配。 | 将生产者和消费者标识与新输出一同记录。 |
| `unavailable` | 开发环境或旧版安装缺少兼容的来源契约。 | 报告未知溯源信息，或拒绝需要该信息的操作。 |

格式错误的元数据、发生变更的载荷或不匹配的运行时都会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用上下文。经过验证的引导子进程必须从同一个经过检查的安装中加载已编译模块。工作树开发则保留其常规加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产者的发布版本、清单、归档、项目提交和 SDK 提交。消费者则单独记录所选发布版本和应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的 owner 验证消费者绑定时，CLI 和 Console 会将其应用归类到该选定发布版本下，并在展开的证据中保留各自的原始生产者。因此，同一消费者发布版本中的不同生产者不会被误判为冲突的部署。缺失或格式错误的消费者证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。远程导入仍受上文所述部署限制的约束。

`ownerAttestation` 会显式为 `null`：启动载荷验证既不是进程 owner 的启动回执，也不是对运行中内存的持续验证。较旧的 owner 可能会执行该应用，同时其启动标识保持未报告状态。应用 SDK 无法添加不受支持的 owner 能力。

对于独立的已编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析操作仅校验六个标识字段；它不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用此上下文提交一个摄取会话，并在下游处理过程中保留该会话标识。请勿使用当前聚合器的运行时信息去重新标记历史数据行或其他生产者的消息。请显式保留缺失的历史证据。

### 打包项目专用发布版本 {#package-a-project-specific-release}

当项目需要添加自己的签名清单或原生产物时，请使用无头（headless）的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行位并移除文件系统时间戳。当两个构建器同时完成时，独占创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。选定的项目提交将决定控制器如何获取框架。

- **包仓库（Package registry）。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的仓库配置，依据锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需在同级目录检出 Omnitron。归档包必须包含完整的 `gitHead`；缺少该凭证的旧版包无法确定其框架提交。仓库凭据属于包管理器配置，而非发布清单（release manifest）。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball。通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从选定来源独立构建该提交，将包内容与归档包进行比对，校验锁文件中的 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的代码托管服务商或分支名称。使用方项目自行编写的清单本身无法证明包的来源。
- **链接检出目录（Linked checkout）。** 在进行框架开发时，可将工作区链接指向单个 Omnitron 检出目录。控制器会从其纯净克隆中构建这些链接包。混合使用链接的框架包与来自包仓库的框架包会导致构建失败。

### 解读构建结果 {#read-the-build-result}

保留的清单仅表示打包已完成，并不代表该发布已通过所有检查。CLI 与 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录检查均通过且没有任何产物失败时，`release build` 才会以 **0** 退出；若有检查或产物失败则以 **1** 退出；当检查缺失或未完成时（包括使用 `--skip-gates`、超时以及被终止的检查）则以 **2** 退出。失败状态的优先级高于未完成检查。信号中断和更早期的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志以及各项单独结果以供诊断。构建检查通过并不代表允许部署：在选择该发布时，仍会执行目标环境、来源、运行时、角色及生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任度是两个独立的问题。Omnitron 使用 Git 而非代码托管服务商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库和本地仓库遵循相同的契约。官方包的仓库地址仅是其元数据提供的默认值，而非平台的强制要求。

可在工作区 `package.json` 中与现有发布门禁并列保留项目默认配置：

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

`repository` 用于指定实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其必须匹配该标签。省略该字段并不意味着默认使用 `main`。配置将从选定的项目提交中读取。来源选择遵循固定顺序：构建时覆盖配置、已提交的 `omnitron.framework`，然后是锁定的框架包的仓库元数据。不包含仓库元数据的旧版包将使用构建器包所声明的仓库。链接开发模式默认使用其链接的检出目录，除非显式指定了其他来源。无效的显式配置会直接失败，而不会静默回退到其他来源。

在单次构建中有意指定的覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备当前的管理员会话并生成持久化审计意图。针对 Git、包管理器或解释器的源码脚本与环境变量设置能够以控制器所在操作系统用户的身份执行代码。审计记录仅保存环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。运维人员仍可使用已提交的来源设置和现有的控制器环境来构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行，但环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验同一请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据信息；它不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下公开了相同的选项。普通构建无需填写额外字段。CLI 与 Console 会在构建进度中报告选定的仓库、引用及精确提交。覆盖配置会随构建请求一同记录，生成的清单也会保留解析后的仓库、精确提交以及所需的引用。当不具备当前管理员权限，或旧版控制器未报告支持该功能时，Console 会禁用覆盖选项；这些旧版控制器将继续沿用原有的来源选择行为。凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求之前被拒绝。

包仓库下载使用 pnpm 自身的配置、身份认证和 HTTP 客户端。选定的纯净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户级的 `tokenHelper` 命令。作用域仓库、TLS 和代理选项遵循与冻结安装（frozen install）相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节流必须与已提交的 SHA-512 匹配，其内容才能用于确认包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向。由于此类覆盖可能会改变实际被检查的仓库，源码校验会拒绝这些设置。发布执行器会继承外部环境变量键。需要移除某个环境变量键的内部包仓库请求会在启动工作进程之前被拒绝；部分清理后的环境不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录提供其选定的提交；克隆这些本地输入时无需依赖可访问的项目代码托管服务。当某次提交仅存在于构建机上时，可显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建纯净克隆、执行冻结安装及已声明的门禁检查，并验证归档包内容。这需要预先准备好依赖项或拥有可访问的包仓库；选择本地 Git 并不会自动提供缺失的包。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具（fixtures）。

源码发布状态是一项独立的构建时观测结果。本地仓库即便尚未发布到远端，也可以作为有效的构建输入。网络故障或无法获取祖先提交历史会被标记为 **unverified**（未验证），而非提交未发布的证据。仅凭缓存的远程跟踪分支本身并不足以证明已发布。部署时是否需要已确认的远端发布状态，由栈的 `release.requireOnRemote` 策略决定。当省略该配置或设为 `false` 时，远端发布并非前提条件，但发布仍必须满足其他所有要求。显式设置为 `true` 时将强制执行该策略，对导入的生产者（imported producers）同样适用。来源覆盖不会跳过门禁检查、校验和检查或该策略。这些状态从不代表应用当前正在何处运行。离线使用还要求选定的源码、依赖项及已声明的门禁在该环境中均可访问。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 中，可以查看框架来源与包数量。在 CLI 中使用 `--json` 可检查记录的 npm 版本与完整性摘要。在远程栈上，来自包仓库的发布需要已验证的执行所有者（execution owner）和兼容的 Node 目标环境。其应用 SDK 仍保持为生产者所标识的精确打包依赖图，无需与执行所有者的 SDK 提交保持一致。仅升级后端可能会导致较旧的执行所有者继续负责管理这些应用。

发布准入会通过与安装流程相同的已注册 SSH 凭据、主机校验及私有 Netron 端点获取原生凭证。它既不会从公共守护进程版本号推断兼容性，也不会要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装方式；本地安装则会验证本地主机上的常驻所有者及原生可执行文件。所有者变更或控制器授权变更都会使该凭证失效。所有者不可用、目标环境不完整或耦合型守护进程都会在执行任何迁移或应用重启之前触发拒绝。请修复所述问题后重新运行发布检查；仅更改构建标记无法确立兼容性。

使用 `--project-commit` 固定项目提交即可复现构建。对于链接来源，`--omni-commit` 用于选择特定修订版本；对于包仓库来源的包，该参数会校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会为该栈的网关环境包含静态资源包。部署过程会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载某个构建目录的旧版网关。缺失的 `current-<project>-<stack>` 链接不会指向其他构建：原始挂载目录仍受保护，不会被保留清理机制清除。当发布新版本构建时，已打开的浏览器标签页仍可继续访问其带内容哈希的资源文件。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布。

若要将工作区现有的检查脚本作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每个门禁会按顺序通过 `pnpm run` 执行，并受单门禁超时上限限制（`1..1440` 之间的整分钟数；未列出的门禁默认为 `120` 分钟，且每个 `GateOutcome` 都会记录 `timeoutMs`）。未知的门禁名称或超出范围的超时设置会导致预览和构建均失败，并且构建器会在每个门禁执行前重新校验由 Git 固定的门禁策略及脚本主体。脚本失败或被中断时，后续所有门禁都会被标记为 `not-run`。每个工作区仅限使用一种门禁定义方式。同时提供该列表（或 `gateTimeoutMinutes`）与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请阅读门禁结果和产物列表。清单描述了构建的内容，而守护进程的审计追踪则记录了栈实际采用的发布版本。

## 理解已构建内容与正在运行内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是已存储的构建产物，可部署到多个栈；构建或下载发布版本并不会启动任何应用。请将这些观测维度区分开来：

| 证据 | 所证实的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁及打包产物 |
| 当前栈清单（Current stack inventory） | 观测到的进程状态、应用数量及节点可达性 |
| 最近记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个栈、何时测得了什么指标 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin 远端 |

在 Console 中选择项目并打开 **Releases（发布）**。**Deployment state（部署状态）** 会列出其各个栈、放置位置、运行中/已配置的应用数量以及最近记录的部署。发布详情与栈详情页中也会展示相同视图，栈链接与发布链接将这些视图关联起来。产物列表统计的是所选项目筛选条件下控制器（controller）上的存储数量，而非活跃部署数量。**High host load（主机高负载）** 记录的是检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍独立记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中仅远程栈正在运行。`test` 旁显示的历史发布版本并不能证明在后续更新之后这些进程仍在使用该构建。新版进程所有者（owner）会上报已验证的启动凭据（launch receipt）：发布版本 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 以及验证时间会随每次进程观测一同传递。仅当每个观测到的运行中应用都具备完整且一致的启动证据时，Console 才会显示 **Launch release verified（启动版本已验证）**。缺失的对等节点、旧版进程所有者、冲突的清单以及混合版本都会明确标出。凭据标识的是启动时准入的产物，并不会持续检查已加载到内存中的代码。切勿根据最近一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求状态仍为未知，而不是已停止或空。启动凭据信任节点本身、其进程所有者及本地文件系统；它们并非针对已遭入侵的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

进程所有者还会独立于凭据的 `launchId` 上报应用当前的 `generation`。当所有者提供 generation 时，共享读取器要求两者保持一致。这涵盖了线程工作器（thread worker）、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不意味着此类应用已停止。子进程替换会使当前凭据失效。对于已安装的应用，自动替换会在派生前重复执行原始可执行文件与加载器环境验证。一旦成员关系稳定下来，所有者会再次检查已安装的发布版本，并仅确认在整个检查过程中观测到的精确、存活的监控器（supervisor）子进程和池工作器。文件变更、准入失败、工作器缺失或并发停止都会使状态保持明确的原因 **unreported（未上报）**。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的凭据。部分完成的扩缩容可以确认实际成员；就绪状态与请求的 worker 数量仍是相互独立的观测项。

陈旧或格式错误的 generation 无法通过正数 PID 来补救。不带 generation 的旧版所有者会保留其基于 PID 的读取方式；没有主 PID 的应用在由新版所有者观测到其启动之前，状态仍将保持为 **unreported（未上报）**。仅更新后端无法凭空生成这项缺失的证据。对于分布式栈，每个物理副本都有各自的 generation 和凭据；聚合行永远不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

这个只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以得出完整报告；`2` 表示证据不完整，包括当前发布版本未上报或历史/清单不可用；`1` 表示命令执行失败。JSON 输出将 `inventory`、`history` 和按栈划分的 `runningRelease` 分开表示。旧版 `list` 和 `show` 的 JSON 为保持兼容性仍保留 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 来标明其含义。

当启动证据缺失或安装内容可能已发生变化时，请使用栈的 Deployment state（部署状态）行上的 **Inspect installed files（检查已安装文件）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者（viewer）开放的显式只读操作；它绝不会在状态轮询期间运行，也不会重启应用。节点会将读取绑定到进程所有者对进程、启动时间和入口点的最新观测，然后计算保留归档文件与当前引导程序（bootstrap）的哈希值。控制器会将归档的 SHA-256 **以及字节数** 与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与安装后的修改区分开来。引导程序变更或上报的框架构建不一致会被标记为 **modified（已修改）**。复用的产物可能匹配多个发布版本：所有候选版本都会以存在歧义（ambiguous）的形式保留可见。引导程序匹配仅代表部分安装检查；其余文件与已加载的内存尚未得到验证。磁盘观测绝不会生成启动凭据。缺失归档、不受支持的节点后端、不可用的构建时间戳、目录错误以及检查期间发生的变更都会明确呈现，而不会导致误匹配。JSON 输出会在不改变 `runningRelease` 的情况下新增独立的 `installed` 集合；存在修改、歧义或检查不完整时同样会以 `2` 退出。

检查范围受以下限制约束：每个节点执行一次扫描，最多处理 32 个应用句柄、每次安装最多 8 个归档、单个归档不超过 512 MiB、每个节点的归档输入总计不超过 2 GiB。归档子进程有 10 秒超时限制且输出受限；节点的磁盘操作有 45 秒超时限制。单个栈最多检查 16 个节点，并发请求数为 4，并会报告因时间预算而被排除的所有节点。更大规模的安装或缺失源码的情况需要单独进行完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **History: test** 标签表示一条已记录的部署。**Git: publication recorded（Git：已记录发布）** 表示清单记录了肯定的源码发布结果。**Git: unpublished source（Git：未发布源码）** 表示其记录了否定结果，包括明确为本地的源码。**Git: unverified（Git：未验证）** 表示构建器无法确定发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、产物存储的上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 远端当前的分支和标签。仅凭缓存的远程引用无法确定发布状态。较旧的清单仍保留其构建器当时作出的较弱远程跟踪观测结果；升级 Console 不会强化或重写这些凭据。请重新构建以获取新的观测结果。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级导致已固定的发布版本或回滚在静默中失效。

导入的配置会保留其运行时命名空间（runtime namespace）。部署状态会将该命名空间关联至规范的 project/stack，并选取最新的记录。冲突的记录或无效的时间戳会以明确的不确定状态保留；无需额外注册项目。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈与审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 来安装或升级托管的 pnpm 钩子（hook）。在开发配置（development profile）下，相对路径的 `file:` 与 `link:` 覆写会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档包请使用 `omnitron sdk vendored`。

本地捆绑包（local bundle）会携带工作区包以及本地 `file:` 归档覆写。它会向 pnpm 查询生效的覆写配置，校验每个归档的包名，并将其版本与 SHA-256 记录在 `BUNDLE.json` 中。目标端将安装这些完全相同的字节内容。如果归档缺失或位于其源工作区之外，构建将直接失败，而不会静默改用已发布的包。在捆绑包完成之前还会再次验证副本；打包期间修改归档会导致构建失败。归档内容、解析配置以及锁文件（lockfile）也都会参与应用构建缓存，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆写规则。注册表版本覆写同样会被保留。特定于平台的二进制文件会在目标端安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖发布到 npm 后，请更新其版本和锁文件，移除其本地归档覆写，并在部署前验证一次全新安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协调发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接收的上传、分发标签（distribution tag）以及可下载的 tarball 可能会在不同时间变为可见。请使用全新的缓存按包名和精确版本进行下载，以走过与实际安装相同的索引路径。如果 npm 接收上传后此次读取返回 `ETARGET`，请保留原始凭据，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 同时与注册表完整性摘要（integrity）及准备凭据（preparation receipt）进行比对。一旦整批依赖全部匹配，再一并更新清单和锁文件。请将任何最小发布时间（minimum-release-age）例外限制在精确的、已验证的包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标环境，从两个独立的干净检出目录各运行一次构建。比对运行时、应用归档与静态资源，然后针对目标运行时测试所得归档的准入情况。线上发布版本注册记录将继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **Deployments（部署）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开 **Transfer details（传输详情）** 即可复制该 ID、时间戳或所选的发布版本。共享同一主机和应用名称的两个栈拥有彼此独立的观测记录。控制器内存中会保留每个栈、节点和应用的最新报告。较早期的控制器可能会提供不带工作区标识的报告，Console 会将这类报告置于显式控件之后。请通过 **Audit（审计）** 查看已记录的启动操作，并通过 **Releases（发布）** 查看进程加载了哪个产物的证据。

## 校验链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用可以共享同级（sibling）的 Omnitron 检出目录。发布构建器（release builder）会使用固定提交的干净克隆来复现这种相对目录布局。应用工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点来执行相同的校验：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖不需要同级检出布局。切勿用允许的链接数量来替代此校验：新增框架模块并不会改变布局本身是否可复现。

## 验证已部署系统 {#verify-the-deployed-system}

证明（attestation）记录了探针对指定栈上某个发布版本的测量结果。仅靠构建成功并不能证明已部署的应用程序可以正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该栈的节点上暂存该发布版本自身的探针，并在其部署租约下运行这些探针。项目方负责提供具体的探针实现。守护进程会记录运行结果以及探针源码的来源信息。

如需改用已收集的结果进行提交：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请择一使用输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查证明的时效性。已被记录的探针失败仍视为失败；保存结果并不会将其转化为通过门禁。

## 在机器间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将凭据保存在保险库（vault）中。传输命令将使用该产物仓库：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使发布版本在本地可用之前，先校验接收到的发布版本。`--root <dir>` 用于更改本地发布根目录。当发现仓库存在损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

单个 S3 存储桶可为不同机器上的构建器提供服务。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；在其他构建器上，则在守护进程配置中添加通往同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 均使用同一套配置。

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

该 SSH 服务账号只需获得指向已声明的数字回环地址及端口的本地转发权限，请将其密钥限制为仅允许访问该目标，并保持禁用 shell 会话、代理转发、PTY 和远程转发。加密的私钥可在 `ssh.passphrase` 中指定保险库条目。在启用路由之前，请通过节点注册信息或其他受信任的渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方的权限作用域限制为其所属项目的对象，并且仅向读取方授予拉取已验证发布版本所需的权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 可查看已配置的目标地址。此项检查仅读取配置；若要确认实际投递链路是否畅通，请发布一个经过校验的发布版本，在另一台主机上拉取该版本，并比对索引的 SHA-256 摘要。关闭 SSH 路由会中止传输；重复执行操作时会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享仓库，请为每个项目的前缀签发独立的写入方凭据，并向其使用方签发只读凭据。仅授予写入方对其项目对象执行条件 PUT 和 GET 的权限，并将管理员身份保留在存储主机上。在分配正式工作配置文件之前，先使用合成发布版本验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上完成拉取后，以及在传输中断后，均应比对实际的索引摘要与归档字节。

仅用于转发的 OpenSSH 账号可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为该账号禁用 Unix 套接字转发与反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保已授权的公钥对该账号可读。确认生效的 `sshd -T -C` 策略，并分别测试一个允许访问和一个被拒绝的目标地址。将 SSH 凭据与 S3 凭据分别存放在各自节点的保险库中。

请检查 S3 服务器的安全支持状态及其对条件写入的兼容性。2025 年 9 月已归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的 unsigned-trailer 写入；仅靠隔离存储桶和私有网络并不能校验请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复产物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，清理命令（prune）仅报告将会移除的内容。实际执行清理时会保护最近部署记录中所指向的发布版本。如果该历史记录不可用，或记录中的发布版本缺少标识信息，常规执行清理会拒绝操作。此保护机制并不证明当前进程身份；在删除前，请显式保留用于恢复的产物，并排查带外部署情况。

保留产物只是恢复工作的一部分。先前的应用程序还必须与当前数据库模式（schema）保持兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来源于已注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用该栈实际的容器前缀。因此，名为 `sample` 的项目将获得 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

这一约定使私有应用既可以继续作为集成测试床，又无需将其身份信息写入框架本身。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器构建产物，而应由守护进程将传输凭据保留在其保险库中。常规 CLI 和 Console 流水线仍是执行与跟踪部署的标准接口。

### 验证部署回执 {#deployment-target}

流水线（Pipeline）在暂存构建后即可能以成功状态结束。要判断它是否也激活了目标应用，请分别检查已保存的目标与执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、操作员提交、修订版本及产物摘要。节点必须与该步骤匹配。 |
| 这是经过评审的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的评审摘要。参数化运行不符合条件。 |
| 它是否报告了激活？ | `deploymentConfirmed` 要求该次运行及单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 以及匹配的 `deployment`。 |

对作用域发现的前两个结果使用 `checkedDeploymentCatalog`，它会拒绝来自忽略该作用域的旧版控制器的无关记录。已保存的路由本身不授予任何权限。如需了解当前进程状态，请参阅[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建已固定的项目与运行时提交 |
| `omnitron release list` | 列出控制器产物与已记录的部署历史 |
| `omnitron release status <project>` | 查看栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 查看提交、门禁与产物详情 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的产物仓库 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留策略清理 |

对任意命令使用 `--help` 可查看其完整选项集。

## 在不破坏运行中版本的前提下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用由包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输、归档校验或目标检查失败时，现有的应用文件会保持原位。经校验的发布版本在到达时绝不会安装包。显式的旧版开发包（bundle）路径拥有独立的安装与引擎检查；它不是被拒绝的经校验发布版本的回退路径。

安装回执记录未更改的应用 SDK 和载荷、生产者与消费者身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全匹配，系统也会拒绝复用其他所有者的回执。准备阶段不会对应用模块进行求值。已安装的条目必须先通过其回执检查，才能执行引导自省或脚本执行；缺失或被修改的回执不会静默将其转换为开发应用。

对于每个节点，所有选定的制品都必须先成功完成安装和迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式（schema）变更以及经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子（hooks），并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布或注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。恢复配置本身并不能证明运行中的进程已回滚；请检查应用健康状况和部署结果。

### 领先于运行中检出进行构建 {#published-source}

假设一个干净的已注册检出需要停留在修订版本 A，而其已发布分支已准备好用于修订版本 B。针对单次 `xec update stack-auto` 操作，可以在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它接受且仅接受以下三个字段。

| 字段 | 所需凭据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用（ref）以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的另一个提交。本地远程跟踪引用（remote-tracking ref）和远程仓库通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准拉取（fetch）URL 的小写 SHA-256，末尾不带换行符。该远程仓库必须只有一个拉取 URL 和一个完全相同的推送（push）URL。 |

签发器（issuer）会基于已验证的跟踪引用构建一个干净的快照，而将已注册的检出及其依赖保留在原位。在分派前，对任一修订版本或远程仓库的更改都会阻塞此次更新。在审核、准备、激活以及响应丢失后的对账阶段，请保持相同的策略。后续的分支变更无法告诉你已分派的操作是否真正运行过。在做出下一步决定前，请先检查其回执。

此模式不支持 `--watch`。省略 `publishedSource` 则跟随本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发器构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，先在固定的修订版本上预览该构建将运行哪些测试门禁：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 会将构建绑定到该精确的选择范围；请注意，没有 `--test-base` 历史记录的浅克隆无法证明受影响集合）。实现选择性门禁的项目会暴露 `scripts/gates.mjs --only=...`。导入生产者制品的技术栈也可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发器构建与离线镜像包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发器节点（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问实时仓库（registry）的 Linux x64 签发器构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证用于静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及用于原生制品的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **厂商化（Vendored）SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 厂商化一个干净的 Omnitron 修订版本，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费者技术栈切换到新的仓库 SDK 发布版本之前，先使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 准备其回滚快照。

### 不可变静态资源池 {#immutable-static-asset-pools}

为防止用户在前端跨版本部署期间保持标签页打开时遇到 `ChunkLoadError`，请将旧版带哈希的资源保留在主机的不可变资源池 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每次请求都会声明 `(project, stack, app)` 所有者以及完整目录的 SHA-256 清单。发布过程会拒绝字节内容不同的 URL 冲突，记录一个用于崩溃恢复的持久化待处理清单，并为不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页面）。服务端部署脚本可以使用 `@omnitron-dev/omnitron/operations` 中的 `RemoteDeployer.carryPreviousBuildForward`（按所有者限定作用域）、`immutableAssetsRoot(owner)` 和 `publishLocalAssets`。

### 在旧站点服务流量期间暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已完成构建且带有已审核应用策略的控制器检出中，先停留在准备阶段以检查结果，然后再执行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的同时验证候选目录树。已有的准备记录会保留其原始输入。在激活时，`preserve` 转换会检查运行中的基础设施以及已审核的源树和目标树。回退操作同样会检查所选的代际（generation）。

如果该发布版本更改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载目录树中只允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须保持以只读方式挂载在同一个网关容器中。

在保留停止（retained stop）期间，接收端会验证挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一主进程下稳定的替换工作进程。如果响应缺失或工作进程发生漂移，请保留两个构建、停止记录以及接收端日志。在执行其他操作之前先对该操作进行对账。切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收端日志，同时不会修改线上选择器或运行中的应用。控制器和接收端 CLI 都可以审核一次仅限静态文件的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审核和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审核会验证原始请求、接收端上两个已安装的应用目录树、线上选择器以及拒绝凭据（协议 1 检查归档大小和 SHA-256 匹配的单个未改动被拒上传；协议 2 验证类型化的拒绝印章）。重试仅暂存静态目录树，不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树技术栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和线上挂载文件来审核并认证单个本地 `lua/*.lua` 变更。在没有活动基础设施监视器的已禁用本地技术栈冷启动后，请先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审核保留的容器（该命令会标记 `coldGateway: true` 并需要显式的 `--review <digest>` 以记录 `retainedGatewaySha256`），然后运行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。确认冷网关会保持应用处于停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动、SDK 更新、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者和固定的源清单。回执会报告新增和复用的文件数量。这可以确保旧版带哈希的分块（chunks）在切换后仍可供浏览器访问。

部署协议使用隐藏的接收端命令，以已注册的服务账户运行，并在发布前使用私有的 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）和描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用目录树和所有者凭据，`omnitron fleet probe-static` 检查服务账户和私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝凭据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过审核的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退版本（`xec recovery-handlers`）、验证历史仓库迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审核的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控守护进程升级之前，Omnitron 会将当前服务的清单与新守护进程从磁盘加载的配置进行比对。如果存在缺失的应用或陈旧的发布路径，预检将在停止守护进程之前失败。派生（fork）守护进程的实际 Node 可执行文件路径会被捕获并复用于受控重启，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元（unit）的运行时绑定。恢复后，特定于应用的健康检查必须通过。

未安装运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。在升级运行着其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
