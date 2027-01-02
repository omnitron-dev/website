---
sidebar_position: 1
id: "zh/community/contributing"
slug: "/zh/docs/community/contributing"
title: "贡献指南"
description: "配置源码仓库或文档仓库，并验证针对性的变更。"
locale: "zh"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# 贡献指南 {#contributing}

Omnitron 维护着两个公开仓库：

| 仓库 | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 运行时、软件包、监管器（supervisor）、CLI 和 Web 控制台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文档站点 |

每个仓库都有各自的包清单和锁文件，你可以独立选择它们的存放位置。文档源码检查需要接收一个单独获取的 Omni 检出目录路径作为显式参数；文档站点不会从父目录自动发现它。请将下文示例中的绝对路径替换为你自己的实际路径。

## 在运行时仓库中工作 {#work-on-the-runtime}

请按照你所构建软件包的[运行时要求](../getting-started/installation.md#prerequisites)准备环境，并使用工作区 `package.json` 中声明的 pnpm 版本。
运行涉及外部服务的测试需要安装 Docker。在安装依赖前，请先[检查软件包访问权限](../getting-started/package-registry.md#access)。该项目通过 Omnitron 注册表分发平台包和第三方依赖，常规安装无需账号。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在执行大范围工作区检查之前，请先运行相关软件包的针对性检查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 会检查 Node.js 实现以及所有服务端测试。`typecheck:tests` 则单独运行后一项检查。服务端测试夹具保留了后端的严格配置，并使用 Vitest 所采用的模块解析方式。`pnpm -F @omnitron/console typecheck` 会依据相同的 Prism 与浏览器契约，检查浏览器端实现及所有 Console 测试。这些命令都会在工作区 CI 的 typecheck 任务中运行。
成功执行的测试也必须满足其当前的公共类型定义；切勿通过类型断言（cast）掩盖过时的夹具字段或缺失的验证依据。

你可以直接将测试路径传递给 pnpm 脚本，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目录下的 `pnpm test` 会运行整个工作区测试套件。`pnpm test:ci` 会启动一个专用的 Compose 项目、运行该测试套件，并在测试成功或失败后清理测试资源。除了聚焦发布和安全门禁的检查外，CI 还会运行完整测试套件；通过局部检查门禁不能替代完整测试。如需在本地反复运行测试，请改用 `pnpm test:up` 和 `pnpm test:down`。在 CI 中，依赖 Redis 的测试套件同样使用真实的测试基础设施。`USE_MOCK_REDIS=true` 是显式的纯单元测试模式；Redis 不可用时不会静默回退到该模式。有关单元测试、集成测试和跨运行时测试的区别，请阅读[测试指南](../testing/index.md)。

## 同步更新依赖 {#update-dependencies-together}

请先在隔离的检出目录中更新包清单和锁文件，完成构建和测试后再变更正在运行的部署。请使用 `package.json` 中锁定的包管理器版本；较旧版本的 pnpm 无法读取 pnpm 12 生成的所有锁文件。
工作区在 `pnpm-workspace.yaml` 中维护解析规则、补丁以及显式的生命周期脚本权限。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

请仔细审查主版本迁移和 peer 依赖范围。跨主版本的传递性安全覆盖（override）需要针对实际调用的 API 进行兼容性检查；仅修改解析版本并不能证明其兼容。请保留包管理器的供应链安全检查，并审查针对特定版本的例外情况。请针对受影响的运行时、浏览器和 CLI 路径运行检查。

工作区采用 `pnpm-workspace.yaml` 中声明的提升式（hoisted）pnpm 布局（在 `package.json` 中将 pnpm 锁定为 `12.31.0`，并通过根级 `workspaces` 和 `overrides` 提供可选的 Bun 兼容性）。
它为知识库（KB）提取工具链启用了标准的 `bundledDependencies` 归档：`ts-morph` 及其依赖树会从经过测试的锁文件中打包，从而在发布的软件包中保留修正后的 glob 实现。使用方可以自行选择安装布局，无需 Omnitron 的工作区覆盖配置。更改工作区布局时，请使用 `pnpm install --frozen-lockfile` 重新安装；本地包管理器配置不得覆盖受版本控制的布局。

工作区将原生 TypeScript 7 编译器安装为 `@typescript/native`，并通过 `@typescript/typescript6` npm 别名将当前兼容的 Compiler API 安装为 `typescript`。`tsc` 使用原生编译器；ESLint 和基于 API 的工具则使用兼容包。两者均为开发工具，而非应用程序的运行时依赖。

`pnpm check:packages` 会打包每个公开工作区，并验证归档中是否存在所有声明的导出、类型、自包含源码映射以及命令入口点（`pnpm exec xec check-packages --archives <inventory.json>` 可直接验证已打包的发布清单，无需重新打包）。CI 会在构建完成后运行该检查。添加 `--install-consumer /absolute/new/directory` 可在三个独立安装环境中测试归档：CLI 运行时和 Lumen 各自使用常规的 `npm install`，完整 SDK 则使用 `npm ci` 从全新的锁文件安装。每个安装环境都会验证归档并审计其生产依赖。
发布准备工作要求通过该审计以及公开运行时检查，包括 TypeScript 提取和 SQLite 日志的读写。若审计不可用或报告了漏洞，发布准备将会失败；工作区本身的审计通过不能替代这项使用方检查。

当库需要内嵌某个开发依赖时，请将其精确名称列入 `package.json#tsup.noExternal`，并在 tsup 构建中使用该列表。源码检查会接受该构建输入；如果生成的文件中仍包含需要在使用方机器上安装该包的 JavaScript 导入或类型声明，归档检查将会拒绝通过。

Netron React 同时提供 ESM 和 CommonJS 声明。测试包利用 Node.js 22.12+ 原生的 `require(esm)` 支持来实现其 CommonJS 入口条件。请使用相同的软件包制品验证使用方应用，并确保 Titan 在每个应用中仅解析为单一实例。请保留先前的锁文件、制品和状态快照以便回滚。锁定了旧版运行时的不可变实验如果要使用升级后的环境，需要单独注册；直接替换其已记录的哈希值会改变实验本身，而非复现该实验。

Omnitron 工作区在其根清单中锁定了 Xec。包清单和已提交的锁文件标识了每个依赖项及其完整性校验。工作区配置声明了覆盖规则和补丁。复现旧版本构建时，请检查对应的带标签发布版（包括记录在 `vendor/` 下的任何归档文件）。更新这些输入项时，请运行依赖检查与软件包使用方检查；切勿向 Omnitron 添加第二套 SSH 传输实现。

自 Omnitron 0.4.13 起，备份恢复需要满足 Xec Core 0.13.2 的执行所有权契约（execution-ownership contract）。发布准备流程会在更改版本或启动构建之前，同时检查声明的应用依赖和已安装的软件包。本地隔离构建会在冻结安装（frozen install）后重复执行该检查。
更新该契约时，请先发布所需的 Xec 软件包并更新锁文件，然后再进行发布准备；缺少契约会明确失败。现有的已封装归档仍可在不重新构建的情况下进行检查或发布。仓库驱动程序仍然是锁定版本的已发布 CLI；本地构建的 Xec 二进制文件不能替代所需的已发布运行时契约。

基于 Omnitron 源码进行开发的使用方可以通过相对 `link:` 依赖指向同一个检出目录。请保持其包清单与工作区覆盖配置一致。发布构建器会使用干净的 Git 克隆来复现该布局，并检查每个框架链接是否都解析到所选的克隆目录中。pnpm 12 的锁文件分别为工具链和应用软件包包含独立的 YAML 文档；发布工具会跨这些文档读取应用导入图。

## 在文档仓库中工作 {#work-on-the-documentation}

将文档站点克隆到你选择的目录。使用已发布的渲染器来安装、预览或构建站点时，并不需要 Omni 源码检出目录：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

开发服务器启动后会输出其本地访问 URL。在提交变更前，请在文档站点仓库根目录运行以下检查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

生产环境构建会拒绝存在失效页面链接或失效锚点的情况。请使用 `pnpm serve` 针对生产构建测试搜索功能；本地搜索索引是在构建过程中生成的。

源码清单检查还需要使用 `src/data/api-index.json` 中记录的 Omni 源码修订版本。如果只是修改正文文案，以下命令会在指定位置创建一个处于该修订版本的独立源码检出目录。请从文档站点根目录运行这些命令，并为 `OMNI_SOURCE_DIR` 选择一个未使用的目标路径；它不必与文档站点共享父目录：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

这些清单检查无需安装或构建 Omni 运行时。如果你已有源码检出目录，请将 `OMNI_SOURCE_DIR` 设为该目录的绝对路径，先通过 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 验证其提交哈希，再从文档站点根目录运行 `pnpm check:source "$OMNI_SOURCE_DIR"`。

这些检查会将清单、CLI 命令、软件包子路径、默认值、服务名称和目录覆盖范围与源码进行比对，同时还会对照该检出目录的精确提交验证生成的 API 索引。不过，它们无法保证文档中的每个示例都能运行；请务必亲自执行你修改过的示例。

在为较新的公开 API 编写文档时，请将 `OMNI_SOURCE_DIR` 指向包含这些变更的干净、已提交的平台检出目录。在文档站点根目录运行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，并将生成的索引与指南修改一并审查。请在推送文档站点之前，先推送该精确的 Omni 提交：CI 会在验证文档之前先检出该提交，且声明链接也指向该提交。
未推送的源码修订版本在检出时会因 `upload-pack: not our ref` 而失败；请先推送经过审查的源码，然后重新运行检查，无需更改版本锁定。站点渲染器和在线示例仍使用文档站点锁文件中已发布的 Lumen 和 Prism 版本。

## 编写高质量文档 {#write-a-useful-page}

在开头先说明预期结果和前置条件。为可运行示例使用完整的文件名，并将代码片段明确标注为节选。凡是会影响读者的配置默认值、错误信息、生命周期行为及下一步操作，都应加以说明。

- 使用句首大写格式（sentence case）、显式标注代码块语言并使用相对链接。
- 仅在与实际依赖或集成相关时再提及第三方工具。
- 使用中性的示例名称和保留的示例域名。
- 链接到全新检出即可解析的公开源码路径。
- 将提案标注为 **Design RFC**，并与已发布的 API 区分开来。
- 将新页面添加到 `src/data/sidebars.json` 中，以便读者发现。

## 修改代码 {#change-the-code}

遵循软件包现有的代码约定和仓库规范。在重构过程中，请在同一次变更中移除被替代的实现、别名及其调用方。公共导出、测试和文档应同步更新；当公共契约发生变化时，请同时编写迁移说明。修复 Bug 时，请添加能够复现该故障行为的回归测试。

请显式使用纯类型导入（type-only imports），并为相对路径的 ESM 导入使用 `.js` 扩展名。请使用仓库配置的 lint 和格式化规则。

## 提交变更 {#submit-a-change}

在你修改的仓库中发起一个主题聚焦的 Pull Request。描述所解决的问题、变更后的行为以及你实际运行过的检查。当代码和文档需要协同变更时，请关联对应的文档 PR。

请使用具有描述性的约定式提交（Conventional Commits）标题，例如
`fix(titan-cache): invalidate tagged entries` 或
`docs(netron): explain HTTP startup`。

## 发布流程 {#release-process}

本仓库使用 Xec 作为脚本引擎。请通过 `pnpm install --frozen-lockfile` 安装的固定版本 CLI 运行已签入的配方；`pnpm release` 与 `pnpm exec xec release` 是同一个入口。无需临时发布环境或个人 shell 配置。

这些实现位于 `.xec/commands/` 目录中：`release`、`release-build`、`check-packages`、`reproduce` 和 `update`。它们直接向 Xec 注册各自的参数、选项以及更新子命令；不存在第二套参数解析器或备用发布脚本。请使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或具体子命令的 `--help`。未知选项、多余参数以及冲突的发布操作都会在执行前报错退出。

基于干净的 `main` 分支，选择一个尚未使用的稳定版本号 `VERSION`，并在 `CHANGELOG.md` 的 `## [Unreleased]` 下记录变更内容。然后检查包清单与发布计划。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

演练运行（dry run）会检查远程标签与包的可用性，但不会占用该版本号。若要执行完整发布，指定的发布人员需在操作主机上运行下一条命令。**该命令会推送源码和标签、发布软件包并创建 GitHub release。**它不会影响正在运行的服务。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 会在 GitHub 上请求执行 Linux 环境准备，并等待针对该精确提交所需的源码 CI 作业完成。在本地发布人员上传之前，Xec 会先校验已封装的构建批次和标签。最终的 `complete: true` 回执会在归档文件、版本号、Git 修订版本及发布说明全部检查通过后生成。`--published` 会独立于本地归档，将公共仓库元数据与 GitHub 标签及清单进行比对。

### 本地准备 {#prepare-a-release-locally}

如需将本地准备与后续发布分开执行，请从该精确源码提交开始。

```sh
pnpm exec xec release <version> --prepare
```

该命令会提交同步后的公共版本号，在隔离的源码导出目录中构建并检查包归档，并在消费端验收通过后创建本地附注标签。发布将直接使用这些已验收的归档文件。独立构建比对、CI 以及原生升级/回滚属于下方单独的运行时认证流程；npm 发布既不依赖该认证，也不会激活任何本地安装。

构建方（producer）仅构建并冻结其运行时一次。Xec 会对每个公共包仅打包一次，附加精确的源码溯源信息，对其进行校验（包括打包归档内自包含的 source map），并在消费端验收前保留由此生成的不可变构建批次。消费端检查会直接读取相同的归档字节流，绝不会重新打包替换。该契约依赖已发布的 Xec Ops。对于 Omnitron 0.4.51，工作区和 CLI 将兼容的 Xec 包固定在 `^0.13.11`。请保留已签入的 lockfile。

如果验收失败，请基于相同的干净提交和输入参数重新运行 `--prepare`。Xec 会校验 `producer.json` 和每一个归档文件，然后在全新的纯源码快照中执行验收。它会安装验证工具，但不会重新构建产物。只有在验收和清理均成功后，才会写入最终的 `release.json`。输入变更或归档损坏会被明确拒绝，而不会将其视为缓存未命中并静默触发另一次构建。

运行时认证会校验已验收的首次构建，并从全新检出与锁定依赖安装环境再执行一次构建。因此，准备阶段与运行时认证合计使用两次独立的干净构建。两次构建使用相同的提交、Node 版本、平台、架构、固定版本的 pnpm 以及构建策略，且均禁用构建缓存读取。环境变量采用显式替换而非叠加：仅选取必需的系统/工具/缓存配置及公共 Vite 输入变量，排除守护进程权限及外部环境中的 Turbo 凭据。回执会绑定环境与配置摘要、锁定版本的 lockfile 以及已安装的 Xec 驱动闭包，同时不会记录凭据值。`NODE_OPTIONS` 可用于设置资源和诊断限制，但不得向构建方注入外部加载器。两次构建都会在已签入的 pnpm 策略下运行待处理的依赖构建，且不恢复原生副作用缓存。封装后的运行时、Console 以及规范化包归档必须完全一致。若准备阶段凭证缺失、变更或不兼容，认证将立即中止。CI 和原生作业仍会各自执行面向目标环境的构建。当未提供准备结果时，独立的 `pnpm check:reproducibility` 检查门禁会自行执行两次全新构建。

在每次工作区构建中，`pnpm build` 会运行 `scripts/ci/workspace-build.mjs`，在同一个 Turbo 依赖图中请求 `build` 和 `build:titan`，并对照 `.turbo/runs/*.json` 校验计划任务和输入哈希，从而确保共享前置任务只运行一次，同时严格遵守已声明的执行顺序。在资源受限的构建器上需要隔离执行时，`pnpm exec xec verify --ci --serial` 会附带 `--concurrency=1` 和 `--workspace-concurrency=1` 运行验证套件。完整的工作区测试作业会先完成上述构建，再在设置 `TURBO_FORCE=true` 的情况下运行 `pnpm test:ci --only`：每个常规包测试都会在不恢复缓存结果的前提下执行，而其构建前置条件均已就绪。日常开发命令 `pnpm test:ci` 仍会自动构建前置依赖。这些改进消除了重复工作；整体发布耗时取决于已完成的本地及远程运行。

CI 可复现性作业会先安装完全相同的锁定工作区，然后再运行调用固定版本 Xec 引擎的 `pnpm check:reproducibility`。全新的运行器既不依赖全局安装的 Xec，也不依赖其他作业的构建输出。

为托管安装的升级迁移运行运行时认证：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 仅用于向 CI 推送该精确的源码分支；如果 Git 发布由其他流程单独处理，请省略该参数。独立构建比对、CI 以及原生升级/回滚会并发执行。`.xec/release-policy.mjs` 负责选择 CI 执行器和精确的 Node 版本。本仓库使用 GitHub Actions，但应用部署本身并不依赖 GitHub。

该认证会将每项结果绑定至候选提交、上一版本后端、策略及构建 Node 版本。它要求所有已配置的 CI 作业，以及在每个已配置的 Node 版本上的原生升级与回滚均通过。只有通过这些检查才能准许运行时更新；仅凭 npm 验收不足以满足要求。若工作流派发响应丢失，系统会根据已保存的意图进行对账协调；重复运行该命令不会触发重复派发。失败的原生运行将保持失败状态。请先排查原因，再显式重试对应的 GitHub 运行；恢复认证时，Xec 会观测其新的重试记录。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

准备阶段凭证保存在 `.release-artifacts/qualification/<commit>/preparation/` 目录下：运行时的 `BUILD.json` 记录了构建产物信息，而 `PREPARATION.json`、`sdk/` 和 `sdk-inventory.json` 仅在 Xec 封装好已验收批次后才会最终定稿。仅凭 `BUILD.json` 不具备消费端验收或发布授权效力。认证目录中还会保留包含各阶段凭证的 `qualification.json`，以及已验收独立构建的 `QUALIFICATION.json`、运行时归档和 SDK 归档。恢复执行时，已完成的阶段会被重新校验并复用。未完成的构建目录不构成有效回执。重复运行 `--qualify` 会继续执行该运行时认证，而不会发布软件包。

`pnpm exec xec release <version> --status` 用于检查已验收的 npm 归档和发布回执，不会触发构建、工作流派发或修改回执。它报告的是发布就绪状态，而非运行时激活就绪状态。

原生 CI 会保留实际经过测试的 Linux 运行时产物。Xec 会下载这些产物，校验其来源、运行记录、重试次序、归档校验和与运行时摘要，并使用 Omnitron 的归档校验器进行解压。如需使用外部构建卷，请将发布检出目录、临时目录及包管理器缓存置于该卷上。在 Unix 系统中，Xec 要求 `.release-artifacts` 及其版本目录必须为由发布操作员拥有且权限模式为 `0700` 的真实目录。最后请在 `origin` 指向项目仓库的该检出目录中完成发布。

包准备阶段会联合验证 CLI 与 Netron React、完整的公共 SDK，以及独立运行时的 Lumen。Lumen 的 SSR、MCP 和浏览器检查会使用已安装的包及其可选依赖。请检查 `.release-artifacts/<version>/<commit>/` 目录下的 `release.json`、SHA-512 摘要以及 `NOTES.md`。

发布已封装的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

发布过程会校验已验收的归档清单、规范的构建与验收回执、源码提交、配方、策略以及依赖 lockfile。缺少验收记录、清理未完成或凭证发生变更都会阻止发布。该步骤不会重复执行构建、消费端检查或运行时目录树哈希计算；发布进程可以使用与所记录构建环境不同的 Node 版本或系统环境。

只有受管的发布者才能上传已封装的归档。GitHub 工作流采用匿名方式下载依赖，因此无法执行发布。即使是单独准备的批次，本地操作员也必须先完成针对 `main` 上该精确修订版本的源码 CI 推送并确保成功。

### 注册表访问与恢复 {#browser-approval-for-a-package-batch}

保留原始版本提交、附注标签以及 `.release-artifacts/` 目录。使用 `pnpm exec xec release "$VERSION" --status` 判断仍有哪些步骤尚未完成。

| 观察结果 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一提交上重新执行原始的 `--ship --managed-registry` 命令，以定位已记录的 GitHub 请求。 |
| `awaiting-acceptance` | 重新执行 `--prepare` 进行本地准备。Xec 会复用已封装的归档包。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 会在推送标签前检查整个批次。 |
| `partial-publication` | 检查原始上传回执。在解决所有不确定状态后，配合准确的远程标签使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 通过 `--published` 进行验证。如果 GitHub Release 缺失，请单独进行恢复。 |

不确定状态的上传可能已经成功。继续操作前，请先向注册表运维人员确认已存储的版本。保持日志完整。通过二次上传进行测试并不安全。

要恢复缺失的 GitHub Release，请将 `CHECKOUT` 设置为原始标签干净检出目录的根目录，该目录需包含原始归档包、发布说明和回执。当前驱动会验证该标签和已下载的归档包，并可创建 GitHub Release，但无法上传软件包或修改现有 Release。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果在本地准备完成后验证（qualification）发现了缺陷，请在同一仓库的一个干净检出目录中保留已准备的提交及其原始归档包。在 `main` 上提交修复，然后从 `main` 运行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 会验证旧的已封装产物，拒绝存在任何发布日志或远程标签的情况，并在使用比较并交换（compare-and-swap）移除旧本地标签之前，将附注对象保留在 `refs/release-attempts/` 下。它绝不会修改 npm 版本或远程引用。随后在新提交上重新执行准备流程。对于已经提交的发布，必须按原样字节恢复继续，或改用新版本号。

### 托管控制器更新 {#managed-controller-updates}

Xec 通过 Omnitron 现有的生命周期 API 来协调更新。守护进程负责角色检查、不可变运行时固定（pin）、操作锁、进度跟踪和回滚。Xec 不会通过 SSH 停止服务，也不会实现另一套进程所有者。

在已通过验证的检出目录中，为所选的已注册远程节点准备已发布的版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

该方案会导入保留的原生运行时、暂存匹配的变体并返回持久化的 Omnitron 计划，但不会激活它们。请在应用前审阅该计划及其影响（传入 `--release <version>` 以匹配已审阅的计划；从托管注册表拉取时还需传入 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

若要在规划前验证已发布版本或拉取某个提交的运行时，请使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

被阻塞或处于不确定状态的操作会保留其回执，并返回非零退出状态码以及控制器的原因说明。迁移不兼容需要单独执行数据库过渡流程；该方案不会绕过此拒绝策略。

使用 `--request-id <uuid>` 可复用已知的规划请求。当激活响应丢失时，应检查或协调该 ID，切勿盲目重放激活操作。来自其他构建器的已验证运行时可通过 `--runtime <directory>` 提供。`--cli <executable>` 用于选择集群控制器 CLI。

对于已完成的本地开发批次，请使用原生 local-sync 命令（当本地技术栈范围未变化时可使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

准备阶段会返回监督进程、Console 以及确切本地技术栈选择的审阅信息。应用该摘要可能会重启这些应用；请先审阅影响范围和恢复限制。若发生中断，请检查状态。如果候选项已经在提供已审阅的状态，请使用 `local-sync --review <sha256> --reconcile`；它会在不重启任何服务的情况下完成完整验收观测。需要时，可使用 `local-sync --review <sha256> --rollback` 请求恢复。已过期的验收观测仍处于未确认状态，其本身不会授权再次重启。设置 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在批次之间保留已验证的构建。状态检查、协调与恢复均复用保留的证据，不会触发新的构建。辅助本地命令包括：`local-stage`（仅暂存候选产物而不应用）、`local-cleanup`（`--status` 用于检查构建缓存，或通过 `--installed --status` 和 `--installed --review <sha256>` 清理 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时，同时保护最新的 5 个版本、近期访问过的目录树以及活跃/回滚/Docker 引用）、`revalidate`（通过已封装的 `--reader-commit` CLI 运行 `stack revalidate --checkout-restart`）、`reattest`（确认单个本地项目的保留启动；`reattest` 和 `local-auto` 均接受与仓库对象格式匹配的完整 SHA-1 或 SHA-256 消费方提交，而 `--reader-commit` 和框架提交仍为 40 位 SHA-1，且 `local-auto` 会在准备前和激活前通过 `omnitron --json sdk status --project-dir <root> --stack <stack>` 验证任何单独接受的 `stack-reattest` `scopedReview` 交接），以及用于管理 Console 容器预留的 `local-sync --reserve-console` / `--discard-console`。干净的本地提交会在 `.runtime-build.lock` 下复用已验证的冻结 `node_modules` 目录树，同时构建空间检查会每 2 秒采样一次可用空间（包括自动检测 macOS 磁盘映像底层卷；可通过 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量的下限，该下限限制在 1–8 GiB 之间）。

对于无人值守的 Linux 部署以及直接冷态 A→C 主机系统替换，请使用统一的部署命令和启动器生成器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` 处理 `kind: 'platform'`（直接 A→C Linux 过渡）、`kind: 'owner'`（项目提供的带有主机入口维护的 `ownerAdapter`）以及已注册的技术栈策略（`stackAuto`）。`xec host-client` 会写入一个权限为 `0700` 的启动器，该启动器通过 `runuser` 放弃 root 权限，以运行已注册服务账号的 CLI。`xec publish-initial-runtime` 会验证/恢复或导入一个经过验证的 Linux x64 `v24.10.0` 初始安装分发包（其中固定了 `@xec-sh/linux-fs` `0.13.10`）到 `$OMNITRON_HOME/initial-node-catalog/<artifact>`，供 Console 中的 **Install Omnitron** 使用。

对于仅限后端的过渡，下面的独立命令会保留执行所有者。Xec 会运行已封装候选项自身的 Node 和 CLI，以便准入检查能够理解其要求；对于这些本地检查/应用操作，`--cli` 不能用旧版 CLI 替代：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

这些命令会保留执行所有者。所需的所有者（owner）、守护者（guardian）或架构（schema）过渡会由 Omnitron 报告，并必须遵循其各自经过审阅的计划；绝不会静默合并到后端更新中。当部署配置需要时，更新 Console 容器也是一项独立的服务操作。

CI 预演会针对回环注册表，通过真实的 Xec CLI 执行发布流程。它涵盖部分发布、延迟可见性、摘要冲突以及精确 Git 引用等场景。验证测试涵盖失败和跳过的任务、丢失的派发响应、恢复的构建以及不完整证据。更新测试则验证规划阶段无法激活后端，以及不会重复执行不确定的激活操作。

## 报告问题 {#report-a-problem}

请在 [源码 Issue](https://github.com/omnitron-dev/omni/issues/new) 中提供软件包版本、Node.js 版本、操作系统、预期行为、实际观察到的行为以及最小复现步骤。文档问题请在 [网站仓库](https://github.com/omnitron-dev/website/issues/new) 中报告。如需报告安全问题，请遵循[安全策略](./security.md)。

所有贡献均适用本项目的 MIT 许可证。
