---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目与运行时提交进行构建，验证产物，在堆栈上完成证明，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将产物的构建与部署分离。每次发布都会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆中运行，并存储其门禁、产物和清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置注册表](../getting-started/package-registry.md#project)。为构建运行器提供单独的读取凭证。在创建发布前，验证所固定的版本是否可用。

在你的 pnpm catalog 及生成的注册表锁文件中提交精确的平台版本。对于本地框架检出，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装的依赖之前，请停止工作树中的应用。在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并在工作区各导入方之间验证其物理路径解析。`.omnitron/dev-sdk` 下的私有配置档案会向常规安装、测试命令以及 IDE 提供本地覆盖配置与 pnpm 锁文件。在编辑平台代码期间请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新在指定本地堆栈中启用了监听策略且受影响的在线应用。Vite 前端可以通过其常规的 HMR 路径来提供所选包构建后的模块。若要自行控制应用重载，可省略 `--stack`。使用 `--no-watch` 可单独安装该配置档案。通过 `omnitron sdk dev --stack dev` 即可恢复监听。已保存的选择会持久化，但监听器是一个前台进程：当该命令退出时，监听也会随之停止。

更改选择时，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它允许 `sdk recover` 在无需重新构建或重新解析依赖的情况下，精确还原先前的 SDK 字节内容。请将该缓存放置在具备足够空间的开发卷上，以容纳报告的保留字节数。当选择已处于激活状态时，显式的一次性重新构建或经审核的启动也会保留一份恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度输出行都会指明下一阶段的名称，并同时给出已完成阶段的耗时以及总计耗时。清点（Inventory）阶段统计所选文件；保留（Retention）阶段复制这些文件并校验副本；验证（Verification）阶段复核原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成输出。

文件读取、输入校验及独立复制操作均在有界并发下运行。恢复证明按确定性顺序记录文件内容、权限模式和符号链接。如果复制失败，所有活跃写入操作会先完成后，再移除私有暂存目录。恢复操作会拒绝外部修改，或无法确定归属权的中断写入。在执行恢复前请停止源码使用方；超时并不能证明旧的写入器已经停止。

对于有意停止的工作树堆栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审核，随后将其摘要传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并为该次停止状态请求一次启动。首批确认的应用代次将建立 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可执行单次经审核的启动。

`omnitron --json sdk status` 会报告当前激活的来源以及已验证的导入计数。添加 `--stack dev` 可将现有回执与所属控制器的当前代次进行核对。
在停止使用开发版 SDK 的应用后，选择与项目锁文件中的分发方式相匹配的命令。

| 项目分发方式 | 从开发模式切回 | 验证内容 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本及 SHA-512 与冻结的注册表锁文件一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档 Git blob、锁文件哈希、已安装的包文件以及传递性框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以在发布构建中强制要求该输入类型。对于 vendored 发布，需通过 `--omni-commit` 提供完整的框架修订版本及用于复现的源码仓库。构建器会在安装项目之前校验归档包。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建解析的堆栈名称与守护进程相同。它会从干净检出中的已注册目录读取 `omnitron.stacks.json`，然后应用来自 ecosystem 文件的声明；当名称发生冲突时，后者的优先级更高。产物选择、数据库迁移程序和网关静态资源都会使用该解析后的映射表。无效的堆栈文件会中止构建。

请注册包含 ecosystem 配置的目录。构建器会在所选提交处克隆整个仓库，并从其已注册的路径读取该配置。从该位置起，它会向仓库根目录方向查找距离最近的已提交 `pnpm-lock.yaml`。该锁文件所在的目录负责依赖安装、工作区构建与门禁。嵌套的配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包期间，构建器会在已安装的应用依赖图中解析其公共入口点。仅由父级工作区提供的 Titan 依赖将在写入归档前无法通过此项检查。

使用已签入的锁文件及其固定的包管理器，从干净的项目和框架提交进行构建。干净框架包中的构建时间戳为该提交的时间；发布记录则会记录构建实际运行的时间。不包含 Git 元数据的源码导出可以通过以整数 Unix 秒表示的 `SOURCE_DATE_EPOCH` 来提供构建时间戳。CI 会比对两个独立编译并打包的归档的 SHA-256，并验证更改文件内容或可执行权限会改变该哈希值。

相同的归档哈希仅能标识所交付的字节内容。它们本身既不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖项能够在 Linux 上运行。检查堆栈时，请使用启动回执及目标环境的运行时信息。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、产物检查和清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布数据将保存在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）中。请在控制器和 CLI 的环境中同时设置此变量，以将源码检出、已安装的构建依赖、日志及产物存放在专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须为绝对路径且已预先存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代的挂载路径，也不会回退到系统盘。临时构建输出会使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会收到该私有目录；正常完成、失败或取消操作均会将其移除。构建进程的异常终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出，但不会保留临时文件。

存储位置的选择归属于宿主机。按构建传入的环境变量覆盖无法更改这些路径。更改目录并不会迁移现有发布目录中的内容：请保留其产物与注册信息，并与正在进行的构建和部署协调任何迁移操作。正在运行的控制器必须通过其常规的、经审核的激活流程来接收相同的设置。

### 对独立工作副本进行资格验证 {#qualify-a-separate-working-copy}

在每个检出中使用项目固定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error`。将整个 `node_modules` 符号链接到另一个检出也会复用那个检出的工作区状态和链接；仅凭锁文件匹配并不足以使其成为当前检出的安装结果。相反，应当共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新检出上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需包时，安装阶段可使用 `--offline`。缺少任何包都属于前提条件失败。请保持锁文件、归档完整性校验以及允许的构建脚本完好无损。直接运行底层测试二进制文件有助于诊断故障，但不能证明常规的包管理器入口点已通过验证。原生依赖项必须与所选的 Node、操作系统和架构相匹配。

工作副本检查覆盖的是该次运行期间存在的文件。若要进行发布，请提交预期的源码并使用现有的构建器。它会创建全新克隆，根据冻结锁文件安装依赖，并记录声明的门禁与产物。对于 vendored 框架归档包，请提供其完整源码修订版本以及包含该版本的本地仓库；构建器将复现并校验其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下，执行框架声明的 `pnpm run build`（包括所有辅助生成与声明步骤），而不会用部分任务列表替代。在运行应用安装或门禁之前，结果必须与每个已提交归档包的 SHA-512 一致。本地 Git 仓库也是受支持的源码来源，无需执行推送。

当前的 SDK 包构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请包含随固定 Node.js 发行版捆绑的 npm CLI。在验证完整发布之前，先在相同的镜像、相同的 `PATH` 和网络策略下运行该包声明的构建。完整构建的回执将标识最终生成的产物。

隔离的控制器目录可以将资格验证的注册记录与输出隔绝在正在运行的控制器注册表之外。请为本次尝试创建一个全新的目录，保持其守护进程处于停止状态，并对两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录，该目录可以嵌套在 monorepo 中。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs` 声明门禁，但切勿同时使用两者。如果两者都未声明，清单将记录 `not-run`；存在产物并不等同于测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的各项检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经校验的发布版本会保留从冻结锁文件（frozen lockfile）安装的生产依赖图。构建复用会对生效的 pnpm 覆盖（override）规则、规则顺序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、特定父级选择器以及依赖移除都会参与同一构建标识的计算，而无需转换为其他包管理器的规则。更改同一路径下的归档字节会使复用失效；而在另一临时路径下的相同检出则不会。本地覆盖归档必须保留在所选工作区内，并保持其经过验证的字节内容不变。

可通过 npm 安装的源码包属于另一种输出产物，其支持的覆盖形式更为有限。特别是，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不会扩大其作用范围。带版本限定的本地归档同样需要使用经校验的发布路径：

```bash
omnitron release build <project>
```

该命令会为所选目标打包经过验证的已安装依赖图，并不会放宽源码、锁文件、归档或运行时准入检查。参见原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 和导出的清单中。请使用 Git 凭据助手或 SSH 代理进行身份认证。发布构建在克隆或记录远程 URL 之前，会拒绝包含 HTTP 用户信息、密码、查询参数或片段（fragment）的远程 URL。常规的 SSH 用户名和本地仓库路径仍受支持。

现有的不安全或格式错误的清单会被报告为 **invalid manifest**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录会扣留其原始元数据，包括内嵌的生产方清单。准入检查会验证相同的标识，而不会修改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新的发布版本；编辑所选清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者均向同一个 Netron 服务提交请求。返回的作业 ID 用于在各个客户端之间标识该任务。关闭客户端后，作业仍会继续由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单一独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝，并返回现有作业 ID；可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。可在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘和测试服务的容量。后续项目按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员（Operator）可以取消作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称，但省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断（interrupted）并可供检查；如需重试，请重新提交一次构建。

#### 部署合格的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台的 `release build` 入口支持在没有运行控制器的隔离 CI 构建器上执行。配置好的共享 S3 兼容发布存储用于在构建器与控制器之间传递合格的发布版本。索引会在所有字节传输完成后发布。当前写入方按 SHA-256 对每个负载进行寻址，并使用条件 S3 PUT 提交格式 2（format 2）索引。同一 ID 下携带不同构建的并发发布方无法覆盖胜出的负载；针对同一构建的并发测量结果则会与当前索引合并。读取方在安装发布版本前会验证每个负载和清单。

在启用格式 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前读取方也兼容格式 1。未发生变更的旧索引会保持格式 1；更新其内容或执行修复操作则会发布经过验证的格式 2 快照。已安装的应用程序将继续使用其本地选定的版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器宣告了已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store** 选项。两个客户端提交的是同一个作业。发布流程会在所有质量门禁通过且所请求的产物构建完成后启动。最终回执包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账。隔离构建器仍可运行前台构建，并从已配置的机器上通过 `release push` 发布其经校验的目录。

**Releases → Deploy** 以及栈的发布对话框支持从目录选择或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify** 会将缺失的发布版本传输至控制器目录，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档文件。在不同栈上请求同一缺失发布版本的操作员会共享此次下载。未完成的本地目录会保留原状以便排查。显式执行 `stack start --release` 可直接从已配置的存储拉取发布版本；自动恢复则使用已安装的选择。

在启动过程中，交互式 CLI 和 Console 会实时显示所选项目、栈和发布版本的节点及应用观测状态变化。对话框可以在执行继续期间打开栈视图。传输完成或进度推送不可用并不代表启动已最终确定。部署完成后，请检查启动回执和应用就绪状态。回滚会通过相同的准入和启动操作使用上一个经过验证的发布版本。当迁移变更了持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位和部署租约保护不同的资源。在不相交的节点上，各项目独立部署。不可变部署在共享节点上最多会等待五分钟，以待已识别的写入方完成操作。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 时会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有租约的栈。在等待期间，其他已获取的节点会被释放。发生争用后，首次变更前会重新执行一次准入检查。未解决的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须处于可达状态。

控制平面设计文档阐述了共享主机的所有权边界及故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表模块。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译路径和 SHA-256。构建器使用与部署相同的数据库所有权和栈覆盖配置。指定 `--for <stack>` 时，它会记录该栈的声明；未选定栈时，它会合并已配置的栈并拒绝存在冲突的绑定。它在不执行应用或迁移代码的情况下验证物理文件和已提交的源码字节。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时注册表可能会发生变化；其指纹与不可变的迁移文件映射相互独立。共享的 Kysera 运行器仍负责将已应用的迁移内容与数据库历史记录进行比对。导入的应用会保留生产方的记录。较旧产物中缺少记录表示 **unknown**（未知），而空的迁移文件映射也不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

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

请独立于被检查的存储，从经审查的发布选择中获取 `trustedManifestSha256`。返回结果包含消费方产物、其原始生产方与目标、经过验证的闭包，以及每个所请求文件的大小和 SHA-256。默认存储路径可通过 `releasesRoot` 覆盖。

检查过程复用了发布加载、有界解压以及完整闭包验证机制。它允许目标环境与执行检查的机器不同，且绝不会导入应用代码、启动属主进程或记录安装状态。所请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有全树验证器的资源限制同样适用。

这仅能证明归档相对于受信任清单的完整性，并不能证明部署权限、是否通过发布门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标的旧版归档会被拒绝。共享加载器会验证所选发布版本中的所有归档，因此缺失或损坏的同级产物同样会导致检查被拒绝。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其编译后的代码、生产依赖、已安装的可选包以及已解析的对等依赖。请使用目标操作系统、架构、Node 二进制文件和 libc 进行构建。`omnitron release show <release>` 与 **Releases → Built with** 会显示该目标。较旧的清单会显示 *Target not recorded*。JSON 输出中还包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装和远程安装都会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的执行所有者仅提供进程监管和精确的 Node 可执行文件；它不会替换应用中的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，二者可以不同。

两条路径使用相同的有界归档解压与闭包校验流程。在执行之前，它们会校验归档摘要与大小、编译后的启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。受检交付会离线运行，不会安装依赖或重新绑定依赖图。一旦出现不匹配，操作将被拒绝并给出原因；此时应针对所需目标重新构建或修复声明的输入，而不是修改已安装的归档。

远程准入与受检交付使用相同的经过认证的原生所有者探针。它会校验已注册的监控进程、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探针独立于控制器和 SSH 登录 Shell，使用所有者的实际 Node 可执行文件来度量目标环境。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与每个产物的构建环境进行比对。匹配的框架提交不能替代这项凭据；不同的框架提交同样有效。

接收端后端从其经过认证的运行时中提供解压器；所有者提供执行绑定。在交付、注册和启动之前，系统会检查所有者 ID、PID 和控制器纪元（epoch）。遇到未知协议、耦合守护进程或已变更的授权时，操作会被拒绝。这些检查保留了现有的角色与接收方隔离要求；它们并非跨节点事务。较旧的所有者可以运行其应用自身兼容的 SDK，而无需声明更新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器和预加载项无法通过认证。启动后，所有者会校验应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够区分交付历史与进程实际正在运行的发布版本。

### 在响应丢失后判读远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否启动了应用？控制器能否确认当前正在运行的是哪个发布版本？在重新执行启动之前，请先检查接收端的启动回执、在线应用数量以及应用健康状态。

**在 0.4.16 中可用。** 在 SSH 响应丢失后，控制器可以读取接收端作用域内的诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更。部分启动信息中可以包含在线应用数量。原始 CLI 输出会保留在接收节点上。[实现](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

在同一源码修订版本中，当唯一未完成的检查仅为首批 Docker 健康探针时，置备过程最多可等待两分钟。在安装应用之前，它会检查相同的容器标识和完整的置备结果。[置备变更](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### 固定本地堆栈 {#pin-a-local-stack}

本地堆栈可以将其应用代码与开发者的检出目录分开存放。它所选定的发布版本决定了后续启动时使用的归档与清单。已注册项目的配置仍会提供其工作目录、环境、数据位置以及基础设施。从未选定过发布版本的堆栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标均会参与检查：仅更改链接无法在当前字节内容相同的情况下静默切换为另一份配置。每一个被使用的链接（包括目录路径中的链接）都必须被追踪；其解析后的目标必须位于同一仓库内，且不能是被忽略的源码输入。相同规则同样适用于随附配置文件所使用的链接。未追踪或逃逸出仓库的链接、被忽略的目标、仓库外部导入的代码，以及位于没有自身已校验绑定的 Git 子模块中的源码，都会导致准入被拒绝。

输入清单错误会中止准备阶段，而不会静默缩减待检查文件的集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入保留，其字节内容不会与发布提交进行比对校验。此例外情况并不允许被忽略的导入代码或被使用符号链接的被忽略目标通过准入。源码回执不会为受信任配置代码可能读取的每一个外部文件或服务提供认证。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个打包后的入口和完整的生产依赖图。引导应用必须解析自身兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导入口为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中。该操作可以在堆栈提供服务期间运行。一次成功的准备操作可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活动中的应用仍在使用先前的代码。对于独立所有的本地堆栈，`declarations: "refresh-required"` 表示控制器在审查资源保留方案之前，需要从该特定候选版本获取声明信息。管理员可在当前部署提供服务的同时运行 `omnitron topology refresh <project> <stack> --release <release>`。检查是否存在按应用粒度的捕获失败。再次检查准入状态，并在安排停机之前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审查实际资源。需要停机的部署方案仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并商定应用维护窗口。若需保持数据库及其他堆栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 执行相同模式。这会停止应用、禁用自动恢复，并保留基础设施所有权以及已选定的发布版本。在继续操作之前，请确认每一份停止回执。仅当经审查的计划包含移除容器时，才省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定源码的健康检查。随后的常规启动（包括控制器恢复）都会选择相同的清单。项目重载会保留物理发布入口。

控制器会将选定的 ID 与清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，所有者会保持应用处于隔离状态。如果所有者在切换期间丢失了确认消息，请在发出显式启动命令以完成操作之前先检查堆栈状态。发布内容发生变更或缺失将会阻塞启动。

在测试控制器崩溃恢复之前，请检查新一代实例的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的证书失效。在下一份证书生成前发生崩溃，会使常驻所有者继续为其应用提供服务，而监控进程则等待状态协调。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

要执行回滚，请确认受影响的应用已停止，并使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入以及到达的事件需要各自单独的兼容性与恢复方案。代码回滚不会还原这些数据。

本地固定要求在 macOS 或 Linux 上连接有独立执行所有者，并在构建时记录了 Node 可执行文件摘要。由其他控制器所有的分配资源会从该控制器获取其发布版本。提供可变工作树静态目录服务的本地网关无法使用此发布版本选择功能。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能进行固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、经审查的停止操作和显式启动。未锁定版本的开发栈通过其已注册配置使用相同的所属方（owner）契约。所属方必须声明 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册项将被停用。旧版所属方会在选定发布版本变更前报告所需的所属方升级。

1. 保留先前的配置、发布版本和数据恢复计划。准备新的配置和发布版本，包括所有导入应用的完整生产方归档。仅凭共享 worker 的脚本哈希无法锁定其导入的 SDK。
2. 审查并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。所属方会验证精确的已停止代次（generation）、清理过时的源码监听、更新保留的定义并停用目标图之外的注册项，随后准入正常的按依赖顺序启动流程。日志、产物和基础设施均会保留。
4. 验证每个应用的观测发布版本和健康状态。在控制器中断后，检查实际的所属方状态并显式重试选定版本的启动。冷恢复会读取同一份 SQLite 选择记录。引导启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈、恢复先前的配置并显式选择先前的发布版本。先前停用的注册项会从那些原始的密封产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻塞该转换；它们不会被视为成功移除。

这样，独立的开发栈可以提供 HMR，而共享服务栈则保留其密封的生产方图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次经审查的停止操作。这并不提供持久的、公开的按应用粒度的停止或源码选择能力，也不会在不审查受影响共享服务的情况下使整栈切换变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true`，并不意味着正在运行的代码来自该检出目录。请检查每个应用的观测发布标识和入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录中的文件无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈所有应用后续的启动方式，并需要对整个栈执行一次经审查的停止操作。`project reread` 会保留已选定的发布版本。目前尚无持久化的按应用粒度在工作树代码与发布版本代码之间切换的机制。切勿私自替换已安装的载荷（payload）或重定义所属方入口来模拟该行为：这会绕过版本选择机制，且可能在恢复时丢失。

可靠的按应用粒度转换需要在启动、重读和诊断中采用一致的持久化源码选择，并配合限定在选定应用范围内的所属方转换。它必须保留其他进程的标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能为了修复前端问题而将包含共享科学计算服务或生产服务的栈切换到开发模式。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费方可以从独立构建的生产方发布版本中锁定单个应用。该生产方发布版本必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费方配置中：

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

通过常规的 `omnitron release build` 命令构建消费方。该命令会检查生产方门禁、归档大小与摘要、冻结入口、包来源以及执行目标。缺少这些记录的旧归档无法导入。消费方别名仅更改应用在其栈中的名称；它不会重新构建归档或替换生产方的 SDK。消费方携带精确的生产方清单字节及其归档，因此即使独立的生产方发布版本随后从存储中移除，消费方依然保持自包含。嵌套导入会保留每一层生产方引用及其独立的门禁结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产方仓库与提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出会显示相同的按应用粒度的来源信息。消费方的顶层来源字段仍描述其自身的构建。这些均为已记录的构建输入；当前的启动观测状态仍位于 **Deployment state** 中。

导入的应用目前使用经过验证的**本地**发布安装。请按上述方式准备并选择消费方发布版本。生产方的 Node 可执行文件、ABI 和平台必须与本地执行所属方匹配，且其自身的适配器和依赖项必须保留在归档内。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但绝不能重新引入来自开发检出目录的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段在不执行生产方引导逻辑的情况下验证代码。前置条件和拓扑细节在通过正常应用生命周期获取其声明之前保持未知；未解析的导入会被显式报告。替换已选定的发布版本时，迁移检查会比对实际的生产方包及其现有的迁移文件。如果缺少先前的溯源信息或已应用的迁移发生变更，更新将被阻塞。

导入应用的远程部署会在任何置备或注册变更之前被拒绝。远程部署需要生产方捕获的部署声明以及兼容的远程所属方；本地导入不会授予这些能力。旧版本地所属方可能运行已验证的包但不会上报启动回执。已选定的发布版本和检查过的文件仍然是有效的证据，但两者都不会被展示为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要访问应用产物中随附的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的锁定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，设置 `enabled: false`。发布构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费方发布版本不需要正在运行的栈或已有的消费方安装。

在启动栈之前，请先准备并选择消费方发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待版本选择的应用、服务和挂载目标。拓扑视图可以在产物安装之前先显示已声明的服务。

### 读取正在执行的应用来源 {#read-the-executing-applications-origin}

打包后的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与启动时准入的字节关联起来。正常的 Omnitron 引导流程会在急切（eager）提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会让 Titan 本身产生对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执一致。 | 在新输出中记录生产方和消费方标识。 |
| `unavailable` | 开发模式或旧版安装没有兼容的来源契约。 | 报告未知溯源或拒绝需要溯源的操作。 |

格式错误的元数据、发生变更的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为 `unavailable` 上下文。经过验证的引导子进程必须从同一已校验的安装目录加载编译后的模块。工作树开发模式保留其常规加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产方的发布版本、清单、归档、项目提交和 SDK 提交。消费方则单独记录选定的发布版本和应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的所属方验证了消费方绑定后，CLI 和 Console 会将其应用归类在该选定发布版本下，并在展开的证据中保留各自的原始生产方信息。因此，同一消费方发布版本中的不同生产方不会被误认为存在冲突的部署。缺失或格式错误的消费方证据绝不会成为已确认的选择；旧版启动回执保留其原始含义。
远程导入仍受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动时的载荷验证既不是进程所属方的启动回执，也不是对运行中内存的持续验证。旧版所属方可以执行应用，但其启动标识保持未上报状态。应用 SDK 无法添加所属方本身不支持的能力。

对于独立的编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能替代此验证。浏览器端 DTO 可以使用 `@omnitron-dev/omnitron/runtime/identity` 中的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析仅验证六个标识字段的格式；它不会准入产物，也不证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前先使用该上下文提交一个摄取会话（ingestion session），并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时去重新标注历史数据行或其他生产方的消息。请显式保留缺失的历史证据状态。

### 打包项目特定的发布版本 {#package-a-project-specific-release}

当项目需要添加自身的签名清单或原生产物时，请使用无界面的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他性创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定控制器如何获取框架。

- **包注册表。** 在工作区导入方中声明 `@omnitron-dev/omnitron`。控制器会解析项目的注册表配置，对照 lockfile 中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需提供同级的 Omnitron 检出目录。归档包必须包含完整的 `gitHead`；缺少该证据的旧版包无法确立其框架提交。注册表凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball。请使用 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档包进行比对，校验其 lockfile SHA-512 摘要，并验证已安装的包文件。不强制要求特定的托管平台或分支名称。消费方项目自行编写的清单本身不能确立包的来源。
- **链接检出目录。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净克隆中构建链接的包。混用链接框架包和注册表框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留的清单仅表示打包已完成，并不意味着该发布版本通过了所有检查。CLI 和 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录的检查均通过且没有产物失败时，`release build` 才返回退出码 **0**；当存在失败的检查或产物时返回 **1**；当检查缺失或未完成（包括使用 `--skip-gates`、超时和被终止的检查）时返回 **2**。失败状态优先于未完成的检查。信号中断以及更早阶段的构建异常则保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志及各项单独结果以供诊断。构建检查通过并不代表已获得部署授权：在选择发布版本时，仍会执行目标环境、来源、运行时、角色及生命周期准入检查。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个独立的问题。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像站及本地仓库遵循同一套契约。官方包的仓库仅为其元数据提供的默认值，而非平台强制要求。

在工作区 `package.json` 中将项目默认值与现有的发布门禁放在一起：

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

`repository` 用于指定实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。来源选择遵循固定顺序：构建覆盖参数、已提交的 `omnitron.framework`，最后是锁定的框架包的仓库元数据。不含仓库元数据的旧版包会使用构建器包所声明的仓库。链接开发模式默认使用其链接的检出目录，除非显式指定了其他来源。无效的显式配置会直接失败，而不会静默切换到其他来源。

按次构建显式指定的覆盖配置会替换上述选择结果：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空的环境变量覆盖时，必须在构建开始前拥有有效的当前管理员会话以及持久化的审计意图记录。源码脚本以及针对 Git、包管理器或解释器的环境变量设置可能会以控制器的操作系统用户身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。操作员仍可使用已提交的源码设置和现有的控制器环境来构建已注册项目。本地 CLI 以调用方的操作系统用户现有权限运行，但环境变量校验依然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验相同的请求。它会返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据；该函数不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同的选项。常规构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用以及精确提交。覆盖参数会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及任何必需的引用。当没有当前管理员权限或旧版控制器未报告支持该特性时，Console 会禁用覆盖选项；这些旧版控制器将沿用其原有的来源选择行为。
凭据必须保存在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被直接拒绝。

注册表下载使用 pnpm 自身的配置、认证机制和 HTTP 客户端。所选的干净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域注册表、TLS 和代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节流必须先与已提交的 SHA-512 匹配，其内容才能用于确立包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象目录重定向。源码验证会拒绝这些覆盖项，因为它们可能改变实际检查的仓库。发布执行器会继承环境中的现有键。如果内部注册表请求需要移除某个键，该请求会在启动工作进程之前被拒绝；部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录提供其所选提交；克隆这些本地输入并不要求项目托管服务处于可达状态。当某个提交仅存在于构建机上时，可显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净的克隆、执行冻结安装与声明的门禁，并验证归档包内容。这一过程需要预先准备好的依赖项或可访问的注册表；选择本地 Git 仓库并不会使缺失的包凭空可用。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即使尚未推送到远端，也可以作为有效的构建输入。网络故障或祖先历史不可用属于**未验证**状态，并不证明该提交未发布。仅凭缓存的远程跟踪分支无法确立发布状态。部署是否要求已确认的远端发布状态，由堆栈的 `release.requireOnRemote` 策略决定。当省略该策略或设为 `false` 时，远端发布并非前置条件，但发布版本仍须满足其他所有要求。显式设为 `true` 时则会强制执行该策略，对导入的生产方同样生效。来源覆盖不会跳过门禁、校验和检查或该策略。这些状态从不指示应用程序正在何处运行。离线使用还要求所选源码、依赖项以及声明的门禁均已在该环境中就绪。

在 Console 的 **Releases → Built with** 页面以及 CLI 命令 `omnitron release show` 中，可以查看框架来源及包数量。在 CLI 中使用 `--json` 可检查已记录的 npm 版本和完整性摘要。在远程堆栈上，注册表发布版本需要经过验证的执行所有者及兼容的 Node 目标环境。其应用 SDK 仍保持由生产方所标识的精确打包依赖图，无需与执行所有者的 SDK 提交保持一致。仅升级后端时，仍可能由旧版执行所有者继续管理这些应用。

发布准入通过与安装阶段相同的已注册 SSH 凭据、主机验证以及私有 Netron 端点来获取原生环境证据。它不会依据公开的守护进程版本推断兼容性，也不要求应用程序必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装方式；本地安装则在本地主机上验证其常驻执行所有者和原生可执行文件。执行所有者或控制器授权发生变更时，原有证明即告失效。在执行任何迁移或应用重启之前，不可用的执行所有者、不完整的目标环境或耦合的守护进程都会触发拒绝。请修复指出的问题并重新执行发布检查；仅修改构建戳记无法确立兼容性。

固定 `--project-commit` 可复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于注册表包，它则会校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会为该堆栈的网关环境包含静态资源包。部署过程会保留正在运行和已停止的网关所挂载的构建目录，包括直接挂载某个构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向其他构建：原始挂载目录仍受保护，不会被保留策略清理。当发布较新构建时，现有浏览器标签页仍可继续访问其带内容哈希的静态资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的堆栈的已验证发布版本。

若要将工作区现有的检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本都存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每个脚本会按顺序通过 `pnpm run` 执行。若某个脚本失败或被中断，其后的所有门禁都会被标记为 `not-run`。每个工作区只能使用一种门禁定义方式。同时提供该列表和 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请先查看门禁结果和产物列表。清单描述了构建的内容；守护进程的审计追踪则记录了堆栈实际采用的发布版本。

## 了解构建内容与运行状态 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈。发布版本是可部署到多个栈上的已存储构建产物；构建或下载发布版本并不会启动任何应用。请将以下观测维度区分开来：

| 依据 | 所确立的事实 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁及打包后的产物 |
| 当前栈清单 | 观测到的进程状态、应用数量及节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明 | 探针测量到的内容、所属栈及测量时间 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin 远程仓库 |

在 Console 中，选择项目并打开 **发布（Releases）**。**部署状态（Deployment state）** 列出了项目的栈、放置位置、运行中/已配置的应用数量以及最近一次记录的部署。发布详情和栈详情页面中也会显示相同的视图，栈链接与发布链接将这些视图关联起来。产物列表统计的是在所选项目筛选范围内、控制器上的存储数量，并非活跃部署的数量。**主机高负载（High host load）** 记录的是检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍保持独立。

例如，`dev: stopped, Apps 0/6` 与 `test: running, Apps 6/6` 描述了两个已配置的栈，其中只有远程栈处于运行状态。`test` 旁边显示的历史发布版本并不能证明这些进程在后续更新后仍在使用该构建。已更新的所有者会上报经过验证的启动回执：发布版本 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 以及验证时间会随每次进程观测一并传递。仅当每个观测到的运行中应用都具备完整且一致的启动证据时，Console 才会显示 **启动版本已验证（Launch release verified）**。缺失的对等节点、旧版所有者、冲突的清单以及混合的发布版本都会保持明确标记。回执用于标识准入启动时的产物；它不会持续检查已加载到内存中的代码。切勿根据最近一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求状态仍为未知，而不是已停止或为空。启动回执信任节点、其进程所有者及本地文件系统；它们并非针对已遭攻陷的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

所有者还会独立于其回执的 `launchId`，上报应用的当前 `generation`。当所有者提供代际信息时，共享读取器要求两者必须匹配。这涵盖线程工作器、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不意味着此类应用已停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生新进程之前重复执行原始可执行文件与加载器环境验证。一旦成员状态稳定下来，所有者会再次检查已安装的发布版本，并仅确认在整个检查过程中观测到的确切、存活的监管器子进程及工作进程池成员。文件变更、准入失败、工作器缺失或并发停止都会将原因明确保持为 **未上报（unreported）**。因此，正常的工作器轮换可以在不重启整个应用的情况下重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的工作器数量仍是相互独立的观测项。

过时或格式错误的代际信息无法通过正数 PID 来补救。不提供代际信息的旧版所有者会保留其基于 PID 的读取方式；没有主 PID 的应用在更新后的所有者能够观测其启动之前，状态仍保持为 **未上报（unreported）**。仅靠后端更新无法凭空生成这一缺失的证据。对于分布式栈，每个物理副本都带有各自独立的代际与回执；聚合行绝不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以得出完整报告；`2` 表示证据不完整，包括当前发布版本未上报或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出将 `inventory`、`history` 和按栈划分的 `runningRelease` 分离开来。旧版 `list` 与 `show` 的 JSON 输出为保持兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当缺少启动证据或安装内容可能发生变化时，请在栈的部署状态（Deployment state）行中使用 **检查已安装文件（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。这是一个面向查看者的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取操作绑定到所有者对进程、启动时间和入口点的最新观测，然后计算保留归档与当前引导程序的哈希值。控制器会将归档的 SHA-256 **及字节数** 与每一个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装的修改区分开来。引导程序发生变更或上报的框架构建不一致会被标记为 **已修改（modified）**。复用的产物可能匹配多个发布版本：所有候选版本都会以歧义状态保留可见。引导程序匹配仅属于部分安装检查；其他文件与已加载的内存尚未得到验证。磁盘观测绝不会生成启动回执。缺失的归档、不受支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会保持明确提示，而不会形成误匹配。JSON 输出会额外增加一个独立的 `installed` 集合，而不会修改 `runningRelease`；存在修改、歧义或不完整检查时同样会以退出码 `2` 退出。

检查操作设有资源上限：每个节点扫描一次，最多 32 个应用句柄、每次安装 8 个归档、每个归档 512 MiB，且每个节点的归档输入总量为 2 GiB。归档子进程具有 10 秒的超时限制和受限的输出；节点的磁盘操作具有 45 秒的超时限制。一个栈最多并发 4 个请求检查 16 个节点，并会报告因时间预算而被排除的节点。规模更大的安装或缺失源码的情况需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **历史：test（History: test）** 标签表示一条已记录的部署。**Git：已记录发布（Git: publication recorded）** 表示清单记录了正面的源码发布结果。**Git：未发布源码（Git: unpublished source）** 表示记录了负面结果，包括明确指定为本地源码的情况。**Git：未验证（Git: unverified）** 表示构建器无法确立发布状态。这些标签描述的是源码证据，而非在 localhost 上的执行情况、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明的 origin 远程仓库当前的分支与标签。仅凭缓存的远程引用无法确立发布状态。旧版清单会保留其构建器当时作出的较弱的远程跟踪观测结果；升级 Console 并不会增强或重写这些回执。如需获取新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级静默导致已固定的发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/栈，并选择最新的记录。冲突的记录或无效的时间戳会保留为明确的不确定状态；无需额外注册项目。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它通过组合现有的栈与审计 API 来工作，不会执行任何置备、启动、停止或部署操作。

## 依赖标识 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆盖配置会从使用方工作区解析，包括传递依赖。请使用 `omnitron sdk registry` 切换至已发布的包，或使用 `omnitron sdk vendored` 切换至已提交的归档包。

本地包束包含工作区包与本地 `file:` 归档覆盖配置。它会向 pnpm 查询生效的覆盖配置，校验每个归档的包名，并将版本号与 SHA-256 记录在 `BUNDLE.json` 中。目标环境将安装这些完全相同的字节内容。如果归档缺失或归档位于其源工作区之外，构建将会直接失败，而不是静默改用已发布的包。在包束完成前会再次校验副本；在打包期间修改归档同样会导致构建失败。归档内容、解析配置及锁文件也会参与应用构建缓存，包括同版本号的替换。

直接依赖与可选依赖使用与传递使用方相同的覆盖配置。注册表版本覆盖配置同样会被保留。特定于平台的二进制文件会在目标环境上安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖发布到 npm 后，请更新其版本号与锁文件，移除本地归档覆盖配置，并在部署前验证一次全新安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协同的 Xec 或 Kysera 发布，请将每个精确版本号与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签以及可下载的压缩包（tarball）可能会在不同时间变为可见状态。请从全新的缓存中按包名和精确版本号下载，以使用与实际安装相同的索引路径。如果 npm 接受上传后该读取操作返回 `ETARGET`，请保留原始回执并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 同时与注册表完整性摘要及准备回执进行比对。一旦整批依赖全部匹配，再一同更新清单与锁文件。请将任何最小发布时长例外严格限定在经过验证的精确包版本上。使用相同的 Node 可执行文件、pnpm 版本和目标环境，从两个独立的干净检出目录各运行一次构建。比对运行时、应用归档和静态资源，随后针对目标运行时测试所得归档的准入情况。现网运行中的发布注册记录会继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **部署（Deployments）**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与分发分配一个操作 ID。展开 **传输详情（Transfer details）** 可复制该 ID、时间戳或所选发布版本。共用同一主机和同一应用名称的两个栈拥有各自独立的观测记录。每个栈、节点和应用的最新报告保存在控制器内存中。早期版本的控制器可能会提供不含工作区标识的报告，Console 会将这些报告收放在一个显式控件之后。请使用 **审计（Audit）** 查看已记录的启动操作，使用 **发布（Releases）** 查看进程加载了哪个产物的证据。

## 验证链接的源码检出目录 {#validate-linked-source-checkouts}

开发中的应用可以共享一个同级 Omnitron 检出目录。发布构建器会通过固定提交的干净克隆来复现这种相对目录布局。应用工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点执行相同的校验：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖无需同级检出目录布局。切勿用允许的链接数量来替代此校验：新增框架模块并不会改变布局是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

认证（attestation）记录了探针对指定栈上某个发布版本的测量结果。仅凭构建成功并不能证明已部署的应用能够正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会将该发布版本自带的探针暂存到栈所在节点上，并在其部署租约下运行。项目需自行提供探针实现。守护进程会记录运行结果以及探针来源的溯源信息。

若要提交已收集的结果，可执行：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请使用其中一种输入模式：`--on-node` 或 `--from`。守护进程会对照部署历史检查认证的新鲜度。已记录的探针失败仍视为失败；保存该结果并不会将其转化为通过的门禁。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

请在守护进程配置中设置 `releaseStore`，并将其凭证保存在保险库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在本地启用之前校验收到的发布版本。`--root <dir>` 用于更改本地发布版本根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

同一个 S3 存储桶可以服务位于不同机器上的构建器。当构建器能够直接访问时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点。在其他构建器上，请在守护进程配置中添加指向同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建任务和 Console 共用同一套配置。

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

SSH 服务账号只需具备指向所声明数字回环地址和端口的本地转发权限即可，请将其密钥限制为仅允许该目标。保持禁用 Shell 会话、代理转发（agent forwarding）、PTY 以及远程转发。加密的私钥可在 `ssh.passphrase` 中指定保险库条目。在启用路由前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限。应将写入方的权限限定在其所属项目的对象范围内，并仅向读取方授予拉取已验证发布版本所需的访问权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 可查看已配置的目标地址。此检查仅读取配置。请通过发布一个已校验的发布版本、在另一台主机上拉取并比对索引 SHA-256，来确认实际投递情况。关闭 SSH 路由会中止传输。重复执行该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与方客户端。

对于共享存储，请为每个项目的前缀签发独立的写入凭证，并向其使用方签发只读凭证。授予写入方对其项目对象的条件 PUT 和 GET 权限。将管理身份保留在存储主机上。在分配工作配置文件前，请使用合成发布版本验证访问控制：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 必须失败。在每台参与主机上拉取后以及传输中断恢复后，均应比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为该账号禁用 Unix 套接字转发与反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账号对已授权公钥具有读取权限。确认生效的 `sshd -T -C` 策略，并分别测试一个允许的目标地址和一个被拒绝的目标地址。请将 SSH 凭证和 S3 凭证分别保存在各自的节点保险库中。

请检查 S3 服务器的安全支持状态及其对条件写入的兼容性。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络本身并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

未指定 `--yes` 时，清理（prune）命令仅报告将要移除的内容。实际执行的清理会保护最新部署记录中所引用的发布版本。如果该历史记录不可用或某条已记录的发布版本缺少标识，常规的清理执行操作将拒绝执行。此保护机制并不验证当前进程身份；在删除前请显式保留恢复制品，并排查带外（out-of-band）部署情况。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前数据库 Schema 保持兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间源自已注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用栈的实际容器前缀。因此，名为 `sample` 的项目会收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀也是如此。

这一约定使私有应用可以继续作为集成测试床，而无需将其身份写入框架本身。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器构建产物，并让守护进程将传输凭证保留在其保险库中。常规 CLI 和 Console 流水线仍然是运行和跟踪部署的标准界面。

### 验证部署回执 {#deployment-target}

Pipeline 在暂存构建产物后即可显示成功完成。要判断它是否也激活了预期的应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数可回答以下三个问题。

| 问题 | 检查方式 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无重试且无依赖的无条件 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过评审的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期定义修订版本、目标以及可选的评审摘要。参数化运行无法通过校验。 |
| 是否已上报激活状态？ | `deploymentConfirmed` 要求整个运行和该单个 Xec 步骤均成功、退出码为零，且最终 JSON 行仅包含 `status: "confirmed"` 及匹配的 `deployment`。 |

请对作用域发现（scoped discovery）的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关记录。已保存的路由不授予任何权限。有关当前进程状态，请参阅[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定了项目提交和运行时提交的发布版本 |
| `omnitron release list` | 列出控制器制品和已记录的部署历史 |
| `omnitron release status <project>` | 查看栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品 |
| `omnitron release attest <id>` | 记录某个栈的探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留策略清理 |

对任意命令使用 `--help` 可查看其完整选项集。

## 在不破坏运行中发布版本的情况下进行准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个由包版本和产物摘要共同标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输、归档校验或目标检查失败时，现有应用文件都会保留在原位。已校验的发布版本在送达时绝不会安装依赖包。显式的旧版开发包路径拥有独立的安装与引擎检查；它不是被拒绝的已校验发布版本的回退路径。

安装回执记录了未更改的应用 SDK 与载荷、生产者与消费者身份、精确的执行目标以及物理所有者绑定。即使其他所有者的回执中 SDK 字节完全匹配，复用该回执也会被拒绝。准备阶段不会对应用模块求值。已安装的条目在执行引导自省或脚本之前必须通过回执检查；缺失或被修改的回执绝不能静默地将其转换为开发应用。

对于每个节点，所有选定的产物都必须先成功完成安装和迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更以及经过验证的数据库备份。

发布会保留所选部署范围之外的应用定义，在保留钩子的同时更新显式主机升级契约的发布路径，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。仅凭配置恢复本身并不能证明运行中的进程已回滚；请检查应用健康状况和部署结果。

### 领先于运行中检出版本进行构建 {#published-source}

假设一个干净的已注册检出（checkout）需要停留在修订版本 A，而其已发布分支已准备好使用修订版本 B。对于单次 `xec update stack-auto` 操作，可以在独立的私有策略的 `builder` 下放置一个 `publishedSource` 对象。它严格接受三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，须为继承自 A 的不同提交。本地远程跟踪引用与远程仓库通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准的 fetch URL 的小写 SHA-256 值，末尾不含换行符。该远程仓库必须只有一个 fetch URL 和一个完全相同的 push URL。 |

签发方会从经过验证的跟踪引用构建一个干净的快照，使已注册的检出及其依赖保持原样。在分发之前，如果任一修订版本或远程仓库发生变更，更新将被阻止。在审阅、准备、激活以及回复丢失后的对账阶段，请始终使用同一份策略。后续的分支变更无法告诉你已分发的操作是否已运行。在做出下一步决定前，请先检查其回执。

此模式与 `--watch` 互斥。省略 `publishedSource` 即可跟随本地分支。对于后端交接（handoff），请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 在旧站点提供流量服务时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已构建且附带已审阅应用策略的控制器检出中，停留在准备阶段以便在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的同时验证候选目录树。已有的准备结果会保留其原始输入。在激活时，`preserve` 过渡会检查运行中的基础设施以及经过审阅的源目录树和目标目录树。回退操作同样会检查所选的代次（generation）。

如果该发布版本修改了一个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载目录树中仅允许更改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须在同一网关容器中保持以只读方式挂载。

在保留的暂停点期间，接收方会校验已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一主进程下稳定的替换工作进程。如果回复缺失或工作进程发生漂移，请保留两个构建产物、暂停记录以及接收方日志。在执行其他操作之前先对该操作进行对账。不要重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，而不会修改线上选择器或运行中的应用。控制器和接收端 CLI 都可以审阅单次仅限静态资源的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在审阅和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。审阅会验证原始请求、接收方上已安装的两个应用目录树、线上选择器以及拒绝证据（协议 1 会检查与归档大小及 SHA-256 相匹配的单个未改动被拒上传；协议 2 会验证带类型的拒绝印章）。重试仅会暂存静态目录树，而不会重新安装应用、切换选择器或重载网关。

对于保留了容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和线上挂载文件审阅并认证单个本地 `lua/*.lua` 变更。

`omnitron fleet publish-assets` 会单独保留不可变的公共资产。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者与固定的源清单。回执会报告新增和复用的文件。这可以让旧的带哈希分块在切换期间继续供浏览器访问。

部署协议使用以已注册服务账号身份运行的隐藏接收端命令，在发布前采用私有的 `0600` 归档文件描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）及描述符身份检查：`omnitron fleet verify-published` 用于校验两个已安装的应用目录树和所有者证据，`omnitron fleet probe-static` 用于检查服务账号和私有锁目录，`omnitron fleet receive-static` 通过标准输入流式接收并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 用于检查或切换直连选择器，而 `omnitron fleet gateway-operation` 用于处理已批准的发布。请运行经过审阅的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控的守护进程升级之前，Omnitron 会将当前提供服务的清单与新守护进程将从磁盘加载的配置进行比对。如果存在缺失的应用或过时的发布路径，预检会在停止守护进程之前失败。派生（fork）守护进程的实际 Node 可执行文件路径会被捕获并用于受控重启，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须全部通过。

尚未安装运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有运行时。在升级运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
