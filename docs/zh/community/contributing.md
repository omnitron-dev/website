---
sidebar_position: 1
id: "zh/community/contributing"
slug: "/zh/docs/community/contributing"
title: "贡献指南"
description: "配置源码或文档仓库并验证针对性更改。"
locale: "zh"
canonicalId: "community/contributing"
canonicalSha256: "c4cce922706936e8"
---

# 贡献指南 {#contributing}

Omnitron 维护两个公开仓库：

| 仓库 | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 运行时、包、监控器、CLI 与 Web 控制台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文档站点 |

每个仓库都有各自的包清单与锁文件，你可以独立选择它们的存放位置。文档源码检查会将单独获取的 Omni 检出目录路径作为显式参数传入；文档站点不会从父目录自动发现该路径。请将下文示例中的绝对路径替换为你自己的路径。

## 参与运行时开发 {#work-on-the-runtime}

构建所需的包请遵循[运行时要求](../getting-started/installation.md#prerequisites)，并使用工作区 `package.json` 中声明的 pnpm 版本。
使用外部服务的测试需要 Docker。安装前请[检查包访问权限](../getting-started/package-registry.md#access)。本项目通过 Omnitron 注册表分发平台包与第三方依赖。常规安装无需账号。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在执行全工作区范围的检查前，先运行相关包的检查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 会检查 Node.js 实现及所有服务端测试。`typecheck:tests` 会单独运行后者。服务端测试夹具保留了后端的严格配置，并采用 Vitest 使用的模块解析方式。`pnpm -F @omnitron/console typecheck` 会依据相同的 Prism 和浏览器契约，检查浏览器实现以及所有 Console 测试。这些命令都会在工作区的 CI 类型检查任务中运行。能够成功执行的测试也必须符合其当前的公共类型定义；切勿通过类型转换来掩盖过时的夹具字段或缺失的依据。

直接将测试路径传递给 pnpm 脚本，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目录下的 `pnpm test` 会运行工作区测试套件。`pnpm test:ci` 会启动专用的 Compose 项目运行该套件，并在执行成功或失败后清理其测试资源。除了针对性的发布与安全门禁检查外，CI 还会运行完整测试套件；通过专项门禁并不能替代完整运行。若需在本地反复测试，请改用 `pnpm test:up` 和 `pnpm test:down`。依赖 Redis 的测试套件在 CI 中同样使用真实的测试基础设施。`USE_MOCK_REDIS=true` 是显式的纯单元测试模式；Redis 不可用时不会静默切换至该模式。有关单元测试、集成测试与跨运行时测试之间的区别，请参阅[测试](../testing/index.md)。

## 协同更新依赖 {#update-dependencies-together}

在更改正在运行的部署之前，请先在隔离的检出目录中更新清单与锁文件，随后执行构建与测试。请使用 `package.json` 中锁定的包管理器版本；较旧版本的 pnpm 无法读取 pnpm 12 生成的所有锁文件。工作区在 `pnpm-workspace.yaml` 中维护依赖解析规则、补丁以及显式的生命周期脚本权限。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

请仔细审查主版本迁移与对等依赖（peer）范围。跨主版本的传递依赖安全覆盖需要针对实际使用的 API 进行兼容性检查；仅更改其解析结果并不能保证兼容性。请保留包管理器的供应链检查，并审查特定版本的例外情况。对受影响的运行时、浏览器及 CLI 路径运行相关检查。

本工作区采用 `pnpm-workspace.yaml` 中声明的提升式（hoisted）pnpm 布局（在 `package.json` 中锁定了 pnpm `12.31.0`，并在根目录配置了 `workspaces` 与用于可选 Bun 兼容性的 `overrides`）。它为知识库（KB）提取工具链启用了标准的 `bundledDependencies` 归档：`ts-morph` 及其依赖树会从经过测试的锁文件中打包，从而在发布的包中保留已修正的 glob 实现。使用方可以自行选择安装布局，无需使用 Omnitron 的工作区覆盖配置。更改工作区布局时请使用 `pnpm install --frozen-lockfile` 重新安装；本地包管理器配置不得覆盖受版本控制的布局。

工作区将原生 TypeScript 7 编译器安装为 `@typescript/native`，并通过 `@typescript/typescript6` npm 别名将当前兼容的 Compiler API 安装为 `typescript`。`tsc` 使用原生编译器；ESLint 和基于 API 的工具则使用兼容包。两者均为开发工具，而非应用程序的运行时要求。

`pnpm check:packages` 会打包所有公开工作区包，并验证所有声明的导出、类型、自包含源码映射（source maps）和命令入口点均存在于归档文件中（`pnpm exec xec check-packages --archives <inventory.json>` 可在不重新打包的情况下校验已打包的发布清单）。CI 会在构建后运行该命令。添加 `--install-consumer /absolute/new/directory` 可在三个独立安装环境中测试这些归档文件。CLI 运行时和 Lumen 各自使用常规的 `npm install`，完整 SDK 则基于全新的锁文件使用 `npm ci` 进行安装。每次安装都会校验归档文件并审计其生产依赖。发布准备阶段要求通过该审计及公开运行时检查，包括 TypeScript 提取和 SQLite 日志的读写操作。审计不可用或报告存在漏洞都会导致发布准备失败；工作区本身的干净审计结果不能替代此使用方检查。

当某个库内嵌了开发依赖时，请将其精确名称列入 `package.json#tsup.noExternal` 并在 tsup 构建中使用该列表。源码检查会接受该构建输入；而归档检查则会拒绝任何在使用方机器上仍需依赖该包的 JavaScript 导入或类型声明。

Netron React 同时提供 ESM 和 CommonJS 类型声明。测试包利用 Node.js 22.12+ 原生的 `require(esm)` 支持处理其 CommonJS 入口条件。请使用相同的包产物验证使用方应用程序，并确保 Titan 在每个应用程序中仅解析为单一实例。请保留先前的锁文件、产物及状态快照以便回滚。锁定了较旧运行时的不可变实验若要在升级后的环境中运行，需进行单独注册；替换其记录的哈希值会改变实验本身，而非复现实验。

Omnitron 工作区在根清单中锁定了 Xec 的版本。包清单和已提交的锁文件标识了每个依赖项及其完整性校验信息。工作区配置声明了覆盖规则和补丁。复现旧版本构建时，请查看对应标签（tag）的发布版本，包括记录在 `vendor/` 下的任何归档文件。更新这些输入时，请运行依赖检查与包使用方检查；不要向 Omnitron 添加第二个 SSH 传输实现。

自 Omnitron 0.4.13 起，备份恢复需要满足 Xec Core 0.13.2 的执行所有权（execution-ownership）契约。发布准备在更改版本或启动构建之前，会同时检查声明的应用依赖与已安装的包。本地隔离构建会在冻结安装（frozen install）后重复此检查。更新该契约时，请在发布准备前发布所需的 Xec 包并更新锁文件；缺失契约会显式失败。现有的密封归档文件仍可在不重新构建的情况下进行检查或发布。仓库驱动程序仍使用锁定的已发布 CLI；本地构建的 Xec 二进制文件不能替代所需的已发布运行时契约。

基于 Omnitron 源码进行开发的使用方可以使用相对路径 `link:` 依赖指向同一份检出目录。请保持其清单与工作区覆盖配置一致。发布构建器会使用干净的 Git 克隆复现该布局，并检查每个框架链接都能解析到所选的克隆目录中。pnpm 12 锁文件为工具包和应用包分别包含独立的 YAML 文档；发布工具会跨这些文档读取应用导入器依赖图（importer graph）。

## 参与文档开发 {#work-on-the-documentation}

将文档站点仓库克隆到你选择的目录。使用已发布的渲染器安装、预览或构建站点时，不需要 Omni 源码检出目录：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

开发服务器启动后会输出其本地 URL。提交更改前，请在文档站点仓库根目录下运行以下检查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

生产构建会拒绝失效的页面链接和锚点。请使用 `pnpm serve` 针对生产构建测试搜索功能；本地搜索索引是在构建过程中生成的。

源码清单检查还需要 `src/data/api-index.json` 中记录的 Omni 源码修订版本。对于仅修改正文内容的更改，以下命令会在该修订版本处创建一个独立的源码检出目录。请在文档站点根目录运行这些命令，并为 `OMNI_SOURCE_DIR` 选择一个尚未使用的目标路径；它无需与文档站点共享同一父目录：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

这些清单检查无需安装或构建 Omni 运行时。若已有源码检出目录，请将 `OMNI_SOURCE_DIR` 设为它的绝对路径，并在文档站点根目录运行 `pnpm check:source "$OMNI_SOURCE_DIR"` 之前，先通过 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 验证其提交哈希。

这些检查会将文档中的清单、CLI 命令、包子路径、默认值、服务名称和目录覆盖范围与源码进行比对，同时还会依据该检出目录的精确提交验证生成的 API 索引。但它们不能证明所有文档示例都能正常运行；请自行执行你修改过的示例。

在为较新的公共 API 编写文档时，请将 `OMNI_SOURCE_DIR` 设为包含这些更改且干净、已提交的平台源码检出目录。在文档站点根目录下运行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，并连同指南更改一起审查生成的索引。请在推送文档站点之前先推送该精确的 Omni 提交：CI 在验证文档前会检出该提交，且声明链接也指向它。未推送的源码修订版本在检出时会因 `upload-pack: not our ref` 而失败；请推送经审查的源码并在不更改版本固定的情况下重新运行检查。站点渲染器与实时示例仍使用文档站点锁文件中已发布的 Lumen 和 Prism 版本。

## 编写高质量文档页面 {#write-a-useful-page}

首先说明预期结果与先决条件。可运行示例请使用完整的文件名，并将代码片段明确标注为节选（excerpt）。在影响读者操作的地方，请说明配置默认值、错误情况、生命周期行为以及下一步操作。

- 标题使用句首字母大写（sentence case），代码块显式标注语言，并使用相对链接。
- 保持第三方引用与实际依赖项或集成相关。
- 使用中性的示例名称和保留的示例域名。
- 链接到新检出目录能够解析的公开源码路径。
- 将提案标注为 **Design RFC**，并与已发布的 API 明确区分。
- 将新页面添加到 `src/data/sidebars.json`，以便读者发现。

## 修改代码 {#change-the-code}

遵循对应包的现有规范以及仓库说明。在重构过程中，请在同一项更改中移除被取代的实现、别名及其调用方。公共导出、测试与文档需同步更新；当公共契约发生变化时，请同时编写迁移说明。修复缺陷时，请添加一个能触发该失败行为的回归测试。

保持仅类型导入（type-only imports）的显式声明，并在相对路径 ESM 导入中使用 `.js` 扩展名。遵循仓库的 lint 与格式化配置。

## 提交更改 {#submit-a-change}

在你所修改的仓库中创建一个聚焦单一主题的 Pull Request。描述存在的问题、修改后的行为以及你实际运行过的检查。当代码与手册需要同步修改时，请关联对应的文档 PR。

使用具有描述性的约定式提交（Conventional Commits）标题，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 发布流程 {#release-process}

本仓库使用 Xec 作为脚本引擎。请通过 `pnpm install --frozen-lockfile` 安装的固定版本 CLI 运行已提交到仓库中的配方；`pnpm release` 与 `pnpm exec xec release` 是同一入口。无需临时发布工具或个人 Shell 配置。

具体实现位于 `.xec/commands/` 目录下：`release`、`release-build`、`check-packages`、`reproduce` 和 `update`。它们直接向 Xec 注册各自的参数、选项和 `update` 子命令；不存在第二套参数解析器或替代发布脚本。请使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或特定子命令的 `--help` 查看帮助。未知选项、多余参数以及相互冲突的发布操作会在执行前直接失败。

在干净的 `main` 分支上，选择一个尚未使用的稳定版 `VERSION`，并将变更记录到 `CHANGELOG.md` 中的 `## [Unreleased]` 下。然后检查包清单与发布计划。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

空运行（dry run）会检查远程标签和包的可用性，但不会预留该版本号。要执行完整发布，指定发布者需在操作机上运行下一条命令。**该命令会推送源码和标签、发布软件包并创建 GitHub Release。** 它不会影响正在运行的服务。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 会在 GitHub 上请求执行 Linux 环境准备，并等待该精确提交上所需的源码 CI 作业完成。在本地发布者上传之前，Xec 会校验已封存的批次与标签。最终的 `complete: true` 回执会在归档文件、版本、Git 修订版和发布说明校验通过后生成。`--published` 会独立于本地归档文件，将公共镜像源的元数据与 GitHub 标签及包清单进行比对。

### 本地准备 {#prepare-a-release-locally}

如需分步执行本地准备并在之后再发布，请从精确的源码提交开始。

```sh
pnpm exec xec release <version> --prepare
```

该命令会提交同步后的公共版本号，在隔离的源码导出目录中构建并检查包归档文件，并在消费端验收通过后创建本地附注标签。发布流程将使用这些已验收的归档文件。独立构建比对、CI 以及原生升级过渡/回滚属于下文所述的独立运行时准入验证（runtime qualification）；npm 发布不要求通过该准入验证，也不会激活本地安装。

生产者只构建并冻结一次其运行时。Xec 会对每个公共包仅打包一次，附加精确的源码溯源信息、执行校验（包括打包归档内部自包含的 Source Map），并在消费端验收前保留由此生成的不可变批次。消费端检查读取的正是这些相同的归档字节，绝不会重新打包替换。该契约依赖已发布的 Xec Ops。对于 Omnitron 0.4.47，工作区和 CLI 将兼容的 Xec 包版本固定在 `^0.13.11`。请保留已提交的锁文件。

如果验收失败，请基于相同的干净提交和输入重复执行 `--prepare`。Xec 会校验 `producer.json` 及所有归档文件，然后在全新的纯源码快照中重新运行验收。它会安装验证工具，但不会重新构建生产者。只有在验收和清理均成功后，才会写入最终的 `release.json`。输入发生变更或归档文件损坏会被明确拒绝，而不会将其视为缓存未命中并静默触发另一次构建。

运行时准入验证会核验已验收的首次构建，并从全新的检出目录和冻结依赖安装再执行一次构建。因此，准备阶段与运行时准入验证总共会执行两次独立的干净构建。两者使用相同的提交、Node 版本、平台、架构、固定版本的 pnpm 及构建策略，并禁用构建缓存读取。环境变量采用显式替换而非叠加：仅选取所需的系统/工具/缓存配置及公共 Vite 输入，同时排除守护进程权限和环境中的 Turbo 凭据。回执会绑定环境与配置摘要、冻结锁文件以及已安装的 Xec 驱动闭包，但不会记录凭据值。`NODE_OPTIONS` 可用于设置资源和诊断限制，但不得向生产者注入外部加载器。两个生产者均按仓库内已提交的 pnpm 策略执行待处理的依赖构建，且不恢复原生副作用缓存。封存的运行时、Console 以及规范化后的包归档文件必须完全一致。若准备阶段凭证缺失、被修改或不兼容，准入验证将中止。CI 和原生作业仍会各自执行针对目标平台的构建。未提供准备产物时，独立的 `pnpm check:reproducibility` 门禁检查会执行两次全新构建。

在每次工作区构建中，`pnpm build` 会运行 `scripts/ci/workspace-build.mjs`，在同一个 Turbo 任务图中请求 `build` 和 `build:titan`，并对照 `.turbo/runs/*.json` 校验计划任务与输入哈希，从而确保共享的前置构建只运行一次，同时严格遵守声明的执行顺序。在资源受限的构建器上进行隔离时，`pnpm exec xec verify --ci --serial` 会以 `--concurrency=1` 和 `--workspace-concurrency=1` 运行验证套件。完整的工作区测试作业会在完成该构建后，再结合 `TURBO_FORCE=true` 运行 `pnpm test:ci --only`：所有常规包测试都会在不恢复缓存结果的情况下实际执行，且其前置构建产物均已就绪。日常开发命令 `pnpm test:ci` 仍会构建前置依赖。这些改进消除了重复工作；实际发布耗时取决于本地和远程运行的完成情况。

CI 可复现性作业会先安装这一相同的冻结工作区，再运行 `pnpm check:reproducibility` 来调用固定版本的 Xec 引擎。全新的运行器不依赖全局安装的 Xec 或其他作业的构建产物。

为受管安装的升级过渡运行运行时准入验证：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 仅推送供 CI 使用的精确源码分支；若 Git 发布另行处理，可省略该参数。独立构建比对、CI 以及原生升级过渡/回滚会并发执行。`.xec/release-policy.mjs` 用于选择 CI 执行器和精确的 Node 版本。本仓库使用 GitHub Actions；而应用部署本身并不依赖 GitHub。

准入验证会将每项结果与候选提交、上一个后端版本、策略以及构建使用的 Node 版本绑定。它要求所有已配置的 CI 作业以及每个已配置 Node 版本上的原生升级过渡与回滚测试全部通过。运行时更新只有通过这些检查才能准入；仅通过 npm 验收并不足以满足要求。若工作流派发响应丢失，系统会依据保存的意图进行对账调和；重复执行命令不会触发重复派发。失败的原生运行将保持失败状态。请先排查原因，再显式重试 GitHub 运行；恢复准入验证时，Xec 会观测到其新的重试运行。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

准备阶段的凭证保存在 `.release-artifacts/qualification/<commit>/preparation/` 下：运行时的 `BUILD.json` 记录生产构建信息，而 `PREPARATION.json`、`sdk/` 和 `sdk-inventory.json` 仅在 Xec 封存已验收批次后才会最终落盘。仅有 `BUILD.json` 并不构成消费端验收或发布授权。准入验证目录中会保留包含各阶段凭证的 `qualification.json`，以及已验收独立构建的 `QUALIFICATION.json`、运行时和 SDK 归档文件。恢复执行时，已完成的阶段会经过重新校验并复用。未完成的构建目录不视为有效回执。重复运行 `--qualify` 会恢复本次运行时准入验证，而不会发布软件包。

`pnpm exec xec release <version> --status` 会检查已验收的 npm 归档文件和发布回执，但不会触发构建、工作流派发或更改回执。它报告的是发布就绪状态，而非运行时激活就绪状态。

原生 CI 会保留实际经过测试的 Linux 运行时产物。Xec 会下载这些产物，校验其来源、运行 ID、重试次数、归档校验和及运行时摘要，并使用 Omnitron 的归档校验器进行解压。如需使用外部构建卷，请将发布检出目录、临时目录及包管理器缓存置于该卷上。在 Unix 系统上，Xec 要求 `.release-artifacts` 及其版本目录必须是归发布操作员所有且权限为 `0700` 的真实目录。最后需在该检出目录中完成发布，且其 `origin` 应指向项目仓库。

包准备阶段会联合验证 CLI 与 Netron React、完整的公共 SDK 以及独立运行的 Lumen。Lumen 的 SSR、MCP 和浏览器检查会使用已安装的包及其可选依赖。请检查 `.release-artifacts/<version>/<commit>/` 下的 `release.json`、SHA-512 摘要以及 `NOTES.md`。

发布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

发布流程会校验已验收的归档清单、规范的生产者与验收回执、源码提交、配方、策略及依赖锁文件。若验收缺失、清理未完成或凭证发生变更，发布将被阻止。该阶段不会重复构建、消费端检查或运行时文件树哈希计算；发布过程可以使用与所记录生产者不同的 Node 版本或环境。

只有受管发布者才能上传已封存的归档文件。GitHub 工作流以匿名方式下载依赖，无法执行发布。即使对于单独准备的批次，本地操作员也必须确保 `main` 分支上该精确修订版的源码 CI 推送已成功通过。

### 注册表访问与恢复 {#browser-approval-for-a-package-batch}

保留原始版本提交、附注标签和 `.release-artifacts/` 目录。使用 `pnpm exec xec release "$VERSION" --status` 确定剩余步骤。

| 观察状态 | 下一步操作 |
| --- | --- |
| `waiting-for-preparation` | 在同一提交上重复执行原始的 `--ship --managed-registry`，以定位已记录的 GitHub 请求。 |
| `awaiting-acceptance` | 针对本地准备阶段重复执行 `--prepare`。Xec 会复用已封装的归档文件。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 会在推送标签前检查整个批次。 |
| `partial-publication` | 检查原始上传回执。在消除所有不确定性后，结合精确的远程标签使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 验证 `--published`。如果缺少 GitHub Release，请单独恢复。 |

不确定的上传可能已经成功。继续之前请先向注册表管理员确认已存储的版本。请保持日志完好无损。将二次上传作为测试手段是不安全的。

要恢复缺失的 GitHub Release，请将 `CHECKOUT` 设置为包含原始标签、原始归档文件、发布说明和回执的干净检出根目录。当前驱动程序会验证该标签及已下载的归档文件，并可创建 GitHub Release，但无法上传包或修改现有 Release。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果在本地准备之后认证环节发现了缺陷，请在同一仓库的干净检出中保留已准备的提交及其原始归档文件。在 `main` 上提交修复，然后从 `main` 运行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 会验证旧的已封装制品，拒绝任何发布日志或远程标签，并在使用比较并交换（compare-and-swap）移除旧本地标签之前，将附注对象保留在 `refs/release-attempts/` 下。它绝不会修改 npm 版本或远程引用。随后在新提交上重复准备流程。已经提交过的发布必须恢复其完全一致的字节内容，或使用新版本号。

### 托管控制器更新 {#managed-controller-updates}

Xec 通过 Omnitron 现有的生命周期 API 协调更新。守护进程负责角色检查、不可变运行时固定（pin）、操作锁、进度跟踪与回滚。Xec 不会通过 SSH 停止服务，也不会另外实现进程所有者。

在通过认证的检出目录中，为选定的已注册远程节点准备已发布的发行版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

该配方（recipe）会导入保留的原生运行时、暂存匹配的变体并返回持久化的 Omnitron 计划，但不会激活它们。应用之前请先审查该计划及其影响（提供 `--release <version>` 以匹配已审查的计划；从托管注册表拉取时还需加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

要在规划前认证已发布版本或拉取某个提交的运行时，请使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

被阻塞或不确定的操作会保留其回执，并返回非零退出状态码以及控制器的原因说明。迁移不兼容需要单独执行数据库迁移过渡；该配方不会绕过这一拒绝。

使用 `--request-id <uuid>` 复用已知的规划请求。当激活响应丢失时，请检查或协调该 ID，切勿盲目重放激活操作。来自其他构建器的已认证运行时可通过 `--runtime <directory>` 提供。`--cli <executable>` 用于选择集群控制器 CLI。

对于已完成的本地开发批次，请使用原生 local-sync 命令（当本地栈范围未变更时可使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

准备阶段会返回监控服务（supervision）、Console 以及精确本地栈选择方案的审查信息。应用摘要（digest）可能会重启这些应用；请先审查影响范围和恢复限制。发生中断后，请检查状态。如果候选项已经在提供已审查的状态，请使用 `local-sync --review <sha256> --reconcile`；它会在不重启任何服务的情况下观测完整的验收状态。需要恢复时，请使用 `local-sync --review <sha256> --rollback`。已过期的验收观测结果仍处于未确认状态，其本身并不能授权再次重启。设置 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在各批次之间保留已验证的构建。状态检查、协调与恢复均会复用保留的证据，不会启动新的构建。配套的本地命令包括 `local-stage`（暂存候选制品而不应用）、`local-cleanup`（使用 `--status` 检查构建缓存，或使用 `--installed --status` 和 `--installed --review <sha256>` 淘汰 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时，同时保护最新的 5 个版本、近期访问过的目录树以及活动/回滚/Docker 引用）、`revalidate`（通过封装的 `--reader-commit` CLI 运行 `stack revalidate --checkout-restart`）、`reattest`（确认单个本地项目的保留启动；`reattest` 和 `local-auto` 均接受与仓库对象格式匹配的完整 SHA-1 或 SHA-256 消费端提交，而 `--reader-commit` 和框架提交仍为 40 位 SHA-1），以及用于管理 Console 容器预留的 `local-sync --reserve-console` / `--discard-console`。干净的本地提交会复用 `.runtime-build.lock` 下经过验证的冻结 `node_modules` 目录树，而构建空间检查会每 2 秒采样一次可用空间（包括自动检测 macOS 磁盘映像的后备卷；可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高限定在 1–8 GiB 范围内的 1/64 容量下限）。

对于无人值守的 Linux 部署和直接冷态 A→C 主机系统替换，请使用统一的部署命令和启动器生成器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` 负责处理 `kind: 'platform'`（直接 A→C Linux 过渡）、`kind: 'owner'`（项目提供的带有主机入口维护功能的 `ownerAdapter`）以及已注册的栈策略（`stackAuto`）。`xec host-client` 会写入一个权限为 `0700` 的启动器，该启动器通过 `runuser` 放弃 root 权限，以运行已注册服务账户的 CLI。

对于仅后端的过渡，以下独立命令会保留执行所有者（execution owner）。Xec 会运行已封装候选项自带的 Node 和 CLI，使准入检查能够理解其要求；在这些本地检查/应用操作中，`--cli` 无法替换为更旧版本的 CLI：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

这些命令会保留执行所有者。需要执行的所有者、guardian 或 schema 过渡会由 Omnitron 报告，并且必须遵循其各自的已审查计划，绝不会静默合并到后端更新中。当部署配置要求时，更新 Console 容器也是一项独立的服务操作。

CI 演练会通过实际的 Xec CLI 针对回环注册表执行发布流程，涵盖部分发布、延迟可见性、摘要冲突以及精确 Git 引用等场景。认证测试涵盖失败和跳过的作业、丢失的调度响应、恢复的构建以及不完整证据等情况。更新测试则会验证规划阶段不会激活后端，且不确定的激活操作不会被重复执行。

## 报告问题 {#report-a-problem}

请在[源码 Issue](https://github.com/omnitron-dev/omni/issues/new) 中附上包版本、Node.js 版本、操作系统、预期行为、实际观察到的行为以及最小复现步骤。文档问题请在[网站仓库](https://github.com/omnitron-dev/website/issues/new)中报告。安全漏洞报告请遵循[安全策略](./security.md)。

所有贡献均采用本项目的 MIT 许可证。
