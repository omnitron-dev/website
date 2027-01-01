---
sidebar_position: 1
id: "zh/community/contributing"
slug: "/zh/docs/community/contributing"
title: "参与贡献"
description: "配置源码或文档仓库，并验证针对性变更。"
locale: "zh"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# 参与贡献 {#contributing}

Omnitron 维护两个公共仓库：

| 仓库 | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 运行时、软件包、进程监管器（supervisor）、CLI 和 Web 控制台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文档站点 |

每个仓库都有各自的包清单（package manifest）和锁文件（lockfile），你可以独立选择它们的存放路径。文档源码检查会将单独获取的 Omni 检出目录路径作为显式参数传入；文档站点不会从父目录自动发现该目录。请将下文示例中的绝对路径替换为你自己的实际路径。

## 参与运行时开发 {#work-on-the-runtime}

请根据所构建的软件包使用对应的[运行时要求](../getting-started/installation.md#prerequisites)，以及工作区 `package.json` 中声明的 pnpm 版本。
使用外部服务的测试需要安装 Docker。安装前请先[检查软件包访问权限](../getting-started/package-registry.md#access)。本项目通过 Omnitron 镜像源（registry）路由平台包和第三方依赖。常规安装无需账号。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在运行整个工作区级别的检查之前，请先运行相关软件包的检查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 会检查 Node.js 实现以及所有服务端测试。`typecheck:tests` 则单独运行后一项检查。服务端测试夹具（fixture）保留了后端的严格配置，并采用 Vitest 所使用的模块解析方式。`pnpm -F @omnitron/console typecheck` 会依据相同的 Prism 和浏览器契约，检查浏览器端实现以及所有 Console 测试。这些命令会在工作区 CI 的类型检查任务中运行。能够成功执行的测试还必须符合其当前的公共类型定义；请勿通过类型断言（cast）来掩盖已废弃的夹具字段或缺失的验证依据。

可直接将测试路径传递给 pnpm 脚本，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目录下的 `pnpm test` 会运行工作区测试套件。`pnpm test:ci` 会启动一个专用的 Compose 项目来运行该套件，并在成功或失败后清理其测试资源。除了针对性的发布与安全门禁之外，CI 还会运行完整套件；通过针对性门禁并不能替代完整测试的运行。如需在本地反复运行测试，请改用 `pnpm test:up` 和 `pnpm test:down`。依赖 Redis 的测试套件在 CI 中同样使用真实的测试基础设施。`USE_MOCK_REDIS=true` 是显式的纯单元测试模式；当 Redis 不可用时，系统不会静默回退到该模式。有关单元测试、集成测试和跨运行时测试之间的区别，请阅读[测试](../testing/index.md)。

## 协同更新依赖 {#update-dependencies-together}

请先在独立的检出目录中更新包清单和锁文件，完成构建与测试后，再变更正在运行的部署环境。请使用 `package.json` 中锁定的包管理器版本；较旧版本的 pnpm 无法读取 pnpm 12 生成的全部锁文件。工作区将解析规则、补丁以及显式的生命周期脚本权限保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

请审查主版本迁移及对等依赖（peer）版本范围。跨主版本的传递依赖安全覆盖（override）需要针对实际使用方的 API 进行兼容性检查；仅更改依赖解析版本本身并不能证明兼容性。请保留包管理器的供应链检查，并审查针对特定版本的例外情况。请针对受影响的运行时、浏览器和 CLI 路径运行检查。

工作区采用 `pnpm-workspace.yaml` 中声明的提升（hoisted）pnpm 布局（在 `package.json` 中锁定 pnpm `12.31.0`，并在根目录下配置 `workspaces` 和 `overrides` 以提供可选的 Bun 兼容性）。
它为知识库（KB）提取工具链启用了标准的 `bundledDependencies` 归档：`ts-morph` 及其依赖树直接从经过测试的锁文件中打包。这样可以确保已修正的 glob 实现保留在发布的软件包中。使用方可以选择自己的安装布局，无需使用 Omnitron 的工作区覆盖配置。更改工作区布局时，请使用 `pnpm install --frozen-lockfile` 重新安装；本地包管理器配置不得覆盖仓库中跟踪的布局。

工作区将原生的 TypeScript 7 编译器安装为 `@typescript/native`，并通过 `@typescript/typescript6` npm 别名将当前兼容的 Compiler API 安装为 `typescript`。`tsc` 使用原生编译器；ESLint 和基于 API 的工具使用兼容性软件包。两者均为开发工具，而非应用的运行时依赖。

`pnpm check:packages` 会打包每个公共工作区包，并验证归档中是否存在所有声明的导出、类型定义、自包含的 source map 以及命令入口点（`pnpm exec xec check-packages --archives <inventory.json>` 可在不重新打包的情况下验证已打包的发布清单）。CI 会在构建之后运行该命令。添加 `--install-consumer /absolute/new/directory` 参数可在三个独立安装环境中测试归档包。CLI 运行时和 Lumen 各自使用常规的 `npm install`。完整 SDK 则基于全新的锁文件使用 `npm ci` 安装。每次安装都会验证归档并审计其生产依赖。发布准备阶段必须通过该审计以及公共运行时检查，包括 TypeScript 提取和 SQLite 日志（journal）的读写检查。若审计不可用或报告了安全漏洞，发布准备将直接失败；工作区本身的审计通过不能替代这项使用方检查。

当某个库内嵌了开发依赖时，请将其精确名称列入 `package.json#tsup.noExternal`，并在 tsup 构建中使用该列表。源码检查接受该构建输入；而归档检查会拒绝任何在使用方机器上仍需依赖该软件包的 JavaScript 导入或类型声明。

Netron React 同时提供 ESM 和 CommonJS 类型声明。测试包针对其 CommonJS 入口条件使用 Node.js 22.12+ 原生的 `require(esm)` 支持。请使用相同的软件包构建产物验证使用方应用，并确保 Titan 在每个应用中解析为单一实例。请保留先前的锁文件、构建产物和状态快照以便回滚。锁定了较旧运行时的不可变实验若要在升级后的环境中运行，需要进行单独注册；替换其已记录的哈希值会改变实验本身，而不是复现该实验。

Omnitron 工作区在其根清单中锁定了 Xec。包清单和提交到仓库的锁文件共同标识每个依赖项及其完整性。工作区配置声明了覆盖规则（overrides）和补丁（patches）。复现旧版本构建时，请查看对应的带标签发布版本，包括 `vendor/` 下记录的所有归档文件。更新这些输入时，请运行依赖检查和软件包使用方检查；请勿向 Omnitron 添加第二种 SSH 传输实现。

自 Omnitron 0.4.13 起，备份恢复需要 Xec Core 0.13.2 的执行所有权契约（execution-ownership contract）。发布准备阶段会在更改版本或启动构建之前，同时检查声明的应用依赖和已安装的软件包。本地隔离构建会在冻结安装（frozen install）之后重复该检查。更新该契约时，请先发布所需的 Xec 软件包并更新锁文件，然后再进行发布准备；缺少契约将会显式失败。已封装的现有归档文件仍可直接检查或发布，无需重新构建。仓库驱动仍保持为已锁定的已发布 CLI；本地构建的 Xec 二进制文件不能替代所需的已发布运行时契约。

基于 Omnitron 源码进行开发的使用方可以使用指向同一检出目录的相对路径 `link:` 依赖。请保持其包清单与工作区覆盖配置一致。发布构建器会使用干净的 Git 克隆复现该布局，并检查每个框架链接是否都能解析到所选的克隆目录中。pnpm 12 锁文件为工具链包和应用包分别包含独立的 YAML 文档；发布工具会跨这些文档读取应用导入方依赖图。

## 参与文档开发 {#work-on-the-documentation}

将文档站点仓库克隆到你选择的目录中。使用已发布的渲染器安装、预览或构建站点时，不需要检出 Omni 源码：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

开发服务器启动后会打印其本地访问 URL。提交变更前，请在文档站点仓库根目录下运行以下检查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

生产构建会拒绝存在失效页面链接或无效锚点的页面。请使用 `pnpm serve` 基于生产构建测试搜索功能；本地搜索索引是在构建过程中生成的。

源码清单检查还需要 `src/data/api-index.json` 中记录的 Omni 源码修订版本。对于仅修改正文文本的变更，以下命令会在该修订版本上创建一个独立的源码检出目录。请在文档站点根目录下运行这些命令，并为 `OMNI_SOURCE_DIR` 选择一个尚未使用的目标路径；它不必与文档站点仓库共用同一个父目录：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

这些清单检查不需要安装或构建 Omni 运行时。如果已有源码检出目录，请将 `OMNI_SOURCE_DIR` 设为它的绝对路径，在文档站点根目录下运行 `pnpm check:source "$OMNI_SOURCE_DIR"` 之前，先通过 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 验证其提交哈希。

这些检查会将文档中的清单、CLI 命令、软件包子路径、默认值、服务名称和目录覆盖范围与源码进行比对，同时还会依据该检出目录的精确提交验证生成的 API 索引。它们并不保证每个文档示例都能直接运行；请务必亲自执行你修改过的示例。

在为较新的公共 API 编写文档时，请将 `OMNI_SOURCE_DIR` 设为包含相应变更且干净（clean）、已提交的平台源码检出目录。在文档站点根目录下运行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，并在审查指南变更的同时审查生成的索引。推送文档站点变更之前，请先推送该精确的 Omni 提交：CI 在验证文档之前会检出该提交，且声明链接也会指向该提交。未推送到远程的源码修订版本在检出时会因 `upload-pack: not our ref` 而失败；请推送已审查的源码，然后在不修改版本锁定的情况下重新运行检查。文档站点渲染器和交互示例仍会使用文档站点锁文件中已发布的 Lumen 和 Prism 版本。

## 编写高质量文档页面 {#write-a-useful-page}

请先说明预期结果和前置条件。对于可运行的示例，请使用完整的文件名；对于代码片段，请明确标注为片段。当配置默认值、错误信息、生命周期行为以及下一步操作步骤会影响读者时，应予以说明。

- 使用句首字母大写（sentence case）、明确指定代码块语言，并使用相对路径链接。
- 仅在涉及实际依赖或集成时引用第三方内容。
- 使用中性的示例名称和保留的示例域名。
- 链接到全新检出目录能够解析的公共源码路径。
- 将提案标明为 **Design RFC**，并与已发布的 API 区分开。
- 将新页面添加到 `src/data/sidebars.json` 中，以便读者发现。

## 修改代码 {#change-the-code}

请遵循对应软件包的现有约定和仓库规范。重构期间，应在同一次变更中移除已被取代的实现、别名及其调用方。请同步更新公共导出、测试和文档；当公共契约发生变化时，务必编写迁移说明。修复缺陷时，请添加一个能够触发原失败行为的回归测试。

请显式使用仅类型导入（type-only import），并在相对路径的 ESM 导入中使用 `.js` 扩展名。请遵守仓库的 lint 和格式化配置。

## 提交变更 {#submit-a-change}

在你修改的仓库中发起一个聚焦单一主题的 Pull Request（PR）。描述所解决的问题、变更后的行为以及你实际运行的检查项。当代码与手册需要同步修改时，请关联对应的文档 PR。

请使用具有描述性的约定式提交（Conventional Commits）标题，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 发布流程 {#release-process}

本仓库使用 Xec 作为脚本引擎。通过 `pnpm install --frozen-lockfile` 安装的固定版本 CLI 运行已检入的配方脚本；`pnpm release` 与 `pnpm exec xec release` 指向同一个入口。无需临时的发布工具或个人 Shell 配置。

具体实现位于 `.xec/commands/`：`release`、`release-build`、`check-packages`、`reproduce` 和 `update`。它们直接向 Xec 注册各自的参数、选项以及更新子命令；不存在第二套参数解析器或备选发布脚本。可使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或具体子命令的 `--help` 查看帮助。未知选项、多余参数以及相互冲突的发布操作都会在执行动作前直接失败。

在干净的 `main` 分支上，选择一个尚未使用的稳定版 `VERSION`，并在 `CHANGELOG.md` 的 `## [Unreleased]` 下记录变更。随后检查软件包清单与发布计划。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

试运行（dry run）会检查远程标签和软件包的可用性，但不会预留该版本号。要执行完整发布，指定的发布者在操作员主机上运行下一条命令。**这会推送源码和标签、发布软件包并创建 GitHub Release。** 它不会影响正在运行的服务。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 会在 GitHub 上请求执行 Linux 准备流程，并等待该精确提交上所需的源码 CI 作业完成。在本地发布者可以上传之前，Xec 会先校验封存批次（sealed batch）和标签。最终的 `complete: true` 回执会在完成归档文件、版本、Git 修订版本和发布说明检查后生成。`--published` 会独立于本地归档文件，将公共包注册表的元数据与 GitHub 标签及清单进行比对。

### 本地准备 {#prepare-a-release-locally}

若要分开执行本地准备与后续发布，请从该精确的源码提交开始。

```sh
pnpm exec xec release <version> --prepare
```

该命令会提交同步后的公共版本号，在隔离的源码导出目录中构建并检查软件包归档文件，并在使用方验收通过后创建本地附注标签（annotated tag）。发布过程将直接使用这些已验收的归档文件。独立构建比对、CI 以及原生切换/回滚属于下文独立的运行时资格验证（runtime qualification）；npm 发布既不需要该资格验证，也不会激活任何安装实例。

构建方仅构建并冻结其运行时一次。Xec 会将每个公共软件包打包一次，附加其精确的源码溯源信息，对其进行校验（包括打包归档内部自包含的 source map），并在使用方验收之前保留所生成的不可变批次。使用方检查直接读取这些完全相同的归档字节流，绝不会重新打包替代品。此契约要求已发布的 Xec Ops。对于 Omnitron 0.4.45，工作区与 CLI 将兼容的 Xec 软件包版本固定在 `^0.13.11`。请保留已检入的锁文件。

如果验收失败，请从相同的干净提交和输入条件重新执行 `--prepare`。Xec 会校验 `producer.json` 和每一个归档文件，然后在全新的纯源码快照中运行验收。它会安装验证工具，但不会重新构建产物。只有在验收与清理全部成功后，才会写入最终的 `release.json`。输入变更或归档损坏会触发明确拒绝，而不会将其视为缓存未命中并静默触发另一次构建。

运行时资格验证会核验已验收的首次构建，并从全新检出与冻结安装环境再执行一次构建。因此，准备阶段与运行时资格验证总共执行两次独立的干净构建。两者使用相同的提交、Node 版本、平台、架构、固定版本的 pnpm 以及构建策略，并禁用构建缓存读取。环境变量采用显式替换而非叠加的方式：仅挑选必需的系统/工具/缓存设置以及公开的 Vite 输入；排除守护进程权限信息与环境中的 Turbo 凭据。回执会绑定环境与配置摘要、冻结的锁文件以及已安装的 Xec 驱动闭包（driver closure），且不记录任何凭据值。`NODE_OPTIONS` 可用于设置资源和诊断限制，但不得向构建方注入外部加载器。两次构建都会在已检入的 pnpm 策略下运行待处理的依赖构建，且不恢复原生副作用缓存。封存后的运行时、Console 以及规范化后的软件包归档文件必须完全一致。缺失、变更或不兼容的准备证据将中止资格验证。CI 与原生作业仍会各自执行面向特定目标的构建。当未提供准备结果时，独立的 `pnpm check:reproducibility` 门禁会执行两次全新构建。

在每次工作区构建中，`pnpm build` 会运行 `scripts/ci/workspace-build.mjs`，在同一个 Turbo 任务图中请求 `build` 和 `build:titan`，并对照 `.turbo/runs/*.json` 校验计划任务和输入哈希，从而在保持声明顺序约束的同时确保共享前置任务只运行一次。在隔离资源受限的构建器时，`pnpm exec xec verify --ci --serial` 会使用 `--concurrency=1` 和 `--workspace-concurrency=1` 运行验证套件。完整的工作区测试作业会先完成该构建，然后再以 `TURBO_FORCE=true` 运行 `pnpm test:ci --only`：此时每个常规软件包测试都会在不恢复缓存结果的情况下执行，并且其构建前置条件均已就绪。日常开发命令 `pnpm test:ci` 仍会构建前置依赖。这些改进消除了重复工作；实际发布耗时则取决于本地和远程运行的完成情况。

CI 可复现性作业会先安装这一相同的冻结工作区，然后再运行 `pnpm check:reproducibility` 以调用固定版本的 Xec 引擎。全新的运行器不依赖全局安装的 Xec 或其他作业的构建输出。

为托管安装实例的切换运行运行时资格验证：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 仅会为 CI 推送该精确的源码分支；如果 Git 发布是单独处理的，请省略该参数。独立构建比对、CI 以及原生切换/回滚会并发执行。`.xec/release-policy.mjs` 负责选择 CI 执行器及精确的 Node 版本。本仓库使用 GitHub Actions；而应用部署并不依赖 GitHub。

资格验证会将每一项结果绑定到候选提交、旧版后端、策略以及构建使用的 Node 版本。它要求所有已配置的 CI 作业以及每个已配置 Node 版本上的原生切换与回滚全部通过。这些检查用于准入运行时更新；仅通过 npm 验收并不足以满足要求。若工作流派发响应丢失，系统会通过已保存的意图（intent）进行协调对账；重复执行该命令不会触发重复派发。失败的原生运行将保持失败状态。请先排查问题，再显式重试对应的 GitHub 运行；恢复资格验证时，Xec 会观测其新的重试记录。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

准备证据保存在 `.release-artifacts/qualification/<commit>/preparation/` 下：运行时的 `BUILD.json` 记录构建产出，而 `PREPARATION.json`、`sdk/` 与 `sdk-inventory.json` 仅在 Xec 封存已验收批次后才会最终定稿。仅凭 `BUILD.json` 并不构成使用方验收或发布授权。资格验证目录中保留了包含各阶段证据的 `qualification.json`，以及已通过验收的独立构建的 `QUALIFICATION.json`、运行时与 SDK 归档文件。恢复执行时，已完成的阶段会被重新校验并复用。不完整的构建目录不能作为已完成回执。重复执行 `--qualify` 会继续该运行时资格验证，而不会发布软件包。

`pnpm exec xec release <version> --status` 会检查已验收的 npm 归档文件和发布回执，而不会触发构建、派发工作流或修改回执。它报告的是发布就绪状态，而非运行时激活就绪状态。

原生 CI 会保留实际测试过的 Linux 运行时。Xec 会将其下载到本地，校验其来源、运行记录、尝试次数、归档校验和与运行时摘要，并使用 Omnitron 的归档校验器进行解压。如需使用外部构建卷，请将发布检出目录、临时目录及包管理器缓存均置于该卷上。在 Unix 系统上，Xec 要求 `.release-artifacts` 及其版本目录必须是由发布操作员拥有的真实目录，且权限模式为 `0700`。请在 `origin` 指向项目仓库的该检出目录中完成后续操作。

软件包准备阶段会联合验证 CLI 与 Netron React、完整的公共 SDK，以及单独验证 Lumen。Lumen 的 SSR、MCP 与浏览器检查会使用已安装的软件包及其可选依赖。请检查 `.release-artifacts/<version>/<commit>/` 下的 `release.json`、SHA-512 摘要以及 `NOTES.md`。

发布封存批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

发布步骤会校验已验收的归档清单、规范的构建方与验收回执、源码提交、配方、策略以及依赖锁文件。缺少验收记录、清理未完成或证据发生变更都会阻止发布。它不会重复执行构建、使用方检查或运行时文件树哈希计算；发布流程可以使用与所记录构建方不同的 Node 版本或环境。

只有受管的发布者才能上传封存归档文件。GitHub 工作流采用匿名方式下载依赖，无法执行发布。即使对于单独准备的批次，本地操作员也必须先完成 `main` 分支上该精确修订版本的源码 CI 推送并确保其成功。

### 注册表访问与恢复 {#browser-approval-for-a-package-batch}

请保留原始版本提交、附注标签以及 `.release-artifacts/` 目录。使用 `pnpm exec xec release "$VERSION" --status` 来判断剩余步骤。

| 观察结果 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一提交上重复执行原始 `--ship --managed-registry` 命令，以定位已记录的 GitHub 请求。 |
| `awaiting-acceptance` | 重复执行 `--prepare` 以进行本地准备。Xec 会复用已封装的归档文件。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 会在推送标签之前检查整批包。 |
| `partial-publication` | 检查原始上传回执。在消除所有不确定性之后，使用 `--resume --managed-registry` 并指定精确的远程标签。 |
| `registry-receipts-complete` | 验证 `--published`。如果缺少 GitHub 发布，请单独恢复该发布。 |

状态不确定的上传可能其实已经成功。在继续操作之前，请先与注册表维护者确认已存储的版本。请保持日志完整，切勿将二次上传用作测试，这样并不安全。

要恢复缺失的 GitHub 发布，请将 `CHECKOUT` 设置为包含原始标签及其原始归档文件、发布说明和回执的干净检出根目录。当前驱动程序会验证该标签和已下载的归档文件，并可创建 GitHub 发布，但无法上传包或修改现有发布。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果在本地准备之后通过资格验证发现了缺陷，请将已准备的提交及其原始归档文件保留在同一仓库的干净检出中。将修复提交到 `main`，然后从 `main` 运行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 会验证旧的已封装产物，拒绝任何存在发布日志或远程标签的情况，并在使用比较并交换（compare-and-swap）移除旧的本地标签之前，将附注对象保留在 `refs/release-attempts/` 下。它绝不会修改 npm 版本或远程引用。随后在新提交上重复执行准备流程。已经提交的发布必须以完全相同的字节恢复，或者使用新的版本号。

### 托管控制器更新 {#managed-controller-updates}

Xec 通过 Omnitron 现有的生命周期 API 协调更新。守护进程负责角色检查、不可变运行时固定（pin）、操作锁、进度跟踪和回滚。Xec 不会通过 SSH 停止服务，也不会实现另一套进程所有者。

在通过资格验证的检出目录中，为选定的已注册远程节点准备已发布的版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

该配方会导入保留的原生运行时、暂存匹配的变体并返回持久化的 Omnitron 计划，但不会激活它们。请在应用前审查该计划及其影响（传入 `--release <version>` 以匹配已审查的计划；从托管注册表拉取时，还需加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

要在规划前验证已发布版本的资格或拉取提交运行时，请使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

被阻塞或状态不确定的操作会保留其回执，并返回非零退出状态码以及控制器的原因说明。迁移不兼容需要单独执行数据库过渡；该配方不会绕过此拒绝。

使用 `--request-id <uuid>` 可复用已知的规划请求。在激活响应丢失后，请检查或协调该 ID，切勿盲目重放激活操作。来自其他构建器的已验证运行时可通过 `--runtime <directory>` 提供。`--cli <executable>` 用于选择集群控制器 CLI。

对于已完成的本地开发批次，请使用原生的 local-sync 命令（或在本地技术栈范围未变更时使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

准备阶段会返回对进程监管、Console 以及确切本地技术栈选择结果的审查信息。应用该摘要可能会重启这些应用，请先审查影响范围与恢复限制。中断后请检查状态。如果候选项已经在提供所审查的状态，请使用 `local-sync --review <sha256> --reconcile`；它会直接观测到完整验收结果而不会重启任何服务。需要时可使用 `local-sync --review <sha256> --rollback` 请求回退恢复。已过期的验收观测结果仍处于未确认状态，其本身不会授权再次重启。设置 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在各批次之间保留已验证的构建。状态查询、协调和恢复都会复用保留的证据，不会启动新的构建。辅助本地命令包括：`local-stage`（暂存候选产物而不应用）、`local-cleanup`（使用 `--status` 检查构建缓存，或使用 `--installed --status` 与 `--installed --review <sha256>` 清理 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时，同时保留最新的 5 个版本、近期访问过的目录树以及处于活动/回滚/Docker 引用状态的版本）、`revalidate`（通过已封装的 `--reader-commit` CLI 运行 `stack revalidate --checkout-restart`）、`reattest`（确认单个本地项目的保留启动状态），以及用于管理 Console 容器预留的 `local-sync --reserve-console` / `--discard-console`。干净的本地提交会复用 `.runtime-build.lock` 下已验证的冻结 `node_modules` 目录树，同时构建空间检查会每 2 秒采样一次可用空间（包括自动检测 macOS 磁盘映像的底层卷；可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量的下限，该下限限制在 1–8 GiB 之间）。

对于无人值守的 Linux 部署以及直接冷态 A→C 宿主机系统替换，请使用统一的部署命令和启动器生成器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` 处理 `kind: 'platform'`（直接 A→C Linux 过渡）、`kind: 'owner'`（项目提供的包含宿主机入口维护功能的 `ownerAdapter`）以及已注册的技术栈策略（`stackAuto`）。`xec host-client` 会写入一个权限为 `0700` 的启动器，通过 `runuser` 放弃 root 权限以运行已注册服务账号的 CLI。

对于仅限后端的过渡，下面的独立命令会保留执行所有者。Xec 会运行已封装候选项自身的 Node 和 CLI，从而使准入检查能够理解其要求；对于这些本地检查/应用操作，`--cli` 无法使用旧版 CLI 替代：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

这些命令会保留执行所有者。如果需要进行所有者、守护进程（guardian）或模式（schema）过渡，Omnitron 会报告该需求，且必须遵循其各自经过审查的计划；绝不会将其静默并入后端更新。当部署配置要求更新 Console 容器时，这也是一项单独的服务操作。

CI 预演会通过实际的 Xec CLI 针对本地回环注册表执行发布流程，涵盖部分发布、延迟可见性、摘要冲突以及精确的 Git 引用。资格验证测试涵盖失败和跳过的作业、丢失的派发响应、恢复的构建以及不完整的证据。更新测试则验证规划阶段无法激活后端，且不会重复执行状态不确定的激活操作。

## 报告问题 {#report-a-problem}

请在[源码仓库 Issue](https://github.com/omnitron-dev/omni/issues/new) 中附上包版本、Node.js 版本、操作系统、预期行为、实际观察到的行为以及最小复现步骤。文档相关问题请在[网站仓库](https://github.com/omnitron-dev/website/issues/new)中反馈。安全漏洞报告请遵循[安全策略](./security.md)。

所有贡献均遵循本项目的 MIT 许可证。
