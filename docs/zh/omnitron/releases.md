---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于锁定的项目与运行时提交进行构建，验证产物，在栈上完成鉴证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将产物的构建与部署分离。一次发布（release）会记录用于构建其应用的**项目提交（project commit）**和 **Omnitron 提交（Omnitron commit）**。构建会在干净的克隆仓库中执行，并保存其门禁检查结果、产物及清单。

## 本地 SDK 开发与包仓库部署 {#local-sdk-development-and-registry-deployments}

为工作区[配置包仓库](../getting-started/package-registry.md#project)。为构建运行器提供单独的只读凭证。在创建发布前，确认所锁定的版本均可用。

在 pnpm catalog 及生成的包仓库 lockfile 中提交精确的平台版本。如果有本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm 钩子。请提交该钩子及其更新后的 lockfile。在切换已安装依赖前，先停止工作区中的运行应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各个工作区导入方中的物理路径解析。`.omnitron/dev-sdk` 下的私有配置档案（profile）会为常规安装、测试命令及 IDE 提供本地覆盖配置与 pnpm lockfile。在编辑平台代码期间请保持该命令运行。它会监听源码变更、等待构建成功，随后刷新指定本地栈中已启用监听策略且受影响的在线应用。Vite 前端可通过正常的 HMR 路径提供所选包构建后的模块。省略 `--stack` 可由你自行控制应用重载；使用 `--no-watch` 可单独安装该配置档案。可通过 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化，但监听器是一个前台进程：当该命令退出时，监听器随之停止。

更改包选择时，系统会先将当前的依赖安装结果与构建输出保留在 `OMNITRON_DEV_CACHE` 中。该恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或再次解析依赖，即可精确还原之前的 SDK 字节内容。请将该缓存置于具备足够空间（满足报告的保留字节数）的开发卷上。当选择已处于激活状态时，显式的一次性重建或经过审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度输出都会标明下一阶段名称，并给出已完成阶段的耗时及总耗时。清点（Inventory）阶段统计所选文件；保留（Retention）阶段复制文件并校验副本；验证（Verification）阶段复检原始文件并保存恢复凭证（recovery proof）。报告的 MiB 数值涵盖依赖项与生成的输出文件。

文件读取、输入检查与独立复制均以受限并发执行。恢复凭证会按确定性顺序记录文件内容、权限模式及符号链接。若复制失败，所有活跃写入任务会在私有暂存目录被移除前完成退出。恢复操作会拒绝外部修改或无法确认归属的中断写入。请在执行恢复前停止源码使用方；超时本身并不能证明旧写入进程已经停止。

对于有意停止的工作区栈，首先确认其上一次停止保留了基础设施。基于该已停止状态获取新的启动审查，然后将对应的摘要传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该停止状态发起一次启动请求。首批确认的应用世代将确立 SDK 回执。如果响应丢失，请先检查报告的状态再重试。自行管理 HMR 的应用（`watch: false`）会被单独报告。添加 `--no-watch` 可执行单次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入数量。添加 `--stack dev` 可对照所有者当前的世代检查现有回执。
在停止使用开发版 SDK 的应用后，请根据项目 lockfile 中的分发方式选择对应命令。

| 项目分发方式 | 从开发模式切回 | 验证方式 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本和 SHA-512 与冻结的包仓库 lockfile 一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档文件的 Git blob、lockfile 哈希、已安装包文件以及传递框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，以指定发布构建所需的输入方式。对于 vendored 方式构建的发布，请通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源码仓库。构建器会在安装项目之前校验归档文件。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出目录中已注册的路径读取 `omnitron.stacks.json`，然后应用 ecosystem 文件中的声明，并在名称冲突时以 ecosystem 文件优先。产物选择、数据库迁移程序以及网关静态资源均使用该解析后的映射表。无效的栈配置文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在所选提交处克隆整个仓库，并从已注册路径读取该配置。从该位置开始，构建器会向上查找到仓库根目录之间最近一次提交的 `pnpm-lock.yaml`。该 lockfile 所在目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的 lockfile。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，则该检查会在写入归档文件前失败。

使用已提交的 lockfile 及其锁定的包管理器，基于干净的项目提交和框架提交进行构建。干净框架包中的构建时间戳即提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出包可通过以整 Unix 秒数表示的 `SOURCE_DATE_EPOCH` 提供构建时间戳。CI 会比对两个独立编译并打包的归档文件的 SHA-256，并验证修改文件内容或可执行权限会导致哈希变化。

相同的归档哈希仅能标识所交付的字节内容。它们本身既不能标识正在运行的进程，也无法证明针对 macOS 构建的原生依赖能在 Linux 上运行。检查栈状态时，请使用启动回执与目标环境的运行时信息。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理操作均共用同一个 `OMNITRON_RELEASES_DIR`。若未设置，发布内容将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。在控制器和 CLI 的环境中同时设置该变量，即可将源码检出、已安装的构建依赖、日志和产物存放到专用磁盘上。

请先在已挂载的构建磁盘上创建目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上的 `TMPDIR`，Windows 上的 `TEMP`/`TMP`）下唯一的私有目录。每个子进程都会获得该私有目录；无论正常完成、失败还是取消，该目录都会被移除。构建进程异常终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出目录，但不会保留临时文件。

存储位置的选择属于宿主机配置。单次构建的环境变量覆盖无法更改这些路径。更改目录不会自动迁移现有的发布目录：请保留其产物和注册信息，并将任何迁移操作与正在进行的构建和部署做好协调。正在运行的控制器必须通过正常且经审查的激活流程获取相同的设置。

### 验证独立工作副本 {#qualify-a-separate-working-copy}

在每个检出目录中，使用项目锁定的 Node 目标版本和 pnpm 版本安装依赖，并保持 `verifyDepsBeforeRun: error`。直接软链接到另一个检出目录的整个 `node_modules` 会同时复用该检出目录的工作区状态和链接；仅凭相同的 lockfile 并不能使其成为当前检出目录的安装结果。相反，应当共享包管理器的[内容寻址存储（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新检出目录中，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需包时，安装阶段请使用 `--offline`。缺失包即视为前置条件失败。请保持 lockfile、归档完整性校验及允许的构建脚本配置完好。直接运行底层测试二进制文件有助于诊断故障，但不能证明通过包管理器常规入口点的检查已经通过。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行中存在的文件。若要进行发布，请提交目标源码并使用现有构建器。它会创建全新克隆、基于冻结的 lockfile 安装依赖，并记录声明的门禁检查与产物。对于 vendored 框架归档包，请提供完整的源码修订版本及包含该版本的本地仓库；构建器会复现并校验其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下，执行框架声明的 `pnpm run build`（包括任何辅助代码生成或类型声明步骤），而不会以部分任务列表替代。在执行应用安装或门禁检查前，复现结果必须与每个已提交归档包的 SHA-512 一致。本地 Git 仓库本身即是受支持的来源，无需提前推送到远程。

当前 SDK 包构建会从工作区 lockfile 中解析编译器。对于历史版本 SDK，请将该修订版本所需的构建工具保留在隔离构建器的 `PATH` 中。如果其构建脚本调用了 `npx`，请一并包含与所锁定 Node.js 分发版捆绑的 npm CLI。在验证完整发布之前，请在相同的镜像中使用相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执将唯一标识所生成的产物。

使用隔离的控制器目录可将验证阶段的注册信息与输出排除在运行中控制器的注册表之外。请为本次尝试创建一个全新目录，保持其守护进程处于停止状态，并对两条命令使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

请注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs` 声明门禁检查，切勿同时使用两者。若两者皆未配置，清单将记录为 `not-run`；仅产出产物并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不会隔离测试数据库、应用端口或外部服务。请为项目的各项检查单独配置这些资源。

### 保持包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过检查的发布版会保留从其冻结锁文件（frozen lockfile）安装的生产依赖图。构建复用会对生效的 pnpm override 规则、规则顺序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、限定父级的选择器以及依赖移除都会参与同一个构建标识，而不会被转换为其他包管理器的规则。在同一路径下修改归档字节会使复用失效；而在另一个临时路径下进行相同签出则不会。本地覆盖归档必须保留在所选工作区内，并保持其已验证的字节内容。

可通过 npm 安装的源码包属于另一种输出产物，其支持的 override 形式更窄。具体而言，pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套 override 还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不会扩大其作用范围。带版本限定的本地归档同样需要经过检查的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包已验证的已安装依赖图，并不会放宽源码、锁文件、归档或运行时准入检查。请参阅原生的 [pnpm override 语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm bundle override 语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 以及导出的清单中成为公开的构建溯源信息。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或 URL 片段的远程 URL。常规 SSH 用户名和本地仓库路径仍受支持。

已存在的不安全或格式错误的清单会被报告为 **invalid manifest**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录（catalog）会扣留其原始元数据（包括内嵌的生产者清单）。准入检查会校验相同的标识，而不会修改其固定字节。请恢复经验证的原始清单，或使用不含凭据的远程仓库创建新发布版；编辑已选中的清单会使其摘要失效。

### 独立的项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 用于在各个客户端之间标识该任务。关闭客户端后，作业仍会继续由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业 ID。可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。可在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务容量。后续项目将按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都有独立的源码目录、日志、进程组以及取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员（Operator）可以取消单个作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称但省略其值。控制器重启后，最终清单会用于恢复结果。未完成的作业会被标记为已中断并可供检查。如需重试，请重新发起一次提交。

#### 部署符合条件的发布版 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台 `release build` 入口支持在没有可用控制器的隔离 CI 构建器上运行。配置好的共享 S3 兼容发布存储在构建器与控制器之间传输符合条件的发布版。索引会在所有字节传输完成后发布。当前写入器按 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交 format 2 索引。同一 ID 下携带不同构建的并发发布者无法覆盖胜出的载荷。对同一构建的并发度量结果会与当前索引合并。读取器在安装发布版之前会验证每个载荷和清单。

在启用 format 2 写入之前，请先升级从共享存储发布或拉取的控制器。当前读取器也兼容 format 1。未变更的旧版索引会保持 format 1；更新其内容或执行修复操作时，会发布经过验证的 format 2 快照。已安装的应用会继续使用其本地选定版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标位置时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两个客户端提交的是同一个作业。所有准入门禁通过且所请求的产物构建完成后，即开始发布。最终回执中包含索引的 SHA-256。如果控制器丢失了响应，可检查该作业并使用 `release push <id>` 对已完成的构建进行对账同步。隔离构建器仍可运行前台构建，并从已配置的机器通过 `release push` 发布其经过检查的目录。

**Releases → Deploy** 以及栈（stack）的发布对话框接受从目录选择或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版传输到控制器目录并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档。请求同一缺失发布版的不同栈操作员会共享下载过程。未完成的本地目录会保留原样以便排查。显式执行 `stack start --release` 时可自行从已配置的存储拉取。自动恢复则使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会针对所选项目、栈和发布版实时显示节点及应用状态变化。即使执行仍在进行中，对话框也可以打开该栈。传输完成或进度推送不可用并不意味着启动已经完成。部署后，请检查启动回执以及应用就绪状态。回滚通过相同的准入和启动操作使用上一个经验证的发布版。当迁移变更持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位和部署租约保护的是不同资源。在互不重叠的节点上，各项目独立部署。不可变部署在共享节点上最多会等待五分钟，以待已识别的写入方释放租约。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 时会立即报告资源竞争。`stack progress` 和 Console 部署视图会显示被占用的节点及持有租约的栈。在等待期间，其他已获取的节点会被释放。在解除竞争后、执行首次变更之前，会重新执行一次准入检查。未解决的远程命令需要人工检查。对于不可变部署，所有目标节点都必须可达，才能获取各自的租约。

控制平面设计文档说明了共享宿主机上的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受追踪的迁移文件；`migrationPrograms` 则标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表。

每个已声明的入口都会记录源文件路径、Git blob 和 SHA-256，以及来自实际打包闭包中的编译后路径和 SHA-256。构建器使用与部署相同的数据库归属和栈覆盖配置。使用 `--for <stack>` 时，仅记录该栈的声明；未指定栈时，会合并已配置的各个栈，并拒绝存在冲突的绑定。它在不执行应用或迁移代码的前提下，校验物理文件和已提交的源码字节。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会列出每一个导入的源文件。添加迁移时注册表可能会发生变化，其指纹独立于不可变的迁移文件映射。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产者的记录。旧版产物中缺失记录表示 **unknown**，且空的迁移文件映射并不证明不存在迁移程序。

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

请从已审核的发布选择中独立于被检查的存储获取 `trustedManifestSha256`。返回结果包含消费方产物、其原始生产者和目标、已验证的闭包，以及每个请求文件的大小和 SHA-256。可通过 `releasesRoot` 覆盖默认存储。

检查过程会复用发布加载、有界解压和完整闭包校验。它接受与当前检查机器不同的目标环境，并且绝不会导入应用代码、启动所有者（owner）或记录安装。请求的文件必须是物理常规归档成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清理。现有的全树校验器资源限制仍然适用。

这仅能证明归档相对于受信任清单的完整性，而不能证明部署权限、是否通过发布准入门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标的旧版归档将被拒绝。共享加载器会校验所选发布版中的所有归档，因此如果同级产物缺失或损坏，检查同样会被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包包含其编译后的代码、生产依赖、已安装的可选包以及已解析的对等依赖。构建时需使用目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标信息。较早的清单会显示 *Target not recorded*。JSON 输出还包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装与远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的所有者（owner）提供进程监督和精确匹配的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是各自独立的身份标识，可以互不相同。

两条路径均使用相同的有界归档解压与闭包验证机制。在执行之前，它们会校验归档摘要和大小、编译后的启动入口、私有包依赖图、完整载荷、目标平台以及允许的 Node 选项。经过校验的交付以离线方式运行，不会安装依赖或重新绑定依赖图。若发生不匹配，操作将被拒绝并给出原因；请针对所需目标重新构建，或修复声明的输入，而不要修改已安装的归档包。

远程准入和经过校验的交付使用相同的经过认证的原生所有者探测。它会验证已注册的监督器、活跃进程、密封运行时以及私有 Netron 常驻执行协议 1。该探测使用所有者实际的 Node 可执行文件测量目标环境，独立于控制器和 SSH 登录 Shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与每个产物的生成方进行比对。匹配的框架提交不能替代这项证据；不同的框架提交同样有效。

接收端后端从其经过证明的运行时中提供解压器；所有者提供执行绑定。在交付、注册和启动之前，会检查所有者 ID、PID 和控制器纪元（epoch）。未知协议、耦合守护进程或已变更的授权都会拒绝该操作。这些检查保留了现有的角色与接收方隔离要求；它们并非跨节点事务。较早版本的所有者可以运行其应用自身兼容的 SDK，而无需声明具备更新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载项无法获得证明。启动后，所有者会验证应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际正在运行的发布版本区分开来。

### 在响应丢失后判读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行哪个发布版本？在重试启动之前，请检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方作用域内的诊断信息。它能区分等待中的结果、超时、守护进程连接丢失以及配置变更。部分启动结果可能包含在线应用数量。原始 CLI 输出保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探针时，预配最多可等待两分钟。在安装应用之前，它会检查相同的容器身份以及完整的预配结果。

### 固定本地堆栈 {#pin-a-local-stack}

本地堆栈可以将其应用代码与开发者的检出目录分开存放。其选定的发布版本决定了后续启动时使用的归档包和清单。已注册项目的配置仍负责提供其工作目录、环境、数据位置以及基础设施。从未选择过发布版本的堆栈会继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可以访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标均会参与检查：仅更改链接无法在当前字节完全相同时静默切换到另一份配置。每个被使用的链接都必须处于受追踪状态，包括目录路径中的链接；其解析目标必须保持在同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未追踪或逃逸出仓库的链接、被忽略的目标、仓库外部导入的代码，以及位于没有自身已验证绑定的 Git 子模块内的源码，都会被拒绝准入。

输入清单清点错误会终止准备工作，而不会静默缩减待检查文件的集合。普通的被忽略运行时文件（例如配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行校验。但这项例外并不会使被忽略的导入代码或被使用符号链接的被忽略目标获得准入资格。源码回执并不对受信任配置代码可能读取的每一个外部文件或服务提供证明。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个已打包的入口以及完整的生产依赖图。引导应用必须自行解析兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内不同的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档包并将其暂存到私有目录中。该操作可在堆栈正常处理流量时运行。成功的准备工作可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活跃应用仍在使用旧代码。
   对于独立所有的本地堆栈，`declarations: "refresh-required"` 表示控制器需要先获取该特定候选版本的声明，然后才能审核保留策略。管理员可以在当前部署仍在提供服务时运行 `omnitron topology refresh <project> <stack> --release <release>`。检查是否存在任何单应用捕获失败。再次检查准入状态，并运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，在安排停止操作前审查实际资源。需要停止的部署放置仍会报告该状态。
3. 记录 `omnitron --json stack status <project> <stack>` 返回的当前选择，并确定应用维护窗口。若需保持数据库及其他堆栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 执行同一模式。这会停止应用、禁用自动恢复，并保留基础设施所有权和所选发布版本。在继续之前请确认每一份停止回执。仅当审查过的计划包含移除容器时，才省略 `--keep-infrastructure`。保留上一个发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定源码的健康检查。随后的普通启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变化时，所有者会使应用保持隔离状态。如果所有者在切换过程中丢失了确认响应，请先检查堆栈状态，再发出显式启动命令以完成操作。发布内容发生变更或缺失都会阻止启动。

在测试控制器崩溃恢复之前，请确认新一代实例的 `execution.recovery.status` 为 `ready`。停止或启动应用都会使上一张证书失效。如果在签发下一张证书之前发生崩溃，常驻所有者将继续为其应用提供服务，而监督器则会等待状态对账。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

要进行回滚，请确认受影响的应用已停止，并使用上一个发布版本 ID 运行相同的启动命令。如果原始来源是工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。这一选择会影响后续的重启。停机期间发生的数据库迁移、外部写入以及到达的事件需要各自独立的兼容性与恢复方案。代码回滚不会还原这些数据。

本地固定（pin）要求在 macOS 或 Linux 上连接有独立的执行所有者，并在构建时记录了 Node 可执行文件摘要。由另一个控制器拥有的分配会从该控制器获取其发布版本。提供可变工作树静态目录的本地网关无法使用此发布版本选择机制。依赖归档包外部脚本或符号链接的应用，必须先打包该依赖项，然后才能被固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经过审核的停止以及显式启动流程。未固定版本的开发栈同样使用与其已注册配置对应的拥有者（owner）契约。拥有者必须声明支持 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册将被淘汰（retired）。较旧的拥有者会在所选发布发生变更前报告所需的拥有者升级。

1. 保留先前的配置、发布以及数据恢复计划。准备新的配置和发布，包括任何导入应用的完整生产者归档。仅靠共享 Worker 的脚本哈希并不能锁定其导入的 SDK。
2. 审核并完成**整个旧栈**的停止操作。其保留的清单中包含已从目标配置中移除的应用。当其数据库及其他容器必须保持运行时，请使用 `--keep-infrastructure`。
3. 显式启动新发布。拥有者会验证精确的已停止代数（generations），销毁过时的源码监听（watches），更新保留的定义，并淘汰目标依赖图之外的注册，随后接纳按正常依赖顺序进行的启动过程。日志、产物和基础设施均会保留。
4. 验证每个应用的观测发布状态与健康状况。在控制器发生中断后，请检查实际的拥有者状态并显式重试已选定的启动操作。冷恢复会读取相同的 SQLite 选择记录；引导启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈，恢复先前的配置，并显式选择其先前的发布。先前被淘汰的注册将从这些原始的封装产物中重新创建。过期的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换；系统不会将其视为成功的移除。

这样一来，独立的开发栈即可提供 HMR（热模块替换），而共享服务栈则能保留其封装的生产者依赖图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经过审核的停止操作。这并不提供持久化的公开单应用停止或源码选择能力，也不意味着无需审核其影响的共享服务即可安全地进行整栈切换。

### 开发模式与选定发布 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用的观测发布标识与入口点。打包后的静态 Web 服务器不会运行 Vite，也不提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈所有应用后续的启动方式，并且需要对该栈执行经过审核的停止操作。`project reread` 会保留已选定的发布。目前尚不支持在工作树代码与发布代码之间进行持久化的单应用切换。切勿私自替换已安装的载荷（payload）或重定义拥有者条目来模拟此行为：这会绕过选择机制，且在恢复时可能会丢失。

可靠的单应用转换需要在启动、重读（reread）和诊断中采用相同的持久化源码选择机制，并配合限定在选定应用范围内的拥有者转换流程。它必须保留其他进程标识，在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约实现并经过验证之前，绝不能为了修复前端问题而将包含共享科学计算服务或生产服务的栈切换到开发模式。

### 使用来自另一个项目的应用 {#use-an-application-from-another-project}

消费者（consumer）可以固定一个来自独立构建的生产者（producer）发布的应用。该生产者发布必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。在消费者配置中记录这两个值：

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

通过常规的 `omnitron release build` 命令构建消费者。它会检查生产者准入条件（gates）、归档大小和摘要、冻结入口、包源码以及执行目标。缺少这些记录的旧归档无法导入。消费者别名（alias）仅更改其栈中的应用名称；它不会重建归档或替换生产者的 SDK。消费者携带精确的生产者清单字节及其归档，因此即使独立的生产者发布日后从存储中被移除，消费者依然能够自包含运行。嵌套导入会保留每一个生产者引用及其独立的准入检查结果。

在 **Releases → Artifacts** 中展开某个应用的来源，即可查看其生产者仓库和提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出会显示相同的单应用来源信息。消费者的顶层源码字段仍描述其自身的构建。这些都是已记录的构建输入；当前的启动观测结果仍保留在 **Deployment state** 中。

导入的应用当前使用经过验证的**本地**发布安装方式。请按照前文所述准备并选择消费者发布。生产者的 Node 可执行文件、ABI 和平台必须与本地执行拥有者匹配，且其自身的适配器（adapter）和依赖项必须保留在归档内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器（watcher）。

准备工作会在不执行生产者引导程序的情况下验证代码。先决条件和拓扑详情在通过正常的应用生命周期获取其声明之前保持未知；未解析的导入会被显式报告。替换选定发布时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺少先前的来源信息（provenance）或已应用的迁移发生变更都会阻止更新。

在执行配置供应（provisioning）或注册变更之前，导入应用的远程部署会被拒绝。远程部署需要生产者捕获的部署声明和兼容的远程拥有者；本地导入并不赋予这些能力。较旧的本地拥有者可能会在未报告启动回执的情况下运行已验证的包。已选定的发布和经过检查的文件仍然是有用的证据，但两者都不能作为已确认的当前进程标识来呈现。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关（gateway）等服务需要应用产物中随附的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关提供其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物、检查挂载声明，并记录所有已声明的迁移程序。构建首个消费者发布无需正在运行的栈或现有的消费者安装。

在启动栈之前，请准备并选择消费者发布。Omnitron 会验证已安装的载荷，并将该目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待选择的应用、服务和目标。即使其产物尚未安装，拓扑视图也能显示已声明的服务。

### 读取正在执行的应用来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与批准其启动的字节关联起来。在急切初始化（eager）提供者启动之前，正常的 Omnitron 引导程序会通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会向 Titan 本身添加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两种明确的状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执一致。 | 随新输出一并记录生产者和消费者标识。 |
| `unavailable` | 开发环境或旧版安装没有兼容的来源契约。 | 报告未知来源或拒绝需要来源验证的操作。 |

格式错误的元数据、被篡改的载荷或失配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用（unavailable）上下文。经过验证的引导子进程必须从同一经校验的安装中加载编译后的模块。工作树开发模式则保留其常规加载路径。

已验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产者的发布、清单、归档、项目提交和 SDK 提交。消费者则会单独记录已选定的发布与应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的拥有者验证消费者绑定时，CLI 和 Console 会将该消费者的应用归类到该选定发布下，并在展开的证据中保留每个原始生产者。因此，同一消费者发布中的不同生产者不会被误判为冲突的部署。缺失或格式错误的消费者证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍然受限于前文所述的部署限制。

`ownerAttestation` 明确为 `null`：启动时的载荷验证并非进程拥有者的启动回执，也不是对运行中内存的持续验证。较旧的拥有者可能会执行该应用，同时其启动标识保持未报告状态。应用 SDK 无法补充拥有者所不支持的能力。

对于独立编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以从 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析操作仅校验这六个标识字段；它不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用该上下文提交一条摄取会话（ingestion session），并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时去重新标记历史数据行或其他生产者的消息。请明确保留缺失的历史证据状态。

### 打包项目专属发布 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生产物时，请使用无头（headless）入口点 `@omnitron-dev/omnitron/release-archive`。先将经过批准的文件填充到一个全新的暂存目录（staging directory）中，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他创建机制会保护已存在的发布不被覆盖。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定控制器如何获取框架。

- **包注册表（Package registry）。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，将原始归档文件与锁文件中的 SHA-512 摘要进行比对，验证它们的共同源码提交，并检查已安装的包文件。无需并排检出 Omnitron 仓库。归档文件必须包含完整的 `gitHead`；缺少该依据的旧版包无法确定其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档文件。** 工作区可以在 Git 中固定本地框架 tarball。通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档文件进行比较，检查其锁文件 SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管提供商或分支名称。使用方项目编写的清单本身不能作为确定包来源的依据。
- **链接检出目录。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其纯净克隆中构建已链接的包。混用链接框架包和注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留清单仅表示打包已完成，并不意味着该发布版本通过了所有检查。CLI 与 Console 解析的是同一份已记录的门禁与产物结果。仅当所有已记录的检查全部通过且没有产物失败时，`release build` 才会以 **0** 退出；存在检查或产物失败时以 **1** 退出；当检查缺失或未完成（包括 `--skip-gates`、超时以及被终止的检查）时以 **2** 退出。失败状态的优先级高于未完成的检查。信号和更早期的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物原因，并保留其发布 ID、清单、日志及各项结果以便诊断。构建检查通过并不代表获得部署授权：选择该发布版本时，仍会执行目标、来源、运行时、角色和生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个独立的问题。Omnitron 使用 Git 而非托管提供商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库以及本地仓库均遵循同一套契约。官方包的仓库仅是其元数据提供的默认值，并非平台强制要求。

将项目默认值放在工作区 `package.json` 中现有发布门禁的旁边：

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

`repository` 用于指定实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其与该标签匹配。省略该字段并不意味着默认使用 `main`。配置会从所选的项目提交中读取。来源选择遵循固定顺序：构建覆盖项、已提交的 `omnitron.framework`，最后是已锁定框架包的仓库元数据。没有仓库元数据的旧版包则使用构建器包所声明的仓库。链接开发模式默认使用其链接检出目录，除非显式指定了其他来源。无效的显式配置会直接失败，而不会静默回退到其他来源。

单次构建的显式覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的当前管理员会话以及持久化的审计意图记录。Git、包管理器或解释器的源码脚本与环境设置均可以控制器操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行，但环境变量校验同样适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用来自 `@omnitron-dev/omnitron/release-source` 的纯函数 `parseFrameworkSource` 来校验同一请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据；它不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同的选项。常规构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用及精确提交。覆盖项会随构建请求一同记录，生成的清单会保留解析后的仓库、精确提交以及所需的任何引用。若当前不具备管理员权限，或旧版控制器未报告支持该功能，Console 会禁用覆盖选项；这些控制器会保留其原有的来源选择行为。凭据必须保存在 Git 的 SSH agent 或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

注册表下载使用 pnpm 自身的配置、认证机制与 HTTP 客户端。纯净的所选工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 及代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须在确定包身份之前与已提交的 SHA-512 匹配。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向。由于这些覆盖项可能会改变实际被检查的仓库，源码验证会拒绝它们。发布执行器会继承环境中的现有变量键。若内部注册表请求需要移除某个键，会在启动工作进程前被拒绝；部分环境变量不会被视为隔离的进程环境。Git 凭据助手与 SSH 配置仍然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录会提供其所选提交；克隆这些本地输入并不需要可访问的项目托管服务。当 SDK 提交仅存在于构建机上时，可显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建纯净克隆，执行冻结安装和已声明的门禁，并校验归档文件内容。此过程仍需要预先准备好的依赖项或可访问的注册表；选择本地 Git 并不会自动提供缺失的包。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具（fixtures）。

源码发布状态是一项独立的构建时观测结果。即使未推送到远端，本地仓库也可以作为有效的构建输入。网络故障或无法获取祖先提交记录属于**未验证**，而不能作为提交未发布的证据。仅凭本地缓存的远程跟踪分支无法证明源码已发布。部署时是否必须确认源码已发布到远端，由栈的 `release.requireOnRemote` 策略决定。若省略或设为 `false`，则不将远端发布作为前置条件，但发布版本仍必须满足其他所有要求。显式设为 `true` 时会强制执行该策略，对导入的生产方同样适用。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态绝不指示应用当前在何处运行。离线使用时，还要求所选源码、依赖项以及已声明的门禁均在该环境中可用。

在 Console 的 **Releases → Built with** 页面以及 CLI 命令 `omnitron release show` 中，可以查看框架来源与包数量。在 CLI 中使用 `--json` 可检查记录的 npm 版本和完整性摘要。在远程栈上，基于注册表的发布版本需要已验证的执行宿主和兼容的 Node 目标环境。其应用 SDK 仍保持生成方所标识的精确打包依赖图，无需与执行宿主的 SDK 提交保持一致。仅升级后端可能会使旧版执行宿主继续负责运行这些应用。

发布准入检查通过与安装过程相同的已注册 SSH 凭据、主机校验以及私有 Netron 端点来获取原生环境依据。它不会根据公开的守护进程版本推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管宿主探测支持 Linux systemd 安装方式；本地安装则在本地主机上校验其常驻宿主和原生可执行文件。宿主或控制器授权发生变更时，该证明即失效。在执行任何迁移或应用重启之前，不可用的宿主、不完整的目标环境或耦合的守护进程都会触发拒绝。请修复所述问题后重新执行发布检查；仅更改构建戳无法建立兼容性。

固定 `--project-commit` 可复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表包，它会校验其归档文件中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含对应栈网关环境所需的静态资源包。部署过程会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载某个构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向其他构建：原始挂载目录仍受保护，不会被保留策略清理。当发布较新的构建版本时，现有浏览器标签页仍可继续访问其带有内容哈希的资源。

`--keep-source` 会在构建成功后保留构建克隆。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布版本。

若要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每个脚本会按顺序通过 `pnpm run` 执行。失败或被中断的脚本会使其后的所有门禁标记为 `not-run`。每个工作区只能使用一种门禁定义方式；同时提供此列表和 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请查阅门禁结果和产物列表。清单描述了构建的内容；守护进程的审计记录则描述了栈实际采用的发布版本。

## 了解构建产物与运行状态 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个技术栈（stack）。发布版本（release）是可部署到多个技术栈的已存储构建产物；构建或下载它并不会启动任何应用程序。请将以下观测结果区分开来：

| 证据 | 所证明的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁和打包产物 |
| 当前技术栈清单（Current stack inventory） | 观测到的进程状态、应用程序数量和节点可达性 |
| 最近一次部署记录 | 该技术栈最新的 `stack.start` 审计记录 |
| 认证记录（Attestation） | 探针在哪个技术栈、何时测量了哪些指标 |
| Git 发布快照（Git publication snapshot） | 构建时记录的源码发布结果；新构建会查询声明的源仓库（origin） |

在 Console 中选择项目并打开 **Releases（发布）**。**Deployment state（部署状态）** 会列出其各个技术栈、部署位置、运行中/已配置的应用程序数量以及最近一次部署记录。同样的视图也会出现在发布版本详情和技术栈详情页中。技术栈链接和发布版本链接将这些视图关联起来。产物列表统计的是所选项目筛选范围内控制器上的存储占用，并非活跃部署的数量。**High host load（主机高负载）** 记录检查完成时构建主机的五分钟平均负载高于其 CPU 核心数的情况；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的技术栈，其中仅远程技术栈正在运行。`test` 旁边的历史发布版本并不能证明那些进程在后续更新后仍在使用该构建。已更新的属主（owner）会报告经过验证的启动回执：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 和验证时间会随每次进程观测一并上报。只有当观测到的每个运行中应用程序都具备完整且一致的启动证据时，Console 才会显示 **Launch release verified（启动发布版本已验证）**。缺失的对等节点、旧版属主、冲突的清单以及混合版本都会明确保持可见。回执仅标识启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求会保持为未知状态，而不是已停止或空。启动回执信任节点本身、其进程属主和本地文件系统；它们并非针对已遭入侵的主机或具有相同操作系统用户权限的其他进程的签名远程认证。

属主还会独立于回执的 `launchId` 报告应用程序当前的 `generation`。当属主提供了世代号（generation）时，共享读取器要求两者必须匹配。这涵盖了线程工作器（thread workers）、进程池以及没有单一主 PID 的纯工作器应用程序；`pid: null` 并不意味着此类应用程序已停止。子进程替换会使当前回执失效。对于已安装的应用程序，自动替换会在派生进程前重复执行原始的可执行文件与加载器环境验证。成员关系稳定后，属主会再次检查已安装的发布版本，并仅确认在整个检查期间观测到的准确、存活的监控子进程与池工作器。文件变更、准入失败、工作器缺失或并发停止都会使原因保持为明确的 **unreported（未报告）**。因此，正常的工作器回收无需重启整个应用程序即可重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍作为独立观测项保留。

过时或格式错误的世代号无法通过正数 PID 来挽救。不提供世代号的旧版属主仍保留基于 PID 的读取方式；没有主 PID 的应用程序在更新的属主能够观测其启动之前将保持为 **unreported（未报告）**。仅更新后端无法凭空生成这一缺失的证据。对于分布式技术栈，每个物理副本都携带各自的世代号和回执；聚合行永远不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测结果能够解析报告；`2` 表示证据不完整，包括当前发布版本未报告或历史记录/清单不可用；`1` 表示命令失败。JSON 输出将 `inventory`、`history` 和按技术栈划分的 `runningRelease` 分开列出。较旧的 `list` 和 `show` JSON 输出保留 `deployedOn` 以保持兼容性，并通过 `deploymentEvidence: "audit-history"` 标识其含义。

当缺少启动证据或安装内容可能已发生变更时，可在技术栈的 Deployment state（部署状态）行上使用 **Inspect installed files（检查已安装文件）**，或在 CLI 中使用 `--inspect-installed`。这是一项面向查看者（viewer）开放的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用程序。节点会将其读取操作绑定到对进程、启动时间和入口点的最新属主观测结果，然后对保留的归档文件和当前引导程序（bootstrap）计算哈希。控制器会将归档文件的 SHA-256 **和字节数** 与每个匹配的项目清单进行比对。

结果会将保留的基础发布版本与已安装的修改区分开来。引导程序被修改或报告的框架构建不同的情况会标记为 **modified（已修改）**。复用的产物可能匹配多个发布版本：所有候选版本都会以歧义状态保持可见。引导程序匹配仅是部分安装检查；其他文件和已加载的内存尚未得到证明。磁盘观测绝不会生成启动回执。缺失的归档文件、不支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会明确呈现，而不会变成虚假匹配。JSON 输出会增加一个独立的 `installed` 集合而不改变 `runningRelease`；存在修改、歧义或不完整检查时同样以 `2` 退出。

检查操作设有资源上限：每个节点执行一次扫描、最多 32 个应用程序句柄、每次安装最多 8 个归档文件、每个归档文件最大 512 MiB，且每个节点的归档输入总量为 2 GiB。归档子进程具有 10 秒超时和受限输出；节点的磁盘工作具有 45 秒超时。一个技术栈最多检查 16 个节点，采用 4 个并发请求，并报告因时间预算而被排除的所有节点。更大规模的安装或缺失源码需要单独进行完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **History: test（历史：test）** 标签表示一条已记录的部署。**Git: publication recorded（Git：已记录发布）** 表示清单记录了正面的源码发布结果。**Git: unpublished source（Git：未发布源码）** 表示记录了负面结果，包括明确标记为本地的源码。**Git: unverified（Git：未验证）** 表示构建器无法确定发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、产物存储的上传状态或 Git 服务器当前的可用性。

新构建会查询所声明源仓库（origin）的当前分支和标签。仅凭缓存的远程引用无法确定发布状态。较旧的清单仍保留其构建器当时作出的较弱远程跟踪观测结果；升级 Console 不会增强或重写这些回执。如需获取新观测结果，请重新构建。现有的 `requireOnRemote` 技术栈策略会继续评估已记录的结果，以免升级静默导致已固定的发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/技术栈，并选择最新的记录。存在冲突的记录或无效时间戳会保持为明确的不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合使用现有的技术栈和审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖项标识 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 来安装或升级托管的 pnpm 钩子。在开发配置文件中，相对的 `file:` 和 `link:` 覆写（override）会从使用方工作区解析，包括传递依赖项。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档文件请使用 `omnitron sdk vendored`。

本地包束（bundle）包含工作区包和本地 `file:` 归档覆写。它会向 pnpm 查询有效的覆写配置，校验每个归档文件的包名，并在 `BUNDLE.json` 中记录其版本和 SHA-256。目标环境会安装完全相同的字节内容。如果归档文件缺失或位于其源工作区之外，构建将会失败，而不会静默选择已发布的包。在包束完成之前，系统会再次验证副本；在打包期间更改归档文件也会导致构建失败。归档内容、解析配置和锁文件（lockfile）同样会参与应用程序构建缓存，包括同版本替换。

直接依赖项和可选依赖项与传递使用方采用相同的覆写配置。Registry 版本覆写也会被保留。特定于平台的二进制文件会在目标环境上安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux。将依赖项发布到 npm 后，请更新其版本和锁文件，移除其本地归档覆写，并在部署前验证一次干净的安装。

### 从 Registry 验证依赖项 {#promoting-a-dependency-from-npm}

对于协同的 Xec 或 Kysera 发布，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签（distribution tag）和可下载的 tarball 可能会在不同时间点才可见。请从干净的缓存中按包名和精确版本进行下载，以覆盖与安装相同的索引路径。如果在 npm 接受上传后此次读取返回 `ETARGET`，请保留原始回执并在 Registry 索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 与 Registry 完整性摘要以及准备阶段的回执同时进行比对。一旦整批依赖项全部匹配，即同步更新清单和锁文件。请将任何最小发布时长例外限制在经过验证的精确包版本范围内。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录中各运行一次构建。比对运行时、应用程序归档文件和静态资源，然后针对目标运行时测试所生成归档文件的准入情况。在线发布注册记录将继续指向其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

打开项目工作区中的 **Deployments（部署）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程技术栈启动都会为其跨节点的置备与交付分配一个操作 ID。展开 **Transfer details（传输详情）** 可复制该 ID、时间戳或所选的发布版本。共享同一主机和应用程序名称的两个技术栈具有彼此独立的观测记录。每个技术栈、节点和应用程序的最近一次报告均保存在控制器内存中。较早版本的控制器可能会提供不带工作区标识的报告。Console 会将这些报告置于显式控件之后。使用 **Audit（审计）** 查看已记录的启动操作，使用 **Releases（发布）** 查看进程加载了哪个产物的证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用程序可以共享一个同级 Omnitron 检出目录。发布构建器会使用固定提交的干净克隆来重现该相对布局。应用程序工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证能力：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖项无需同级检出布局。切勿用允许的链接数量来替代此验证：添加框架模块并不会改变布局是否可重现。

## 验证已部署的系统 {#verify-the-deployed-system}

证明（attestation）记录了探针对指定栈上某个发布版本的测量结果。仅凭构建成功并不足以证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该栈所在的节点上暂存该发布版本自带的探针，并在其部署租约下运行它们。项目方提供其探针实现。守护进程会记录运行结果以及探针来源的溯源信息。

如果改为提交已收集的结果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请只使用一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史记录检查证明的时效性。已记录的探针失败结果仍然属于失败；存储该结果并不会将其变成通过的门禁检查。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中配置 `releaseStore`，并将其凭据保存在密钥库（vault）中。传输命令会使用该产物存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）操作会在将接收到的发布版本设为本地可用之前对其进行校验。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

同一个 S3 存储桶可以服务位于不同机器上的构建器（builder）。当构建器可以直接访问该存储桶时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；在其他构建器上，请在守护进程配置中为同一存储桶添加 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业和 Console 使用相同的配置。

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

该 SSH 服务账号只需要对已声明的数字形式回环地址和端口进行本地转发的权限。请将其密钥限制为仅允许访问该目标，并保持禁用 shell 会话、代理转发（agent forwarding）、PTY 以及远程转发。经过加密的私钥可以在 `ssh.passphrase` 中指定一个密钥库条目名称。在启用该路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：请将写入方（writer）的权限限定在其所属项目的对象范围内，并且只为读取方（reader）授予获取已验证发布版本所需的权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 即可查看已配置的目标位置。此检查仅读取配置。要确认实际交付情况，请发布一个经过检查的发布版本，在另一台主机上拉取它，并比对索引的 SHA-256 摘要。关闭的 SSH 路由会中止传输。重复该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并为其使用方签发只读凭据。向写入方授予对其项目对象的条件 PUT（conditional PUT）和 GET 权限。将管理身份保留在存储主机上。在分配工作配置文件（working profile）之前，请先使用合成发布版本验证访问权限：读取方写入必须失败，构建器向其他项目前缀写入必须失败，对已知索引的匿名 GET 请求也必须失败。请在每台参与主机上执行拉取后以及在传输中断后，比对实际的索引摘要和归档文件字节内容。

仅用于转发的 OpenSSH 账号可以配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 和 PTY 分配。为每个节点签发单独的密钥，并确保该账号对已授权的公钥文件具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试一个允许的目标和一个被拒绝的目标。将 SSH 凭据和 S3 凭据保存在各自节点的密钥库中。

请检查 S3 服务器的安全性支持情况以及其对条件写入的兼容性。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络本身并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的产物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 时，prune 会报告将要移除的内容。实际执行清理时，会保护最新部署记录中所指明的发布版本。如果该历史记录不可用，或者记录中的某个发布版本没有标识信息，常规的实际清理操作将会拒绝执行。此保护机制并不证明当前进程的真实身份；在删除前，请显式保留用于恢复的产物，并排查带外（out-of-band）部署情况。

保留产物只是恢复工作的一部分。先前的应用程序还必须与当前的数据模式（schema）保持兼容。参见[生产就绪性](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库本身。Omnitron 提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间取自已注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用该栈实际的容器前缀。因此，名为 `sample` 的项目会收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

这一契约使得私有应用可以继续作为集成测试平台，而无需使其身份成为框架的一部分。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器构建产物中，并由守护进程在其密钥库中保留传输凭据。常规 CLI 和 Console 流水线（pipelines）仍然是运行和跟踪部署的入口界面。

### 验证部署回执 {#deployment-target}

流水线（Pipeline）在暂存构建后可能已成功结束。要判断它是否也激活了预期的应用，请分别检查保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交（operator commit）、修订版本和产物摘要。节点必须与该步骤匹配。 |
| 这是经过评审的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的评审摘要。参数化运行（parameterized run）不符合要求。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行和该单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 和匹配的 `deployment`。 |

对作用域发现（scoped discovery）的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧控制器的不相关记录行。已保存的路由并不授予任何权限。要了解当前进程状态，请参阅[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建已固定的项目和运行时提交 |
| `omnitron release list` | 列出控制器产物和已记录的部署历史 |
| `omnitron release status <project>` | 查看栈放置位置、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和产物 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传到已配置的产物存储 |
| `omnitron release pull <id>` | 获取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留策略清理 |

对命令使用 `--help` 可查看其完整选项列表。

## 在不破坏运行中版本的情况下进行准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个由包版本和构件摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输失败、归档校验失败或目标检查失败都会将现有应用文件保留在原位。经过检查的发布版本绝不会在到达时安装软件包。显式的旧版开发包路径拥有独立的安装和引擎检查；它不能作为被拒绝的受检发布版本的回退路径。

安装回执记录了未更改的应用 SDK 与载荷、生产方和消费方身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全匹配，系统也会拒绝复用其他所有者的回执。准备阶段不会对应用模块进行求值。已安装的条目在执行引导自省（bootstrap introspection）或脚本运行之前，必须通过其回执检查；缺失或被修改的回执绝不能静默地将其转换为开发应用。

对于每个节点，所有选定的构件都必须先成功完成安装和迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨越多个应用数据库的事务。请使用向后兼容的架构变更以及经过验证的数据库备份。

发布会保留所选部署范围之外的应用定义，在更新显式主机升级契约的发布路径的同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明运行中的进程已回滚；请检查应用健康状态和部署结果。

### 超前于运行中检出版本进行构建 {#published-source}

假设一个干净的已注册检出版本需要停留在修订版本 A，而其已发布分支已准备好用于修订版本 B。对于单次 `xec update stack-auto` 操作，请在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它严格接受以下三个字段。

| 字段 | 所需凭据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的不同提交。本地远程跟踪引用和远程通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256，不含尾部换行符。该远程仓库必须只有一个拉取 URL 和一个完全相同的推送 URL。 |

签发器（issuer）会从经过验证的跟踪引用构建一个干净的快照，而使已注册的检出版本及其依赖项保持原状。在派发之前，任一修订版本或远程仓库发生变更都会阻止此次更新。在响应丢失后，请保持使用同一份策略进行审查、准备、激活与对账。后续的分支变更无法告诉你已派发的操作是否运行过。在做出其他决定之前，请先检查其回执。

此模式与 `--watch` 互斥。省略 `publishedSource` 即跟随本地分支。如需进行后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发器构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建之前，预览指定固定修订版本下的构建将会运行哪些测试门控（test gates）：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 可将构建绑定到该精确选择；注意，缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门控的项目会公开 `scripts/gates.mjs --only=...`。导入生产方构件的技术栈还可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发器构建与离线注册表包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发器节点
  （或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。
  对于无法在线访问注册表的 Linux x64 签发器构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 验证：**
  `inspectReleaseArtifact` 会同时验证用于静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }`，
  以及用于原生构件的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置（Vendored）SDK 采纳与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 引入一个干净的 Omnitron 修订版本，
  并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采纳它。
  在将消费方技术栈切换到新的注册表 SDK 发布版本之前，请使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 准备其回滚快照。

### 不可变静态资源池 {#immutable-static-asset-pools}

为防止用户在跨前端部署保持标签页打开时遇到 `ChunkLoadError`，请将旧的带哈希资源保留在主机位于 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可变资源池中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每个请求都会声明 `(project, stack, app)` 所有者以及完整的目录 SHA-256 清单。发布操作会拒绝字节内容不同的 URL 冲突，记录持久化的待处理清单以用于崩溃恢复，并对缺失的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不返回 SPA HTML 回退页）。服务器端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限定于所有者作用域）、`immutableAssetsRoot(owner)` 和 `publishLocalAssets`。

### 在旧站点提供流量服务时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已完成构建且带有已审查应用策略的控制器检出目录中，在准备阶段停止，以便在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的情况下验证候选文件树。已存在的准备状态会保留其原始输入。在激活阶段，`preserve` 转换会检查运行中的基础设施以及经过审查的源树与目标树。回退操作同样会检查所选的代际（generation）。

如果发布版本更改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时，请将其与 `--stage-direct-gateway` 一同包含在内。挂载树中只允许变更一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须继续以只读方式挂载在同一个网关容器中。

在保留停止状态（retained stop）期间，接收方会校验挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一个 master 进程下的稳定替换 worker 进程。如果响应丢失或 worker 出现漂移，请保留两个构建版本、停止记录以及接收方日志。在执行其他操作之前先对该操作进行对账。切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，同时不修改线上选择器或运行中的应用。控制器和接收端 CLI 都可以对单次仅静态资源的重试进行审查：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审查和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审查会验证原始请求、接收方上的两个已安装应用树、线上选择器以及拒绝凭据（协议 1 检查与归档大小及 SHA-256 匹配的唯一未触动被拒上传；协议 2 验证强类型拒绝封签）。重试仅暂存静态文件树，而不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树技术栈，请参阅
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和线上挂载文件来审查并证明单次本地 `lua/*.lua` 变更。
在没有活跃基础设施监视器的已禁用本地技术栈上冷启动后，请先使用
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 审查保留的容器（这会标记 `coldGateway: true` 并需要显式的 `--review <digest>` 来记录 `retainedGatewaySha256`），然后运行
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。
确认冷网关会保持应用处于停止状态（`savedStart: null`、`launch: "separate-review-required"`），且不会授权启动应用、更新 SDK、备份或数据库迁移。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者与固定源清单。回执会报告新增和复用的文件。这可以确保在切换版本期间旧的带哈希分块对浏览器仍然可用。

该部署协议使用以已注册服务账户身份运行的隐藏接收方命令，在发布前使用私有的 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 限制）并进行描述符身份检查：
`omnitron fleet verify-published` 验证两个已安装的应用树与所有者凭据，`omnitron fleet probe-static` 检查服务账户与私有锁目录，`omnitron fleet receive-static` 通过 stdin 流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝凭据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过审查的部署工作流，而不是手动调用这些工作程序。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回退版本（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控守护进程升级之前，Omnitron 会将当前正在提供服务的清单与新守护进程从磁盘加载的配置进行比较。缺失的应用或过期的发布路径会在停止守护进程之前导致预检失败。派生守护进程（forked daemon）的实际 Node 可执行文件会被捕获并复用于受控重启，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须通过。

没有运行时的节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。在升级运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或监控器（supervisor）配置。
