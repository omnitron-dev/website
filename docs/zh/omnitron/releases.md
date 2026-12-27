---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于固定的项目与运行时提交进行构建，验证产物，在栈上完成鉴证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将产物的构建与部署分离。每次发布都会记录用于构建其应用的**项目提交**与 **Omnitron 提交**。构建在干净的克隆中执行，并保存其门禁检查结果、产物及清单。

## 本地 SDK 开发与包仓库部署 {#local-sdk-development-and-registry-deployments}

为你的工作区[配置包仓库](../getting-started/package-registry.md#project)。为构建运行器提供独立的只读凭证。在创建发布之前，验证所固定的版本均可用。

在 pnpm catalog 中提交精确的平台版本以及由此生成的包仓库锁文件。若有本地框架检出目录，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm 钩子。请提交该钩子及其更新后的锁文件。在切换已安装的依赖之前，先停止工作树中的应用。在使用方工作区中运行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并验证它们在各个工作区导入方中的物理路径解析。`.omnitron/dev-sdk` 下的私有配置档案会为常规安装、测试命令和 IDE 提供本地覆盖配置与 pnpm 锁文件信息。编辑平台代码期间请保持该命令运行。它会监听源码变更，等待构建成功，然后刷新所指定的本地栈中已启用监听策略的受影响在线应用。Vite 前端可以通过其常规 HMR 路径提供所选包构建后的模块。省略 `--stack` 可自行控制应用重载；使用 `--no-watch` 可单独安装该配置档案。可通过 `omnitron sdk dev --stack dev` 恢复监听。已保存的选择会持久化，但监听器是一个前台进程：当该命令退出时，监听器随之停止。

更改选择时，系统会先将当前的依赖安装和构建输出保留到 `OMNITRON_DEV_CACHE` 中。此恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或再次解析依赖，即可精确还原先前的 SDK 字节内容。请将缓存放在有足够空间容纳所报告保留字节数的开发卷上。当选择已处于激活状态时，显式执行单次重建或经审查的启动同样会保留恢复副本。命中 Turbo 缓存时仍可能替换输出目录中的文件。

从 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段的名称，并同时给出已完成阶段的耗时和总耗时。清点阶段会统计所选文件；保留阶段会复制这些文件并校验副本；验证阶段会重新核对原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成的输出文件。

文件读取、输入校验及相互独立的复制操作均以有界并发执行。恢复证明会按确定性顺序记录文件内容、权限模式与符号链接。如果复制失败，系统会等待所有活跃写入器完成后再移除私有暂存目录。恢复操作会拒绝外部修改或无法确认归属的中断写入。在执行恢复前请停止源码使用方；超时并不意味着旧写入器已经停止。

对于主动停止的工作树栈，请先确认其上次停止时保留了基础设施。基于该已停止状态获取一份新的启动审查，然后将其摘要传递给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该停止状态发起一次启动请求。首批确认的应用代次将确立 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR（`watch: false`）的应用会被单独报告。添加 `--no-watch` 可仅执行一次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源以及已验证的导入数量。添加 `--stack dev` 可将现有回执与宿主当前的代次进行核对。停止使用开发版 SDK 的应用后，请选择与项目锁文件中分发方式相匹配的命令。

| 项目分发方式 | 退出开发模式 | 验证内容 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装的版本与 SHA-512 校验和均与冻结的包仓库锁文件一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档包的 Git blob 对象、锁文件哈希、已安装的包文件以及传递性框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，以强制要求发布构建使用对应的输入源。对于随库分发的（vendored）发布，请通过 `--omni-commit` 提供完整的框架修订号，并提供用于复现的源码仓库。构建器会在安装项目之前校验归档包。如果分发方式切换被中断，请使用 `omnitron sdk recover`。

## 重新构建产物 {#rebuilding-an-artifact}

定向构建会解析与守护进程相同的栈名称。它会从干净检出目录的已注册路径读取 `omnitron.stacks.json`，然后应用 ecosystem 文件中的声明；若名称冲突，则以 ecosystem 文件中的声明为准。产物选择、数据库迁移程序以及网关静态资源均使用该解析后的映射表。无效的栈配置文件会中止构建。

注册包含 ecosystem 配置的目录。构建器会在选定的提交处克隆整个仓库，并从其已注册路径读取该配置。从该位置开始，构建器会向上查找到仓库根目录为止最近的已提交 `pnpm-lock.yaml`。该锁文件所在目录负责依赖安装、工作区构建与门禁检查。嵌套配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

请将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图中解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，则该检查会在写入归档包之前失败。

使用干净的项目提交和框架提交，搭配已提交的锁文件及其固定的包管理器进行构建。干净框架包中的构建时间戳为对应的提交时间；发布记录则会记录构建实际运行的时间。不含 Git 元数据的源码导出包可通过 `SOURCE_DATE_EPOCH`（以整数 Unix 秒为单位）提供构建时间戳。CI 会比对两次独立编译并打包的归档包的 SHA-256，并验证修改文件内容或可执行权限会导致哈希值变化。

相同的归档包哈希只能证明交付的字节一致。它们本身既不能标识正在运行的进程，也不能证明为 macOS 构建的原生依赖可以在 Linux 上运行。检查栈时，请结合启动回执和目标环境的运行时进行验证。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、产物检查以及清理操作均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容将存放在 `$OMNITRON_HOME/releases`（默认为 `~/.omnitron/releases`）中。请在控制器和 CLI 的环境中同时设置此变量，以将源码检出、已安装的构建依赖、日志和产物放置到专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须是已存在的绝对路径。若磁盘不可用，操作将直接失败；Omnitron 不会创建替代挂载路径或回退到系统磁盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会继承该私有目录；正常完成、失败或取消时都会将其移除。构建进程异常终止可能会留下临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出目录，但不会保留临时文件。

存储路径的选择属于宿主机级配置，单次构建的环境变量覆盖无法更改这些路径。更改目录不会迁移现有的发布目录：请妥善保留其产物与注册信息，并在与正在进行的构建和部署协调后再执行迁移。运行中的控制器必须通过常规的、经审查的激活流程来接收相同的设置。

### 验证独立工作副本 {#qualify-a-separate-working-copy}

在每个检出目录中，使用项目固定的 Node 目标版本和 pnpm 版本安装依赖。保持 `verifyDepsBeforeRun: error` 不变。将整个 `node_modules` 符号链接到另一个检出目录，同样会复用那个检出目录的工作区状态和链接关系；仅凭锁文件一致并不足以使其成为当前检出目录的独立安装。相反，请共享包管理器的[内容寻址存储](https://pnpm.io/symlinked-node-modules-structure)。在全新的检出目录中，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需包时，安装时可使用 `--offline`。缺少任何包都意味着前置条件不满足。请保持锁文件、归档包完整性校验和允许的构建脚本完好无损。直接运行底层的测试二进制文件有助于诊断故障，但不能证明常规包管理器入口已通过检查。原生依赖必须与所选的 Node、操作系统和架构相匹配。

工作副本检查覆盖的是该次运行期间存在的文件。要创建发布，请先提交目标源码并使用现有的构建器。它会创建全新的克隆，基于冻结的锁文件进行安装，并记录所声明的门禁检查与产物。对于随库分发的框架归档包，请提供其完整的源码修订号以及包含该修订号的本地仓库；构建器会复现并验证其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架所声明的 `pnpm run build`（包括所有辅助生成与声明文件生成步骤），而不会用部分任务列表来替代。在应用安装或门禁检查运行之前，结果必须与每一个已提交归档包的 SHA-512 一致。本地 Git 仓库是受支持的来源，无需先执行推送。

当前 SDK 包的构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本调用了 `npx`，请一并提供随固定 Node.js 发行版附带的 npm CLI。在对完整发布进行准入验证之前，请先在相同的镜像、相同的 `PATH` 和网络策略下运行该包声明的构建。完整构建的回执将标识最终生成的产物。

使用隔离的控制器目录可以将准入验证的注册信息与输出排除在运行中控制器的注册表之外。为本次尝试创建一个全新的目录，保持其守护进程处于停止状态，并在两条命令中使用同一目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录（它可以嵌套在 monorepo 中）。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs` 声明门禁检查，切勿同时使用两者。如果两者皆未配置，清单会记录为 `not-run`；产物本身并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不会隔离测试数据库、应用端口或外部服务。请为项目检查单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过检查的发布版本会保留从其冻结 lockfile 安装的生产依赖图。构建复用会对生效的 pnpm 覆盖规则、其顺序以及本地覆盖归档内容进行哈希计算。因此，带版本限定的文件、别名、限定父级的选择器和依赖移除都会参与到同一构建标识中，而不会被转换为其他包管理器的规则。更改同一路径下归档文件的字节内容会使复用失效；而在另一个临时路径下进行相同签出则不会。本地覆盖归档必须保留在所选工作区内，并保持其已验证的字节内容。

可通过 npm 安装的源码包是另一种输出形式。它支持的覆盖形式更为有限。特别是 pnpm 的 `parent>child` 仅针对直接子级，而 npm 的嵌套覆盖还会影响更深层的后代依赖。Omnitron 会拒绝不受支持的转换，而不会扩大其影响范围。带版本限定的本地归档同样要求使用经过检查的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包经过验证的已安装依赖图，但不会放宽源码、lockfile、归档或运行时准入检查。请参阅原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会作为公开的构建溯源信息出现在 CLI、Console 和导出的清单中。请使用 Git 凭据助手或 SSH 代理进行身份验证。发布构建会在克隆或记录地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或片段的远程 URL。常规的 SSH 用户名和本地仓库路径仍受支持。

已存在的不安全或格式错误的清单会被报告为 **无效清单（invalid manifest）**，并附带安全的拒绝原因；它不会被显示为未完成的构建。目录会扣留其原始元数据，包括内嵌的生成者清单。准入检查会验证相同的标识，而不会更改其固定的字节内容。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新发布版本；编辑已选清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可跨客户端标识该任务。关闭客户端后，作业仍会继续由控制器监管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可以查看已安装的工具、构建槽位和发布支持情况。Console 的构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝并返回现有的作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。可在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘和测试服务容量。后续项目会按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都拥有独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会显示跨项目的活跃作业。操作员可以取消单个作业，查看者可以检查其进度。环境变量覆盖需要管理员权限。作业历史会保留环境变量名称，但省略其值。控制器重启后，最终清单会恢复构建结果。未完成的作业会被标记为已中断并可供检查。请通过重新提交来重试该作业。

#### 部署合格的发布版本 {#deploy-a-qualified-release}

请在与执行目标匹配的机器上进行构建，包括 Node 可执行文件、ABI 和 libc。前台的 `release build` 入口支持没有运行中控制器的隔离 CI 构建器。配置好的共享 S3 兼容发布存储用于在构建器与控制器之间传递合格的发布版本。索引会在所有字节传输完成后发布。当前的写入方按 SHA-256 寻址每个负载，并使用条件 S3 PUT 提交 format 2 索引。同一 ID 下携带不同构建的并发发布方无法覆盖胜出的负载；针对同一构建的并发度量结果则会与当前索引合并。读取方在安装发布版本之前会验证每个负载和清单。

在启用 format 2 写入之前，请先升级从共享存储发布或拉取的控制器。当前的读取方也支持 format 1。未更改的旧版索引会保持为 format 1；更新其内容或执行修复操作后会发布经过验证的 format 2 快照。已安装的应用会继续使用其本地选择。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store**（将已验证的构建发布到共享存储）选项。两个客户端提交的都是相同的作业。发布会在所有门禁检查通过且所请求的产物构建完成后开始。最终回执包含索引的 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行对账。隔离的构建器仍然可以运行前台构建，并从已配置的机器使用 `release push` 发布其经过检查的目录。

**Releases → Deploy** 以及栈的发布对话框支持选择目录项或指定精确的发布 ID。初始检查为只读操作。**Fetch and verify**（拉取并验证）会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档。不同栈上的操作员如果请求同一个缺失的发布版本，会共享同一次下载。未完成的本地目录会保留原状以便排查。显式执行 `stack start --release` 可直接从已配置的存储中拉取。自动恢复则会使用已安装的选择。

在启动过程中，交互式 CLI 和 Console 会显示所选项目、栈和发布版本的动态节点与应用观测状态。在执行继续期间，对话框可以直接打开栈视图。传输完成或进度信息源不可用并不代表启动已经完成。部署完成后，请检查启动回执和应用就绪状态。回滚会通过相同的准入检查和启动操作使用上一个已验证的发布版本。当迁移会修改持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位和部署租约保护不同的资源。在互不重叠的节点上，各项目可以独立部署。不可变部署在共享节点上最多会等待五分钟，以待已识别的写入方完成操作。可以在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800 之间的值；设为 0 时会立即报告资源争用。`stack progress` 和 Console 部署视图会显示被占用的节点及持有租约的栈。在等待期间，其他已获取的节点会被释放。在发生争用后的首次变更之前，会重新执行一次准入检查。未解决的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须处于可达状态。

控制平面设计文档详细说明了共享主机上的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源 {#inspect-migration-provenance}

应用产物会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，包括文件名中不包含 `migrations` 的注册表模块。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和栈覆盖配置。使用 `--for <stack>` 时，它会记录该栈的声明；未指定栈时，它会合并已配置的栈并拒绝存在冲突的绑定。该过程仅验证物理文件和已提交的源码字节，不会求值执行应用或迁移代码。

程序溯源并不能证明数据库中实际运行过哪些迁移，也不会清点每一个被导入的源文件。添加迁移时注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用会保留生成者的记录。较旧产物中缺少记录表示 **未知（unknown）**，而空的迁移文件映射并不证明不存在迁移程序。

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

请从已审核的发布选择中独立于待检查存储获取 `trustedManifestSha256`。返回结果包含消费方产物、其原始生成者与目标环境、已验证的闭包，以及每个请求文件的大小和 SHA-256。可以通过 `releasesRoot` 覆盖默认存储路径。

检查过程复用了发布加载、有界提取以及完整的闭包验证机制。它接受与当前检查机器不同的目标环境，并且绝不会导入应用代码、启动所有者进程或记录安装信息。请求的文件必须是物理普通成员。哈希计算采用流式处理；启用 `includeContents` 时，单文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论检查成功还是失败，私有临时副本都会被清理。现有全树验证器的资源限制依然适用。

该检查仅证明归档相对于受信任清单的完整性，并不代表拥有部署权限、已通过发布门禁、应用行为正确或迁移安全。缺少已记录的编译启动入口、闭包或目标信息的旧版归档会被拒绝。共享加载器会验证所选发布版本中的所有归档，因此如果同级产物缺失或损坏，同样会拒绝检查。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包包含已编译代码、生产依赖、已安装的可选包以及已解析的对等依赖（peer dependencies）。构建时必须使用目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 与 **Releases → Built with** 会显示该目标环境。较早的清单会显示 *Target not recorded*（未记录目标）。JSON 输出中还包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 和引导适配器。本地与远程安装均保留完全相同的已归档依赖图：包字节内容、对等依赖、可选依赖和模块标识都保持构建准入时的原样。独立更新的所有者（owner）提供进程监管以及精确匹配的 Node 可执行文件，但不会替换应用自身的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交属于彼此独立的标识，二者可以不同。

两条路径使用相同的有界归档解压与闭包校验机制。在执行前，它们会校验归档摘要与大小、已编译的启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。受检分发在离线状态下运行，不会安装新依赖，也不会重新绑定依赖图。一旦出现不匹配，操作会被拒绝并说明原因；此时应针对所需目标重新构建或修复声明的输入，而不是修改已安装的归档包。

远程准入与受检分发使用相同的已认证原生所有者探测（probe）。它会校验已注册的监管器、存活进程、密封运行时以及私有 Netron 常驻执行协议 1。该探测使用所有者实际运行的 Node 可执行文件来测定目标环境，不依赖于控制器或 SSH 登录 shell。准入检查会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与每个产物的构建环境进行比对。仅仅框架提交一致不能替代这项依据；不同的框架提交是允许的。

接收端后端从其经过证明的运行时中提供解压器；所有者提供执行绑定。在分发、注册和启动之前，系统都会检查所有者 ID、PID 和控制器纪元（epoch）。遇到未知协议、耦合的守护进程或已变更的授权时，操作会被拒绝。这些检查保留了现有的角色与接收方隔离（fencing）要求；它们并不是跨节点的分布式事务。较旧版本的所有者可以运行其应用自带的兼容 SDK，而无需声明支持较新的启动回执（launch-receipt）能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值一致。额外的模块路径、加载器和预加载项无法通过证明。启动之后，所有者会校验应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将分发历史与进程当前实际运行的发布版本区分开来。

### 在响应丢失后研判远程启动状态 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前运行的是哪个发布版本？在重新执行启动之前，请先检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方作用域内的诊断信息。它能够区分结果待定、超时、守护进程连接丢失以及配置已变更等状态。部分启动可能包含当前在线的应用数量。原始 CLI 输出保留在接收节点上。

当仅剩首次 Docker 健康探测尚未完成时，环境置备（provisioning）最多可等待两分钟。在安装应用之前，它会校验相同的容器标识以及完整的置备结果。

### 固定本地栈版本 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者的检出目录保持分离。所选定的发布版本标识了后续启动使用的归档包和清单。已注册项目的配置仍负责提供其工作目录、环境变量、数据位置以及基础设施。从未选定过发布版本的栈将继续从其工作树（working tree）启动。

准入检查会将配置的源码输入与发布提交进行比对。相对导入可以引用同一仓库内任意位置的同级配置或共享文件；这些文件及随附的配置目录都会参与校验。被使用的符号链接及其解析后的目标路径会同时参与校验：仅修改链接本身无法静默切换到另一个当前字节内容相同的配置。每一个被使用的链接（包括目录路径中的链接）都必须处于版本跟踪之中；其解析目标必须位于同一仓库内，且不能是被忽略的源码输入。相同规则同样适用于随附配置文件所使用的链接。未被跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部的导入代码，以及位于没有独立已校验绑定的 Git 子模块内的源码，都会导致准入被拒绝。

输入清单收集出错会立即中止准备阶段，而不会静默缩减待校验的文件集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会与发布提交进行比对校验。但这一例外并不使被忽略的导入代码或被使用符号链接的被忽略目标获得准入资格。源码回执不会为受信任配置代码所能读取的所有外部文件或服务提供证明。

1. 针对本地执行目标构建项目发布版本。每个应用都需要一个已打包的入口和完整的生产依赖图。引导应用（bootstrap apps）必须自行解析其兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导入口为 `dist/bootstrap.js`。可通过设置应用的 `releaseEntry` 来选择其包内其他的已编译 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档包并将其暂存到私有目录中。该操作可在栈正常提供流量服务期间执行。成功的准备结果可能会返回 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已准备就绪，但活跃应用仍在使用旧代码。对于独立所有的本地栈，`declarations: "refresh-required"` 表示控制器需要先从该特定候选版本获取声明信息，才能审查基础设施保留情况。管理员可在当前部署继续服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请检查是否存在单个应用的捕获失败。再次核查准入状态，并在安排停机前运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以审查实际资源。需要停机的部署位置仍会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并协商确定应用维护窗口。如需保持数据库及其他栈容器继续运行，请先检查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 的输出，随后使用 `--review <digest>` 以相同模式执行。此操作会停止应用、禁用自动恢复，并保留基础设施所有权及已选定的发布版本。在继续下一步之前，请确认每一份停止回执。仅当经审查的计划包含移除容器时，才省略 `--keep-infrastructure`。请保留先前的发布版本或工作树，以便在需要时进行恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及针对具体源码的健康检查。随后的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将所选 ID 及清单 SHA-256 存储在 SQLite 中。当应用定义发生变化时，所有者会保持应用处于隔离状态。如果所有者在切换过程中丢失了确认消息，请先检查栈状态，然后再显式发起启动以完成操作。发布内容发生变更或缺失都会阻止启动。

在测试控制器崩溃恢复之前，请检查新世代（generation）的 `execution.recovery.status` 是否为 `ready`。停止或启动应用会使先前的证书失效。若在下一张证书签发前发生崩溃，常驻所有者将继续为其应用提供服务，而监管器则会等待状态对账（reconciliation）。参见[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用均已停止，然后使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启行为。数据库迁移、外部写入以及停机期间到达的事件需要各自的兼容性与恢复方案，代码回滚不会恢复这些数据。

本地版本固定要求在 macOS 或 Linux 上连接了独立的执行所有者，且构建时记录了 Node 可执行文件摘要。由另一个控制器所有的分配项会从该控制器获取其发布版本。为可变工作树静态目录提供服务的本地网关无法使用这种发布选择机制。依赖于归档包之外的脚本或符号链接的应用，必须先将该依赖打包后才能进行版本固定。

### 更改本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布版本准备、经审核的停止以及显式启动流程。未固定版本的开发栈会对其已注册配置使用相同的持有者契约。持有者必须通告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 和 Console 的发布版本准入页面会显示哪些保留的注册将被退役。旧版持有者会在所选发布版本变更前报告所需的持有者升级。

1. 保留先前的配置、发布版本和数据恢复计划。准备新的配置和发布版本，包括任何导入应用的完整生产者归档文件。仅凭共享 Worker 的脚本哈希并不能固定其导入的 SDK。
2. 审核并完成对**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当数据库和其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。持有者会验证确切的已停止代次、清理过时的源码监听、更新保留的定义，并退役目标依赖图之外的注册。随后，它会准入正常的按依赖顺序进行的启动过程。日志、产物和基础设施都会保留。
4. 验证每个应用观测到的发布版本与健康状况。在控制器发生中断后，检查实际的持有者状态并显式重试所选启动操作。冷恢复会读取相同的 SQLite 选择记录。开机引导和自动恢复永远不会自行移除保留的应用。

若需回滚，请停止当前栈、恢复先前配置并显式选择先前的发布版本。先前退役的注册会从那些原始的封存产物重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换；这不会被视为成功移除。

此后，独立的开发栈可以提供 HMR，而共享服务栈则保留其封存的生产者依赖图。拆分现有的混合栈仍需要对属于该旧栈的所有应用执行一次经审核的停止操作。这并不提供持久化的公共按应用停止或源码选择功能，也不会在未审核所影响共享服务的情况下使整栈切换变得安全。

### 开发模式与已选发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行已选发布版本。本地主机、用作 `cwd` 的项目检出目录以及 `watch: true` 并不意味着正在运行的代码就来自该检出目录。请检查每个应用观测到的发布版本标识和入口点。已打包的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择适用于**整个栈**。`stack start --working-tree` 会更改该栈中所有应用后续的启动方式，并需要对整个栈执行经审核的停止操作。`project reread` 会保留已选的发布版本。目前尚无在工作树代码与发布版本代码之间按应用进行持久化切换的机制。切勿私自替换已安装的载荷或重新定义持有者入口来模拟此类切换：这会绕过版本选择机制，且在恢复时可能会丢失。

可靠的按应用转换需要在启动、重读和诊断中使用相同的持久化源码选择，并配合作用域限定在所选应用上的持有者转换。它必须保留其他进程标识、在控制器中断后依然有效，并保留先前的源码以便回滚。在该契约实现并通过验证之前，绝不能将包含共享科研服务或生产服务的栈切换为开发模式，以此作为前端修复手段。

### 使用来自其他项目的应用 {#use-an-application-from-another-project}

消费者可以固定引用独立构建的生产者发布版本中的某一个应用。该生产者发布版本必须已存在于控制器发布版本存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 会在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费者配置中：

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

通过常规的 `omnitron release build` 命令构建消费者。该命令会检查生产者门禁、归档文件大小与摘要、冻结入口、包来源和执行目标。缺少这些记录的旧归档文件无法导入。消费者别名仅更改应用在其栈中的名称；它不会重新构建归档文件或替换生产者的 SDK。消费者携带精确的生产者清单字节及其归档文件，因此即使独立的生产者发布版本日后从存储中移除，消费者仍保持自包含。嵌套导入会保留每个生产者引用及其独立的门禁结果。

在 **Releases → Artifacts** 中展开应用的来源，即可查看其生产者仓库与提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出会显示相同的按应用划分的来源信息。消费者的顶层来源字段仍描述其自身的构建。这些都是已记录的构建输入；当前的启动观测状态仍保留在 **Deployment state** 中。

导入的应用目前使用经验证的**本地**发布版本安装方式。请按上文所述准备并选择消费者发布版本。生产者的 Node 可执行文件、ABI 和平台必须与本地执行持有者匹配，且其自身的适配器与依赖项必须保留在归档文件内。其默认工作目录为已安装的包目录。显式配置的 `cwd` 可以指向外部可变数据，但绝不能重新引入开发检出目录中的运行时代码或依赖项。`releaseFrom` 条目也不能同时覆盖 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产者引导程序的情况下验证代码。在通过正常应用生命周期获取到其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被显式报告。替换已选发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺失先前的溯源信息或已应用的迁移发生变更都会阻止更新。

在资源置备或注册变更之前，导入应用的远程部署会被拒绝。远程部署需要生产者捕获的部署声明以及兼容的远程持有者；本地导入不具备这些能力。旧版本地持有者可能会运行经过验证的包，但不会报告启动回执。已选发布版本和经检查的文件仍然是有效证据，但两者都不会作为已确认的当前进程标识呈现。

### 在本地 Docker 服务中挂载发布产物 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要使用应用产物中随附的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以托管名为 `web` 的固定应用的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关托管其文件且栈不应启动 Web 进程时，请设置 `enabled: false`。发布版本构建器会包含所引用的产物、检查挂载声明并记录所有已声明的迁移程序。构建首个消费者发布版本无需运行中的栈或现有的消费者安装。

在启动栈之前，请准备并选择消费者发布版本。Omnitron 会验证已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会指出仍在等待版本选择的应用、服务和目标路径。在安装产物之前，拓扑视图即可显示已声明的服务。

### 读取正在执行的应用来源 {#read-the-executing-applications-origin}

已打包的应用可以使用公共入口点 `@omnitron-dev/omnitron/runtime`，将其持久化输出与启动时准入的字节内容关联起来。正常的 Omnitron 引导程序会在急切提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会让 Titan 本身产生对 Omnitron 的依赖。

`InstalledRuntimeContext` 有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装载荷、SDK 绑定、Node 可执行文件及允许的选项与私有安装回执相匹配。 | 随新输出一并记录生产者和消费者标识。 |
| `unavailable` | 开发环境或遗留安装缺少兼容的来源契约。 | 报告未知溯源，或拒绝需要该溯源的操作。 |

格式错误的元数据、已变更的载荷或未匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为 `unavailable` 上下文。经过验证的引导子进程必须从同一份经检查的安装中加载编译后的模块。工作树开发模式保留其常规的加载路径。

经过验证的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的产物保留原始生产者的发布版本、清单、归档文件、项目提交和 SDK 提交。消费者会单独记录所选的发布版本和应用别名。本地准备与远程回执生成使用相同的来源映射。当兼容的持有者验证消费者绑定时，CLI 和 Console 会将其应用归类到该已选发布版本下，并在展开的证据中保留各自的原始生产者。因此，同一消费者发布版本内的不同生产者不会被误判为冲突的部署。缺失或格式错误的消费者证据绝不会成为已确认的选择；旧版启动回执保留其原有含义。远程导入仍受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动时的载荷验证既不是进程持有者启动回执，也不是对运行中内存的持续验证。旧版持有者可能会执行该应用，而其启动标识仍未上报。应用 SDK 无法添加持有者不支持的能力。

对于独立编译的脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会验证实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析仅校验这六个标识字段；它既不准入产物，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部数据流之前使用此上下文提交采集会话，并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时重新标记历史数据行或其他生产者的消息。对于缺失的历史证据，请显式保持其缺失状态。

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

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接，会对条目排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，独占创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定了控制器如何获取框架。

- **包仓库（Package registry）。** 在工作区导入器中声明 `@omnitron-dev/omnitron`。控制器会解析项目的仓库配置，依据锁文件中的 SHA-512 摘要校验原始归档包，验证它们共同的源码提交，并检查已安装的包文件。此时无需同级 Omnitron 检出目录。归档包必须包含完整的 `gitHead`；缺少该证据的旧版包无法确认其框架提交。仓库凭据属于包管理器配置，而非发布清单。
- **已提交的框架归档包。** 工作区可以在 Git 中固定本地框架 tarball 归档。通过 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档包进行比对，检查其锁文件 SHA-512 摘要，并校验已安装的包文件。不强制要求特定托管平台或分支名称。仅凭消费项目编写的清单无法自行证明包来源。
- **链接检出（Linked checkout）。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出目录。控制器会从其干净克隆中构建所链接的包。混用链接包和仓库框架包会导致构建失败。

### 读取构建结果 {#read-the-build-result}

保留了清单仅表示打包已完成，并不意味着发布已通过检查。CLI 和 Console 会解读相同的已记录门禁与构建产物结果。只有当所有已记录检查均通过且没有任何构建产物失败时，`release build` 才会以 **0** 退出；如果有检查或构建产物失败，则以 **1** 退出；如果检查缺失或未完成（包括 `--skip-gates`、超时以及被终止的检查），则以 **2** 退出。失败优先于未完成的检查。信号和早期构建异常保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或构建产物失败原因，并保留其发布 ID、清单、日志和各项结果以便诊断。构建检查通过并不代表已授权部署：选择该发布时，仍会执行目标环境、源码、运行时、角色及生命周期准入检查。

### 选择 SDK 源码 {#choose-an-sdk-source}

仓库位置与信任度是相互独立的概念。Omnitron 使用 Git 而非托管平台的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库和本地仓库遵循相同的契约。官方包中的仓库地址只是其元数据提供的默认值，而非平台强制要求。

在工作区 `package.json` 中，将项目默认配置保存在现有发布门禁配置旁边：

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

`repository` 用于选择实际的 SDK 源码。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略该字段并不意味着默认使用 `main`。配置从所选的项目提交中读取。选择按固定顺序进行：构建覆盖项、已提交的 `omnitron.framework`，然后是已锁定框架包的仓库元数据。不含仓库元数据的旧版包会使用构建器包声明的仓库。除非显式指定了源码，否则链接开发模式会使用其链接的检出目录。无效的显式配置会直接失败，而不会静默改用其他源码。

可以通过单次构建的显式覆盖来替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，在构建开始前都需要具备当前管理员会话和持久化审计意图。Git、包管理器或解释器的源码脚本与环境设置可能会以控制器的操作系统用户身份执行代码。审计仅记录环境变量名称，绝不记录其值。空环境对象不构成覆盖。操作员仍可使用已提交的源码设置和现有控制器环境构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行，但同样适用环境变量校验。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成方和浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 校验同一请求。该函数返回 `FrameworkSource` 契约，并拒绝未知字段、有歧义的引用（ref）和凭据；它不会拉取代码，也不会授予构建权限。

Console 构建对话框在 **SDK source** 下提供了相同的选项。常规构建无需额外填写字段。CLI 和 Console 会在构建进度中报告所选的仓库、引用（ref）和精确提交。覆盖项会随构建请求一并记录，生成的清单会保留解析后的仓库、精确提交以及所有必需的引用。若不具备当前管理员访问权限，或旧版控制器未声明支持该功能，Console 会禁用覆盖选项；这些控制器仍保留其原有的源码选择行为。凭据必须保存在 Git 的 SSH agent 或凭据助手（credential helper）中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

包仓库下载使用 pnpm 自身的配置、认证和 HTTP 客户端。干净的所选工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域仓库（scope registries）、TLS 和代理选项遵循与冻结安装（frozen install）相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 匹配，其内容才能用于确立包身份。

请在普通环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 仓库或对象重定向。源码校验会拒绝这些覆盖，因为它们可能会改变实际检查的仓库。发布执行器会继承环境中的键（ambient environment keys）。如果内部仓库请求需要移除某个键，会在启动工作进程前被拒绝；部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手和 SSH 配置仍可正常使用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出目录提供其所选提交；克隆这些本地输入时并不要求项目托管服务处于可达状态。当所需的 SDK 提交仅存在于构建机上时，可显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建干净克隆、执行冻结安装和声明的门禁，并校验归档包内容。这要求预先准备好依赖项或拥有可访问的包仓库；选择本地 Git 并不会让缺失的包凭空可用。若要进行完全离线构建，请先准备好这些依赖项以及所有门禁测试夹具（fixtures）。

源码发布状态（Source publication）是另一项独立且在构建时进行的观测。本地仓库即使未发布到远端，也可以是有效的构建输入。网络故障或祖先关系不可用属于**未验证（unverified）**，而非提交未发布的证据。仅凭缓存的远程跟踪分支本身不能证明提交已发布。技术栈的 `release.requireOnRemote` 策略决定了部署时是否要求已确认的远端发布状态。若省略或设为 `false`，远端发布并非前提条件，但发布仍必须满足其他所有要求。显式设为 `true` 时会强制执行，包括从外部导入的产出物（imported producers）。源码覆盖不会跳过门禁、校验和检查或该策略。这些状态从不用于指示应用当前运行在何处。离线使用同样要求所选源码、依赖项和声明的门禁在该环境中可用。

在 Console 的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 中，可以查看框架源码与包数量。在 CLI 中使用 `--json` 可检查记录的 npm 版本和完整性摘要。在远程技术栈上，来自包仓库的发布需要已验证的执行所有者和兼容的 Node 目标环境。其应用 SDK 仍保持为产出方标识的精确打包依赖图，不必与执行所有者的 SDK 提交一致。仅升级后端可能会让旧的执行所有者继续管理应用。

发布准入通过与安装过程相同的已注册 SSH 凭据、主机校验和私有 Netron 端点获取原生证据。它不会根据公共守护进程版本推断兼容性，也不要求应用使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则直接验证本地主机上的常驻所有者和原生可执行文件。所有者或控制器授权发生变更时，该证明即失效。不可用的所有者、不完整的目标环境或耦合的守护进程会在任何迁移或应用重启前触发拒绝。请修复所述问题并重新执行发布检查；仅修改构建戳（build stamp）并不能建立兼容性。

固定 `--project-commit` 可复现构建。对于链接源码，`--omni-commit` 用于选择修订版本；对于包仓库中的包，它会校验其归档包中已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含用于该技术栈网关环境的静态资源包。部署会保留运行中和已停止的网关所挂载的构建目录，包括直接挂载某一构建的旧版网关。缺失 `current-<project>-<stack>` 链接并不会指向其他构建：原始挂载仍受保护，不会被保留清理策略清除。当新构建发布时，已打开的浏览器标签页仍可继续访问其带内容哈希的资源文件。

`--keep-source` 会在构建成功后保留构建克隆目录。`--skip-gates` 会将门禁记录为未运行；它不会生成适用于要求这些门禁的技术栈的已验证发布。

要将工作区的现有检查作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。它们会按顺序通过 `pnpm run` 执行。某个脚本失败或被中断时，后续每个门禁都会被标记为 `not-run`。每个工作区只能使用一种门禁定义方式。同时提供该列表与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请阅读门禁结果和构建产物列表。清单描述了构建的内容，而守护进程的审计追踪（audit trail）记录了技术栈实际采用的发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是可部署到多个栈的已存储构建产物；构建或下载发布版本不会启动任何应用。请将这些观测维度区分开来：

| 证据 | 它所确立的事实 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁与打包产物 |
| 当前栈清单 | 观测到的进程状态、应用数量与节点可达性 |
| 最近记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明（Attestation） | 探针在哪个栈以及什么时间测量的内容 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询声明的源仓库（origin） |

在 Console 中选择项目并打开 **Releases**。**Deployment state** 会列出其各个栈、部署位置、正在运行/已配置的应用数量以及最近记录的部署。发布详情与栈详情中也会显示相同的视图，栈与发布链接将这些视图关联起来。产物列表统计的是控制器上在所选项目过滤条件下的存储数量，而不是活跃部署的数量。**High host load** 记录检查完成时构建主机的 5 分钟平均负载高于其 CPU 核心数的情况；门禁结果仍保持独立。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，且只有远程栈正在运行。`test` 旁边的历史发布版本并不能证明在后续更新之后这些进程仍在使用该构建。已更新的进程所有者（owner）会报告已验证的启动回执：发布 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 和验证时间会随每次进程观测一同传递。仅当每个观测到的正在运行的应用都具有完整且一致的启动证据时，Console 才会显示 **Launch release verified**。缺失的对等节点、旧版所有者、冲突的清单以及混合发布版本均会明确呈现。回执标识的是在启动时准入的产物；它不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达节点或失败的清单请求会保持未知状态，而不是显示为已停止或为空。启动回执信任节点、其进程所有者及本地文件系统；它们不是用于防范已遭入侵的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

所有者还会报告应用当前的 `generation`，独立于其回执的 `launchId`。当所有者提供代次时，共享读取器要求两者匹配。这涵盖线程工作器（thread worker）、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不表示此类应用已停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生前重复执行原始可执行文件与加载器环境验证。成员关系稳定后，所有者会再次检查已安装的发布版本，并仅确认在整个检查期间观测到的精确、存活的监控子进程与池工作进程。文件变更、准入失败、工作进程缺失或并发停止都会将原因明确保持为 **unreported**。因此，正常的工作进程回收可以在不重启整个应用的情况下重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的 worker 数量仍为独立的观测项。

正数 PID 无法挽救过时或格式错误的代次。没有代次的旧版所有者保留其基于 PID 的读取结果；没有主 PID 的应用在更新的所有者能够观测其启动之前会保持 **unreported**。仅更新后端无法凭空构造此缺失证据。对于分布式栈，每个物理副本都带有各自的代次和回执；聚合行绝不能替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

该只读命令使用与 Console 相同的模型。退出码 `0` 表示现有观测足以解析该报告；`2` 表示证据不完整，包括未报告的当前发布版本或不可用的历史记录/清单；`1` 表示命令失败。JSON 会将 `inventory`、`history` 和按栈划分的 `runningRelease` 分开输出。旧版 `list` 和 `show` JSON 为保持兼容性仍保留 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标识其含义。

当启动证据缺失或安装可能已发生变更时，请使用栈的 Deployment state 行上的 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。这是可供查看者使用的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取绑定到所有者对进程、启动时间和入口点的最新观测，然后对保留的归档文件和当前引导脚本（bootstrap）计算哈希。控制器会将归档的 SHA-256 **和字节数**与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装的修改区分开来。引导脚本变更或报告的框架构建不同会标记为 **modified**。复用的产物可能匹配多个发布版本：所有候选版本都会以存在歧义的形式保持可见。匹配的引导脚本仅是一项部分安装检查；其他文件和已加载的内存尚未得到证明。磁盘观测绝不会创建启动回执。缺失的归档、不受支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会明确显示，而不会成为误匹配。JSON 会添加一个独立的 `installed` 集合而不改变 `runningRelease`；存在修改、歧义或检查不完整时同样以 `2` 退出。

检查是有边界限制的：每个节点执行一次扫描，最多 32 个应用句柄、每次安装 8 个归档、每个归档 512 MiB 以及每个节点 2 GiB 的归档输入。归档子进程有 10 秒的截止时间和受限的输出；节点的磁盘工作有 45 秒的截止时间。一个栈最多检查 16 个节点（4 个并发请求），并会报告因时间预算而被排除的任何节点。规模更大的安装或缺失来源需要单独进行完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的 **History: test** 标签表示一条已记录的部署。**Git: publication recorded** 表示清单记录了肯定的源码发布结果。**Git: unpublished source** 表示清单记录了否定的结果，包括明确为本地来源的情况。**Git: unverified** 表示构建器无法确认发布状态。这些标签描述的是源码证据，而不是在 localhost 上的执行情况、产物存储上传状态或 Git 服务器当前的可用性。

新构建会查询所声明源仓库当前的分支和标签。仅凭缓存的远程引用无法确立发布状态。较旧的清单会保留其构建器所做的较弱的远程跟踪观测；升级 Console 不会强化或重写这些回执。请重新构建以获取新的观测结果。现有的 `requireOnRemote` 栈策略会继续评估已记录的结果，从而确保升级不会静默地使固定发布版本或回滚失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的项目/栈，并选择最新的记录。冲突的记录或无效的时间戳会保持明确的不确定状态；无需额外注册项目。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈和审计 API，而不会执行任何置备、启动、停止或部署操作。

## 依赖身份 {#dependency-identity}

对于本地 SDK 开发，运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对的 `file:` 和 `link:` 覆盖项会从使用方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档请使用 `omnitron sdk vendored`。

本地捆绑包（bundle）包含工作区包和本地 `file:` 归档覆盖项。它会向 pnpm 查询生效的覆盖项，验证每个归档的包名，并在 `BUNDLE.json` 中记录其版本和 SHA-256。目标端会安装这些完全相同的字节。缺失归档或位于其源工作区之外的归档会导致构建失败，而不会静默选择已发布的包。在捆绑包完成之前会再次验证副本；在打包期间更改归档会导致构建失败。归档内容、解析配置和锁文件也会参与应用构建缓存，包括同版本替换。

直接依赖和可选依赖使用与传递使用方相同的覆盖项。注册表版本覆盖项也会保留。特定于平台的二进制文件会在目标端安装；绝不会将 macOS 的 `node_modules` 目录树复制到 Linux。将依赖项发布到 npm 后，请在部署前更新其版本和锁文件、移除其本地归档覆盖项，并验证一次干净的安装。

### 从注册表验证依赖 {#promoting-a-dependency-from-npm}

对于协调的 Xec 或 Kysera 发布，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签以及可下载的 tarball 可能会在不同时间变得可见。请使用全新的缓存按包名和精确版本下载，以走与安装相同的索引路径。如果在 npm 接受上传后此次读取返回 `ETARGET`，请保留原始回执并在注册表索引更新时重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将下载字节的 SHA-512 与注册表完整性校验值以及准备回执进行比对。整批均匹配后，一并更新清单和锁文件。任何最小发布期（minimum-release-age）例外都应仅限于精确且经过验证的包版本。使用相同的 Node 可执行文件、pnpm 版本和目标，从两个独立的干净检出（checkout）运行两次构建。比对运行时、应用归档与静态资产，然后针对目标运行时测试所得归档的准入情况。线上发布注册会继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开 **Deployments** 或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨其节点的置备和交付分配一个操作 ID。展开 **Transfer details** 以复制该 ID、时间戳或所选的发布版本。共享主机和应用名称的两个栈具有各自独立的观测结果。每个栈、节点和应用的最新报告都保存在控制器内存中。较早的控制器可能会提供不带工作区身份的报告，Console 会将这些报告放在一个显式控件后面。使用 **Audit** 查看已记录的启动，使用 **Releases** 查看进程所加载产物的证据。

## 验证关联的源码检出 {#validate-linked-source-checkouts}

开发应用可以共享同级的 Omnitron 检出。发布构建器会使用固定提交的干净克隆来复现该相对布局。应用工具链可以通过仅限 Node 的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根路径、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖项不需要同级检出布局。切勿用允许的链接数量来替代此验证：增加一个框架模块并不会改变布局是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

证明（attestation）记录了探针在指定栈上对某次发布所测得的结果。仅仅构建成功并不能证明已部署的应用可以正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在该栈所在的节点上暂存发布版本自带的探针，并在其部署租约下运行这些探针。项目需要提供自己的探针实现。守护进程会记录探针结果以及探针源码的溯源信息。

如果需要改为提交已经收集好的结果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请使用一种输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史记录检查证明的时效性。记录在案的探针失败结果仍然视为失败；仅存储该结果并不会将其变成通过的门禁。

## 在机器之间移动发布版本 {#move-a-release-between-machines}

在守护进程配置中设置 `releaseStore`，并将凭据保存在保险库（vault）中。传输命令会使用该产物存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）操作会在使接收到的发布版本在本地可用之前对其进行校验。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以服务于不同机器上的构建器。当构建器能够直接访问它时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上为构建器配置本地端点。在其他构建器上，则应在守护进程配置中为同一存储桶添加一条 SSH 路由。Omnitron 会使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建任务和 Console 均使用同一套配置。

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

该 SSH 服务账号只需要对声明的数值型回环地址和端口进行本地转发的权限，请将其密钥限制为仅允许访问该目标。保持禁用 Shell 会话、代理转发（agent forwarding）、PTY 和远程转发。加密的私钥可以在 `ssh.passphrase` 中指定一个保险库条目名称。在启用路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入者的权限限定为其所属项目的对象，并仅向读取者授予获取已验证发布版本所需的访问权限。

运行 `omnitron release preflight` 或打开 **发布 → 构建发布（Releases → Build a release）**，即可查看当前配置的目标地址。此检查仅读取配置。要确认实际传输是否可用，请发布一个经过检查的发布版本，在另一台主机上拉取它，并比对索引的 SHA-256 校验值。关闭的 SSH 路由会中止传输。重复执行该操作会检查 S3 索引。除非配置了路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选的 SSH 配置或向共享存储桶写入格式 2（format 2）索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入者凭据，并为其消费方签发只读凭据。授予写入者对其项目对象的条件 PUT（conditional PUT）和 GET 权限。将管理员身份保留在存储主机上。在分配工作配置文件之前，请先使用合成发布版本验证访问控制：读取者必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上执行拉取后以及在传输中断后，比对实际的索引摘要和归档字节。

仅用于转发的 OpenSSH 账号可以使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。为该账号禁用 Unix 套接字转发、反向转发、代理转发、X11 转发以及 PTY 分配。为每个节点签发单独的密钥，并确保该账号对已授权的公钥文件具有读取权限。确认实际生效的 `sshd -T -C` 策略，并分别测试允许的目标和被拒绝的目标。将 SSH 凭据和 S3 凭据分别保存在各自节点的保险库中。

除了检查 S3 服务器对条件写入的兼容性之外，还应核查其安全支持状态。在厂商安全公告所记录的条件下，2025 年 9 月归档的 MinIO Community 镜像会接受伪造的无签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复产物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

如果不带 `--yes`，清理（prune）命令仅报告将要删除的内容。实际执行的清理会保护最新部署记录中所引用的发布版本。如果该历史记录不可用，或者记录的发布版本缺少身份标识，常规的清理执行将拒绝操作。此保护机制并不证明当前运行进程的真实身份；在删除之前，请显式保留用于恢复的产物，并排查带外（out-of-band）部署情况。

保留产物只是恢复工作的一部分。先前的应用程序还必须与当前的数据库模式兼容。请参阅[生产就绪](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针和账号工具属于应用仓库。Omnitron 提供节点传输、部署协调以及容器地址。

容器环境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间来源于已注册的项目名称（转为大写并将标点符号替换为下划线）。环境变量的值使用栈实际的容器前缀。因此，名为 `sample` 的项目会收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自定义前缀。

这一契约使私有应用可以继续作为集成测试平台，而无需将其自身身份写入框架之中。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请勿将其打包进浏览器端产物中，并让守护进程将传输凭据保留在其保险库中。常规 CLI 和 Console 流水线仍然是运行与追踪部署的标准接口。

### 验证部署回执 {#deployment-target}

一条 Pipeline 在暂存（stage）构建之后就可能以成功状态结束。要判断它是否同时激活了预期的应用，请分别检查已保存的目标和执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数可回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 从一个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、栈、节点 ID、运维提交（operator commit）、修订版本（revision）和产物摘要。节点必须与该步骤匹配。 |
| 这是经过审核的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 和 Pipeline ID、预期的定义修订版本、目标以及可选的审核摘要。参数化运行无法满足条件。 |
| 它是否报告了激活成功？ | `deploymentConfirmed` 要求整个运行及该单个 Xec 步骤均成功完成、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 以及匹配的 `deployment`。 |

对作用域发现（scoped discovery）的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该作用域的旧版控制器的无关行。已保存的路由不授予任何权限。要了解当前进程状态，请参阅[正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定的项目与运行时提交 |
| `omnitron release list` | 列出控制器产物与记录在案的部署历史 |
| `omnitron release status <project>` | 查看栈分布位置、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 检查提交、门禁与产物 |
| `omnitron release attest <id>` | 为指定栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的产物存储 |
| `omnitron release pull <id>` | 拉取并校验已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留清理策略 |

在任意命令上使用 `--help` 可查看其完整选项集。

## 在不破坏正在运行的发布版本的前提下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用一个按包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输失败、归档校验失败或目标检查失败都会将现有应用文件保留在原处。经过检查的发布版本绝不会在到达时才安装包。显式的旧版开发包（development bundle）路径拥有独立的安装和引擎检查机制；当经过检查的发布版本被拒绝时，它不会作为回退路径。

安装回执会记录未变更的应用 SDK 与负载、生产者与消费者身份、精确的执行目标以及物理所有者绑定信息。即使 SDK 字节完全匹配，系统也会拒绝复用其他所有者的回执。准备阶段不会对应用模块进行求值。已安装的条目在执行引导自省（bootstrap introspection）或脚本之前，必须先通过其回执检查；缺失或被修改的回执绝不会静默将其转换为开发应用。

对于每个节点，所有选定的制品都必须成功完成安装与迁移，然后才能发布新的启动定义。只要有一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更以及经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，更新显式主机升级契约（host-upgrade contract）的发布路径同时保留其钩子，并通过原子文件替换写入私有启动文件。节点上的私有注册快照支持在发布或注册失败后恢复先前的配置。多文件发布可能会被中断；主机升级预检会拒绝不一致的配置。配置恢复本身并不能证明正在运行的进程已回滚；请检查应用健康状态以及部署结果。

### 领先于当前运行检出版本进行构建 {#published-source}

假设一个干净的已注册检出版本需要停留在修订版本 A，而其已发布分支已经准备好升级到修订版本 B。针对单次 `xec update stack-auto` 操作，可以在单独的私有策略中于 `builder` 下放置一个 `publishedSource` 对象。该对象严格接收三个字段。

| 字段 | 所需凭据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用以及 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，即一个衍生自 A 的不同提交。本地远程跟踪引用与远程仓库通告的分支必须同时指向 B。 |
| `remoteSha256` | 经批准的 fetch URL 的小写 SHA-256 哈希值（不含末尾换行符）。该远程仓库必须仅有一个 fetch URL 和一个与之相同的 push URL。 |

签发方会从经过验证的跟踪引用构建一个干净的快照，同时将已注册检出版本及其依赖保留在原位。在分发前，任一修订版本或远程仓库发生变化都会阻止此次更新。在评审、准备、激活以及响应丢失后的对账阶段，请始终保持使用同一份策略。随后的分支变更无法告诉你已分发的操作是否实际运行过。在做出下一项决定之前，请先检查其回执。

此模式不兼容 `--watch`。若要跟踪本地分支，请省略 `publishedSource`。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 在旧站点继续服务流量时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 交付期间请求暂存。在已完成构建且带有已评审应用策略的控制器检出目录中，在准备阶段暂停，以便在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原站点继续在线运行的同时校验候选目录树。已有的准备结果会保留其原始输入。在激活时，`preserve` 转换会检查正在运行的基础设施以及经过评审的源目录树和目标目录树。回退操作同样会检查所选代的记录。

如果该发布版本修改了某个现有的 OpenResty 模块，则通信双方都必须支持 `--stage-gateway-lua`。在首次准备时，请将其与 `--stage-direct-gateway` 一并传入。在已挂载的目录树中，仅允许修改一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须在同一个网关容器中保持以只读方式挂载。

在保留停止状态期间，接收方会校验已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载（reload）。它必须观测到在同一个 master 进程下稳定运行的新替换 worker 进程。如果缺失响应或 worker 状态发生漂移，请保留两套构建产物、停止记录以及接收方日志。在执行任何其他操作前，请先对该操作进行对账。切勿重复执行重载。

如果直连网关上传在发布前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出，并保留接收方日志，同时不修改在线选择器或正在运行的应用。控制器与接收端 CLI 均可对单次仅静态资源的重试进行评审：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在评审和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始的暂存输入。评审会校验原始请求、接收方上已安装的两套应用目录树、在线选择器以及拒绝凭据（协议 1 会检查与归档大小及 SHA-256 匹配的唯一未改动被拒上传文件；协议 2 会验证类型化的拒绝封签）。重试操作仅暂存静态目录树，不会重新安装应用、切换选择器或重载网关。

对于保留容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交与实时挂载文件评审并证明单处本地 `lua/*.lua` 变更。

`omnitron fleet publish-assets` 会单独保留不可变的公共资源。选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者与固定的源清单。回执会报告新增及复用的文件数量。这可以确保在版本切换期间，浏览器仍能访问旧的带哈希分块文件。

该部署协议使用以已注册服务账号身份运行的隐藏接收端命令，并在发布前配合私有 `0600` 归档文件描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）及描述符身份检查执行操作：`omnitron fleet verify-published` 用于校验两套已安装的应用目录树与所有者凭据，`omnitron fleet probe-static` 用于检查服务账号和私有锁目录，`omnitron fleet receive-static` 通过标准输入流式接收并校验归档文件，`omnitron fleet review-static` 以只读方式检查拒绝凭据，`omnitron fleet select-static` 用于检查或切换直连选择器，而 `omnitron fleet gateway-operation` 负责处理已批准的发布操作。请运行经过评审的部署工作流，切勿手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md)。

有关需要暂存兼容同 SDK 回退发布版本（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量式 PostgreSQL 迁移，请参阅[经过评审的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在受控的守护进程升级之前，Omnitron 会将当前服务清单与全新守护进程从磁盘加载的配置进行比对。若存在缺失的应用或过时的发布路径，预检将在停止守护进程之前失败。对于以派生（fork）方式运行的守护进程，系统会捕获其实际的 Node 可执行文件并在受控重启时加以复用，而不会更改主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复后，特定于应用的健康检查必须通过。

未配备运行时的全新节点默认使用 Node 22.23.4。部署过程不会全局替换现有运行时。在升级同时运行其他软件的主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或进程管理器配置。
