---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于锁定的项目与运行时提交构建，验证产物，在栈上完成鉴证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将构建产物与部署产物分离开来。一次发布记录了用于构建其应用的**项目提交**和 **Omnitron 提交**。构建在干净的克隆副本中运行，并保存其门禁检查结果、产物以及清单。

## 本地 SDK 开发与仓库部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置包仓库](../getting-started/package-registry.md#project)。为构建运行器提供独立的只读访问权限。在创建发布前，确认所锁定的版本均可用。

在你的 pnpm catalog 及生成的包仓库 lockfile 中提交精确的平台版本。如果使用本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个小型 pnpm 钩子。请提交该钩子及其更新后的 lockfile。在切换已安装依赖之前，先停止工作树中的应用。在使用方工作区中运行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各工作区导入方中的物理路径解析。位于 `.omnitron/dev-sdk` 下的私有配置文件（profile）会向常规安装、测试命令和 IDE 提供本地覆写及 pnpm lock。在编辑平台代码时请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新在指定本地栈中启用了监听策略且受影响的在线应用。Vite 前端可通过常规的 HMR 路径提供所选包构建后的模块。省略 `--stack` 可由你自己接管应用重载；使用 `--no-watch` 可单独安装该配置文件；使用 `omnitron sdk dev --stack dev` 可恢复运行。已保存的包选择会持久保留，但监听器是前台进程：当该命令退出时，监听也会随之停止。

更改选择时，系统会先将当前的依赖安装和构建输出保留在 `OMNITRON_DEV_CACHE` 中。这份恢复副本与应用数据库备份相互独立：它允许 `sdk recover` 在不重新构建或重新解析依赖的情况下，精确还原之前的 SDK 字节内容。请将该缓存放在具有足够空间的开发卷上，以容纳所报告的保留字节数。当某个选择已处于激活状态时，显式执行一次性重建或经过审查的启动同样会保留恢复副本。Turbo 缓存命中仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时给出已完成阶段的耗时以及总耗时。清点（Inventory）阶段负责统计所选文件；保留（Retention）阶段负责复制这些文件并校验副本；验证（Verification）阶段会复检原始文件并保存恢复凭证。所报告的 MiB 数值涵盖依赖项及生成的输出文件。

文件读取、输入检查以及彼此独立的复制操作均以受控并发执行。恢复凭证会按确定性顺序记录文件内容、权限模式及符号链接。如果复制失败，所有活跃写入操作会在私有暂存目录被移除前完成。恢复过程会拒绝外部修改，或拒绝无法确定归属权的中断写入。在执行恢复前请停止源码使用方；超时并不等同于旧写入方已停止的证明。

对于有意停止的工作树栈，请先确认其上次停止时保留了基础设施。针对该已停止状态获取一份新的启动审查，然后将其摘要（digest）提供给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK，并针对该次停止状态发起一次启动请求。首批确认的应用代次（generation）会确立 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可仅执行一次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入数量。添加 `--stack dev` 可对照所有者的当前代次检查现有回执。
停止使用开发版 SDK 的应用后，请根据项目 lockfile 中的分发方式选择对应的命令。

| 项目分发方式 | 退出开发模式 | 验证内容 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本和 SHA-512 与冻结的包仓库 lockfile 一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档包的 Git blob、lockfile 哈希、已安装的包文件及传递的框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设置为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入方式。对于 vendored 发布，请通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源码仓库。构建器会在安装项目之前校验归档包。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会像守护进程一样解析相同的栈名称。它会从干净检出目录中的已注册目录读取 `omnitron.stacks.json`，然后应用生态配置文件中的声明——发生名称冲突时以后者为准。产物选择、数据库迁移程序和网关静态资源均使用该解析后的映射。无效的栈文件会中止构建。

请注册包含生态配置的目录。构建器会在所选提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，它会向上查找直至仓库根目录，定位最近一个已提交的 `pnpm-lock.yaml`。该 lockfile 所在目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的 lockfile。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导（bootstrap）应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，则会在写入归档包之前触发该检查失败。

使用已签入的 lockfile 及其锁定的包管理器，基于干净的项目与框架提交进行构建。干净框架包中的构建时间戳为提交时间；而发布记录则会记载构建实际运行的时间。不含 Git 元数据的源码导出包可以以整 Unix 秒数形式提供 `SOURCE_DATE_EPOCH` 作为构建时间戳。CI 会比对两次独立编译并打包所得归档包的 SHA-256，并验证修改文件内容或可执行权限会使哈希值发生变化。

相同的归档哈希仅能标识所交付的字节内容。它们本身既不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖可以在 Linux 上运行。检查栈时，请结合启动回执与目标环境的运行时进行核验。

### 选择构建存储 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理操作均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布数据将存放在 `$OMNITRON_HOME/releases`（默认：`~/.omnitron/releases`）。同时在控制器和 CLI 的环境中设置此变量，可将源码检出、已安装的构建依赖、日志以及产物存放到专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统盘。临时构建输出会使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会获得该私有目录；正常完成、失败和取消都会将其移除。构建进程异常终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根路径简短。`--keep-source` 会保留源码检出目录，但不会保留临时文件。

存储路径的选择归属于宿主机，单次构建的环境变量覆写无法更改这些路径。更改目录不会自动迁移现有发布目录：请保留其中的产物与注册信息，并与正在进行的构建及部署协同安排任何迁移操作。正在运行的控制器必须通过常规且经过审查的激活流程来接收相同的设置。

### 验证独立的工作副本 {#qualify-a-separate-working-copy}

在每个检出目录中，使用项目锁定的 Node 目标版本和 pnpm 版本安装依赖，并保持 `verifyDepsBeforeRun: error`。指向另一个检出目录整个 `node_modules` 的符号链接同样会复用那个检出目录的工作区状态和链接；仅 lockfile 一致并不足以使其成为当前检出目录的有效安装。请改为共享包管理器的[内容寻址存储（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的检出目录上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需的包时，使用 `--offline` 进行安装。缺少任何包均视为前置条件失败。请保持 lockfile、归档完整性校验以及允许执行的构建脚本完整不变。直接运行底层测试二进制文件有助于诊断故障，但不能证明常规的包管理器入口已通过检查。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查仅覆盖该次运行期间存在的文件。要进行发布，请提交目标源码并使用现有的构建器。它会创建全新克隆、基于冻结的 lockfile 安装依赖，并记录已声明的门禁检查和产物。对于 vendored 框架归档包，请提供其完整源码修订版本及包含该版本的本地仓库；构建器会复现并校验其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括所有辅助生成/声明步骤），而不会以部分任务列表替代。在执行应用安装或门禁检查之前，构建结果必须与每个已提交归档包的 SHA-512 一致。本地 Git 仓库也是受支持的源码来源，无需事先推送。

当前的 SDK 包构建会从工作区 lockfile 中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本会调用 `npx`，请包含与所锁定 Node.js 发行版捆绑的 npm CLI。在验证完整发布之前，请在相同的镜像中使用相同的 `PATH` 和网络策略运行该包声明的构建。完整构建的回执会标识最终生成的产物。

使用隔离的控制器目录可以将验证阶段的注册信息和输出排除在运行中控制器的注册表之外。为该次尝试创建一个新目录，保持其守护进程处于停止状态，并对两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录（该目录可以嵌套在 monorepo 中）。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs` 声明门禁检查，切勿两者并用。若两者均未配置，清单会记录为 `not-run`；仅有产物并不能证明测试已经通过。`OMNITRON_HOME` 仅隔离控制器状态，不隔离测试数据库、应用端口或外部服务。请为项目的各项检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从其冻结锁文件安装的生产依赖图。构建复用会对生效的 pnpm override 规则、其排序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、限定父级的选择器以及依赖移除都会参与同一个构建标识的计算，而无需转换为其他包管理器的规则。更改同一路径下的归档字节内容会使复用失效；而在另一个临时路径下进行相同的检出则不会。本地覆盖归档必须保留在所选工作区内，并保持其已验证的字节内容不变。

可通过 npm 安装的源码包属于另一种输出形式。它支持的 override 形式更为有限。特别是 pnpm 的 `parent>child` 仅作用于直接子依赖，而 npm 的嵌套 override 还会影响更深层的后代依赖。Omnitron 会拒绝不支持的转换，而不会扩大其作用范围。带版本限定的本地归档同样需要经过校验的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包已验证的已安装依赖图，并不会放宽源码、锁文件、归档或运行时准入检查。请参阅原生的 [pnpm override 语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm bundle override 语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 和导出的清单中作为公开的构建溯源信息。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍然受支持。

现有的不安全或格式错误的清单会被报告为**无效清单（invalid manifest）**，并附带安全的拒绝原因，而不会被显示为未完成的构建。目录会扣留其原始元数据，包括嵌入的生产方清单。准入检查会在不改变其固定字节的情况下校验相同的标识。请恢复已验证的原始清单，或使用无凭据的远程仓库创建新的发布版本；编辑已选定的清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build（发布 → 构建）** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间标识该任务。关闭客户端后，作业仍由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位以及发布支持情况。Console 构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交将被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单 CPU 构建器上则为单个。可在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘及测试服务容量。后续项目将按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases（发布）** 视图中。全局工作区则会展示跨项目的活动作业。操作员（Operator）可以取消单个作业，查看者（Viewer）可以查看其进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称并省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断，并可供排查。如需重试，请发起新的提交。

#### 部署符合资质的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台的 `release build` 入口支持在没有可用控制器的隔离 CI 构建器上运行。配置好的共享 S3 兼容发布存储用于在构建器与控制器之间传递符合资质的发布版本。索引会在所有字节传输完成后再发布。当前的写入方按 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交 format 2 索引。同一 ID 下不同构建的并发发布方无法覆盖胜出的载荷；同一构建的并发度量结果会与当前索引合并。读取方在安装发布版本之前会校验每个载荷和清单。

在启用 format 2 写入之前，请先升级向共享存储发布或从中拉取的控制器。当前的读取方也支持 format 1。未变更的旧版索引会保持 format 1；更新其内容或执行修复时会发布经过验证的 format 2 快照。已安装的应用继续使用其本地选定版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标位置时，**Releases → Build a release（发布 → 构建发布版本）** 会提供 **Publish verified build to shared store（将已验证的构建发布到共享存储）** 选项。两个客户端提交的是同一个作业。所有门禁检查通过且所需产物构建完成后，即开始发布。最终回执中包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账。隔离构建器仍可运行前台构建，并从已配置的机器通过 `release push` 发布其经过校验的目录。

**Releases → Deploy（发布 → 部署）** 以及技术栈（stack）的发布对话框均支持目录选择或精确的发布 ID。初始检查为只读操作。**Fetch and verify（拉取并验证）** 会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地技术栈暂存已安装的归档文件。不同技术栈的操作员请求同一个缺失的发布版本时，会共享该次下载。未完成的本地目录会保留原状以便排查。显式执行 `stack start --release` 可直接从已配置的存储中拉取。自动恢复则使用已安装的选定版本。

在启动过程中，交互式 CLI 和 Console 会实时显示所选项目、技术栈和发布版本的节点及应用观测变化。在执行继续的同时，对话框可以打开该技术栈视图。传输完成或进度信息流不可用并不意味着启动已经完成。部署后，请检查启动回执和应用就绪状态。回滚操作会通过相同的准入检查和启动流程使用上一个已验证的发布版本。当迁移变更持久化数据时，请检查数据库兼容性并保留特定于技术栈的恢复点。

构建槽位与部署租约保护不同的资源。在不相交的节点上，各项目可以独立部署。在共享节点上，不可变部署最多会等待五分钟，以待已识别的写入方完成操作。可在技术栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设置为 0 时会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有租约的技术栈。在等待期间，已获取的其他节点租约会被释放。在争用解除后的首次变更前，会重新执行一次准入检查。未解决的远程命令需要人工排查。执行不可变部署时，所有目标节点都必须处于可达状态才能获取其租约。

控制平面设计文档阐述了共享主机的所有权边界及故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表。

每个声明的入口都会记录源文件路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和技术栈覆盖规则。指定 `--for <stack>` 时，它会记录该技术栈的声明；未选定技术栈时，它会合并已配置的技术栈，并拒绝存在冲突的绑定。它在不执行应用或迁移代码的情况下，校验物理文件和已提交的源码字节。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时，注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍然负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生产方的记录。旧版产物中缺失记录表示**未知（unknown）**，而空的迁移文件映射并不能证明不存在迁移程序。

### 在不运行的情况下检查归档 {#inspect-an-archive-without-running-it}

当工具链需要离线检查已编译的模块、原生二进制文件或静态资源时，请使用公开的 `@omnitron-dev/omnitron/release-archive` 入口：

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

请独立于被检查的存储，从经过审核的发布版本选择中获取 `trustedManifestSha256`。返回结果包含消费方产物、其原始生产方与目标环境、已验证的闭包，以及每个请求文件的大小和 SHA-256。默认存储位置可通过 `releasesRoot` 进行覆盖。

检查过程会复用发布加载、有界解压和完整闭包校验机制。它允许目标环境与执行检查的机器不同，且绝不会导入应用代码、启动宿主进程（owner）或记录安装状态。请求的文件必须是物理常规归档成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论成功还是失败，私有临时副本都会被清除。现有全树校验器的资源限制仍然适用。

该检查仅能证明归档相对于受信任清单的完整性，而不能证明部署权限、是否通过发布门禁、应用行为或迁移安全性。未记录已编译启动入口、闭包或目标环境的旧版归档将被拒绝。共享加载器会校验所选发布版本中的所有归档，因此如果同级产物缺失或损坏，同样会拒绝检查。

### 匹配执行目标 {#match-the-execution-target}

经校验的应用归档包含其编译后的代码、生产依赖、已安装的可选包以及已解析的对等依赖。构建时需指定目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **Releases → Built with** 会显示该目标。较早的清单会显示 *Target not recorded*。JSON 输出中还包含 Node 可执行文件摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装与远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建准入时的状态。独立更新的所有者负责提供进程监管以及精确的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是彼此独立的标识，可以不同。

两条路径均采用相同的有界归档解压与闭包验证机制。在执行前，它们会校验归档摘要和大小、编译后的启动入口、私有包依赖图、完整载荷、目标平台以及允许的 Node 选项。经校验的交付离线运行，不会安装依赖或重新绑定依赖图。若发生不匹配，操作会被拒绝并给出原因；此时应针对所需目标重新构建或修复声明的输入，而不是修改已安装的归档。

远程准入与经校验的交付使用相同的已认证原生所有者探测。它会验证已注册的监管器、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探测使用所有者实际的 Node 可执行文件来测定目标环境，独立于控制器和 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与各产物的构建方进行比对。匹配的框架提交不能替代这项证据；不同的框架提交是允许的。

接收端后端从其经过认证的运行时中提供解压器；所有者提供执行绑定。在交付、注册和启动之前，会检查所有者 ID、PID 和控制器纪元（epoch）。未知协议、耦合守护进程或已变更的授权都会导致操作被拒绝。这些检查保留了现有的角色与接收方隔离（recipient-fencing）要求；它们并非跨节点事务。较旧的所有者可以运行应用自身兼容的 SDK，而无需声明较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器和预加载项无法通过认证。启动后，所有者会验证应用入口点、运行时和已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际运行的发布版本区分开来。

### 判读回复丢失后的远程启动 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否启动了应用？控制器能否确认正在运行的是哪个发布版本？在重试启动前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 回复丢失后，控制器可以读取接收方限定作用域的诊断信息。它能够区分待定结果、超时、守护进程连接丢失以及配置变更。部分启动信息中可能包含在线应用数量。原始 CLI 输出会保留在接收节点上。

当唯一未完成的检查是首次 Docker 健康探测时，置备过程最多可等待两分钟。在安装应用之前，它会检查相同的容器标识以及完整的置备结果。

### 固定本地栈 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者的检出目录分离。其选定的发布版本标识了后续启动时使用的归档和清单。已注册项目的配置仍负责提供工作目录、环境、数据位置和基础设施。从未选定过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。使用到的符号链接及其解析后的目标均会参与检查：仅更改链接无法静默选择另一份当前字节内容相同的配置。每个使用到的链接都必须受跟踪，包括目录路径中的链接；其解析后的目标必须保留在同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部导入的代码，以及位于没有独立已验证绑定的 Git 子模块内的源码，均会被拒绝准入。

输入清单清点错误会中止准备阶段；系统不会静默缩减受检文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行比对校验。此例外情况不会使被忽略的导入代码或受使用符号链接指向的被忽略目标获得准入资格。源码回执并不对受信任配置代码能够读取的每一个外部文件或服务提供认证。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个打包入口以及完整的生产依赖图。引导应用必须自行解析兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他已编译的 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中。该操作可在栈正常服务流量期间执行。成功的准备操作可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活动中的应用仍在使用旧代码。对于独立拥有的本地栈，`declarations: "refresh-required"` 表示控制器在评估保留策略之前，需要先获取来自此特定候选版本的声明。管理员可在当前部署继续提供服务时运行 `omnitron topology refresh <project> <stack> --release <release>`，并排查任何单应用的捕获失败。随后再次检查准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以预览实际资源。需要停机的部署编排仍会报告该状态。
3. 从 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并约定应用维护窗口。若需保持数据库和其他栈容器继续运行，请先审查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，然后使用 `--review <digest>` 执行相同模式。此操作会停止应用、禁用自动恢复，并保留基础设施所有权及已选定的发布版本。在继续下一步前，请确认每一份停止回执。仅当已审查的计划中包含容器移除时才省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及特定于源码的健康检查。随后的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变更时，所有者会保持对应用的隔离。如果在切换期间所有者丢失了确认消息，请先检查栈状态，再发出显式启动命令以完成操作。发布内容若发生变更或缺失，将会阻止启动。

在测试控制器崩溃恢复之前，请检查新代次的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的证书失效。若在签发下一份证书前发生崩溃，常驻所有者将继续为其应用提供服务，而监管器则会等待协调。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，并使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入以及到达的事件需要各自独立的兼容性与恢复方案；代码回滚无法恢复这些数据。

本地固定需要 macOS 或 Linux 上已连接的独立执行所有者，以及构建时记录的 Node 可执行文件摘要。由其他控制器拥有的资源分配会从该控制器获取其发布版本。为可变工作树静态目录提供服务的本地网关无法使用此发布版本选择机制。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能进行固定。

### 更改本地栈的应用程序 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用程序时，请遵循相同的发布包准备、经审核的停止以及显式启动流程。未固定版本的开发栈同样使用与其已注册配置对应的属主契约。属主必须声明支持 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布准入界面会显示哪些保留的注册项将被淘汰。较旧版本的属主会在所选发布版本发生变更前报告所需的属主升级。

1. 保留先前的配置、发布版本及数据恢复方案。准备新的配置与发布版本，包括所有导入应用程序的完整生产者归档。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审核并完成对**整个旧栈**的停止操作。其保留的清单包含已从目标配置中移除的应用程序。当数据库及其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新的发布版本。属主会验证确切的已停止代次、销毁过时的源码监听、更新保留的定义并淘汰目标依赖图之外的注册项。随后按正常的依赖顺序准入启动。日志、产物和基础设施均会保留。
4. 验证每个应用程序的实际观测发布版本与健康状态。控制器中断后，检查实际的属主状态并显式重试所选启动操作。冷恢复会读取相同的 SQLite 选择记录。开机自启与自动恢复绝不会自行移除保留的应用程序。

若需回滚，请停止当前栈、恢复先前的配置并显式选择先前的发布版本。先前已淘汰的注册项会从那些原始密封产物中重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止此次切换；它们不会被视为成功移除。

由此，独立的开发栈可以提供 HMR，同时共享服务栈保持其密封的生产者依赖图。拆分现有的混合栈仍需对属于该旧栈的所有应用程序执行一次经审核的停止操作。这既不提供持久化的公共单应用停止或源码选择能力，也不会在不审核其所影响共享服务的情况下使整栈切换变得安全。

### 开发模式与选定发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用程序的实际观测发布标识与入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录也无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用程序后续的启动方式，并需要对整个栈执行一次经审核的停止操作。`project reread` 会保留选定的发布版本。目前尚无在工作树与发布代码之间进行持久化的单应用切换机制。切勿私下替换已安装的负载（payload）或重定义属主入口来模拟此类切换：这样做会绕过版本选择机制，并可能在恢复时丢失。

可靠的单应用切换需要在启动、重读与诊断中采用统一的持久化源码选择机制，并配合仅针对所选应用程序的属主切换流程。它必须保留其他进程的标识、能经受控制器中断，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能为了修复前端问题而将包含共享科研或生产服务的栈切换到开发模式。

### 使用来自其他项目的应用程序 {#use-an-application-from-another-project}

消费者可以从独立构建的生产者发布版本中固定单个应用程序。该生产者发布版本必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费者配置中：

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

通过常规的 `omnitron release build` 命令构建消费者。它会检查生产者准入门控、归档大小与摘要、冻结入口、包源码以及执行目标。缺少这些记录的旧归档无法导入。消费者别名仅更改应用程序在其栈中的名称，不会重新构建归档或替换生产者的 SDK。消费者会携带精确的生产者清单字节及其归档，因此即使之后从存储中移除了独立的生产者发布版本，消费者依然保持自包含。嵌套导入会保留每个生产者引用及其独立的门控结果。

在 **Releases → Artifacts** 中展开应用程序的来源，可查看其生产者仓库与提交、SDK 提交、目标平台以及清单链。CLI 文本和 JSON 输出显示相同的单应用来源信息。消费者的顶层源码字段仍描述其自身的构建。这些均为记录的构建输入；当前的启动观测信息仍位于 **Deployment state** 中。

导入的应用程序目前使用经过验证的**本地**发布包安装方式。请按照上述说明准备并选择消费者发布版本。生产者的 Node 可执行文件、ABI 和平台必须与本地执行属主匹配，且其自身的适配器和依赖项必须保留在归档内部。其默认工作目录为已安装的包目录。显式指定的 `cwd` 可以指向外部可变数据，但不得从开发检出目录重新引入运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会验证代码而不会执行生产者引导程序。前置条件和拓扑细节在通过正常应用程序生命周期获取其声明之前保持未知；未解析的导入会显式报告。替换选定的发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺少先前的来源信息或已应用的迁移发生变更都会阻止更新。

导入应用程序的远程部署会在资源置备或注册变更前被拒绝。这需要由生产者捕获的部署声明以及兼容的远程属主；本地导入不会授予这些能力。较旧的本地属主可以运行经验证的包，但可能不会报告启动回执。选定的发布版本和经检查的文件仍是有用的证据，但两者均不会被呈现为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用应用程序产物中随附的文件时，请配置 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定版本应用程序下的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费者发布版本无需运行中的栈或现有的消费者安装。

在启动栈之前，请准备并选择消费者发布版本。Omnitron 会验证已安装的负载，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待选择的应用程序、服务和目标路径。在安装产物之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用程序来源 {#read-the-executing-applications-origin}

打包后的应用程序可以使用公共入口 `@omnitron-dev/omnitron/runtime`，将其持久化输出与获准启动的字节关联起来。正常的 Omnitron 引导程序会在急切（eager）提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会为 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用程序行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的负载、SDK 绑定、Node 可执行文件及允许的选项与私有安装回执相匹配。 | 将生产者与消费者标识随新输出一同记录。 |
| `unavailable` | 开发环境或旧版安装缺少兼容的来源契约。 | 报告未知来源，或拒绝需要来源验证的操作。 |

格式错误的元数据、被更改的负载或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为 `unavailable` 上下文。经验证的引导子进程必须从同一个经过校验的安装位置加载已编译模块。工作树开发则保留其常规加载路径。

经验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物会保留原始生产者的发布版本、清单、归档、项目提交及 SDK 提交。消费者则单独记录选定的发布版本和应用程序别名。本地准备和远程回执生成使用相同的来源映射。当兼容的属主验证消费者绑定时，CLI 和 Console 会将其应用程序归组在该选定发布版本下，并在展开的证据中保留每个原始生产者信息。因此，同一个消费者发布版本中的不同生产者不会被误判为冲突的部署。缺失或格式错误的消费者证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。
远程导入仍受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动时的负载验证既不是进程属主的启动回执，也不是对运行中内存的持续验证。较旧版本的属主可以执行应用程序，但其启动标识将保持未报告状态。应用程序 SDK 无法添加属主不支持的能力。

对于独立的已编译脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以从 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，无需导入文件系统或进程 API。解析操作仅校验这六个标识字段；它既不会准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前使用此上下文提交采集会话，并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时重新标记历史数据行或其他生产者的消息。请显式保留缺失的历史证据状态。

### 打包项目特定的发布版本 {#package-a-project-specific-release}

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

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他性创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定控制器如何获取框架。

- **包仓库（Package registry）。** 在工作区导入方中声明 `@omnitron-dev/omnitron`。控制器会解析项目的仓库配置，对照锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。无需在同级目录保留 Omnitron 检出。归档包必须包含完整的 `gitHead`；缺少该证据的旧版包无法确立其框架提交。仓库凭据属于包管理器配置，而不属于发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball 归档。请通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档包进行比对，检查其锁文件的 SHA-512 摘要，并验证已安装的包文件。不强制要求任何托管平台或分支名称。使用方项目编写的清单本身无法证明包来源。
- **链接检出（Linked checkout）。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出。控制器会从其干净克隆中构建这些链接包。混合使用链接框架包与仓库框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留的清单仅表示打包已完成，并不意味着该发布已通过所有检查。CLI 和 Console 会解读相同的已记录门禁与产物结果。仅当所有已记录的检查均已通过且没有产物失败时，`release build` 才以 **0** 退出；若有检查或产物失败则以 **1** 退出；若检查缺失或未完成（包括 `--skip-gates`、超时和被终止的检查）则以 **2** 退出。失败的优先级高于未完成的检查。信号和更早阶段的构建异常则保留其常规非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志及各项单独结果以供诊断。构建检查通过并不直接授权部署：在选择发布时，目标环境、来源、运行时、角色及生命周期准入检查仍会执行。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是两个独立的问题。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库和本地仓库均采用相同的契约。官方包的仓库仅是由其元数据提供的默认值，并非平台强制要求。

在工作区 `package.json` 中，将项目默认设置保留在其现有发布门禁旁：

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

`repository` 用于选择实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交属于该分支；完整的 `refs/tags/...` 要求精确提交匹配该标签。省略该字段并不意味着默认使用 `main`。配置会从所选的项目提交中读取。来源选择遵循固定顺序：构建覆盖项、已提交的 `omnitron.framework`，最后是锁定的框架包的仓库元数据。不含仓库元数据的旧版包将使用构建器包所声明的仓库。链接开发模式默认使用其链接检出，除非显式选择了其他来源。无效的显式配置会直接失败，而不会静默改用其他来源。

在单次构建中有意指定的覆盖配置会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备当前的管理员会话并记录持久化审计意图。针对 Git、包管理器或解释器的源码脚本与环境设置可能会以控制器的操作系统用户身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。运维人员仍可使用已提交的源码设置和现有控制器环境来构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行；环境变量校验依然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验同一请求。它会返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据；该函数不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下提供了相同选项。常规构建无需填写额外字段。CLI 和 Console 会在构建进度中报告所选仓库、引用及精确提交。覆盖项会随构建请求一并记录，生成的清单也会保留已解析的仓库、精确提交及任何必需的引用。若当前没有管理员权限，或旧版控制器未报告支持该功能，Console 会禁用覆盖选项；这些控制器仍保留先前的来源选择行为。凭据必须保留在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被直接拒绝。

仓库下载使用 pnpm 自身的配置、认证机制和 HTTP 客户端。选定的干净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域仓库、TLS 和代理选项遵循与冻结安装相同的优先级。下载验证绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 匹配，其内容才能确立包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象重定向环境变量。源码验证会拒绝这些覆盖，因为它们可能改变实际被检查的仓库。发布执行器会继承环境中的变量键。任何要求移除某个键的内部仓库请求都会在启动工作进程前被拒绝；部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出提供其所选提交；克隆这些本地输入并不要求项目托管服务必须可达。当某个提交仅存在于构建机上时，可显式使用本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净的克隆、执行冻结安装与已声明的门禁，并验证归档包内容。仍需具备预先准备好的依赖项或可访问的包仓库；选择本地 Git 并不会让缺失的包凭空可用。若要进行完全离线构建，请先准备好这些依赖项和所有门禁测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即使尚未发布到远端，也可以作为有效的构建输入。网络故障或无法获取祖先历史属于 **unverified**（未验证），而不能证明某个提交未发布。仅凭缓存的远程跟踪分支无法确立发布状态。栈的 `release.requireOnRemote` 策略决定部署时是否要求确认已发布到远端。当该策略省略或为 `false` 时，远端发布并非先决条件；但发布仍必须满足其他所有要求。显式设置为 `true` 时将强制执行该检查，对导入的产出方亦然。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不表示应用当前正在何处运行。离线使用还要求所选源码、依赖项及已声明的门禁在该环境中均已就绪。

在 Console 的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 中，可以查看框架来源与包数量。在 CLI 中使用 `--json` 可检查所记录的 npm 版本和完整性摘要。在远程栈上，来自包仓库的发布需要经过验证的执行所有者和兼容的 Node 目标版本。其应用 SDK 仍保持产出方所标识的精确打包依赖图，无需与执行所有者的 SDK 提交相同。仅升级后端可能会使旧版执行所有者继续负责管理这些应用。

发布准入检查通过与安装过程相同的已注册 SSH 凭据、主机验证和私有 Netron 端点获取原生证据。它不会依据公开守护进程版本来推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则在本地主机上验证其常驻执行所有者和原生可执行文件。执行所有者或控制器授权发生变更时，该证明即告失效。不可用的执行所有者、不完整的目标环境或耦合守护进程会在任何迁移或应用重启前触发拒绝。请修复所述问题并重新执行发布检查；仅更改构建戳记无法确立兼容性。

固定 `--project-commit` 以复现构建。对于链接源码，`--omni-commit` 用于选择修订版本。对于仓库包，它会校验其归档包已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含对应栈网关环境的静态资源包。部署过程会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载构建目录的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向其他构建：原始挂载目录仍受保护，不会被保留策略清理。当新构建发布时，已打开的浏览器标签页仍可继续访问其带内容哈希的静态资源。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布。

要将工作区现有的检查脚本作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每个脚本会按顺序通过 `pnpm run` 运行。失败或被中断的脚本会使后续每个门禁标记为 `not-run`。每个工作区只能使用一种门禁定义。同时提供该列表与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请查阅门禁结果与产物列表。清单说明了构建的内容，而守护进程的审计跟踪则记录了栈实际采用的发布版本。

## 了解构建产物与运行状态 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是可部署到多个栈的已存储构建产物；构建或下载发布版本不会启动任何应用。请将这些观测维度区分开来：

| 证据 | 它证实的内容 |
| --- | --- |
| 发布清单（Release manifest） | 源码提交、构建门禁（build gates）和打包产物 |
| 当前栈清单（Current stack inventory） | 观测到的进程状态、应用数量和节点可达性 |
| 最近一次记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个栈、于何时测得的内容 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin |

在 Console 中，选择项目并打开 **Releases**。**Deployment state** 会列出其各个栈、放置位置、运行中/已配置的应用数量以及最近一次记录的部署。同样的视图也会出现在发布版本详情和栈详情中。栈和发布版本的链接将这些视图关联起来。产物列表统计的是在所选项目过滤条件下控制器上的存储数量，而不是活跃部署的数量。**High host load** 记录构建主机在检查完成时其 5 分钟平均负载高于 CPU 核心数的情况；门禁结果仍独立记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，其中只有远程栈处于运行状态。`test` 旁边的历史发布版本并不能证明这些进程在后续更新之后仍然使用该构建产物。已更新的 owner 会上报经过验证的启动凭据（launch receipt）：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 和验证时间都会随每次进程观测一起传递。只有当每个观测到的运行中应用都具备完整、一致的启动证据时，Console 才会显示 **Launch release verified**。缺失的对等节点、旧版 owner、相互冲突的清单以及混合发布版本都会明确标出。凭据用于标识在启动时获准加载的产物；它不会持续检查已加载到内存中的代码。切勿根据最近一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达节点或失败的清单请求仍保持为未知状态，而不是已停止或为空。启动凭据信任节点本身、其进程 owner 以及本地文件系统；它们并非针对已沦陷主机或具有相同操作系统用户权限的其他进程的签名远程证明。

owner 还会独立于凭据中的 `launchId` 上报应用当前的 `generation`。当 owner 提供 generation 时，共享读取器要求两者匹配。这涵盖线程工作进程、进程池以及没有单一主 PID 的纯工作进程应用；`pid: null` 并不意味着此类应用已停止。子进程替换会使当前凭据失效。对于已安装的应用，自动替换会在派生新进程之前重复执行原始可执行文件和加载器环境验证。当成员关系稳定后，owner 会再次检查已安装的发布版本，并仅确认在整个检查过程中实际观测到的、精确且存活的 supervisor 子进程和工作池进程。文件变更、准入失败、缺失工作进程或并发停止都会将原因明确保持为 **unreported**。因此，正常的工作进程回收无需重启整个应用即可重新获得已验证的凭据。部分完成的扩缩容可以确认实际成员；就绪状态和请求的 worker 数量仍然是相互独立的观测结果。

陈旧或格式错误的 generation 无法通过有效的正数 PID 来挽救。没有 generation 的旧版 owner 会保留其基于 PID 的读取方式；没有主 PID 的应用在更新后的 owner 能够观测到其启动之前，会保持为 **unreported**。仅靠更新后端无法凭空补全这一缺失的证据。对于分布式栈，每个物理副本都带有各自的 generation 和凭据；聚合行永远不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

这个只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以得出完整报告；`2` 表示证据不完整，包括当前发布版本为 unreported 或历史记录/清单不可用；`1` 表示命令执行失败。JSON 输出会将 `inventory`、`history` 和按栈区分的 `runningRelease` 分开。为了保持兼容性，较旧的 `list` 和 `show` JSON 仍保留 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标识其含义。

当启动证据缺失或安装可能已发生变更时，可在该栈的 Deployment state 行中使用 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。这是一个面向查看者提供的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取操作绑定到对进程、启动时间和入口点的最新 owner 观测结果，然后计算保留的归档文件及当前 bootstrap 的哈希值。控制器会将归档的 SHA-256 **和字节数**与每个匹配的项目清单进行比对。

结果会将保留的基础发布版本与已安装的修改区分开来。发生变更的 bootstrap 或上报了不同框架构建的结果都会标记为 **modified**。复用的产物可能匹配多个发布版本：所有候选版本都会以歧义状态保持可见。bootstrap 匹配仅仅是部分安装检查；其他文件和已加载的内存并未得到验证。磁盘观测绝不会生成启动凭据。缺失的归档、不受支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会明确呈现，而不会造成误匹配。JSON 会在不改变 `runningRelease` 的情况下添加一个独立的 `installed` 集合；存在修改、歧义或检查不完整时，退出码同样为 `2`。

检查范围受以下上限约束：每个节点一次扫描，最多 32 个应用句柄、每次安装最多 8 个归档文件、单个归档最大 512 MiB、每个节点的归档输入总计最大 2 GiB。归档子进程有 10 秒的超时限制和受限的输出大小；节点的磁盘操作有 45 秒的超时限制。一个栈最多检查 16 个节点（并发请求数为 4），并会上报因时间预算而被排除的节点。更大规模的安装或缺失源码的情况需要单独进行完整性调查。系统不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **History: test** 标签表示一次有记录的部署。**Git: publication recorded** 表示清单记录了肯定的源码发布结果。**Git: unpublished source** 表示清单记录了否定的结果，包括明确为本地来源的情况。**Git: unverified** 表示构建器无法确定源码是否已发布。这些标签描述的是源码证据，而不是在 localhost 上执行、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 当前的分支和标签。仅凭缓存的远程引用无法证实源码已发布。较旧的清单仍保留其构建器当时所做的较弱的远程跟踪观测结果；升级 Console 不会强化或重写这些凭据。如需获得新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而避免升级静默导致已固定的发布版本失效或引发回滚。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的 project/stack，并选择最新的一条记录。冲突的记录或无效的时间戳会明确保持为不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈和审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 来安装或升级受管的 pnpm 钩子。在开发配置文件中，相对路径的 `file:` 和 `link:` 覆盖项（包括传递依赖）会从使用方工作区解析。对于已发布的包，请使用 `omnitron sdk registry`；对于已提交的归档包，请使用 `omnitron sdk vendored`。

本地捆绑包包含工作区包以及本地 `file:` 归档覆盖项。它会向 pnpm 查询生效的覆盖配置，验证每个归档的包名，并将其版本和 SHA-256 记录在 `BUNDLE.json` 中。目标端会安装完全相同的字节内容。如果归档缺失或位于其源工作区之外，构建将直接失败，而不会静默回退选用已发布的包。在捆绑包完成之前还会再次校验该副本；如果在打包期间修改归档，构建也会失败。归档内容、解析配置以及锁文件同样会参与应用构建缓存，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖项。镜像源版本覆盖项也会一并保留。特定于平台的二进制文件会在目标端安装；绝不会将 macOS 的 `node_modules` 目录树复制到 Linux。将依赖发布到 npm 后，请更新其版本和锁文件、移除其本地归档覆盖项，并在部署前验证一次全新安装。

### 从镜像源验证依赖 {#promoting-a-dependency-from-npm}

对于协同发布的 Xec 或 Kysera 版本，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签以及可下载的压缩包可能会在不同时间变得可见。请使用全新的缓存按包名和精确版本下载，以验证与实际安装相同的索引。如果在 npm 接受上传后该读取返回 `ETARGET`，请保留原始凭据，并在镜像源索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 与镜像源完整性校验值以及准备凭据同时进行比对。当整批依赖全部匹配后，一并更新清单文件和锁文件。将任何最小发布时长例外的作用域严格限制在经过验证的精确包版本上。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录各运行一次构建。比对运行时、应用归档和静态资源，然后针对目标运行时测试所得归档的准入。线上发布注册信息仍将继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **Deployments**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为其跨节点的置备与交付分配一个操作 ID。展开 **Transfer details** 即可复制该 ID、时间戳或所选的发布版本。共享同一主机和应用名称的两个栈会拥有相互独立的观测记录。控制器内存中会保留每个栈、节点和应用最近一次的报告。早期版本的控制器可能会提供不包含工作区标识的报告，Console 会将其收起在一个显式控件之后。请使用 **Audit** 查看已记录的启动操作，使用 **Releases** 查看进程所加载产物的证据。

## 验证关联的源码检出目录 {#validate-linked-source-checkouts}

开发中的应用可以共享同级目录的 Omnitron 源码检出。发布构建器会使用固定提交的干净克隆来复现该相对目录布局。应用工具链可以通过仅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 入口点来执行相同的验证：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖无需同级源码检出布局。切勿用允许的链接数量来替代此项验证：新增一个框架模块并不会改变布局本身是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

验证证明记录了探针在指定栈上对某次发布测得的结果。仅构建成功并不足以证明已部署的应用能够正常工作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会将该发布自带的探针暂存到栈所在节点上，并在其部署租约下运行这些探针。项目方负责提供具体的探针实现。守护进程会记录探针结果以及探针来源的溯源信息。

如果要提交已经收集好的结果，则使用：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请仅选择一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查验证证明的时效性。记录在案的探针失败结果仍会保持为失败状态；存储该结果并不会将其变为通过门禁的状态。

## 在机器之间迁移发布 {#move-a-release-between-machines}

在守护进程配置中配置 `releaseStore`，并将其凭据保存在保险库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在使接收到的发布在本地可用之前先对其进行校验。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式的修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以服务于不同机器上的构建器。当构建器能够直接访问其 HTTPS 端点时，请使用该端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点。在其他构建器上，则应在守护进程配置中添加一条通往同一存储桶的 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建作业以及控制台均使用同一套配置。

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

该 SSH 服务账号仅需具备指向所声明数字回环地址和端口的本地转发权限，请将其密钥限制为仅允许访问该目标。保持禁用 Shell 会话、代理转发、PTY 以及远程转发。加密的私钥可以在 `ssh.passphrase` 中指定一个保险库条目名称。在启用该路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方的权限作用域限制在其自身项目的对象范围内，并仅向读取方授予拉取已验证发布所需的权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 以查看已配置的目标位置。此检查仅读取配置。要确认实际传输是否成功，请发布一个已校验的发布，在另一台主机上将其拉取，并比对索引的 SHA-256 摘要。关闭的 SSH 路由会中止传输。重复执行该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2 索引之前，请先升级所有参与方客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并为其使用方签发只读凭据。仅向写入方授予其项目对象的条件 PUT 和 GET 权限，将管理身份保留在存储主机上。在分配工作配置文件之前，先使用合成发布验证访问控制：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上拉取之后以及传输中断之后，比对实际的索引摘要与归档字节内容。

仅用于转发的 OpenSSH 账号可以使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发单独的密钥，并使该账号能够读取已授权的公钥。确认生效的 `sshd -T -C` 策略，并分别测试一个允许访问的目标和一个被拒绝的目标。将 SSH 凭据与 S3 凭据各自保存在对应节点的保险库中。

请同时检查 S3 服务器的安全支持状态及其与条件写入的兼容性。在厂商公告中记录的条件下，2025 年 9 月归档的 MinIO Community 镜像会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不能验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复的制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

如果不带 `--yes`，prune 会报告它将移除哪些内容。执行清理时会保护最新部署记录所指定的发布。如果无法获取该历史记录，或已记录的发布没有身份标识，常规的执行清理将会拒绝执行。此项保护并不证明当前进程的身份；请显式保留用于恢复的制品，并在删除前排查带外部署的情况。

保留制品只是恢复工作的一部分。旧版应用还必须仍然与当前数据库模式兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 负责提供节点传输、部署协调和容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来自注册的项目名称，将其转为大写并将标点符号替换为下划线。变量值使用该栈实际的容器前缀。因此，即使名为 `sample` 的项目其容器使用了自定义前缀，它也会收到 `SAMPLE_PG_CONTAINER`。

这项约定使私有应用能够作为集成测试床，而无需将其身份纳入框架本身。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请不要将其打入浏览器构建包中，并让守护进程将其传输凭据保存在保险库中。常规的 CLI 和控制台流水线仍然是运行和跟踪部署的接口。

### 验证部署回执 {#deployment-target}

流水线在暂存构建后可能会显示成功完成。要判断它是否也激活了预期的应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、操作员提交、修订版本和制品摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和流水线 ID、预期的定义修订版本、目标以及可选的审核摘要。参数化运行不符合条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行和该单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 以及匹配的 `deployment`。 |

对限定作用域的发现结果中的前两项使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关行。已保存的路由不授予任何权限。要了解当前进程状态，请参阅[正在运行的发布](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目和运行时提交 |
| `omnitron release list` | 列出控制器制品和已记录的部署历史 |
| `omnitron release status <project>` | 观察栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁和制品 |
| `omnitron release attest <id>` | 为栈记录探针结果 |
| `omnitron release push <id>` | 上传到已配置的制品存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布 |
| `omnitron release prune` | 预览或执行保留清理 |

在任意命令上使用 `--help` 可查看其完整选项集。

## 在不破坏运行中发布版本的情况下准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个由包版本和构件摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输失败、归档校验失败或目标检查失败均会保留现有应用文件不动。经过检查的发布版本绝不会在到达时安装依赖包。显式的旧版开发包路径拥有单独的安装和引擎检查；它不能作为被拒绝的受检发布版本的回退选项。

安装回执会记录未变更的应用 SDK 与负载、生产方与消费方身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全一致，复用其他所有者的回执也会被拒绝。准备阶段不会对应用模块求值。已安装的条目必须先通过其回执检查，才能进行引导自省或脚本执行；缺失或被修改的回执无法将其静默转换为开发应用。

对于每个节点，所有选定的构件都必须先成功安装并完成迁移，然后才能发布新的启动定义。如果某一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更和经过验证的数据库备份。

发布过程会保留选定部署之外的应用定义，更新显式主机升级契约的发布路径同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布/注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明运行中的进程已回滚；请检查应用健康状态以及部署结果。

### 超前于运行中检出版本进行构建 {#published-source}

假设一个干净的已注册检出需要停留在修订版本 A，而其已发布分支已准备好推进到修订版本 B。针对单次 `xec update stack-auto` 操作，请在独立的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它恰好接受三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须保持一致。 |
| `commit` | B 的完整 SHA，即继承自 A 的另一个提交。本地远程跟踪引用与远程仓库通告的分支必须均指向 B。 |
| `remoteSha256` | 经过批准的拉取（fetch）URL 的小写 SHA-256 哈希，不带末尾换行符。该远程仓库必须仅有一个 fetch URL 和一个与之相同的 push URL。 |

签发方会根据经过验证的跟踪引用构建一个干净的快照，同时保持已注册检出及其依赖项原地不动。在分发之前，如果任一修订版本或远程仓库发生变化，更新将被阻止。请在评审、准备、激活以及回复丢失后的对账阶段保持使用同一份策略。后续的分支变更无法告诉你已分发的操作是否已经执行。在做出下一步决定前，请先检查其回执。

此模式与 `--watch` 互斥。省略 `publishedSource` 即可跟踪本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 在旧站点仍承载流量时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已完成构建且带有已评审应用策略的控制器检出中，于准备阶段停止，以便在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点保持在线的同时验证候选目录树。已有的准备结果会保留其原始输入。在激活阶段，`preserve` 过渡会检查运行中的基础设施以及已评审的源目录树和目标目录树。回切操作也会检查选定的代次（generation）。

如果发布版本更改了一个现有的 OpenResty 模块，通信双方都必须支持 `--stage-gateway-lua`。在首次准备时将其与 `--stage-direct-gateway` 一同传入。在已挂载的目录树中，只允许更改一个权限为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须继续以只读方式挂载在同一个网关容器中。

在保留的停止点期间，接收方会验证已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载（reload）。它必须观测到同一 master 进程下稳定的替换 worker 进程。如果回复丢失或 worker 状态发生漂移，请保留两个构建产物、停止点记录以及接收方日志（journal）。在执行其他操作之前先完成该次操作的对账。切勿重复重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收方日志，同时不修改在线选择器或运行中的应用。控制器和接收端 CLI 均可对单次仅限静态内容的重试进行评审：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在评审和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。评审会验证原始请求、接收方上的两个已安装应用目录树、在线选择器以及拒绝证据（协议 1 检查与归档大小和 SHA-256 匹配的唯一未动过的被拒上传；协议 2 验证类型化的拒绝封签）。重试仅暂存静态目录树，不会重新安装应用、切换选择器或重载网关。

对于保留容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和实时挂载的文件来评审并证明单个本地 `lua/*.lua` 变更。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者及固定的源清单。回执会报告新增和复用的文件。这可以在切换期间让浏览器继续访问旧的带哈希分块文件。

部署协议使用以已注册服务账户运行的隐藏接收方命令，并在发布前使用私有 `0600` 归档文件描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）及描述符身份检查：
`omnitron fleet verify-published` 验证两个已安装的应用目录树与所有者证据，`omnitron fleet probe-static` 检查服务账户与私有锁目录，`omnitron fleet receive-static` 通过标准输入流式传输并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 则负责处理已批准的发布。请运行经过评审的部署工作流，而不要手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控守护进程升级之前，Omnitron 会将当前正在提供服务的清单与新启动的守护进程从磁盘加载的配置进行比对。如果缺少应用或存在过时的发布路径，预检会在停止守护进程之前失败。分叉（fork）守护进程实际使用的 Node 可执行文件会被捕获并在受控重启时复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须通过。

没有运行时的全新节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。在升级运行着其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器（supervisor）配置。
