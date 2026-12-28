---
id: "zh/omnitron/releases"
slug: "/zh/docs/omnitron/releases"
title: "发布与验证"
description: "基于锁定的项目与运行时提交进行构建，验证制品、在应用栈上完成认证，并保留恢复路径。"
locale: "zh"
canonicalId: "omnitron/releases"
canonicalSha256: "5f0f087436352d88"
---

# 发布与验证 {#releases-and-verification}

`omnitron release` 将制品构建与部署解耦。每次发布都会记录用于构建其应用的**项目提交**和 **Omnitron 提交**。构建过程在干净的克隆副本中运行，并保存其门禁检查结果、制品与清单。

## 本地 SDK 开发与注册表部署 {#local-sdk-development-and-registry-deployments}

[为你的工作区配置包注册表](../getting-started/package-registry.md#project)。为构建运行器分配独立的只读凭据，并在创建发布前确认所锁定的版本均可用。

将精确的平台版本以及生成的注册表锁文件提交到你的 pnpm catalog 中。在使用本地框架检出时，`omnitron sdk init` 会为使用方仓库准备一个轻量的 pnpm 钩子，请将该钩子及更新后的锁文件一并提交。在切换已安装依赖之前，先停止工作树中的运行应用。随后在使用方工作区中执行：

```sh
omnitron sdk dev /work/framework --stack dev
```

该命令会构建所选包，并在工作区各导入方之间验证其物理路径解析。位于 `.omnitron/dev-sdk` 下的私有配置会为常规安装、测试命令及 IDE 提供本地覆盖配置与 pnpm 锁文件。在编辑平台代码期间请保持该命令运行：它会监听源码变更，等待构建成功，然后刷新指定本地栈中已启用监听策略且受影响的在线应用。Vite 前端可通过常规的 HMR 路径提供所选包构建后的模块。省略 `--stack` 可自行控制应用重载；使用 `--no-watch` 可单独安装该配置。如需恢复，请执行 `omnitron sdk dev --stack dev`。已保存的包选择会持久化保留，但监听器是前台进程，会在该命令退出时停止。

更改包选择时，系统会先将当前的依赖安装与构建输出保留在 `OMNITRON_DEV_CACHE` 中。这份恢复副本独立于应用数据库备份：它使 `sdk recover` 无需重新构建或重新解析依赖即可精确还原之前的 SDK 字节内容。请将该缓存放置在具备足够空间的开发卷上，以容纳报告的保留字节数。当所选包已处于激活状态时，显式触发单次重建或经审查的启动同样会保留恢复副本。命中 Turbo 缓存时仍可能替换输出目录中的文件。

自 Omnitron 0.4.13 起，每条 SDK 进度行都会标明下一阶段名称，并同时给出已完成阶段的耗时和总耗时。清单盘点（Inventory）阶段统计所选文件；保留（Retention）阶段复制这些文件并校验副本；验证（Verification）阶段再次复核原始文件并保存恢复证明。报告的 MiB 数值涵盖依赖项与生成的输出文件。

文件读取、输入校验及相互独立的复制操作均以有界并发执行。恢复证明会按确定性顺序记录文件内容、权限模式及符号链接。若复制失败，系统会等待所有活跃写入任务完成后再移除私有暂存目录。对于外部修改或无法确认归属的中断写入，恢复操作将予以拒绝。执行恢复前请先停止源码使用方；超时并不意味着旧的写入进程已经停止。

对于有意停止的工作树应用栈，请先确认其上次停止时保留了基础设施。基于该停止状态获取新的启动审查，然后将其摘要传给 SDK 监听器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

监听器会构建 SDK 并针对该次停止状态发起一次启动请求。首批确认的应用代次（generation）会建立对应的 SDK 回执。如果响应丢失，请在重试前先检查报告的状态。自行管理 HMR 的应用（`watch: false`）会单独报告。添加 `--no-watch` 可仅执行一次经审查的启动。

`omnitron --json sdk status` 会报告当前激活的来源及已验证的导入计数。添加 `--stack dev` 可对照所有者当前的代次校验现有回执。
停止使用开发版 SDK 的应用后，请根据项目锁文件中的分发方式选择对应命令。

| 项目分发方式 | 退出开发模式 | 验证内容 |
| --- | --- | --- |
| npm 包 | `omnitron sdk registry` | 已安装版本和 SHA-512 与冻结的注册表锁文件一致。 |
| 已提交的 SDK 归档包 | `omnitron sdk vendored` | 归档包的 Git blob、锁文件哈希、已安装的包文件及传递框架依赖均一致。 |

在根包清单中将 `omnitron.release.frameworkInput` 设为 `"registry"` 或 `"vendored"`，以要求发布构建使用该输入来源。对于供应商归档（vendored）发布，请通过 `--omni-commit` 提供完整的框架修订版本，并提供用于复现的源仓库。构建器会在安装项目前校验归档包。如果分发方式切换过程被中断，请使用 `omnitron sdk recover`。

## 重新构建制品 {#rebuilding-an-artifact}

定向构建解析栈名称的方式与守护进程一致。它会从干净检出副本的已注册目录中读取 `omnitron.stacks.json`，再应用生态配置文件中的声明，名称冲突时以后者为准。制品选择、数据库迁移程序以及网关静态资源均使用该解析后的映射关系。无效的栈配置文件会终止构建。

注册包含生态配置文件的目录。构建器会在选定提交处克隆整个仓库，并从该已注册路径读取配置。从此路径出发，它会向仓库根目录方向查找最近一个已提交的 `pnpm-lock.yaml`。该锁文件所在目录负责依赖安装、工作区构建与门禁执行。嵌套目录中的配置可以共享 monorepo 的锁文件。清单会在 `project.directory` 中记录其相对路径。

将 `@omnitron-dev/titan` 声明为每个引导应用的运行时依赖。在打包过程中，构建器会在已安装的应用依赖图内部解析其公共入口点。如果 Titan 依赖仅由父级工作区提供，则在写入归档包之前该检查就会失败。

使用已提交的锁文件及其锁定的包管理器，基于干净的项目与框架提交进行构建。干净框架包中的构建时间戳即为提交时间；发布记录则记下构建实际运行的时间。不含 Git 元数据的源码导出包可通过以整 Unix 秒为单位提供 `SOURCE_DATE_EPOCH` 来指定构建时间戳。CI 会比对两次独立编译并打包的归档文件的 SHA-256，并验证修改文件内容或可执行权限都会导致哈希值变化。

相同的归档哈希仅能标识交付的字节内容，其本身既不能标识正在运行的进程，也无法证明针对 macOS 构建的原生依赖能够在 Linux 上运行。检查应用栈时，请结合启动回执与目标环境运行时进行核验。

### 选择构建存储位置 {#choose-build-storage}

原生构建器、发布目录、制品检查与清理均使用同一个 `OMNITRON_RELEASES_DIR`。若未设置该变量，发布内容默认存放在 `$OMNITRON_HOME/releases`（默认为 `~/.omnitron/releases`）。请在控制器与 CLI 的环境变量中同时设置该变量，以便将源码检出、已安装的构建依赖、日志与制品存放在专用磁盘上。

请先在已挂载的构建磁盘上创建相应目录。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

发布目录必须为绝对路径且已存在。磁盘不可用会导致操作失败；Omnitron 不会创建替代挂载路径，也不会回退到系统盘。临时构建输出使用操作系统临时根目录（macOS/Linux 上为 `TMPDIR`，Windows 上为 `TEMP`/`TMP`）下的唯一私有目录。每个子进程都会获配该私有目录；正常完成、失败或取消时均会将其删除。构建进程异常终止可能会遗留临时数据。当测试需要创建 Unix 套接字时，请保持临时根目录路径简短。`--keep-source` 会保留源码检出副本，但不会保留临时文件。

存储路径的选择归属于宿主机，单次构建的环境变量覆盖无法更改这些路径。变更目录不会自动迁移现有目录数据：请妥善保留其中的制品与注册记录，并与正在进行的构建及部署协调任何迁移操作。正在运行的控制器必须通过常规且经审查的激活流程接收相同的设置。

### 对独立工作副本进行准入验证 {#qualify-a-separate-working-copy}

在每个检出副本中使用项目锁定的 Node 目标版本与 pnpm 版本安装依赖，并保持 `verifyDepsBeforeRun: error`。直接符号链接到另一个检出副本的整个 `node_modules` 也会复用该副本的工作区状态与链接关系；仅凭锁文件匹配并不足以使其成为当前检出副本的有效安装。请改为共享包管理器的[内容寻址存储（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新检出的副本上，按常规方式运行项目声明的检查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

当存储中已包含所有必需包时，安装可使用 `--offline`。缺少任何包都意味着前置条件不满足。请保持锁文件、归档完整性校验以及允许的构建脚本配置完整无缺。直接运行底层测试二进制文件有助于诊断失败原因，但不能证明通过常规包管理器入口执行的检查已通过。原生依赖必须与所选的 Node 版本、操作系统及架构相匹配。

工作副本检查仅覆盖该次运行时存在的文件。若要执行正式发布，请提交目标源码并使用现有构建器：它会创建全新克隆、基于冻结的锁文件安装依赖，并记录声明的门禁结果与制品。对于随库提交的（vendored）框架归档包，请提供其完整的源码修订版本以及包含该版本的本地仓库；构建器会复现并校验其字节内容。复现过程会在禁用 Turbo 缓存读取的情况下执行框架声明的 `pnpm run build`（包括所有辅助生成与声明生成步骤），而不会用部分任务列表替代。在安装应用或运行门禁之前，构建结果必须与每个已提交归档包的 SHA-512 一致。本地 Git 仓库也是受支持的源，无需提前推送。

当前 SDK 包构建会从工作区锁文件中解析编译器。对于历史版本的 SDK，请在隔离构建器的 `PATH` 中保留该修订版本所需的构建工具。如果其构建脚本会调用 `npx`，请一并包含锁定 Node.js 发行版自带的 npm CLI。在对完整发布进行准入验证前，请在相同镜像、相同 `PATH` 与网络策略下运行该包声明的构建命令。完整构建的回执会唯一标识生成的制品。

使用隔离的控制器目录可避免准入验证的注册记录与输出混入正在运行的控制器注册表中。请为该次验证新建一个目录，保持其守护进程处于停止状态，并对两条命令使用同一个目录：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

注册包含 `omnitron.config.ts` 的目录（可位于 monorepo 的嵌套子目录中）。通过工作区 `package.json` 中的 `omnitron.release.gates` 或现有的 `scripts/gates.mjs` 声明门禁，但切勿同时使用两者。若两者皆未配置，清单将记录为 `not-run`；制品本身并不能证明测试已通过。`OMNITRON_HOME` 仅隔离控制器状态，不会隔离测试数据库、应用端口或外部服务。请为项目的检查任务单独配置这些资源。

### 保留包管理器解析语义 {#keep-package-manager-resolution-semantics}

经过校验的发布版本会保留从其冻结 lockfile 安装的生产依赖图。构建复用会对生效的 pnpm 覆盖（override）规则、规则顺序以及本地覆盖归档内容计算哈希。因此，带版本限定的文件、别名、特定父级选择器和依赖移除都会参与构成同一构建标识，而无需转换为其他包管理器的规则。在同一路径下更改归档字节会使复用失效；而在另一个临时路径下进行完全相同的检出则不会。本地覆盖归档必须位于所选工作区内部，并保留其经过验证的字节。

可通过 npm 安装的源码捆绑包属于另一种产物，其支持的覆盖形式更窄。具体而言，pnpm 的 `parent>child` 仅针对直接子依赖，而 npm 的嵌套覆盖还会影响更深层级的后代依赖。Omnitron 会直接拒绝不支持的转换，而不是扩大其影响范围。带版本限定的本地归档同样需要使用经过校验的发布路径：

```bash
omnitron release build <project>
```

这会为所选目标打包经过验证的已安装依赖图，并不会放宽源码、lockfile、归档或运行时准入检查。参见原生的 [pnpm 覆盖语义](https://pnpm.io/settings/dependency-resolution#overrides) 和 [npm 捆绑包覆盖语义](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 将仓库标识与凭据分离 {#keep-repository-identity-separate-from-credentials}

仓库地址会在 CLI、Console 和导出的清单中成为公开的构建溯源信息。请使用 Git 凭据助手（credential helper）或 SSH 代理（SSH agent）进行身份验证。发布构建会在克隆或记录远程仓库地址之前，拒绝包含 HTTP 用户信息、密码、查询参数或 URL 片段（fragment）的远程 URL。常规的 SSH 用户名和本地仓库路径仍受支持。

现有的不安全或格式错误的清单会被报告为 **无效清单（invalid manifest）**，并附带安全的拒绝原因，而不会被展示为未完成的构建。目录（catalog）会扣留其原始元数据，包括内嵌的生产者清单。准入检查会校验相同的标识，但不会更改其已固定的字节。请恢复经过验证的原始清单，或使用不含凭据的远程仓库创建新发布；编辑已选定的清单会使其摘要失效。

### 独立项目操作 {#independent-project-operations}

项目团队可以通过 CLI 或 Console 中的 **Releases → Build** 提交控制器构建。两者都会提交到同一个 Netron 服务。返回的作业 ID 可在各个客户端之间标识该任务。关闭客户端后，作业仍会继续在控制器的监管下运行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

运行 `omnitron --json release preflight` 可检查已安装的工具、构建槽位和发布支持情况。Console 的构建对话框会读取相同的能力信息，并兼容仅支持单个独占构建器的旧版控制器。不同项目可以同时进行构建。重复提交会被拒绝并返回现有作业 ID，可使用该 ID 跟踪或取消作业。控制器默认最多同时启动两个构建，在单核 CPU 构建器上则为一个。请在实例配置中设置 `releaseBuildConcurrency`，以匹配 CPU、内存、磁盘和测试服务容量。后续项目会按提交顺序排队等待。取消排队中的作业会在安装或执行前将其移除。每个运行中的作业都有各自独立的源码目录、日志、进程组和取消信号。

排队中和运行中的作业会显示在项目的 **Releases** 视图中。全局工作区会展示跨项目的活跃作业。操作员可以取消单个作业，查看者可以查看其进度。环境变量覆盖需要管理员权限。作业历史记录会保留环境变量名称，但会省略其值。控制器重启后，最终清单会恢复对应结果。未完成的作业会被标记为已中断并可供检查；如需重试，请重新提交新的作业。

#### 部署符合准入条件的发布版本 {#deploy-a-qualified-release}

请在与执行目标环境（包括 Node 可执行文件、ABI 和 libc）相匹配的机器上进行构建。前台 `release build` 入口支持在没有运行中控制器的隔离 CI 构建器上执行。配置好的共享 S3 兼容发布存储用于在构建器和控制器之间传递符合准入条件的发布版本。索引会在所有字节传输完成后发布。当前写入方按 SHA-256 对每个载荷进行寻址，并使用条件 S3 PUT 提交 format 2 索引。即使多个并发发布方在同一 ID 下提交了不同的构建，也无法覆盖已胜出的载荷。同一构建的并发度量结果会与当前索引合并。读取方在安装发布版本之前会验证每个载荷和清单。

在启用 format 2 写入之前，请先升级从共享存储发布或拉取发布版本的控制器。当前读取方也兼容 format 1。未发生变更的旧版索引会保持 format 1；更新其内容或执行修复操作则会发布经过验证的 format 2 快照。已安装的应用程序会继续使用其本地选定的版本。S3 端点必须支持条件 PUT 和强 ETag。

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

当控制器通告了已配置的目标存储时，**Releases → Build a release** 会提供 **Publish verified build to shared store**（将已验证的构建发布到共享存储）选项。两个客户端会提交相同的作业。在所有门禁通过且所请求的制品构建完成后，发布流程随即启动。最终回执包含索引 SHA-256。如果控制器丢失了响应，请检查该作业并使用 `release push <id>` 对已完成的构建进行协调补齐。隔离构建器仍可运行前台构建，并从已配置的机器上通过 `release push` 发布其经过校验的目录。

**Releases → Deploy** 以及栈（stack）的发布对话框均支持选择目录中的发布版本或输入精确的发布 ID。初始检查为只读操作。**Fetch and verify**（拉取并验证）会将缺失的发布版本传输到控制器目录中，并重新执行目标准入检查。准备阶段还会为本地栈暂存已安装的归档。不同栈上的操作员如果请求同一个缺失的发布版本，会共享同一次下载。未完成的本地目录会保留原样以便排查。显式执行 `stack start --release` 可以直接从已配置的存储中拉取发布版本；而自动恢复则会使用本地已安装的选择。

在启动过程中，交互式 CLI 和 Console 会实时展示所选项目、栈和发布版本的节点及应用程序状态变化。执行继续进行期间，也可以通过该对话框打开栈视图。传输完成或进度信息流不可用并不代表启动已完成。部署完成后，请检查启动回执和应用程序就绪状态。回滚操作会通过相同的准入和启动流程使用上一个经过验证的发布版本。当迁移会修改持久化数据时，请检查数据库兼容性并保留特定于栈的恢复点。

构建槽位和部署租约保护的是不同资源。在不相交的节点上，各项目可独立部署。在共享节点上，不可变部署最多会等待五分钟，以等待已识别的写入方释放租约。可在栈声明中将 `settings.deploymentLeaseWaitSeconds` 设置为 0 到 1800；设为 0 时会立即报告资源竞争。`stack progress` 和 Console 部署视图会显示被占用的节点以及持有该租约的栈。在等待期间，已获取的其他节点租约会被释放。竞争解除后，在首次变更操作之前会重新执行一次准入检查。未完成结算的远程命令需要人工检查。要为不可变部署获取租约，所有目标节点都必须可达。

控制平面设计文档详细说明了共享主机的所有权边界和故障场景。[多项目部署审计与设计](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 检查迁移溯源信息 {#inspect-migration-provenance}

应用程序制品会在 `artifacts[].packageSource` 中记录其所属的 Git 包。`migrations` 映射用于标识受跟踪的迁移文件；`migrationPrograms` 用于标识显式声明的入口模块，其中包括文件名不包含 `migrations` 的注册表模块。

每个已声明的入口都会记录源路径、Git blob 和 SHA-256，以及来自实际打包闭包的编译后路径和 SHA-256。构建器使用与部署相同的数据库所有权和栈覆盖规则。指定 `--for <stack>` 时，它会记录该栈的声明；未选定栈时，它会合并所有已配置的栈并拒绝存在冲突的绑定。它在不执行应用程序或迁移代码的情况下验证物理文件和已提交的源码字节。

程序溯源信息不能证明数据库中实际运行过哪些迁移，也不会清点每一个导入的源文件。添加迁移时，注册表可能会发生变化；其指纹与不可变的迁移文件映射是分开的。共享的 Kysera 运行器仍负责将已应用的迁移主体与数据库历史记录进行比对。导入的应用程序会保留生产者的记录。旧版制品中缺少记录表示 **未知（unknown）**，而空的迁移文件映射也不能证明不存在迁移程序。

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

请独立于被检查的存储，从经过审核的发布选择中获取 `trustedManifestSha256`。返回结果包含消费方制品、其原始生产者和目标、已验证的闭包，以及每个所请求文件的大小和 SHA-256。默认存储路径可通过 `releasesRoot` 覆盖。

检查过程会复用发布加载、有界解压和完整闭包验证逻辑。它支持与检查机器不同的目标环境，并且绝不会导入应用程序代码、启动所有者进程或记录安装状态。所请求的文件必须是物理常规成员。哈希计算采用流式处理；启用 `includeContents` 时，单个文件上限为 4 MiB，单次请求上限为 16 MiB。除启动入口外，最多可请求 64 个文件。无论检查成功还是失败，私有临时副本都会被清理移除。现有全树验证器的资源限制依然适用。

此检查仅证明归档相对于受信任清单的完整性，并不代表部署权限、发布门禁通过情况、应用程序行为或迁移安全性。未记录已编译启动入口、闭包或目标的旧版归档会被拒绝。共享加载器会验证所选发布版本中的所有归档，因此如果同级制品缺失或损坏，同样会拒绝此次检查。

### 匹配执行目标 {#match-the-execution-target}

经过校验的应用归档包含其编译后的代码、生产依赖、已安装的可选包以及解析后的对等依赖（peer dependencies）。构建时需指定目标操作系统、架构、Node 二进制文件和 libc。`omnitron release show <release>` 和 **发布 → 构建环境**（Releases → Built with）会显示该目标信息。较旧的清单会显示 *未记录目标*（Target not recorded）。JSON 输出中还会包含 Node 可执行文件的摘要。

应用拥有其完整的 SDK 和引导适配器。本地安装和远程安装会保留相同的归档依赖图：包字节内容、对等依赖、可选依赖和模块标识均保持构建时准入的状态。独立更新的所有者（owner）负责提供进程监管以及确切的 Node 可执行文件；它不会替换应用的 Titan 或 Omnitron 包。应用 SDK 提交与所有者提交是相互独立的标识，可以不同。

两条路径均使用相同的有界归档解压与闭包校验机制。在执行前，它们会校验归档摘要与大小、编译后的启动入口、私有包依赖图、完整负载、目标环境以及允许的 Node 选项。受检交付离线运行，不会重新安装依赖或重新绑定依赖图。若出现不匹配，操作将被拒绝并给出原因；请针对所需目标重新构建或修复声明的输入，而不要直接修改已安装的归档。

远程准入和受检交付使用同一经过身份验证的原生所有者探针（native owner probe）。它会校验已注册的监管器、存活进程、封闭运行时以及私有的 Netron 常驻执行协议 1（resident execution protocol 1）。该探针独立于控制器和 SSH 登录 Shell，直接使用所有者实际的 Node 可执行文件来度量目标环境。准入过程会将平台、架构、Node 版本、原生 ABI、可执行文件 SHA-256 以及 libc 与各产物生产方的记录进行比对。仅凭匹配的框架提交无法替代这项证据；不同的框架提交本身是有效的。

接收端后端从其经过认证的运行时中提供解压器；所有者提供执行绑定。在交付、注册和启动之前，系统都会检查所有者 ID、PID 和控制器纪元（epoch）。未知协议、耦合守护进程或已变更的授权都会导致操作被拒绝。这些检查保留了现有的角色和接收方隔离（recipient-fencing）要求；它们并非跨节点事务。较旧的所有者可以运行其应用自身兼容的 SDK，而无需声明较新的启动回执能力。

可选的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 设置必须与归档中记录的值匹配。额外的模块路径、加载器（loader）和预加载项（preload）无法通过认证。启动后，所有者会校验应用入口点、运行时以及已安装的文件树。启动回执使 CLI 和 Console 能够将交付历史与进程实际运行的发布版本区分开来。

### 在响应丢失后研判远程启动 {#remote-start-evidence}

连接中断会留下两个独立的问题：接收节点是否已启动应用？控制器能否确认当前正在运行的是哪个发布版本？在重复执行启动前，请检查接收方的启动回执、在线应用数量以及应用健康状态。

在 SSH 响应丢失后，控制器可以读取接收方作用域内的诊断信息。它能够区分结果待定、超时、守护进程连接丢失以及配置已变更等情况。部分启动状态中可能包含在线应用的数量。原始 CLI 输出保留在接收节点上。

当唯一尚未完成的检查仅为首次 Docker 健康探针时，置备（provisioning）过程最多可等待两分钟。在安装应用之前，它会核对相同的容器标识以及完整的置备结果。

### 固定本地栈 {#pin-a-local-stack}

本地栈可以将其应用代码与开发者的检出目录（checkout）分离开来。其选定的发布版本标识了后续启动时使用的归档与清单。已注册项目的配置仍然提供其工作目录、环境、数据位置和基础设施信息。从未选定过发布版本的栈将继续从其工作树启动。

准入检查会将配置的源码输入与发布版本对应的提交进行比对。相对导入可能会访问同一仓库中任意位置的同级配置或共享文件；这些文件以及随附的配置目录都会参与检查。被使用的符号链接及其解析后的目标路径会同时参与检查：仅更改符号链接本身无法静默切换到当前字节内容完全相同的另一份配置。每个被使用的链接都必须处于版本跟踪之下，包括目录路径中的链接；其解析后的目标必须位于同一仓库内，且不能是被忽略的源码输入。相同规则也适用于随附配置文件所使用的链接。未跟踪或逃逸出仓库的链接、被忽略的目标、仓库外部导入的代码，以及位于没有独立已验证绑定的 Git 子模块内的源码，均会被拒绝准入。

输入清单清点错误会中止准备工作，而不会静默缩减待检查文件的集合。普通的被忽略运行时文件（例如由配置显式读取的本机密钥）仍作为运行时输入，其字节内容不会对照发布提交进行校验。但此例外并不意味着被忽略的导入代码或被使用符号链接的被忽略目标可以获得准入资格。源码回执不会认证受信任的配置代码可能读取的每一个外部文件或服务。

1. 为本地执行目标构建项目发布版本。每个应用都需要一个打包入口和完整的生产依赖图。引导（bootstrap）应用必须解析其自身兼容的 Titan 和 Omnitron 适配器。默认情况下，打包后的引导文件为 `dist/bootstrap.js`。设置应用的 `releaseEntry` 可选择包内其他已编译的 JavaScript 文件。
2. 运行 `omnitron --json stack prepare-release <project> <stack> <release>`。准备阶段会校验归档并将其暂存到私有目录中。该操作可以在栈正常服务流量期间执行。成功的准备操作可能会报告 `prepared: true`、`ok: false`、`state: "requires-stop"`。这表示文件已就绪，但活动中的应用仍在使用先前的代码。对于独立拥有的本地栈，`declarations: "refresh-required"` 表示控制器需要获取此特定候选版本的声明信息，之后才能评估保留策略。管理员可在当前部署提供服务期间运行 `omnitron topology refresh <project> <stack> --release <release>`。请检查是否存在单应用级别的捕获失败。再次检查准入状态，并运行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在安排停机前审阅实际资源。仍需停机的部署编排（placement）依然会报告该状态。
3. 通过 `omnitron --json stack status <project> <stack>` 记录当前选定的版本，并约定应用维护窗口。若需保持数据库及其他栈容器持续运行，请先审阅 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，随后使用 `--review <digest>` 执行同一模式的操作。这将停止应用、禁用自动恢复，并保留基础设施所有权以及已选定的发布版本。请先确认每一份停止回执再继续。仅当审阅过的计划包含容器移除时，才省略 `--keep-infrastructure`。请保留先前的发布版本或工作树以便恢复。
4. 运行 `omnitron stack start <project> <stack> --release <release>`。验证应用就绪状态及针对具体源码的健康检查。随后的常规启动（包括控制器恢复）都会选择同一份清单。项目重载会保留物理发布入口。

控制器会将选定的 ID 和清单 SHA-256 存储在 SQLite 中。当应用定义发生变化时，所有者会使应用保持隔离（fenced）状态。如果所有者在切换期间丢失了确认消息，请先检查栈状态，再发出显式启动命令以完成操作。发布内容发生变更或缺失会阻止启动。

在测试控制器崩溃恢复之前，请检查新一代的 `execution.recovery.status` 是否为 `ready`。停止或启动应用都会使先前的证书失效。如果在下一个证书生成前发生崩溃，常驻所有者将继续为其应用提供服务，而监管器则会等待对账协调（reconciliation）。请参阅[后端崩溃后的恢复](./backend-handoff.md#recovery-after-a-backend-crash)。

如需回滚，请确认受影响的应用已停止，然后使用先前的发布 ID 运行相同的启动命令。如果原始源码来自工作树，请使用 `omnitron stack start <project> <stack> --working-tree`。该选择会影响后续重启。停机期间发生的数据库迁移、外部写入及到达的事件需要各自单独的兼容性与恢复方案。代码回滚不会还原这些数据。

本地固定版本要求在 macOS 或 Linux 上连接独立的执行所有者，并在构建时记录 Node 可执行文件摘要。由其他控制器拥有的分配资源（allocation）会从该控制器获取其发布版本。提供可变工作树静态目录的本地网关无法使用此发布版本选择机制。依赖归档外部脚本或符号链接的应用，必须先将该依赖打包后才能进行固定。

### 变更本地栈的应用 {#changing-a-local-stacks-applications}

当本地栈添加或移除应用时，请使用相同的发布准备、审阅后停止和显式启动流程。未固定版本的开发栈对其已注册配置使用相同的持有者契约。持有者必须通告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 与 Console 的发布准入界面会显示哪些保留的注册项将被退役。较旧的持有者在所选发布版本变更之前，会报告所需的持有者升级要求。

1. 保留先前的配置、发布版本以及数据恢复计划。准备新的配置和发布版本，包括任何导入应用的完整生产者归档。仅靠共享工作线程的脚本哈希并不足以固定其所导入的 SDK。
2. 审阅并完成**整个旧栈**的停止操作。其保留清单包含已从目标配置中移除的应用。当其数据库及其他容器必须保留时，请使用 `--keep-infrastructure`。
3. 显式启动新发布版本。持有者会校验确切的已停止代次、清理过时的源码监听、更新保留的定义，并退役目标依赖图之外的注册项。随后它会准入正常的按依赖顺序启动流程。日志、制品和基础设施均会被保留。
4. 验证每个应用的观测发布版本与健康状态。在控制器中断后，检查实际的持有者状态并显式重试已选定的启动操作。冷恢复会读取相同的 SQLite 选择记录。开机启动和自动恢复绝不会自行移除保留的应用。

如需回滚，请停止当前栈、恢复先前的配置，并显式选择其先前的发布版本。此前已退役的注册项会基于那些原始的密封制品重新创建。过时的计划、未确认的进程退出、未完成的操作或失败的持久化写入都会阻止该转换；它不会被视为成功的移除操作。

这样，一个独立的开发栈就可以提供 HMR，而共享服务栈则保留其密封的生产者依赖图。拆分现有的混合栈仍然需要对属于该旧栈的所有应用执行一次审阅后停止。这并不提供持久化的公开单应用停止或源码选择能力，也不会在不审阅受其影响的共享服务的情况下使整栈切换变得安全。

### 开发模式与选定的发布版本 {#development-mode-and-a-selected-release}

本地栈既可以运行其已注册的工作树，也可以运行选定的发布版本。使用本地主机、将项目检出目录作为 `cwd` 以及设置 `watch: true`，并不意味着正在运行的代码就来自该检出目录。请检查每个应用的观测发布标识和入口点。打包后的静态 Web 服务器不会运行 Vite 或提供 HMR；编辑检出目录无法更新该服务器。

当前的持久化选择作用于**整个栈**。`stack start --working-tree` 会更改该栈所有应用后续的启动方式，并且需要对该栈执行审阅后停止。`project reread` 会保留选定的发布版本。目前尚无在工作树代码与发布版本代码之间进行持久化单应用切换的机制。切勿私下替换已安装的载荷或重定义持有者条目来模拟此类切换：这样做会绕过版本选择机制，且在恢复时可能会丢失。

可靠的单应用转换需要在启动、重读和诊断中采用相同的持久化源码选择记录，并配合仅针对所选应用的持有者转换流程。它必须保留其他进程标识、能够经受控制器中断，并保留先前的源码以便回滚。在该契约尚未实现并通过资格验证之前，包含共享科研或生产服务的栈绝不能作为前端修复手段而切换至开发模式。

### 使用来自另一个项目的应用 {#use-an-application-from-another-project}

消费者可以固定来自独立构建的生产者发布版本中的某个应用。该生产者发布版本必须已存在于控制器发布存储中。使用 `omnitron --json release show <release-id>` 获取其 ID 和精确的 `manifestSha256`；Console 在 **Releases → Built with → Manifest SHA-256** 下显示相同的摘要。将这两个值记录在消费者配置中：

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

通过常规的 `omnitron release build` 命令构建消费者。它会检查生产者准入检查门控、归档大小与摘要、冻结入口、包源码以及执行目标。缺少这些记录的旧归档无法被导入。消费者别名会更改该应用在其所属栈中的名称；它不会重新构建归档或替换生产者的 SDK。消费者携带着精确的生产者清单字节及其归档，因此即使独立的生产者发布版本随后从存储中被移除，消费者依然保持自包含。嵌套导入会保留每一级生产者引用及其独立的门控结果。

在 **Releases → Artifacts** 中，展开某个应用的源码即可查看其生产者仓库与提交、SDK 提交、目标以及清单链。CLI 文本和 JSON 输出显示相同的逐应用溯源信息。消费者的顶层源码字段仍描述其自身的构建。这些都是已记录的构建输入；当前的启动观测结果仍位于 **Deployment state** 中。

导入的应用当前使用经校验的**本地**发布安装方式。按上述方式准备并选择消费者发布版本。生产者的 Node 可执行文件、ABI 和平台必须与本地执行持有者相匹配，且其自身的适配器及依赖项必须保留在归档内部。其默认工作目录是已安装的包目录。显式设置的 `cwd` 可以指向外部可变数据，但绝不能从开发检出目录重新引入运行时代码或依赖项。`releaseFrom` 条目也不能同时覆写 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或启用监听器。

准备阶段会在不执行生产者引导程序的情况下校验代码。在通过正常的应用生命周期获取其声明之前，前置条件和拓扑详情仍处于未知状态；未解析的导入会被显式报告。替换选定的发布版本时，迁移检查会比对实际的生产者包及其现有的迁移文件。缺少先前的溯源信息或已应用的迁移发生变更都会阻止更新。

在执行任何资源调配或注册变更之前，系统会拒绝导入应用的远程部署。远程部署需要由生产者捕获的部署声明以及兼容的远程持有者；本地导入并不授予这些能力。较旧的本地持有者可能会运行已校验的包，但不会报告启动回执。选定的发布版本和受检文件仍是有价值的证据，但两者都不会被呈现为已确认的当前进程标识。

### 在本地 Docker 服务中挂载发布制品 {#mount-a-release-artifact-in-a-local-docker-service}

当网关等服务需要应用制品中附带的文件时，请使用 `infrastructure.artifactVolumes`。例如，网关可以提供名为 `web` 的固定应用中的 `dist/public` 目录：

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

在 `apps` 中声明 `web`。当由网关提供其文件且该栈不应启动任何 web 进程时，请设置 `enabled: false`。发布构建器会包含所引用的制品、检查挂载声明，并记录任何已声明的迁移程序。构建首个消费者发布版本无需正在运行的栈或现有的消费者安装。

在启动栈之前，请准备并选择消费者发布版本。Omnitron 会校验已安装的载荷，并将其目录以只读方式挂载到 `target`。CLI 和 Console 中的栈诊断会列出仍在等待选择的对应应用、服务和目标。拓扑视图可以在其制品尚未安装前就显示已声明的服务。

### 读取正在执行的应用的溯源信息 {#read-the-executing-applications-origin}

打包后的应用可以使用公开的 `@omnitron-dev/omnitron/runtime` 入口点，将其持久化输出与准入启动时所用的字节关联起来。正常的 Omnitron 引导流程会在急切加载提供者初始化之前，通过 Titan 依赖注入提供 `RUNTIME_CONTEXT`。这不会为 Titan 本身增加对 Omnitron 的依赖。

`InstalledRuntimeContext` 具有两个显式状态：

| 状态 | 含义 | 应用行为 |
| --- | --- | --- |
| `verified` | 编译后的入口、已安装的载荷、SDK 绑定、Node 可执行文件及允许的选项均与私有安装回执相匹配。 | 将生产者与消费者标识随新输出一并记录。 |
| `unavailable` | 开发环境或遗留安装缺少兼容的溯源契约。 | 报告未知溯源，或拒绝需要溯源信息的操作。 |

格式错误的元数据、发生变更的载荷或不匹配的运行时会抛出 `RuntimeOriginVerificationError`。这些失败绝不会降级为不可用上下文。经校验的引导子进程必须从同一经检查的安装中加载编译后的模块。工作树开发模式保留其常规加载路径。

经校验的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 和 `observedAt`。导入的制品会保留原始生产者的发布版本、清单、归档、项目提交和 SDK 提交。消费者会单独记录选定的发布版本和应用别名。本地准备与远程回执生成使用相同的溯源映射。当兼容的持有者校验消费者绑定时，CLI 和 Console 会将其应用归类到该选定的发布版本下，并在展开的证据中保留各自的原始生产者。因此，同一消费者发布版本内的不同生产者不会被误认为冲突的部署。缺失或格式错误的消费者证据绝不会成为已确认的选择；遗留启动回执保留其原始含义。
远程导入仍受上述部署限制的约束。

`ownerAttestation` 显式为 `null`：启动时的载荷校验并不是进程持有者的启动回执，也不是对运行中内存的持续校验。较旧的持有者可能会在未报告其启动标识的情况下执行应用。应用 SDK 无法添加持有者不支持的能力。

对于独立编译的脚本，请在开始工作前调用 `verifyInstalledRuntime(new URL(import.meta.url))`。这会校验实际的脚本入口；环境变量、源码检出目录的 Git HEAD 以及包版本号均不能作为替代品。浏览器 DTO 可以使用来自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 和 `parseArtifactIdentity`，而无需导入文件系统或进程 API。解析仅校验这六个标识字段；它不会准入制品，也不能证明调用方提供了真实的元数据。

对于数据采集器，请在打开外部流之前使用该上下文提交一个摄取会话，并在下游处理过程中保留该会话标识。切勿使用当前聚合器的运行时重新标记历史数据行或其他生产者的消息。请保持缺失的历史证据处于显式状态。

### 打包项目特定的发布版本 {#package-a-project-specific-release}

当项目需要添加自己的签名清单或原生制品时，请使用无头的 `@omnitron-dev/omnitron/release-archive` 入口点。先用经过批准的文件填充一个全新的暂存目录，然后在添加清单之前生成哈希值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 会拒绝符号链接。归档写入器还支持用于依赖图的内部相对链接、对条目进行排序、保留可执行权限位并移除文件系统时间戳。当两个构建器同时完成时，排他创建机制会保护已存在的发布版本。

## 构建与检查 {#build-and-inspect}

注册项目并提交其 `pnpm-lock.yaml`。所选的项目提交决定了控制器如何获取框架。

- **软件包仓库。** 在工作区 importer 中声明 `@omnitron-dev/omnitron`。控制器会解析项目的仓库配置，对照锁文件中的 SHA-512 摘要校验原始归档文件，验证它们的共同源码提交，并检查已安装的包文件。无需在同级目录下准备 Omnitron 检出副本。归档文件必须包含完整的 `gitHead`；缺少该证据的旧版本包无法确认其框架提交。仓库凭据属于包管理器配置，而不是发布清单。
- **已提交的框架归档。** 工作区可以在 Git 中固定本地框架 tarball。请使用 `--omni-commit <sha>` 提供精确的源码提交。发布构建器会从所选源码独立构建该提交，将包内容与归档文件进行比对，检查其锁文件的 SHA-512 摘要，并校验已安装的包文件。不强制要求任何托管服务商或分支名称。由使用方项目编写的清单本身无法证明包的来源。
- **链接检出副本。** 进行框架开发时，将工作区链接指向单个 Omnitron 检出副本。控制器会从其纯净克隆构建这些链接的包。混用链接的框架包与来自包仓库的框架包会导致构建失败。

### 解读构建结果 {#read-the-build-result}

保留的清单表示打包已完成，但并不意味着该发布版本已通过所有检查。CLI 与 Console 会以相同方式解读记录的门禁（gate）与产物结果。`release build` 仅在每项已记录的检查均通过且无产物失败时以 **0** 退出；若有检查或产物失败则以 **1** 退出；若检查缺失或未完成（包括 `--skip-gates`、超时以及被终止的检查）则以 **2** 退出。失败的优先级高于未完成的检查。信号中断以及更早阶段发生的构建异常仍保留其常规的非零退出码。

Console 会将未成功的构建标记为失败，显示具体的门禁或产物失败原因，并保留其发布 ID、清单、日志及各项检查结果以供诊断。构建检查通过并不直接授予部署权限：在选择该发布版本时，仍会执行目标、来源、运行时、角色及生命周期准入校验。

### 选择 SDK 来源 {#choose-an-sdk-source}

仓库位置与信任机制是彼此独立的。Omnitron 使用 Git 而非托管服务商的 API 来检查源码历史。GitHub、GitLab、私有服务器、镜像仓库以及本地仓库均遵循同一契约。官方包的仓库仅为其元数据提供的默认值，而非平台强制要求。

在工作区 `package.json` 中，将项目默认配置放在其现有发布门禁旁边：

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

`repository` 用于指定实际的 SDK 来源。`ref` 为可选项：完整的 `refs/heads/...` 要求精确提交必须属于该分支；完整的 `refs/tags/...` 要求其匹配该标签。省略 `ref` 并不等同于默认使用 `main`。配置会从所选的项目提交中读取。来源选择遵循固定顺序：构建覆盖参数、已提交的 `omnitron.framework`，最后是锁定的框架包仓库元数据。不含仓库元数据的旧版包将使用构建器包所声明的仓库。除非显式指定了来源，否则链接开发模式会使用其链接的检出副本。无效的显式配置会直接失败，而不会静默回退到其他来源。

显式的单次构建覆盖会替换上述选择：

通过 Console 或 RPC 选择其他 SDK 仓库或提供任何非空环境变量覆盖时，必须在构建开始前具备有效的管理员会话并记录持久化审计意图。源码脚本以及针对 Git、包管理器或解释器的环境变量设置，均可能以控制器所在操作系统用户的身份执行代码。审计仅记录环境变量名称，绝不记录其值。空的环境变量对象不构成覆盖。操作员仍可使用已提交的来源配置与现有控制器环境来构建已注册项目。本地 CLI 以调用方操作系统用户的现有权限运行，但环境变量校验依然适用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

集成工具与浏览器表单可以使用 `@omnitron-dev/omnitron/release-source` 中的纯函数 `parseFrameworkSource` 来校验相同的请求。该函数会返回 `FrameworkSource` 契约，并拒绝未知字段、存在歧义的引用以及凭据；它不会拉取代码，也不会授予构建权限。

Console 的构建对话框在 **SDK source** 下提供了相同选项。常规构建无需填写额外字段。CLI 与 Console 会在构建进度中报告所选的仓库、引用以及精确提交。覆盖参数会随构建请求一并记录，生成的清单也会保留解析后的仓库、精确提交以及任何必需的引用。若当前不具备管理员权限，或旧版控制器未声明支持该功能，Console 会禁用覆盖选项；此类控制器将沿用其原有的来源选择行为。凭据必须保留在 Git 的 SSH 代理或凭据助手中；包含密码或 HTTP 令牌的 URL 会在记录请求前被拒绝。

包仓库下载使用 pnpm 自身的配置、认证机制及 HTTP 客户端。所选的纯净工作区提供 `pnpm-workspace.yaml` 和 `.npmrc`；用户级配置提供凭据，包括仅限用户的 `tokenHelper` 命令。作用域仓库、TLS 与代理选项遵循与冻结安装相同的优先级。下载校验绝不会执行包生命周期钩子或 `.pnpmfile` 钩子。原始压缩字节必须先与已提交的 SHA-512 摘要匹配，其内容才能用于确认包身份。

请在常规环境中运行控制器，不要设置诸如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 之类的 Git 仓库或对象重定向环境变量。源码校验会拒绝这些覆盖配置，因为它们可能改变实际被检查的仓库。发布执行器会继承环境中的既有变量键；若内部包仓库请求要求移除某个环境变量键，则在启动工作进程前就会被拒绝，部分环境变量集合不会被视为隔离的进程环境。Git 凭据助手与 SSH 配置仍然可用。

### 从本地源码构建 {#build-from-local-sources}

已注册项目的本地 Git 检出副本即可提供其所选提交；克隆这些本地输入时无需可访问的项目托管服务。当 SDK 提交仅存在于构建机上时，请显式指定本地 SDK 仓库：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

构建器仍会创建纯净克隆、执行冻结安装与声明的门禁检查，并校验归档内容。构建仍需要预先准备好的依赖或可访问的包仓库；选择本地 Git 并不会自动补齐缺失的包。若要进行完全离线构建，请先准备好这些依赖以及门禁检查所需的测试夹具。

源码发布状态是一项独立的构建时观测结果。本地仓库即使尚未发布到远端，也可以作为有效的构建输入。网络故障或提交祖先链不可用属于**未验证（unverified）**，而非提交未发布的证据。仅凭缓存的远程跟踪分支本身无法证明已完成发布。栈的 `release.requireOnRemote` 策略决定了部署前是否必须确认远端已发布。当该策略省略或设为 `false` 时，远端发布不是前置条件，但发布版本仍须满足所有其他要求。若显式设为 `true`，则会强制执行该校验，包括对导入的构建产物来源也是如此。来源覆盖不会跳过门禁检查、校验和检查或该策略。这些状态从不用于指示应用当前正在何处运行。离线使用还要求所选源码、依赖项及声明的门禁检查均在该环境中可用。

在 Console 的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 中，可以查看框架来源与包数量。在 CLI 中使用 `--json` 可检查记录的 npm 版本与完整性摘要。在远程栈上，来自包仓库的发布版本需要经过验证的执行所有者以及兼容的 Node 目标环境。其应用 SDK 保持为构建方所标识的精确打包依赖图，无需与执行所有者的 SDK 提交保持一致。仅升级后端可能会使旧版执行所有者继续管理这些应用。

发布准入校验通过与安装过程相同的已注册 SSH 凭据、主机校验及私有 Netron 端点来获取原生运行环境证据。它不会依据公开守护进程版本来推断兼容性，也不要求应用必须使用控制器的 SDK。当前的远程托管所有者探测支持 Linux systemd 安装；本地安装则在本地主机上校验其常驻执行所有者及原生可执行文件。执行所有者或控制器授权发生变更时，原有证明即告失效。若执行所有者不可用、目标环境不完整或存在耦合的守护进程，系统会在执行任何迁移或应用重启之前予以拒绝。请修复提示的问题条件并重新执行发布检查；仅修改构建戳记无法建立兼容性。

固定 `--project-commit` 以复现构建。对于链接来源，`--omni-commit` 用于选择修订版本；对于包仓库来源的包，它会校验其归档文件已固定的精确提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 会包含针对该栈网关环境的静态资源包。部署会保留正在运行及已停止的网关所挂载的构建目录，包括直接挂载某个构建目录的旧版网关。缺失的 `current-<project>-<stack>` 链接不会错误指向其他构建：原有的挂载目录仍会受到保护，不会被保留策略清理。当发布较新构建时，已打开的浏览器标签页仍可继续访问其带有内容哈希的静态资源。

`--keep-source` 会在构建成功后保留构建克隆副本。`--skip-gates` 会将门禁检查记录为未运行；它不会生成适用于要求这些门禁的栈的已验证发布版本。

若要将工作区现有的检查脚本作为发布门禁运行，请在工作区 `package.json` 中声明其脚本名称。例如，当两个脚本均存在时，可设置 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每个脚本都会按顺序通过 `pnpm run` 执行。若某个脚本失败或被中断，其后的所有门禁都会被标记为 `not-run`。每个工作区只能使用一种门禁定义方式；同时提供该列表与 `scripts/gates.mjs` 的项目将无法通过校验。

部署前请阅读门禁检查结果与产物列表。清单描述了构建了哪些内容；守护进程的审计轨迹则记录了栈实际采纳了哪个发布版本。

## 了解已构建的内容与正在运行的内容 {#understand-what-is-built-and-what-is-running}

一个项目拥有多个栈（stack）。发布版本（release）是一个已存储的构建，可部署到多个栈；构建或下载它并不会启动任何应用。请将以下观测结果区分开来：

| 证据 | 确立的内容 |
| --- | --- |
| 发布清单 | 源码提交、构建门禁及打包产物 |
| 当前栈清单 | 观测到的进程状态、应用数量与节点可达性 |
| 最近记录的部署 | 该栈最新的 `stack.start` 审计记录 |
| 证明 | 探针在哪个栈、何时测量了哪些指标 |
| Git 发布快照 | 构建时记录的源码发布结果；新构建会查询所声明的 origin |

在 Console 中选择项目并打开**发布版本**。**部署状态**会列出其各个栈、部署位置、正在运行/已配置的应用数量以及最近记录的部署。同样的视图也会出现在发布详情和栈详情中。栈链接与发布链接将这些视图关联起来。产物列表统计的是在所选项目筛选范围内、控制器上的存储占用，并非活跃部署的数量。**主机高负载**记录的是在检查完成时构建主机的五分钟平均负载高于其 CPU 核心数；门禁结果仍单独记录。

例如，`dev: stopped, Apps 0/6` 和 `test: running, Apps 6/6` 描述了两个已配置的栈，且只有远程栈正在运行。`test` 旁边的历史发布版本并不能证明在后续更新之后，这些进程仍在使用该构建。更新后的进程所有者（owner）会上报已验证的启动回执：发布版本 ID、原始清单 SHA-256、产物 SHA-256、启动 ID 以及验证时间会随每次进程观测一同传递。仅当每个观测到的正在运行的应用都具备完整且一致的启动证据时，Console 才会显示**启动发布版本已验证**。缺失的对等节点、旧版进程所有者、相互冲突的清单以及混合发布版本都会保持显式标记。回执标识的是启动时准入的产物，而不会持续检查已加载到内存中的代码。切勿根据最后一条审计记录、目录名称或构建缓存标记来推断启动身份。不可达的节点或失败的清单请求仍保持为未知状态，而不是已停止或空状态。启动回执信任节点本身、其进程所有者以及本地文件系统；它们并非针对已被入侵的主机或具有相同操作系统用户权限的其他进程的签名远程证明。

进程所有者还会独立于回执中的 `launchId` 上报应用当前的 `generation`。当进程所有者提供代次（generation）时，共享读取器要求这两者相互匹配。这覆盖了线程工作器、进程池以及没有单一主 PID 的纯工作器应用；`pid: null` 并不意味着此类应用已经停止。子进程替换会使当前回执失效。对于已安装的应用，自动替换会在派生进程之前重复执行原始可执行文件和加载器环境验证。成员关系稳定后，进程所有者会再次检查已安装的发布版本，并仅确认在整个检查过程中观测到的准确、存活的监控子进程（supervisor children）和池工作器（pool workers）。文件被更改、准入失败、工作器缺失或并发停止都会使原因显式保持为**未上报**。因此，正常的工作器回收无需重启整个应用即可重新获得已验证的回执。部分完成的扩缩容可以确认实际成员；就绪状态与请求的 worker 数量仍然是相互独立的观测项。

陈旧或格式错误的 `generation` 无法通过有效的正数 PID 来补救。不提供 `generation` 的旧版进程所有者会保留基于 PID 的读取方式；没有主 PID 的应用在更新后的进程所有者能够观测其启动之前，会一直保持为**未上报**。仅靠后端更新无法凭空构造出这一缺失的证据。对于分布式栈，每个物理副本都带有各自的 `generation` 和回执；聚合行绝不会替代不可用的副本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

这条只读命令使用与 Console 相同的模型。退出码 `0` 表示可用观测结果足以生成完整报告；`2` 表示证据不完整，包括当前发布版本未上报或历史/清单不可用；`1` 表示命令执行失败。JSON 输出会将 `inventory`、`history` 和每个栈的 `runningRelease` 分开列出。旧版 `list` 和 `show` 的 JSON 为了兼容性保留了 `deployedOn`，并通过 `deploymentEvidence: "audit-history"` 标明其含义。

当启动证据缺失或安装可能已发生变化时，请在栈的“部署状态”行中使用**检查已安装文件**，或在 CLI 中传入 `--inspect-installed`。这是一项面向查看者提供的显式只读操作；它绝不会在状态轮询期间运行，也绝不会重启应用。节点会将其读取绑定到进程所有者对进程、启动时间和入口点的最新观测结果，然后对保留的归档文件和当前引导文件（bootstrap）计算哈希。控制器会将归档的 SHA-256 **以及字节数**与每个匹配的项目清单进行比对。

检查结果会将保留的基础发布版本与已安装的修改区分开来。引导文件发生变更或上报的框架构建不一致会被标记为**已修改**。复用的产物可能匹配多个发布版本：所有候选项都会作为不明确匹配项保持可见。匹配的引导文件仅代表部分安装检查；其他文件和已加载的内存并未得到验证。磁盘观测结果绝不会生成启动回执。缺失的归档、不受支持的节点后端、不可用的构建标记、目录错误以及检查期间发生的变更都会保持显式呈现，而不会造成误匹配。JSON 会在不改变 `runningRelease` 的前提下新增一个独立的 `installed` 集合；存在修改、歧义或不完整检查时也会以状态码 `2` 退出。

检查操作设有边界限制：每个节点执行一次扫描，最多 32 个应用句柄、每次安装最多 8 个归档文件、单个归档不超过 512 MiB，且每个节点的归档输入总计不超过 2 GiB。归档子进程有 10 秒的超时限制和受限的输出；节点的磁盘工作有 45 秒的超时限制。一个栈最多检查 16 个节点，采用 4 个并发请求，并会报告因时间预算而被排除的所有节点。更大规模的安装或缺失的源码需要进行单独的完整性调查。不接受来自查看者的任何文件路径、环境变量或归档内容。

中性的**历史：test** 标签表示一次有记录的部署。**Git：已记录发布**表示清单中记录了正面的源码发布结果。**Git：未发布源码**表示记录了负面结果，包括显式声明为本地源码的情况。**Git：未验证**表示构建器无法确定发布状态。这些标签描述的是源码证据，而非是否在 localhost 上执行、产物存储的上传状态或 Git 服务器当前的可用性。

新构建会查询所声明 origin 当前的分支和标签。仅靠缓存的远程引用无法确立发布状态。较旧的清单会保留其构建器当时所做的较弱的远程跟踪观测结果；升级 Console 不会强化或重写这些回执。如需获取新的观测结果，请重新构建。现有的 `requireOnRemote` 栈策略会继续评估所记录的结果，从而确保升级不会静默使已固定的发布版本或回滚操作失效。

导入的配置会保留其运行时命名空间。部署状态会将该命名空间关联到规范的 project/stack，并选择最新的一条记录。冲突的记录或无效的时间戳会保留为显式的不确定状态；无需额外的项目注册。

浏览器安全的 `@omnitron-dev/omnitron/release-reading` 入口点为其他客户端导出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 和 `readSourcePublication`。它组合了现有的栈 API 与审计 API，不会执行任何置备、启动、停止或部署操作。

## 依赖项身份标识 {#dependency-identity}

对于本地 SDK 开发，请运行 `omnitron sdk init` 以安装或升级受管的 pnpm 钩子。在开发配置文件中，相对的 `file:` 和 `link:` 覆盖项会从消费方工作区解析，包括传递依赖。对于已发布的包请使用 `omnitron sdk registry`，对于已提交的归档文件请使用 `omnitron sdk vendored`。

本地捆绑包包含工作区包和本地 `file:` 归档覆盖项。它会向 pnpm 查询实际生效的覆盖配置，验证每个归档的包名，并将其版本与 SHA-256 记录到 `BUNDLE.json` 中。目标端将安装这些完全相同的字节。若归档缺失或位于其源工作区之外，构建将直接失败，而不会静默选用已发布的包。在捆绑包打包完成之前还会再次验证副本；在打包过程中修改归档会导致构建失败。归档内容、解析配置以及锁文件同样参与应用构建缓存，包括同版本替换的情况。

直接依赖和可选依赖使用与传递依赖消费方相同的覆盖项。注册表版本覆盖同样会被保留。特定于平台的二进制文件会在目标端安装；macOS 的 `node_modules` 目录树绝不会被复制到 Linux 上。将依赖项发布到 npm 后，请在部署前更新其版本号和锁文件，移除其本地归档覆盖项，并验证一次干净安装。

### 从注册表验证依赖项 {#promoting-a-dependency-from-npm}

对于协调一致的 Xec 或 Kysera 发布，请将每个精确版本与发布者保存的 SHA-512 进行比对。已接受的上传、分发标签（distribution tag）以及可下载的 tarball 可能会在不同时间点变为可见。请使用全新的缓存按包名和精确版本进行下载，以走与实际安装相同的索引路径。如果 npm 已接受上传但此次读取返回 `ETARGET`，请保留原始回执，并在注册表索引更新后重试读取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

将已下载字节的 SHA-512 同时与注册表完整性信息以及准备阶段回执进行比对。整批包全部匹配后，一并更新清单文件与锁文件。任何最小发布时长（minimum-release-age）例外都应仅限定于经过验证的精确包版本。使用相同的 Node 可执行文件、pnpm 版本和目标平台，从两个独立的干净检出目录各执行一次构建。比较运行时、应用归档及静态资源，然后针对目标运行时测试所生成归档的准入情况。线上已注册的发布版本将继续引用其原始摘要。

### 跟踪远程传输 {#following-a-remote-transfer}

在项目工作区中打开**部署**，或运行 `omnitron --json stack progress <project> [stack]`。每次远程栈启动都会为跨节点的置备与交付分配一个操作 ID。展开**传输详情**即可复制该 ID、时间戳或所选的发布版本。共享同一主机和应用名称的两个栈会各自保留独立的观测记录。每个栈、节点和应用的最新报告均保存在控制器内存中。早期版本的控制器可能会提供不含工作区标识的报告，Console 会将其收起在显式控件之后。请使用**审计**查看已记录的启动操作，并使用**发布版本**查看进程所加载产物的相关证据。

## 验证链接的源码检出 {#validate-linked-source-checkouts}

开发中的应用可以共享一个同级的 Omnitron 检出目录。发布构建器会通过固定提交的干净克隆来复现该相对目录布局。应用工具链可以通过仅限 Node 的 `@omnitron-dev/omnitron/source-layout` 入口点使用相同的验证逻辑：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

规划器会拒绝多个外部源码根目录、非工作区目标以及逃逸出隔离构建目录的布局。工具链还必须检查已安装的链接和包清单是否存在。已发布的依赖项不需要同级检出布局。切勿用允许的链接数量来替代此项验证：新增一个框架模块并不会改变布局本身是否可复现。

## 验证已部署的系统 {#verify-the-deployed-system}

认证记录了探针在指定技术栈上对发布版本的测量结果。仅凭构建成功并不足以证明已部署的应用能够正常运行。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 会在技术栈所在节点上暂存发布版本自带的探针，并在其部署租约下运行这些探针。探针的具体实现由项目提供。守护进程会记录运行结果以及探针来源的溯源信息。

若改为提交已收集的结果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

请使用单一输入模式：`--on-node` 或 `--from`。守护进程会根据部署历史检查认证的时效性。记录在案的探针失败结果仍视为失败；保存该结果并不会使其成为通过的门禁。

## 在机器之间迁移发布版本 {#move-a-release-between-machines}

在守护进程配置中配置 `releaseStore`，并将其凭据保存在保管库中。传输命令会使用该制品存储：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作会在本地使其可用之前先校验接收到的发布版本。`--root <dir>` 用于更改本地发布根目录。当发现存储损坏时，`push --repair` 会重写对象；这是一项显式修复操作。

### 构建节点上的私有 S3 {#private-s3-on-a-build-node}

一个 S3 存储桶可以服务于不同机器上的构建器。当构建器能够直接访问时，请使用其 HTTPS 端点。对于绑定到回环地址的 MinIO 服务，请在存储主机上的构建器中配置其本地端点；在其他构建器上，则在守护进程配置中添加指向同一存储桶的 SSH 路由。Omnitron 使用 Xec 为每次传输打开一个私有转发套接字。CLI、构建任务和 Console 共用同一套配置。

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

SSH 服务账号只需要允许本地转发到所声明的数字回环地址和端口。请将其密钥限制为仅允许访问该目标，并保持禁用 shell 会话、代理转发、PTY 以及远程转发。加密的私钥可以在 `ssh.passphrase` 中指定保管库条目名称。在启用路由之前，请通过节点注册信息或其他可信渠道验证 SSH 服务器指纹。S3 密钥独立控制访问权限：将写入方的权限范围限定在其所属项目的对象内，并仅授予读取方获取已验证发布版本所需的访问权限。

运行 `omnitron release preflight` 或打开 **Releases → Build a release** 查看已配置的目标位置。此项检查仅读取配置信息。要确认实际交付是否正常，请发布一个经过校验的发布版本，在另一台主机上拉取它并比对索引的 SHA-256 校验值。SSH 路由关闭会导致传输中止；重复执行该操作时会检查 S3 索引。除非配置了相应路由，否则不同机器上的回环端点指向的是各自独立的服务。在引入可选 SSH 配置或向共享存储桶写入格式 2 索引之前，请先升级所有参与的客户端。

对于共享存储，请为每个项目的前缀签发独立的写入方凭据，并为其使用方签发只读凭据。仅授予写入方对其项目对象的条件 PUT 和 GET 权限，并将管理员身份保留在存储主机上。在分配工作配置文件之前，请使用合成发布版本验证访问权限：读取方必须无法写入，构建器必须无法写入其他项目的前缀，且对已知索引的匿名 GET 请求必须失败。在每台参与主机上拉取后以及传输中断后，均应比对实际的索引摘要与归档字节。

仅用于转发的 OpenSSH 账号可配置 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 和 `MaxSessions 0`。请为该账号禁用 Unix 套接字转发与反向转发、代理转发、X11 以及 PTY 分配。为每个节点签发独立密钥，并确保该账号对已授权的公钥文件具有读取权限。确认实际生效的 `sshd -T -C` 策略，并分别测试允许与拒绝的目标地址。将 SSH 凭据和 S3 凭据分别保存在各自节点的保管库中。

请检查 S3 服务器的安全支持状态及其对条件写入的兼容性。2025 年 9 月归档的 MinIO Community 镜像在厂商安全公告所述的条件下会接受伪造的未签名尾部（unsigned-trailer）写入。隔离的存储桶和私有网络本身并不会验证请求签名。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可恢复制品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

不带 `--yes` 参数时，清理操作仅报告将被移除的内容。实际执行的清理会保护最新部署记录所指定的发布版本。如果该历史记录不可用，或所记录的发布版本没有身份标识，常规的清理执行将会拒绝运行。此项保护并不对当前进程身份进行认证；在删除之前，请显式保留用于恢复的制品，并排查带外（out-of-band）部署情况。

保留制品只是恢复工作的一部分。先前的应用程序还必须与当前数据模式（schema）保持兼容。参见 [生产就绪指南](../deployment/production-readiness.md)。

## 项目工具集成 {#project-tool-integration}

特定于应用的探针与账号工具归属于应用仓库。Omnitron 负责提供节点传输、部署协调以及容器地址。

容器环境变量使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 和 `<PROJECT>_GATEWAY_CONTAINER`。命名空间源自已注册的项目名称，将其转为大写并将标点符号替换为下划线。环境变量的值采用技术栈实际的容器前缀。因此，即使名为 `sample` 的项目其容器使用了自定义前缀，它仍会收到 `SAMPLE_PG_CONTAINER`。

这一契约使私有应用能够作为集成测试平台，而无需将其自身身份纳入框架的一部分。

运维侧的 TypeScript 工具可以从 `@omnitron-dev/omnitron/operations` 导入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 和 `StackInfrastructureManager`。这是一个服务端/CLI 入口点：请避免将其打包进浏览器产物，并由守护进程在其保管库中保存传输凭据。常规 CLI 和 Console 流水线仍然是运行和跟踪部署的接口。

### 验证部署回执 {#deployment-target}

流水线（Pipeline）在暂存构建产物后即可成功结束。要判断它是否同时激活了目标应用，请分别检查保存的目标与执行回执。`@omnitron-dev/omnitron/deployment-target` 中的辅助函数用于回答以下三个问题。

| 问题 | 检查项 |
| --- | --- |
| 这是预期的路由吗？ | `registeredDeploymentTarget` 会从单个无条件、无重试且无依赖的 Xec 步骤中读取 `OMNITRON_DEPLOYMENT_TARGET`。该目标绑定了项目、技术栈、节点 ID、运维提交（operator commit）、修订版本（revision）及制品摘要。节点必须与该步骤一致。 |
| 这是经过审阅的请求吗？ | `matchesDeploymentRequest` 会比对运行 ID 与流水线 ID、预期的定义修订版本、目标以及可选的审阅摘要。参数化运行不符合条件。 |
| 它报告已激活了吗？ | `deploymentConfirmed` 要求该次运行及单个 Xec 步骤均成功、退出码为零，且最后一行 JSON 仅包含 `status: "confirmed"` 和匹配的 `deployment`。 |

对限定范围发现（scoped discovery）的前两个结果使用 `checkedDeploymentCatalog`。它会拒绝来自忽略该范围的旧版控制器的无关记录。保存的路由不授予任何权限。有关当前进程状态，请参阅 [正在运行的发布版本](#understand-what-is-built-and-what-is-running)。

## 命令参考 {#command-reference}

| 命令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 构建固定项目提交和运行时提交的版本 |
| `omnitron release list` | 列出控制器制品与已记录的部署历史 |
| `omnitron release status <project>` | 查看技术栈分布、进程状态以及独立的部署历史 |
| `omnitron release show <id>` | 查看提交、门禁与制品信息 |
| `omnitron release attest <id>` | 为指定技术栈记录探针结果 |
| `omnitron release push <id>` | 上传至已配置的制品存储 |
| `omnitron release pull <id>` | 获取并验证已存储的发布版本 |
| `omnitron release prune` | 预览或执行保留策略清理 |

对命令使用 `--help` 可查看其完整的选项列表。

## 在不破坏运行中发布版本的情况下完成准备 {#prepare-without-damaging-the-running-release}

远程应用安装使用以包版本和制品摘要标识的独立目录。重新安装某个包版本不会清除当前正在运行的目录。传输失败、归档校验失败或目标检查失败时，现有应用文件都会保留在原位。已校验的发布版本绝不会在到达后现场安装包。显式的旧版开发包（bundle）路径有独立的安装与引擎检查；它不能作为被拒绝的已校验发布版本的回退路径。

安装回执记录了未修改的应用 SDK 与载荷、生产方与消费方身份、精确的执行目标以及物理所有者绑定。即使 SDK 字节完全一致，复用其他所有者的回执也会被拒绝。准备阶段不会求值任何应用模块。已安装的条目在执行引导自省或脚本之前必须先通过回执检查；缺失或被修改的回执绝不会静默将其降级为开发应用。

对于每个节点，所选的全部制品必须全部安装并迁移成功，之后才会发布新的启动定义。只要其中一项准备失败，该节点上的任何候选版本都不会被激活。此前已成功的迁移可能已经提交：这并非跨应用数据库的事务。请使用向后兼容的模式变更，并保留经过验证的数据库备份。

发布过程会保留所选部署之外的应用定义，在保留钩子的同时更新显式主机升级契约的发布路径，并通过原子文件替换写入私有启动文件。节点本地的私有注册快照支持在发布或注册失败后恢复之前的配置。多文件发布可能被中断；主机升级预检会拒绝不一致的配置。仅恢复配置本身并不能证明运行中的进程已回滚；请检查应用健康状态以及部署结果。

### 超前于运行中检出版本进行构建 {#published-source}

假设某个干净的已注册检出需要停留在修订版本 A，而其已发布分支已准备好构建修订版本 B。针对单次 `xec update stack-auto` 操作，可以在单独的私有策略中的 `builder` 下放置一个 `publishedSource` 对象。它严格接受三个字段。

| 字段 | 所需证据 |
| --- | --- |
| `localCommit` | A 的完整 SHA。当前检出的分支、其本地分支引用与 HEAD 必须一致。 |
| `commit` | B 的完整 SHA，它是派生自 A 的不同提交。本地远程跟踪引用与远程仓库通告的分支必须都指向 B。 |
| `remoteSha256` | 已批准拉取 URL 的小写 SHA-256（不含末尾换行符）。该远程仓库必须仅有一个拉取 URL 和一个完全相同的推送 URL。 |

签发方会从经过验证的跟踪引用构建干净的快照，而使已注册检出及其依赖保持原样。在分发之前，任一修订版本或远程仓库发生变更都会阻止此次更新。在评审、准备、激活以及响应丢失后的对账阶段，请始终使用同一份策略。事后分支发生变更无法说明已分发的某次操作是否真正执行。在做出下一步决策前，请先检查其回执。

该模式与 `--watch` 互斥。省略 `publishedSource` 即表示跟随本地分支。对于后端交接，请单独验证所有[历史挂载回执](./backend-handoff.md#historical-mounts)。

### 选择性测试、签发方构建与离线包 {#selective-tests-and-issuer-builds}

- **选择性测试预览与执行：** 在启动构建前，于固定修订版本上预览构建将会运行哪些测试门禁：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （传入返回的 `--test-scope <digest>` 会将该构建绑定至该精确选集；请注意，缺少 `--test-base` 历史的浅克隆无法证明受影响集合）。实现选择性门禁的项目会暴露 `scripts/gates.mjs --only=...`。导入生产方制品的栈还可以在 `StackReleaseRequirements` 中强制要求 `release.requiredProducerGates`。
- **签发方构建与离线注册表包：** 通过 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 将发布构建委托给已注册的签发方节点（或通过 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 检查构建计划）。对于无法访问在线注册表的 Linux x64 签发方构建，请通过 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供经过验证的离线镜像。
- **离线 Web 子树与原生 `sourceStamp` 校验：**
  `inspectReleaseArtifact` 会同时校验静态 Web 构建的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生制品的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **内置（vendored）SDK 采用与回滚准备：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 内置一个干净的 Omnitron 修订版本，并通过 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 采用它。在将消费方栈切换到新的注册表 SDK 发布版本之前，使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 准备其回滚快照。

### 不可变静态资源池 {#immutable-static-asset-pools}

为避免用户在前端部署前后一直保持标签页打开时遇到 `ChunkLoadError`，请将旧的带哈希资源保留在宿主机的不可变资源池 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每次请求都会声明 `(project, stack, app)` 所有者以及完整目录的 SHA-256 清单。发布过程会拒绝字节内容不同的 URL 冲突，记录用于崩溃恢复的持久化待处理清单，并对不存在的资源返回带有 `Cache-Control: no-store` 的真实 `404` 响应（绝不回退到 SPA HTML）。服务端部署脚本可以使用来自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（按所有者隔离）、`immutableAssetsRoot(owner)` 和 `publishLocalAssets`。

### 在旧站点继续提供流量的同时暂存网关 {#prepare-gateway}

对于直连网关，请在**首次** Files 投递期间请求暂存。在已完成构建且带有已评审应用策略的控制器检出中，于准备阶段停止以在切换前检查结果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

准备阶段会在原始站点保持在线的同时验证候选文件树。已有的准备记录会保留其原始输入。在激活阶段，`preserve` 转换会检查运行中的基础设施以及已评审的源树与目标树。回切操作也会检查所选代际。

如果发布版本修改了某个现有的 OpenResty 模块，通信双方都必须支持 `--stage-gateway-lua`。请在首次准备时将其与 `--stage-direct-gateway` 一同传入。挂载树中仅允许变更一个权限模式为 `0644` 的常规 `lua/<name>.lua` 文件。该目录必须保持以只读方式挂载在同一个网关容器中。

在保留的停止点期间，接收端会验证已挂载的字节内容、测试配置，并在验证通过后允许执行一次重载。它必须观察到同一主进程下存在稳定的替换工作进程。如果丢失响应或工作进程状态发生漂移，请保留两套构建、停止记录以及接收端日志。在执行其他操作之前先对该操作进行对账。不要重复执行重载。

如果直连网关上传在发布之前被拒绝，接收端 CLI 会以 `GATEWAY_UPLOAD_REFUSED` 退出并保留接收端日志，而不会修改线上选择器或运行中的应用。控制器和接收端 CLI 均可评审单次仅限静态内容的重试：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在评审和重试时请省略 `--stage-direct-gateway` 和 `--stage-gateway-lua`；Xec 会从准备日志中恢复原始暂存输入。评审会验证原始请求、接收端上两个已安装的应用树、线上选择器以及拒绝证据（protocol 1 会检查与归档大小及 SHA-256 匹配的单个未被修改的已拒绝上传；protocol 2 会验证类型化的拒绝封印）。重试仅暂存静态树，而不会重新安装应用、切换选择器或重载网关。

对于保留容器的本地工作树栈，请参阅 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以对照 Git 提交和线上挂载文件评审并证明单个本地 `lua/*.lua` 变更。

`omnitron fleet publish-assets` 会单独保留不可变公共资源。请选择一个节点 ID 或 `--local`，并通过 `--request` 提供所有者以及固定源清单。回执会报告新增和复用的文件数量。这可以让旧的带哈希代码块在版本切换期间持续对浏览器可用。

部署协议使用以已注册服务账户身份运行的隐藏接收端命令，在发布前采用私有 `0600` 归档描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）及描述符身份检查：`omnitron fleet verify-published` 验证两个已安装的应用树及所有者证据，`omnitron fleet probe-static` 检查服务账户与私有锁目录，`omnitron fleet receive-static` 通过标准输入流式接收并校验归档，`omnitron fleet review-static` 以只读方式检查拒绝证据，`omnitron fleet select-static` 检查或切换直连选择器，而 `omnitron fleet gateway-operation` 处理已批准的发布。请运行经过评审的部署工作流，而不是手动调用这些工作命令。请参阅[主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)。

对于需要暂存兼容同 SDK 回切版本（`xec recovery-handlers`）、验证历史注册表迁移程序（`reviewRegistryCliRelease`）以及协调已注册 PostgreSQL 数据所有者（`xec migrate-release`）的增量 PostgreSQL 迁移，请参阅[经过评审的增量 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

### 验证下一次守护进程启动 {#verify-daemon-startup}

在执行受控守护进程升级之前，Omnitron 会将当前服务清单与新守护进程将从磁盘加载的配置进行比对。如果缺少应用或存在过期发布路径，预检会在停止守护进程之前失败。派生（forked）守护进程的实际 Node 可执行文件会被捕获并复用于受控重启，而不会改变宿主机的全局 Node 链接。Systemd 升级会保留所捕获单元的运行时绑定。恢复之后，特定于应用的健康检查必须通过。

未配置运行时的新节点默认使用 Node 22.23.4。部署不会全局替换现有的运行时。在升级运行其他软件的宿主机时，请检查应用引擎兼容性，并使用显式限定作用域的运行时或监控器（supervisor）配置。
