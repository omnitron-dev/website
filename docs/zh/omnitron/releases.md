---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于锁定的项目与运行时提交构建，验证制品，在栈上完成鉴证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建制品与部署制品分离。一次发布（release）会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆副本中运行，并保存其门禁检查结果、制品及清单。

## 本地 SDK 开发与包仓库部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置包仓库](../getting-started/package-registry.md#project)。为构建运行器提供独立的只读凭据。在创建发布前，请验证所锁定的版本均可用。

在 pnpm catalog 中提交精确的平台版本以及由此生成的仓库锁文件（lockfile）。借助本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个小型 pnpm 钩子。请将该钩子及其更新后的锁文件一并提交。在切换已安装依赖之前，先停止工作树中的应用程序。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选软件包，并验证它们在各个工作区导入方中的物理路径解析。位于 `.omnitron/dev-sdk` 下的私有配置会为常规安装、测试命令及 IDE 提供本地覆盖与 pnpm 锁文件。在编辑平台代码期间请保持该命令运行。它会监听源码变更、等待构建成功，然后刷新指定本地栈中已启用监听策略的受影响在线应用。Vite 前端可通过其常规 HMR 路径提供所选软件包构建后的模块。省略 `--stack` 可由你自行掌控应用重载。使用 `--no-watch` 可单独安装该配置。通过 `omnitron sdk dev --stack dev` 可恢复监听。已保存的选择会持久化保留，但监听器是前台进程：当该命令退出时，监听也会停止。

更改选择前，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或再次解析依赖即可还原先前精确的 SDK 字节内容。请将该缓存放在剩余空间足以容纳所报告保留字节数的开发卷上。当选择已处于激活状态时，显式的单次重建或经审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

从 Omnitron 0.4.13 起，每行 SDK 进度信息都会标明下一阶段的名称，并同时给出已完成阶段的耗时和总耗时。清单盘点（Inventory）阶段统计所选文件。保留（Retention）阶段复制这些文件并校验副本。验证（Verification）阶段重新校验原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成的输出文件。

文件读取、输入检查和独立复制均以受限并发方式执行。恢复证明会按确定性顺序记录内容、文件模式与符号链接。如果复制失败，系统会等待所有活跃写入器完成后再移除私有暂存目录。若存在外部修改或无法确定归属的中断写入，恢复操作将予以拒绝。请在恢复前停止源码使用方；单纯超时并不足以证明旧写入器已停止。

对于刻意停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审查，然后将其摘要（digest）传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该次停止状态发起一次启动请求。首批确认的应用代次（generation）将确立 SDK 回执。如果响应丢失，请先检查报告的状态再重试。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入数量。添加 `--stack dev` 可对照所有者的当前代次检查现有回执。
停止使用开发 SDK 的应用后，请选择与项目锁文件中分发方式相匹配的命令。

| 项目分发方式 | 从开发模式还原 | 验证方式 |
| --- | --- | --- |
| npm 软件包 | `omnitron sdk registry` | 已安装的版本与 SHA-512 校验和均与冻结的仓库锁文件匹配。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档包的 Git blob、锁文件哈希、已安装的包文件及传递框架依赖均匹配。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，即可要求发布构建使用该输入源。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本以及用于复现的源码仓库。构建器会在安装项目之前校验归档包。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建制品 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出目录中的已注册路径读取 `omnitron.stacks.json`，然后应用来自 ecosystem 文件的声明，并在名称冲突时优先采用后者。制品选择、数据库迁移程序和网关静态资源均使用该解析后的映射表。无效的栈文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在选定提交上克隆整个仓库，并从其注册路径读取该配置。从该位置起，它会向上查找直至仓库根目录，定位最近一份已提交的 `pnpm-lock.yaml`。该锁文件所在目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用（bootstrap application）的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，该检查会在写入归档包之前失败。

请使用已检入的锁文件及其锁定的包管理器，从干净的项目提交与框架提交进行构建。干净框架包中的构建时间戳取自该提交时间；而发布记录则会记载构建实际运行的时间。不含 Git 元数据的源码导出可通过整秒 Unix 时间戳提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两次独立编译并打包所得归档文件的 SHA-256，并验证修改文件内容或可执行权限会改变该哈希值。

相同的归档哈希标识的是所交付的字节内容，其本身既不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖可在 Linux 上运行。检查栈时，请结合启动回执与目标环境的运行时信息。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、制品检查与清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。请在控制器与 CLI 的环境变量中同时设置该变量，以便将源码检出、已安装的构建依赖、日志和制品放置在专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用时操作将失败；Omnitron 不会创建替代挂载路径，也不会回退到系统盘。临时构建输出使用操作系统临时根目录（macOS/Linux 为 `TMPDIR`，Windows 为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会接收该私有目录；正常完成、失败或取消时均会将其移除。构建进程意外终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出目录，但不会保留临时文件。

存储选择由宿主机决定。单次构建的环境变量覆盖无法更改这些路径。更改目录不会迁移现有目录中的发布编目：请妥善保留其制品与注册信息，并将任何迁移操作与正在进行的构建和部署协调一致。运行中的控制器必须通过其常规的、经审查的激活流程接收相同设置。

### 验收独立工作副本 {#qualify-a-separate-working-copy}

在每个检出目录中，使用项目锁定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。通过符号链接指向另一个检出目录的整个 `node_modules` 也会复用该检出目录的工作区状态与链接；仅凭锁文件相同并不足以使其成为当前检出目录的独立安装。请改为共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出目录上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的软件包时，可使用 `--offline` 进行安装。缺失软件包将导致前置条件失败。请保持锁文件、归档完整性校验以及允许的构建脚本完好无损。直接运行底层测试二进制文件有助于诊断故障，但不能证明常规包管理器入口已通过。原生依赖必须与选定的 Node、操作系统及架构相匹配。

工作副本检查仅覆盖该次运行时存在的文件。若要正式发布，请提交预期的源码并使用现有构建器。它会创建全新克隆、基于冻结的锁文件进行安装，并记录声明的门禁结果与制品。对于 vendored 框架归档包，请提供其完整源码修订版本及包含该版本的本地仓库；构建器会复现并验证其字节内容。复现会执行框架声明的 `pnpm run build`（包括任何辅助生成/声明步骤），且禁用 Turbo 缓存读取。它不会用部分任务列表来替代。在应用安装或门禁检查运行之前，所得结果必须与每个已提交归档包的 SHA-512 匹配。本地 Git 仓库是受支持的来源，无需推送到远端。

当前的 SDK 包构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请一并包含随锁定 Node.js 分发版附带的 npm CLI。在验收完整发布之前，先在相同的镜像、相同的 `PATH` 和网络策略下运行该软件包声明的构建。完整构建的回执将标识最终生成的制品。

使用独立的控制器目录可将验收注册信息与输出与运行中控制器的注册表隔离开来。请为本次尝试创建一个全新目录，保持其守护进程处于停止状态，并对两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

请注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。门禁需通过工作区 `package.json` 中的 `omnitron.release.gates` 或其现有的 `scripts/gates.mjs` 来声明，切勿同时使用两者。若两者皆无，清单会记录为 `not-run`；制品本身并不构成测试通过的证据。`OMNITRON_HOME` 隔离的是控制器状态，而非测试数据库、应用端口或外部服务。请为项目的各项检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从其冻结锁文件（frozen lockfile）安装的生产依赖图。构建复用会对生效的 pnpm 覆盖规则（override）、其顺序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、特定父级选择器以及依赖移除都会参与同一个构建标识的计算，而无需转换为其他包管理器的规则。更改同一路径下的归档字节会使复用失效；而在另一临时路径下使用完全相同的检出（checkout）则不会。本地覆盖归档必须保留在所选工作区内，并保持其经过验证的字节内容。

可通过 npm 安装的源码包（source bundle）是另一种输出形式。它支持的覆盖形式更窄。具体来说，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会拒绝不受支持的转换，而不会扩大其影响范围。带版本限定的本地归档同样需要经过校验的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包经过验证的已安装依赖图，不会放宽对源码、锁文件、归档或运行时准入检查的要求。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 与 [npm 捆绑覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库身份与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会成为 CLI、Console 及导出清单（manifest）中的公开构建溯源信息。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录远程仓库地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段（fragment）的远程 URL。常规 SSH 用户名和本地仓库路径仍受支持。

现有的不安全或格式错误的清单会被报告为 **invalid manifest**（无效清单），并附带安全的拒绝原因；它不会被当作未完成的构建展示。目录（catalog）会保留而不公开其原始元数据，包括内嵌的生产者清单。准入检查会校验相同的身份信息，而不会更改其固定（pinned）的字节。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新的发布版本；编辑选定的清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以从 CLI 或 Console 中的 **Releases → Build** 提交控制器构建任务。两者都会提交到同一个 Netron 服务。返回的作业 ID 用于跨客户端标识该任务。关闭客户端后，作业仍由控制器继续监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 以检查已安装的工具、构建槽位和发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单一独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建任务，在单核 CPU 构建器上则启动一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务容量。后续项目按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员（Operator）可以取消单个作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称但省略其值。控制器重启后，可通过最终清单恢复结果。未完成的作业会被标记为已中断（interrupted）并可供检查，请通过重新提交来重试。

#### 部署合格的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台 `release build` 入口支持没有可用控制器的隔离式 CI 构建器。配置好的共享 S3 兼容发布存储会在构建器与控制器之间传递合格的发布版本。索引会在所有字节传输完成后发布。当前的写入方按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交格式 2（format 2）索引。同一 ID 下具有不同构建的并发发布方无法覆盖胜出的负载；同一构建的并发度量结果则会与当前索引合并。读取方在安装发布版本之前会校验每个负载和清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取方也支持格式 1。未变更的旧版索引会保持格式 1；更新其内容或执行修复时会发布经过验证的格式 2 快照。已安装的应用将继续使用其本地选定版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器宣告已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store**（将已验证的构建发布到共享存储）选项。两个客户端提交的是同一个作业。发布会在所有关卡（gate）通过且请求的制品构建完成后启动。最终回执会包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，并从已配置的机器上使用 `release push` 发布其经过校验的目录。

**Releases → Deploy** 和堆栈的发布对话框接受目录选择或精确的发布 ID。初始检查为只读操作。**Fetch and verify**（获取并验证）会将缺失的发布版本传输至控制器目录，并重复执行目标准入检查。准备阶段还会为本地堆栈暂存已安装的归档。不同堆栈的操作员若请求同一个缺失的发布版本，将共享同一次下载。未完成的本地目录会保留原状以便排查。显式的 `stack start --release` 可以自行从已配置的存储中获取发布版本。自动恢复则使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会显示所选项目、堆栈和发布版本不断变化的节点与应用观测状态。在执行继续的同时，对话框也可以打开堆栈视图。传输完成或进度推送不可用并不代表启动已经完成。部署完成后，请检查启动回执与应用就绪状态。回滚会通过相同的准入检查和启动操作使用上一个经过验证的发布版本。当迁移会更改持久化数据时，请检查数据库兼容性并保留特定于堆栈的恢复点。

构建槽位和部署租约保护的是不同的资源。在不相交的节点上，各项目可以独立部署。不可变部署在共享节点上最多会等待五分钟，以等待已识别的写入方完成操作。可在堆栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 时会立即报告竞争冲突。`stack progress` 和 Console 部署视图会显示被占用的节点及持有租约的堆栈。在等待期间，已获取的其他节点会被释放。在竞争结束后、执行首次变更之前，会重新进行一次准入检查。未解决的远程命令需要人工排查。执行不可变部署时，所有目标节点都必须处于可达状态以获取其租约。

控制面设计文档描述了共享主机的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用制品会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表（registry）。

每个声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包（closure）的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和堆栈覆盖配置。指定 `--for <stack>` 时，它会记录该堆栈的声明；未选定堆栈时，它会合并所有已配置的堆栈，并拒绝存在冲突的绑定。它在不求值执行应用或迁移代码的情况下，校验物理文件和已提交的源码字节。

程序溯源既不能证明数据库中运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版制品中缺少记录表示 **unknown**（未知），而空的迁移文件映射并不代表不存在迁移程序。

### 无需运行即可检查归档 {#inspect-an-archive-without-running-it}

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

请独立于被检查的存储之外，从经过审核的发布选择中获取 `trustedManifestSha256`。返回结果包含消费方制品、其原始生产者与目标、经过验证的闭包，以及每个请求文件的大小和 SHA-256。可以通过 `releasesRoot` 覆盖默认存储路径。

检查过程会复用发布加载、有界解压和完整闭包校验机制。它接受与检查机器不同的目标平台，并且绝不会导入应用代码、启动所有者（owner）或记录安装。请求的文件必须是物理常规归档成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求总上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有的临时副本都会被清除。现有的全树校验器资源限制仍然适用。

这仅证明了归档相对于可信清单的完整性，并不代表具备部署权限、通过了发布关卡、应用行为正确或迁移安全。缺少已记录的编译启动项、闭包或目标信息的旧版归档将被拒绝。共享加载器会校验所选发布版本中的所有归档，因此如果存在缺失或损坏的同级制品，检查同样会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其编译后的代码、生产环境依赖、已安装的可选包以及已解析的对等依赖（peer dependencies）。构建该归档时需指定目标操作系统、架构、Node 二进制文件及 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标信息。较旧的清单（manifest）则会显示 *未记录目标*。JSON 输出中还会包含 Node 可执行文件的摘要。

应用自身拥有完整的 SDK 和引导适配器（bootstrap adapter）。本地安装与远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建准入时的状态。独立更新的所有者（owner）负责提供进程监管以及精确匹配的 Node 可执行文件，而不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，二者可以不同。

两种路径均采用相同的受限归档解压与闭包校验机制。在执行前，它们会校验归档摘要与大小、编译后的启动入口、私有包依赖图、完整载荷、目标环境以及允许的 Node 选项。受检分发（checked delivery）在离线状态下运行，不会安装依赖或重新绑定依赖图。若出现不匹配，系统将拒绝该操作并给出原因；此时应针对所需目标重新构建，或修复声明的输入，而不要直接修改已安装的归档。

远程准入与受检分发使用相同的已认证原生所有者探测（native owner probe）。它会校验已注册的监管器（supervisor）、活跃进程、密封运行时（sealed runtime）以及私有 Netron 常驻执行协议 1（resident execution protocol 1）。该探测使用所有者实际的 Node 可执行文件来测定目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与各产物的构建方进行比对。即便框架提交一致也不能替代这一证据；不同的框架提交同样是合法的。

接收端后端从其经过认证的运行时提供解压器；所有者提供执行绑定。在分发、注册和启动前，系统会校验所有者 ID、PID 以及控制器纪元（controller epoch）。遇到未知协议、耦合的守护进程或已变更的授权时，操作会被拒绝。这些检查保留了现有的角色与接收方隔离（recipient-fencing）要求；它们并非跨节点的事务。较旧的所有者可以运行其应用自身兼容的 SDK，而无需声明较新的启动回执（launch-receipt）能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器（loader）和预加载项（preload）无法通过认证。启动后，所有者会校验应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将分发历史与进程实际正在运行的发布版本区分开来。

### 在响应丢失后解读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行的是哪个发布版本？在重试启动前，请先检查接收端的启动回执、在线应用数量以及应用健康状态。

**适用于 0.4.16 及以上版本。** 在 SSH 响应丢失后，控制器可以读取接收端的作用域诊断信息（scoped diagnostic），从而区分待定结果、超时、守护进程连接丢失以及配置变更等情况。部分启动（partial start）的结果中可包含在线应用数量。原始 CLI 输出仍保留在接收节点上。[实现详情](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

在同一源码修订版本中，当唯一未完成的检查是首次 Docker 健康探针时，预配（provisioning）最多可等待两分钟。在安装应用之前，它会检查相同的容器标识以及完整的预配结果。[预配变更](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### 固定本地栈 {#pin-a-local-stack}

本地栈可以使其应用代码与开发者检出目录（checkout）保持分离。其选定的发布版本决定了后续启动时使用的归档和清单。已注册项目的配置仍会提供工作目录、环境变量、数据位置以及基础设施定义。从未选定过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与校验。被使用的符号链接及其解析后的目标会同时参与校验：仅修改链接本身无法静默切换到具有相同当前字节内容的另一份配置。所有被使用的链接（包括目录路径中的链接）都必须处于版本跟踪之下；其解析后的目标必须留在同一仓库内，且不能是被忽略的源码输入。随附配置文件所使用的链接也适用相同规则。未跟踪的链接、逃逸出仓库的链接、指向被忽略目标的链接、从仓库外部导入的代码，以及位于没有独立已校验绑定的 Git 子模块内的源码，都会导致准入被拒绝。

输入清单（input-inventory）错误会中止准备阶段，而不会静默缩减待校验的文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行校验。但此例外并不允许被忽略的导入代码或被使用符号链接指向的被忽略目标通过准入。源码回执并不会对受信任配置代码可能读取的每一个外部文件或服务进行认证。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个打包后的入口以及完整的生产环境依赖图。引导应用（bootstrap app）必须自行解析其兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中。该操作可以在栈正在处理流量时运行。成功的准备操作可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但当前活跃的应用仍在使用旧代码。对于独立拥有的本地栈，`declarations: "refresh-required"` 表示控制器需要先获取该特定候选版本的声明信息，才能审查资源保留情况。管理员可在当前部署继续提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请检查是否存在单个应用的捕获失败，重新确认准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审查实际资源。需要停机的部署位置仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并协商确定应用维护窗口。若要保持数据库及其他栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 以相同模式执行。此操作会停止应用、禁用自动恢复，并保留基础设施所有权及已选定的发布版本。在继续之前，请确认每一份停止回执。仅当已审查的计划包含移除容器时，才可省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便回滚恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及与源码相关的健康检查。随后的常规启动（包括控制器恢复）都会选用同一清单。项目重载也会保留实际的发布入口。

控制器会将选定的 ID 与清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，所有者会保持应用处于隔离（fenced）状态。如果在切换期间所有者丢失了确认消息，请先检查栈状态，再发出显式启动命令以完成操作。发布内容若发生变更或缺失，将会阻止启动。

在测试控制器崩溃恢复之前，请确认新代际（generation）的 `execution.recovery.status` 为 `ready`。停止或启动应用都会使先前的证书失效。若在生成下一份证书前发生崩溃，常驻所有者将继续为其应用提供服务，而监管器则会等待协调（reconciliation）。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，然后使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。这一选择会影响后续重启。停机期间发生的数据库迁移、外部写入以及到达的事件，需要制定各自的兼容性与恢复计划；代码回滚并不会恢复这些数据。

本地固定（local pin）要求在 macOS 或 Linux 上存在已连接的独立执行所有者，且构建时已记录 Node 可执行文件摘要。由另一个控制器拥有的分配（allocation）会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布选择机制。若应用依赖归档之外的脚本或符号链接，必须先将该依赖打包后才能进行固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经审查的停止以及显式启动流程。未固定版本的开发栈会使用其已注册配置遵循相同的所有者契约。所有者必须声明 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入会显示哪些保留的注册项将被停用。较旧的所有者会在所选发布版本变更前报告所需的所有者升级。

1. 保留先前的配置、发布版本及数据恢复方案。准备新的配置和发布版本，包括任何导入应用的完整生产者归档。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审查并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。所有者会验证确切的已停止代次，释放过时的源码监听，更新保留的定义，并停用目标图谱之外的注册项，随后准许按正常依赖顺序启动。日志、构建产物和基础设施均会保留。
4. 验证每个应用观测到的发布版本与健康状态。在控制器中断后，请检查所有者的实际状态并显式重试所选启动。冷恢复会读取相同的 SQLite 选择状态。引导启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈、恢复先前的配置并显式选择其先前的发布版本。先前已停用的注册项会从那些原始的封装产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止此次转换；系统不会将其视为成功移除。

这样一来，独立的开发栈可以提供 HMR，而共享服务栈则保持其封装的生产者图谱。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审查的停止操作。这并不提供持久化的公共单应用停止或源码选择能力，也不能在不审查受影响共享服务的情况下使整栈切换变得安全。

### 开发模式与所选发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行所选的发布版本。使用本地主机、将项目检出目录用作 `cwd` 以及设置 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用观测到的发布身份和入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录中的文件也无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用后续的启动方式，并需要对该栈执行经审查的停止操作。`project reread` 会保留已选择的发布版本。目前尚不支持在工作树代码与发布版本代码之间按应用进行持久化切换。请勿通过私自替换已安装的载荷或重定义所有者条目来模拟此类切换：这会绕过版本选择机制，且可能在恢复时丢失。

可靠的按应用转换需要在启动、重读和诊断中使用相同的持久化源码选择，并配合限定于所选应用的所有者状态转换。它必须保留其他进程身份，能够在控制器中断后存续，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能为了修复前端问题而将包含共享科学计算服务或生产服务的栈切换为开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以从独立构建的生产者发布版本中固定单个应用。该生产者发布版本必须已存在于控制器的发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费方配置中：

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

通过常规的 `omnitron release build` 命令构建消费方。该命令会检查生产者门禁、归档大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧归档无法导入。消费方别名只会更改应用在其栈中的名称，不会重建归档或替换生产者的 SDK。消费方会携带精确的生产者清单字节及其归档，因此即使独立的生产者发布版本日后从存储中移除，它依然保持自包含。嵌套导入会保留每个生产者引用及其独立的门禁结果。

在 **Releases → Artifacts** 中，展开某个应用的来源即可查看其生产者仓库与提交、SDK 提交、目标环境以及清单链。CLI 文本和 JSON 输出会显示相同的按应用溯源信息。消费方的顶层来源字段仍描述其自身的构建信息。这些属于已记录的构建输入；当前的启动观测状态仍保留在 **Deployment state** 中。

导入的应用目前使用经验证的**本地**发布版本安装。请按上述步骤准备并选择消费方发布版本。生产者的 Node 可执行文件、ABI 和平台必须与本地执行所有者匹配，且其自身的适配器和依赖项必须保留在归档内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用文件监听。

准备阶段会在不执行生产者引导程序的情况下验证代码。在通过正常应用生命周期获得其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被显式报告。替换已选择的发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺失先前的溯源信息或已应用的迁移发生变更都会阻止更新。

在执行资源配置或注册变更之前，系统会拒绝导入应用的远程部署。远程部署需要生产者捕获的部署声明以及兼容的远程所有者；本地导入不具备这些能力。较旧的本地所有者可能会运行经过验证的包，但不会报告启动回执。所选发布版本和经检查的文件仍是有用的证据，但两者都不会被展示为已确认的当前进程身份。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要访问随应用产物一起分发的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用中的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关提供其文件服务且栈不应启动 Web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费方发布版本不需要正在运行的栈或已存在的消费方安装。

在启动栈之前，请先准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会指明仍在等待版本选择的应用、服务和目标路径。在产物安装完成之前，拓扑视图即可显示已声明的服务。

### 读取正在执行应用的来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公共入口点 `@omnitron-dev/omnitron/runtime`，将其持久化输出与启动时准入的字节内容关联起来。正常的 Omnitron 引导过程会在急切提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会让 Titan 本身产生对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个明确的状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执匹配。 | 随新输出一起记录生产者与消费方身份。 |
| `unavailable` | 开发环境或旧版安装缺少兼容的来源契约。 | 报告未知溯源或拒绝需要溯源的操作。 |

格式错误的元数据、发生变更的载荷或与运行时不匹配的情况会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为 `unavailable` 上下文。经过验证的引导子进程必须从同一个经校验的安装中加载编译后的模块。工作树开发模式则保留其常规的加载路径。

已验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产者的发布版本、清单、归档、项目提交和 SDK 提交。消费方则单独记录所选的发布版本和应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的所有者验证消费方绑定时，CLI 和 Console 会将其应用归组在该所选发布版本下，并在展开的证据中保留每个原始生产者信息。因此，同一个消费方发布版本中的不同生产者不会被误判为冲突部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍然受限于上文所述的部署限制。

`ownerAttestation` 显式为 `null`：启动载荷验证既不是进程所有者启动回执，也不是对运行中内存的持续验证。较旧的所有者可能会执行该应用，同时其启动身份仍处于未报告状态。应用 SDK 无法添加所有者本身不支持的能力。

对于独立的编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析操作仅校验这六个身份字段，并不会准入产物或证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用此上下文提交一个摄取会话，并在下游处理过程中保留该会话身份。请勿使用当前聚合器的运行时信息去重新标记历史数据行或其他生产者的消息。请将缺失的历史证据保持为显式未知状态。

### 打包项目特定的发布版本 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生构建产物时，请使用无界面的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成文件哈希。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图谱的内部相对链接，会对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他性创建会保护现有的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交（commit）决定了控制器如何获取框架。

- **软件包注册表（Package registry）。** 在工作区导入方中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的软件包文件。无需在旁维护一个同级的 Omnitron 检出副本。归档包必须包含完整的 `gitHead`；缺少该凭证的旧版软件包无法确定其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **提交到仓库的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball 归档包。请通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将软件包内容与归档包进行比对，检查其锁文件中的 SHA-512 摘要，并验证已安装的软件包文件。不强制要求特定的托管平台或分支名称。仅凭消费方项目编写的清单本身无法证明软件包的来源。
- **链接检出（Linked checkout）。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净的克隆副本中构建已链接的软件包。混用链接软件包与注册表框架软件包会导致构建失败。

### 解读构建结果 {#read-the-build-result}

保留的清单仅表示打包已完成，并不代表该发布版通过了所有检查。CLI 与 Console 会以相同的方式解读所记录的门禁（gate）和构建产物结果。只有当每一项已记录的检查均通过且没有任何构建产物失败时，`release build` 才会以 **0** 退出；若有检查或构建产物失败，则以 **1** 退出；若检查缺失或未完成（包括使用 `--skip-gates`、超时以及被终止的检查），则以 **2** 退出。失败状态的优先级高于未完成的检查。信号中断和更早阶段发生的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或构建产物失败原因，并保留其发布 ID、清单、日志和各项检查结果以供诊断。构建检查通过并不直接授予部署权限：在选择发布版本时，仍会执行目标环境、来源、运行时、角色及生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个相互独立的关注点。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库以及本地仓库均遵循同一契约。官方软件包的仓库地址仅是其元数据提供的默认值，而非平台硬性要求。

将项目默认设置与现有的发布门禁一起保存在工作区的 `package.json` 中：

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

`repository` 用于指定实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求该精确提交属于对应分支；完整的 `refs/tags/...` 要求该提交匹配对应标签。省略 `ref` 并不表示默认使用 `main`。配置从所选的项目提交中读取。来源选择遵循固定顺序：构建时覆盖参数、已提交的 `omnitron.framework` 配置，最后是已锁定的框架软件包中的仓库元数据。不含仓库元数据的旧版软件包会使用构建器软件包声明的仓库。链接开发模式会使用其链接的检出目录，除非显式指定了其他来源。无效的显式配置会直接失败，而不会静默回退到其他来源。

显式指定的单次构建覆盖配置会替换上述选择结果：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的当前管理员会话以及持久化的审计意图记录。用于 Git、包管理器或解释器的源码脚本与环境设置可能会以控制器的操作系统用户身份执行代码。审计日志仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行，且仍适用环境变量校验规则。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具与浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验相同的请求。该函数返回 `FrameworkSource` 契约对象，并拒绝未知字段、存在歧义的 ref 以及凭据信息；它不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下提供了相同的选项。常规构建无需填写额外字段。CLI 与 Console 会在构建进度中报告所选的仓库、ref 以及精确提交。覆盖参数会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及任何必需的 ref。当缺少当前管理员权限或旧版控制器未声明支持该功能时，Console 会禁用覆盖选项；此类控制器将保留其原有的来源选择行为。凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求日志之前被直接拒绝。

注册表下载使用 pnpm 自身的配置、认证机制与 HTTP 客户端。干净的所选工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 及代理选项遵循与冻结安装（frozen install）相同的优先级。下载校验绝不会执行软件包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节流必须先与已提交的 SHA-512 摘要匹配，其内容才能用于确定软件包身份。

请在常规环境中运行控制器，避免设置 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 仓库或对象重定向环境变量。源码校验会拒绝此类覆盖变量，因为它们可能改变实际被检查的仓库。发布执行器会继承环境中的现有环境变量键。如果内部注册表请求需要移除某个键，系统会在启动工作进程前将其拒绝；部分移除环境变量的环境不会被视为隔离的进程环境。Git 凭据助手与 SSH 配置仍保持可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录可提供所选提交；克隆这些本地输入并不要求项目托管服务网络可达。当所需提交仅存在于构建机本地时，请显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净的克隆副本、执行冻结安装与已声明的门禁检查，并校验归档包内容。构建仍需要预先准备好的依赖项或可访问的注册表；选择本地 Git 并不意味着缺失的软件包会自动可用。如需进行完全离线构建，请事先准备好这些依赖项以及所有门禁测试夹具。

源码是否已发布是一项独立的构建期观测状态。本地仓库即使尚未推送到远端，依然可以作为有效的构建输入。网络故障或提交祖先关系不可用会被记为 **未验证（unverified）**，而不能作为提交未发布的证据。仅凭缓存的远程跟踪分支本身也无法证明提交已发布。技术栈的 `release.requireOnRemote` 策略决定了部署时是否必须确认提交已发布到远端。当该配置省略或设为 `false` 时，远端发布不作为前置条件，但发布版本仍须满足所有其他要求。若显式设为 `true`，则会严格强制执行，对导入的生产方构建产物亦然。来源覆盖不会跳过门禁检查、校验和检查或该项策略。这些状态从不代表应用当前正在何处运行。此外，离线使用还要求所选源码、依赖项及声明的门禁在该环境中均已就绪。

在 Console 的 **Releases → Built with** 页面以及 CLI 命令 `omnitron release show` 中，可以查看框架来源与软件包数量。在 CLI 中使用 `--json` 参数可查看记录的 npm 版本与完整性摘要。在远程技术栈上，基于注册表的发布版本需要经过验证的执行所有者（execution owner）以及兼容的 Node 目标环境。其应用 SDK 保持为生产方所标识的精确打包依赖图，无需与执行所有者共用同一个 SDK 提交。仅升级后端服务可能会使旧版执行所有者继续托管运行中的应用。

发布准入检查会通过与安装阶段相同的已注册 SSH 凭据、主机校验及私有 Netron 端点获取原生运行环境凭证。它不会仅凭公共守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装方式；本地安装则在本地主机上校验其常驻所有者与原生可执行文件。所有者变更或控制器授权变更都会使原有凭证失效。在执行任何迁移或应用重启之前，若所有者不可用、目标环境不完整或存在耦合的守护进程，准入检查都会直接拒绝。请修复指出的问题并重新执行发布检查；仅更改构建标记并不能确立兼容性。

固定 `--project-commit` 参数即可复现某次构建。对于链接来源，可使用 `--omni-commit` 选择修订版本；对于注册表软件包，该参数用于核验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含对应技术栈网关环境所需的静态资源包。部署过程会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会将其他构建误判为失效：原始挂载目录仍会受到保护，不会被保留清理机制清除。当发布新构建时，已打开的浏览器标签页仍可继续访问其带内容哈希的静态资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁状态记录为未运行；它不会生成适用于要求通过这些门禁的技术栈的已验证发布版本。

若要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明对应的脚本名称。例如，当两个脚本均存在时，可配置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每个脚本会按顺序通过 `pnpm run` 执行。若某个脚本失败或被中断，后续所有门禁都会被标记为 `not-run`。每个工作区只能使用一种门禁定义方式；同时提供该配置列表与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请仔细查看门禁结果与构建产物列表。清单记录了构建的内容，而守护进程的审计跟踪则记录了技术栈实际采纳的发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目可以拥有多个栈（stack）。发布版本（release）是已存储的构建产物，可部署到多个栈；构建或下载发布版本不会启动任何应用。请将以下观测维度区分开来：

| 依据 | 所证明的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁及打包产物 |
| 当前栈清点（Current stack inventory） | 观测到的进程状态、应用数量与节点可达性 |
| 最近记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明记录（Attestation） | 探针测量了什么、在哪个栈上以及在什么时间测量 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin 远程仓库 |

在 Console 中选择项目并打开 **Releases（发布）**。**Deployment state（部署状态）** 会列出该项目的各个栈、部署位置（placement）、正在运行/已配置的应用数量以及最近记录的部署。发布详情与栈详情中也会显示相同视图，并通过栈与发布链接将这些视图关联起来。产物列表统计的是在所选项目筛选范围内、控制器（controller）上的存储占用，而并非活跃部署的数量。**High host load（高主机负载）** 记录检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 与 `test: running, Apps 6/6` 描述了两个已配置的栈，其中仅远程栈正在运行。`test` 旁显示的历史发布版本，并不能证明这些进程在后续更新后仍在使用该构建。已更新的进程拥有者（owner）会报告已验证的启动凭据（launch receipt）：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 与验证时间会随每次进程观测一并传递。仅当观测到的每一个正在运行的应用都具备完整且一致的启动依据时，Console 才会显示 **Launch release verified（启动发布版本已验证）**。缺失对等节点、旧版拥有者、清单冲突以及混合发布版本都会明确呈现。启动凭据标识的是启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达节点或清点请求失败的状态将保持为未知，而不是已停止或为空。启动凭据信任节点本身、其进程拥有者及本地文件系统；它们不是针对已被攻陷的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

进程拥有者还会报告应用当前的 `generation`，独立于其凭据中的 `launchId`。当拥有者提供了 generation 时，共享读取器会要求两者匹配。这涵盖线程工作器（thread worker）、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不表示此类应用已停止。子进程替换会使当前凭据失效。对于已安装的应用，自动替换会在派生前重复执行原始可执行文件与加载器环境验证。当成员关系稳定后，拥有者会再次检查已安装的发布版本，并仅确认在整个检查期间观测到的、确切存活的监控器（supervisor）子进程与池工作器。文件变更、准入失败、工作器缺失或并发停止都会使状态明确保留为 **unreported（未报告）** 并附带原因。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的凭据。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍是相互独立的观测项。

过时或格式错误的 generation 无法通过正数 PID 来补救。不提供 generation 的旧版拥有者仍沿用基于 PID 的读取方式；没有主 PID 的应用在更新后的拥有者能够观测其启动之前，将保持为 **unreported（未报告）**。仅更新后端无法凭空生成这项缺失的依据。对于分布式栈，每个物理副本都带有各自的 generation 与凭据；聚合行永远不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测足以得出完整报告；`2` 表示依据不完整，包括当前发布版本未报告或历史/清点信息不可用；`1` 表示命令执行失败。JSON 输出会将 `inventory`、`history` 与每个栈的 `runningRelease` 分开呈现。较旧的 `list` 与 `show` JSON 为保持兼容性保留了 `deployedOn` 字段，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动依据缺失或安装内容可能已发生变化时，可在该栈的 Deployment state（部署状态）行中使用 **Inspect installed files（检查已安装文件）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者（viewer）开放的显式只读操作；它绝不会在状态轮询期间自动运行，也绝不会重启应用。节点会将其读取操作绑定到进程、启动时间与入口点的最新拥有者观测结果，随后对保留的归档文件及当前引导程序（bootstrap）计算哈希值。控制器会将归档的 SHA-256 **与字节数** 与所有匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装目录中的修改区分开来。引导程序发生变化或报告的框架构建不一致会被标记为 **modified（已修改）**。复用的产物可能匹配多个发布版本：所有候选项都会以歧义状态保持可见。引导程序匹配仅属于部分安装检查；其他文件与已加载的内存尚未得到证明。磁盘观测绝不会生成启动凭据。缺失的归档、不受支持的节点后端、不可用的构建时间戳、目录错误以及检查期间发生的变更都会被明确记录，而不会造成误匹配。JSON 会在不改变 `runningRelease` 的前提下增加一个独立的 `installed` 集合；若存在修改、歧义或检查不完整，同样会以 `2` 退出。

检查范围是受限的：每个节点执行一次扫描，最多 32 个应用句柄、每次安装最多 8 个归档文件、每个归档不超过 512 MiB 且每个节点归档输入总量不超过 2 GiB。归档子进程具有 10 秒超时限制与受限的输出大小；节点的磁盘操作具有 45 秒超时限制。单个栈最多检查 16 个节点（并发请求数为 4），并会报告因时间预算而被排除的节点。规模更大的安装或缺失源码的情况需要单独进行完整性调查。该操作不接受来自查看者的任何文件路径、环境变量或归档内容参数。

中性的 **History: test（历史记录：test）** 标签表示一次已记录的部署。**Git: publication recorded（Git：已记录发布）** 表示清单记录了正面的源码发布结果。**Git: unpublished source（Git：未发布源码）** 表示记录了负面结果，包括显式声明的本地源码。**Git: unverified（Git：未验证）** 表示构建器无法确定发布状态。这些标签描述的是源码依据，而非是否在 localhost 上执行、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 远程仓库当前的分支与标签。仅凭缓存的远程引用无法证明源码已发布。较旧的清单仍保留其构建器当时作出的较弱远程跟踪观测结果；升级 Console 不会强化或改写这些凭据。如需获得新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略将继续评估已记录的结果，以确保升级不会静默导致已固定的发布版本或回滚操作失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的 project/stack，并选择最新的记录。存在冲突的记录或无效时间戳会保持为明确的不确定状态；无需额外注册项目。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 与 `readSourcePublication`。它组合现有的栈与审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件（development profile）中，相对路径的 `file:` 与 `link:` 覆盖会从使用方工作区解析，包括传递依赖。对于已发布的包，请使用 `omnitron sdk registry`；对于已提交的归档包，请使用 `omnitron sdk vendored`。

本地捆绑包（bundle）包含工作区包及本地 `file:` 归档覆盖项。它会向 pnpm 查询生效的覆盖配置，校验每个归档的包名，并将其版本与 SHA-256 记录在 `BUNDLE.json` 中。目标端将安装完全相同的字节内容。如果归档缺失或位于其源工作区之外，构建将直接失败，而不会静默改用已发布的包。在捆绑包生成完成前会再次校验副本；打包期间修改归档同样会导致构建失败。归档内容、解析配置以及锁文件也会参与应用构建缓存，包括同版本替换的情况。

直接依赖与可选依赖使用与传递使用方相同的覆盖配置。注册表（registry）版本覆盖同样会保留。平台特定的二进制文件会在目标端安装；绝不会将 macOS 的 `node_modules` 目录树复制到 Linux。将依赖发布到 npm 后，请更新其版本与锁文件、移除其本地归档覆盖，并在部署前验证一次全新安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签（dist-tag）与可下载的 tarball 可能会在不同时间点变为可见。请使用全新的缓存按包名和精确版本下载，以使用与实际安装相同的索引路径。如果在 npm 接受上传后此次读取返回 `ETARGET`，请保留原始凭据，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 同时与注册表完整性摘要及准备阶段凭据进行比对。整批依赖全部匹配后，再一并更新清单与锁文件。任何最小发布时长（minimum-release-age）例外都应仅限于精确且已验证的包版本。使用相同的 Node 可执行文件、pnpm 版本与目标环境，从两个独立的干净检出目录各执行一次构建。比对运行时、应用归档及静态资源，然后针对目标运行时测试所生成归档的准入情况。在线运行中的发布注册记录将继续指向其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **Deployments（部署）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开 **Transfer details（传输详情）** 即可复制该 ID、时间戳或所选发布版本。共用同一主机与应用名称的两个栈拥有各自独立的观测记录。每个栈、节点和应用的最新报告均保存在控制器内存中。早期版本的控制器可能会提供不含工作区标识的报告，Console 会将其收起在显式控件之后。可通过 **Audit（审计）** 查看已记录的启动操作，并通过 **Releases（发布）** 查看进程所加载产物的依据。

## 验证链接的源码检出目录 {#validate-linked-source-checkouts}

开发中的应用可以共享同级目录下的 Omnitron 源码检出。发布构建器会通过固定提交的干净克隆来复现该相对目录布局。应用工具链可以通过仅限 Node 环境的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝存在多个外部源码根目录、非工作区目标以及越出隔离构建目录的布局。工具链还必须检查已安装的链接与包清单是否存在。已发布的依赖无需同级源码检出布局。切勿用允许的链接数量上限来替代此项验证：新增一个框架模块并不会改变布局是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

证明（attestation）记录了探针在指定栈上对发布版本的检测结果。
仅靠构建成功并不足以证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在栈所在节点上暂存该发布版本自带的探针，并在其部署租约下运行这些探针。项目方负责提供探针实现。守护进程会记录检测结果以及探针来源的溯源信息。

若改为提交已收集的结果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请使用一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查证明的时效性。已记录的探针失败结果仍保持为失败状态；保存该结果并不会将其转化为通过的门禁。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将对应凭据保存在保险库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使接收到的发布版本在本地可用之前对其进行校验。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以服务位于不同机器上的构建器。当构建器能够直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；在其他构建器上，则在守护进程配置中为同一存储桶添加一条 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建任务和 Console 共用同一份配置。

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

该 SSH 服务账号只需具备向所声明的数字回环地址和端口进行本地转发的权限，请将其密钥限制为仅允许访问该目标，并保持禁用 Shell 会话、代理转发、PTY 以及远程转发。加密的私钥可以在 `ssh.passphrase` 中指定保险库条目名称。在启用路由之前，请通过节点注册或其他受信任渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限。请将写入方权限限定在其所属项目的对象范围内，并仅向读取方授予拉取已验证发布版本所需的权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 以查看已配置的目标位置。此检查会读取配置。请通过发布一个经过检查的发布版本、在另一台主机上拉取该版本并比对索引 SHA-256 来确认实际交付是否正常。关闭的 SSH 路由会中止传输。重复该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并为其使用方签发只读凭据。向写入方授予其项目对象的条件式 PUT 和 GET 权限。将管理身份保留在存储主机上。在分配工作配置文件之前，先使用合成发布版本验证访问控制：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机完成拉取后以及传输中断后，比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为此账号禁用 Unix 套接字转发与反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发单独的密钥，并确保该账号对已授权公钥具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试一个允许的目标和一个被拒绝的目标。将 SSH 凭据和 S3 凭据分别保存在各自节点的保险库中。

请检查 S3 服务器的安全支持状态及其对条件写入的兼容性。在厂商安全公告所述的条件下，2025 年 9 月归档的 MinIO Community 镜像会接受伪造的无签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不能替代请求签名验证。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

在不带 `--yes` 参数时，清理（prune）命令会报告将要删除的内容。实际执行清理时，会保护最新部署记录中所指定的发布版本。如果该历史记录不可用，或者记录中的某个发布版本缺少标识，常规的清理执行将会拒绝操作。此保护机制并不证明当前进程的身份；请在删除前显式保留恢复制品，并排查带外（out-of-band）部署情况。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前的数据库模式保持兼容。请参阅 [生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库本身。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间取自已注册的项目名称，将其转换为大写并将标点符号替换为下划线。环境变量的值使用该栈实际的容器前缀。因此，即使容器使用了自定义前缀，名为 `sample` 的项目仍会收到 `SAMPLE_PG_CONTAINER`。

这一契约使得私有应用可以继续作为集成测试平台，而无需将其自身标识耦合进框架之中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器产物中，并由守护进程在其保险库中保存传输凭据。常规 CLI 和 Console 流水线仍然是运行和跟踪部署的接口。

### 验证部署回执 {#deployment-target}

流水线在暂存构建产物后即可成功结束。要判断它是否同时激活了目标应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无条件执行、且没有重试或依赖项的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过评审的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和流水线 ID、预期的定义修订版本、目标以及可选的评审摘要。参数化运行不符合条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求该次运行及单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 和匹配的 `deployment`。 |

请对作用域发现的前两项结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关行。已保存的路由不授予任何权限。有关当前进程状态，请参阅 [运行中的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建锁定的项目与运行时提交 |
| `omnitron release list` | 列出控制器制品及已记录的部署历史 |
| `omnitron release status <project>` | 观察栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 查看提交、门禁和制品 |
| `omnitron release attest <id>` | 为栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留策略清理 |

对任意命令使用 `--help` 可查看其完整选项列表。

## 准备发布而不破坏正在运行的版本 {#prepare-without-damaging-the-running-release}

远程应用安装使用以包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。如果传输、归档校验或目标检查失败，现有的应用文件会保留在原处。经过校验的发布版本绝不会在到达时安装依赖包。显式的旧版开发包路径具有单独的安装与引擎检查机制；它不能作为被拒绝的校验发布版本的回退方案。

安装回执记录了未更改的应用 SDK 和负载、生产者与消费者身份、精确的执行目标以及物理所有者绑定信息。即使 SDK 字节完全匹配，也不允许复用其他所有者的回执。准备阶段不会对应用模块进行求值。已安装的条目必须先通过回执检查，才能进行引导内省或脚本执行；缺失或被修改的回执绝不能静默地将其转换为开发应用。

对于每个节点，所有选定的制品都必须成功安装并完成迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更并保留经过验证的数据库备份。

发布操作会保留选定部署之外的应用定义，在保留钩子的同时更新显式主机升级契约的发布路径，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布或注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。仅凭配置恢复本身并不能证明正在运行的进程已回滚；请检查应用健康状态以及部署结果。

### 在当前运行检出版本之前提前构建 {#published-source}

假设一个干净的已注册检出目录需要停留在修订版本 A，而其已发布分支已准备好使用修订版本 B。对于单次 `xec update stack-auto` 操作，可以在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。该对象严格接收三个字段。

| 字段 | 所需凭据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出分支、其本地分支引用以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，B 必须是继承自 A 的不同提交。本地远程跟踪引用与远程仓库通告的分支都必须指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256 哈希值（末尾无换行符）。该远程仓库必须仅有一个拉取 URL 和一个完全相同的推送 URL。 |

签发方会基于经过验证的跟踪引用构建一个干净的快照，同时保持已注册检出目录及其依赖项不变。如果在派发前任一修订版本或远程仓库发生变更，更新将被阻止。在审阅、准备、激活以及回复丢失后的对账阶段，请始终保持使用同一份策略。后续的分支变更无法告诉你已派发的操作是否真正执行过。在做出进一步决策之前，请先检查其回执。

此模式与 `--watch` 互斥。省略 `publishedSource` 即可跟踪本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 在旧站点提供流量期间暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。从带有已审阅应用策略的已构建控制器检出目录出发，在准备阶段停止以检查结果，然后再进行切换。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的情况下验证候选目录树。已有的准备结果会保留其原始输入。在激活阶段，`preserve` 转换会检查正在运行的基础设施以及经过审阅的源目录树与目标目录树。回退操作同样会检查所选代的记录。

如果此次发布更改了某个现有的 OpenResty 模块，通信双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载目录树中仅允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须继续以只读方式挂载在同一个网关容器中。

在保留停止期间，接收方会校验已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观测到同一主进程下稳定接替的工作进程。如果回复丢失或工作进程出现漂移，请保留两个构建版本、停止记录以及接收方日志。在执行下一次操作之前先对本次操作进行对账。切勿重复执行重载。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者和固定的源清单。回执会报告新增及复用的文件。这可以确保在版本切换期间，旧的带哈希分块对浏览器依然可用。

部署协议使用三个隐藏的接收方命令：`omnitron fleet stage-static` 用于校验上传的目录树，`omnitron fleet select-static` 用于检查或切换直连选择器，而 `omnitron fleet gateway-operation` 用于处理已批准的发布。请运行经过审阅的部署工作流，而不是手动调用这些内部命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控的守护进程升级之前，Omnitron 会将当前服务清单与全新守护进程从磁盘加载的配置进行比对。如果存在缺失的应用或过时的发布路径，预检将在停止守护进程之前失败。系统会捕获派生守护进程实际使用的 Node 可执行文件并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须全部通过。

未配置运行时的新节点默认使用 Node 22.23.4。部署过程不会全局替换现有的运行时。在升级运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
