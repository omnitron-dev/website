---
sidebar_position: 1
id: "zh/community/contributing"
slug: "/zh/docs/community/contributing"
title: "参与贡献"
description: "配置源码仓库或文档仓库，并验证聚焦范围的更改。"
locale: "zh"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# 参与贡献 {#contributing}

Omnitron 维护两个公开仓库：

| 仓库 | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 运行时、软件包、进程监督器（supervisor）、CLI 与 Web 控制台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文档站点 |

每个仓库都有各自的包清单与锁文件（lockfile）。可独立选择它们的存放路径。文档源码检查需要通过显式参数传入单独获取的 Omni 检出目录路径；网站仓库不会从父目录自动发现该目录。请将下方示例中的绝对路径替换为您自己的路径。

## 开展运行时开发 {#work-on-the-runtime}

请按照工作区 `package.json` 中声明的 pnpm 版本以及待构建软件包对应的[运行时要求](../getting-started/installation.md#prerequisites)准备环境。
使用外部服务的测试需要安装 Docker。在安装依赖前请先[检查软件包访问权限](../getting-started/package-registry.md#access)。本项目通过 Omnitron 软件包注册表路由平台软件包和第三方依赖。常规安装无需账号。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在执行全工作区范围检查之前，请先运行相关软件包的检查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 会检查 Node.js 实现及全部服务端测试。`typecheck:tests` 单独运行后者的类型检查。服务端测试夹具（fixture）沿用后端的严格类型设置，同时采用 Vitest 使用的模块解析方式。`pnpm -F @omnitron/console typecheck` 会依据相同的 Prism 和浏览器契约检查浏览器端实现及所有 Console 测试。这些命令都会在工作区的 CI 类型检查作业中运行。
成功执行的测试还必须满足其当前的公共类型定义；切勿使用类型断言来掩盖过时的夹具字段或缺失的验证依据。

直接向 pnpm 脚本传入测试路径，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目录下的 `pnpm test` 用于运行整个工作区的测试套件。`pnpm test:ci` 会启动一个专用的 Compose 项目，运行该测试套件，并在测试成功或失败后清理其测试资源。CI 除运行针对性的发布与安全门禁检查外，还会运行完整测试套件；单项门禁检查通过并不能替代完整运行。如需在本地反复运行测试，请改用 `pnpm test:up` 和 `pnpm test:down`。依赖 Redis 的测试套件在 CI 中同样使用真实的测试基础设施。`USE_MOCK_REDIS=true` 是一种显式的仅限单元测试的模式；当 Redis 不可用时，系统不会静默回退到该模式。请参阅[测试](../testing/index.md)，了解单元测试、集成测试与跨运行时测试之间的区别。

## 协同更新依赖 {#update-dependencies-together}

请先在独立的检出目录中更新清单文件与锁文件，完成构建与测试后，再变更正在运行的部署。请使用 `package.json` 中锁定的包管理器版本；较旧版本的 pnpm 无法读取 pnpm 12 生成的所有锁文件。工作区将解析规则、补丁以及显式的生命周期脚本权限统一保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

请仔细审查主版本迁移与对等依赖（peer dependency）范围。跨主版本的传递依赖安全覆盖（override）需要针对实际调用的 API 进行兼容性检查；仅修改依赖解析版本并不能证明其兼容。请保留包管理器的供应链检查，并审查特定版本的例外配置。同时针对受影响的运行时、浏览器及 CLI 路径运行相关检查。

工作区采用 `pnpm-workspace.yaml` 中声明的提升（hoisted）pnpm 布局。该布局为知识库提取工具链启用了标准的 `bundledDependencies` 归档打包：`ts-morph` 及其依赖树会从经过测试的锁文件中打包，从而在发布的软件包中保留修正后的 glob 实现。使用方可以自行选择安装布局，无需依赖 Omnitron 的工作区覆盖配置。更改工作区布局时，请使用 `pnpm install --frozen-lockfile` 重新安装；本地包管理器配置不得覆盖版本库跟踪的布局设置。

工作区将原生 TypeScript 7 编译器作为 `@typescript/native` 安装，并通过 `@typescript/typescript6` npm 别名将当前兼容的 Compiler API 作为 `typescript` 安装。`tsc` 使用原生编译器；ESLint 和基于 API 的工具使用兼容性软件包。这两者均为开发工具，而非应用程序的运行时依赖。

`pnpm check:packages` 会打包每个公开的工作区软件包，并验证所有声明的导出、类型及命令入口均存在于归档包中。CI 会在构建完成后运行该命令。添加 `--install-consumer /absolute/new/directory` 可在三个独立安装环境中测试这些归档包。CLI 运行时与 Lumen 各自使用常规 `npm install` 安装；完整 SDK 则使用 `npm ci` 从全新的锁文件安装。每次安装都会校验归档包并审计其生产依赖。发布准备阶段必须通过该审计以及公开运行时检查，包括 TypeScript 提取和 SQLite 日志（journal）读写测试。若审计不可用或报告存在漏洞，发布准备将失败；工作区本地干净的审计结果不能替代此使用方检查。

当某个库内嵌了开发依赖时，请在 `package.json#tsup.noExternal` 中列出其准确名称，并在 tsup 构建中使用该列表。源码检查会认可该构建输入；归档检查则会拒绝任何在使用方机器上仍需要该软件包的 JavaScript 导入或类型声明。

Netron React 同时提供 ESM 和 CommonJS 类型声明。测试包利用 Node.js 22.12+ 原生的 `require(esm)` 支持来实现其 CommonJS 入口条件。请使用相同的软件包构建产物验证使用方应用，并确保每个应用中 Titan 仅解析为单一实例。请保留之前的锁文件、构建产物与状态快照以便回滚。固定了较旧运行时的不可变实验若要在升级后的环境中运行，需单独注册一条实验记录；直接替换其记录的哈希值会改变实验本身，而非复现原实验。

Omnitron 工作区在根清单中锁定了 Xec 的版本。包清单与已提交的锁文件标识了每个依赖项及其完整性校验信息。工作区配置中声明了覆盖规则与补丁。复现旧版本构建时，请检出对应的标签发布版本，包括 `vendor/` 下记录的所有归档包。更新这些输入时，请运行依赖检查与软件包使用方检查；切勿向 Omnitron 添加第二套 SSH 传输实现。

自 Omnitron 0.4.13 起，备份恢复需要依赖 Xec Core 0.13.2 的执行所有权（execution-ownership）契约。发布准备阶段会在修改版本号或开始构建之前，同时检查声明的应用依赖和已安装的软件包。本地隔离构建会在冻结安装（frozen install）之后重复该项检查。更新该契约时，请在发布准备前先发布所需的 Xec 软件包并更新锁文件；若缺少契约，流程将显式失败。已有的封装归档包（sealed archive）仍可直接检查或发布，无需重新构建。仓库驱动程序仍保持为锁定的已发布 CLI；本地构建的 Xec 二进制文件不能替代所需的已发布运行时契约。

基于 Omnitron 源码进行开发的使用方可以通过相对路径的 `link:` 依赖指向同一个检出目录。请确保其清单文件与工作区覆盖配置保持一致。发布构建器会使用干净的 Git 克隆复现该布局，并检查每个框架链接均解析到所选的克隆目录中。pnpm 12 的锁文件为工具链软件包和应用软件包分别包含独立的 YAML 文档；发布工具会跨这些文档读取应用的导入方依赖图。

## 开展文档编写 {#work-on-the-documentation}

将网站仓库克隆到您选择的目录。使用已发布的渲染器安装、预览或构建网站时，无需检出 Omni 仓库：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

开发服务器启动后会打印其本地 URL。在提交更改前，请在网站仓库根目录运行以下检查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

生产环境构建会拒绝失效的页面链接与锚点。请使用 `pnpm serve` 基于生产构建结果测试搜索功能；本地搜索索引是在构建过程中生成的。

源码清单检查还需要 `src/data/api-index.json` 中记录的 Omni 源码修订版本。对于仅涉及正文的修改，以下命令会在该修订版本处创建一个独立的源码检出。请在网站根目录运行这些命令，并为 `OMNI_SOURCE_DIR` 选择一个尚未使用的目标路径；它无需与网站仓库位于同一父目录下：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

这些清单检查不需要安装或构建 Omni 运行时。若已有源码检出目录，请将 `OMNI_SOURCE_DIR` 设为它的绝对路径，在网站根目录运行 `pnpm check:source "$OMNI_SOURCE_DIR"` 之前，先用 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 校验其提交记录。

这些检查会将文档中的清单、CLI 命令、软件包子路径、默认值、服务名称以及目录覆盖率与源码进行比对，同时还会对照该检出目录的精确提交校验生成的 API 索引。但这些检查无法确保每段文档示例都能实际运行；请务必亲自执行您修改过的示例。

在为较新的公共 API 编写文档时，请将 `OMNI_SOURCE_DIR` 设为包含这些更改的干净、已提交的平台检出目录。在网站根目录运行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，并将生成的索引与指南变更一并审查。在推送网站仓库之前，请先推送该精确的 Omni 提交：CI 在验证文档前会先检出该提交，且声明链接也会指向该提交。未推送的源码修订版本在检出时会因 `upload-pack: not our ref` 而失败；请推送经审查的源码，并在不修改版本锁定的情况下重新运行检查。站点渲染器与实时示例仍然使用网站锁文件中记录的已发布 Lumen 和 Prism 版本。

## 编写高质量文档页面 {#write-a-useful-page}

首先说明预期结果与前提条件。可运行的示例请使用完整文件名，并对代码片段标注为节选（excerpt）。凡涉及影响读者的配置默认值、错误情况、生命周期行为以及下一步操作步骤，均应予以说明。

- 使用句首大写的标题风格（sentence case）、显式标注代码块语言并使用相对链接。
- 第三方引用应与实际的依赖或集成保持相关。
- 使用中性的示例名称与保留的示例域名。
- 链接到全新检出即可解析的公开源码路径。
- 将提案标记为 **Design RFC**，并与已发布的 API 区分开来。
- 将新页面添加到 `src/data/sidebars.json`，以便读者发现。

## 修改代码 {#change-the-code}

请遵循软件包现有的代码约定与仓库规范。重构时，请在同一次变更中移除被取代的实现、别名及其调用方。当公共契约发生变化时，请一并更新公共导出、测试与文档，并记录迁移说明。修复缺陷时，请添加能够复现该故障行为的回归测试。

请显式声明纯类型导入（type-only import），并在相对路径的 ESM 导入中使用 `.js` 扩展名。请使用仓库配置的 lint 与代码格式化规范。

## 提交更改 {#submit-a-change}

在您修改的仓库中发起一个聚焦单一主题的 Pull Request（PR）。描述所解决的问题、变更后的行为以及您实际运行过的检查。当代码与手册需要同步修改时，请关联相应的文档 PR。

请使用描述清晰的约定式提交（Conventional Commits）标题，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 发布流程 {#release-process}

本仓库使用 Xec 作为脚本引擎。通过 `pnpm install --frozen-lockfile` 安装的固定版本 CLI 运行仓库中的脚本方案；`pnpm release` 与 `pnpm exec xec release` 是同一入口。无需临时发布工具或个人 Shell 配置。

具体实现位于 `.xec/commands/`：`release`、`release-build`、`check-packages`、`reproduce` 和 `update`。它们直接向 Xec 注册各自的参数、选项和更新子命令；不存在第二套参数解析器或备用发布脚本。可使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或具体子命令的 `--help` 查看帮助。未知选项、多余参数以及相互冲突的发布操作会在执行动作前直接失败。

从干净的 `main` 分支出发，选择一个尚未使用的稳定版 `VERSION`，并在 `CHANGELOG.md` 的 `## [Unreleased]` 下记录变更内容。随后检查包清单和发布计划。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

空运行（dry run）会检查远程标签和包的可用性，但不会预留该版本号。要执行完整发布，请由指定的发布者在操作主机上运行下一条命令。**该操作会推送源码和标签、发布软件包并创建 GitHub release。** 不会影响正在运行的服务。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 会在 GitHub 上请求 Linux 环境准备，并等待该精确提交上所需的源码 CI 作业完成。在本地发布者上传之前，Xec 会先验证封存批次与标签。最终的 `complete: true` 回执会在归档文件、版本、Git 修订版和发布说明全部校验通过后生成。`--published` 会独立于本地归档，将公共仓库元数据与 GitHub 标签及清单进行比对。

### 本地准备 {#prepare-a-release-locally}

如果需要分开执行本地准备与后续发布，请从精确的源码提交开始。

```sh
pnpm exec xec release <version> --prepare
```

该命令会提交同步后的公共版本号，在隔离的源码导出环境中构建并检查包归档文件，并在消费端验收通过后创建本地附注标签（annotated tag）。后续发布将直接使用这些通过验收的归档文件。独立构建比对、CI 以及原生升级迁移/回滚属于下文独立的运行时资格认证流程；npm 发布不要求该资格认证，也不会激活任何安装。

构建方（producer）只会构建并冻结一次运行时。Xec 会为每个公共包打包一次，附加精确的源码溯源信息（provenance），进行校验，并在消费端验收前保留生成的不可变批次。消费端检查会直接读取相同的归档字节流，绝不会重新打包替代产物。此契约需要已发布的 Xec Ops。对于 Omnitron 0.4.43，工作区和 CLI 将兼容的 Xec 包版本固定在 `^0.13.10`。请保留仓库中已提交的锁文件。

如果验收失败，请基于相同的干净提交和输入参数重新运行 `--prepare`。Xec 会验证 `producer.json` 和每一个归档文件，然后在全新的纯源码快照中重新执行验收。它会安装验证工具，但不会重新构建产物。只有在验收与清理全部成功后，才会写入最终的 `release.json`。输入变更或归档损坏会触发显式拒绝，而不会当作缓存未命中并静默发起新一轮构建。

运行时资格认证（runtime qualification）会验证已通过验收的首次构建，并从全新检出与冻结安装中再执行一次构建。因此，准备阶段与运行时资格认证总共执行两次独立的干净构建。两者使用相同的提交、Node 版本、平台、架构、固定版本的 pnpm 以及构建策略，并禁用构建缓存读取。环境变量采用显式替换而非叠加：仅挑选所需的系统/工具/缓存设置及公开的 Vite 输入；排除守护进程权限和环境中的 Turbo 凭据。回执会绑定环境与配置摘要、冻结的锁文件以及已安装的 Xec 驱动闭包，但不会记录凭据值。`NODE_OPTIONS` 可以设置资源和诊断限制，但不得向构建方注入外部加载器。两个构建方都会按照仓库中的 pnpm 策略运行待处理的依赖构建，而不恢复原生副作用缓存。封存的运行时、Console 以及规范化后的包归档必须完全一致。缺失、变更或不兼容的准备阶段证据会中止资格认证。CI 和原生作业仍会各自执行针对特定目标的构建。未提供准备阶段产物时，独立的 `pnpm check:reproducibility` 门禁会执行两次全新构建。

在每次工作区构建中，`pnpm build` 会在同一个 Turbo 依赖图中同时请求 `build` 和 `build:titan`，从而使共享的前置任务只运行一次，同时严格遵守已声明的依赖顺序。完整的工作区测试作业会在完成该构建后，再以 `TURBO_FORCE=true` 运行 `pnpm test:ci --only`：每个常规包测试都会在不恢复缓存结果的情况下实际执行，且其构建前置条件均已就绪。日常开发命令 `pnpm test:ci` 仍会自动构建前置依赖。这些改进消除了重复工作；整体发布耗时取决于已完成的本地和远程运行时间。

CI 可复现性作业会先安装这一相同的冻结工作区，再运行 `pnpm check:reproducibility`（该命令会调用固定版本的 Xec 引擎）。全新的运行器不依赖全局安装的 Xec，也不依赖其他作业的构建输出。

为托管安装的升级迁移运行运行时资格认证：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 仅用于向 CI 推送精确的源码分支；如果 Git 推送由其他流程单独处理，请省略该参数。独立构建比对、CI 以及原生迁移/回滚会并发执行。`.xec/release-policy.mjs` 用于选择 CI 执行器和精确的 Node 版本。本仓库使用 GitHub Actions；应用部署本身并不依赖 GitHub。

资格认证会将每项结果绑定到候选提交、先前后端版本、策略以及构建使用的 Node 版本。它要求所有已配置的 CI 作业，以及在每个已配置的 Node 版本上执行原生迁移与回滚测试均全部通过。这些检查用于准入运行时更新；仅通过 npm 验收并不足以满足要求。若工作流派发响应丢失，系统会根据已保存的意图记录进行核对协调；重复运行该命令不会重复派发工作流。失败的原生运行会保持失败状态，请先排查问题，再显式重试 GitHub 运行；恢复资格认证时，Xec 会自动观察新的尝试结果。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

准备阶段的证据保留在 `.release-artifacts/qualification/<commit>/preparation/` 下：运行时的 `BUILD.json` 记录了构建产出信息，而 `PREPARATION.json`、`sdk/` 与 `sdk-inventory.json` 仅在 Xec 封存已验收批次后才会最终定稿。仅凭 `BUILD.json` 并不构成消费端验收或发布授权。资格认证目录还会保留记录各阶段证据的 `qualification.json`，以及通过验收的独立构建产出的 `QUALIFICATION.json`、运行时归档和 SDK 归档。恢复执行时，已完成的阶段会重新校验并复用。未完成的构建目录不构成完整回执。重复运行 `--qualify` 会继续此运行时资格认证，而不会发布软件包。

`pnpm exec xec release <version> --status` 会检查已验收的 npm 归档与发布回执，期间不会触发构建、派发工作流或修改回执。它报告的是发布就绪状态，而非运行时激活就绪状态。

原生 CI 会保留实际经过测试的 Linux 运行时。Xec 会下载这些运行时，校验其源码、运行实例、尝试次数、归档校验和与运行时摘要，并使用 Omnitron 的归档校验器进行解压。如需使用外部构建卷，请将发布检出目录、临时目录及包管理器缓存置于该卷上。在 Unix 系统上，Xec 要求 `.release-artifacts` 及其版本目录必须为发布操作员所有的真实目录，且权限模式为 `0700`。请在 `origin` 指向项目仓库的该检出目录中完成后续发布。

包准备阶段会联合验证 CLI 与 Netron React、完整的公共 SDK 以及独立运行的 Lumen。Lumen 的 SSR、MCP 和浏览器检查会使用已安装的软件包及其可选依赖。请检查 `.release-artifacts/<version>/<commit>/` 下的 `release.json`、SHA-512 摘要以及 `NOTES.md`。

发布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
```

发布阶段会校验已验收的归档清单、规范的构建方与验收回执、源码提交、脚本方案、策略以及依赖锁文件。缺少验收记录、清理不完整或证据发生变更都会阻止发布。该过程不会重复执行构建、消费端检查或运行时文件树哈希校验；发布进程可以使用与已记录构建方不同的 Node 版本或环境。

只有受管发布者才能上传已封存的归档。GitHub 工作流采用匿名方式下载依赖，无法执行发布操作。即使是单独准备的批次，本地操作员也必须确保 `main` 分支上对应精确修订版的源码 CI 已推送并成功通过。

### 注册表访问与恢复 {#browser-approval-for-a-package-batch}

保留原始版本提交、附注标签和 `.release-artifacts/` 目录。使用 `pnpm exec xec release "$VERSION" --status` 来确定剩余步骤。

| 观察状态 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一提交上重复执行原 `--ship --managed-registry` 命令，以定位已记录的 GitHub 请求。 |
| `awaiting-acceptance` | 针对本地准备重复执行 `--prepare`。Xec 会复用已封装的归档包。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 会在推送标签前检查整个批次。 |
| `partial-publication` | 检查原始上传回执。在解决所有不确定问题后，使用 `--resume --managed-registry` 并指定确切的远程标签。 |
| `registry-receipts-complete` | 验证 `--published`。如果 GitHub 发布版本缺失，请单独恢复。 |

状态不确定的上传可能已经成功。在继续操作前，请与注册表运维人员确认已存储的版本，并保持日志完整。通过第二次上传来进行测试是不安全的。

要恢复缺失的 GitHub 发布版本，请将 `CHECKOUT` 设置为原始标签干净检出目录的根目录（需包含原始归档包、说明和回执）。当前驱动会验证标签和已下载的归档包，并可创建 GitHub 发布版本，但无法上传软件包或修改现有发布版本。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果在本地准备后验证阶段发现缺陷，请在同一仓库的干净检出目录中保留已准备的提交及其原始归档包。将修复提交到 `main`，然后从 `main` 运行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 会验证旧的已封装产物，拒绝存在发布日志或远程标签的情况，并在使用比较并交换（compare-and-swap）移除旧本地标签之前，将附注对象保留在 `refs/release-attempts/` 下。它绝不会更改 npm 版本或远程引用。之后请在新提交上重复准备流程。已经提交的发布必须使用其完全一致的字节恢复流程，或使用新版本号。

### 托管控制器更新 {#managed-controller-updates}

Xec 通过 Omnitron 现有的生命周期 API 协调更新。守护进程负责角色检查、不可变运行时固定、操作锁、进度跟踪和回滚。Xec 不会通过 SSH 停止服务，也不会实现另一套进程所有者。

在已验证的检出目录中，为所选的已注册远程节点准备已发布的版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

该配方会导入保留的原生运行时、暂存匹配的变体并返回持久化的 Omnitron 计划，但不会激活它们。请在应用之前审查该计划及其影响（提供 `--release <version>` 以匹配已审查的计划；若从托管注册表拉取，还需加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

要在规划前验证已发布版本或拉取提交运行时，请使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

被阻塞或状态不确定的操作会保留其回执，并返回非零退出状态码以及控制器的原因说明。迁移不兼容需要单独的数据库过渡步骤；该配方不会绕过这一拒绝机制。

使用 `--request-id <uuid>` 可复用已知的规划请求。在激活响应丢失后，请检查或协调该 ID；切勿盲目重放激活操作。来自其他构建器的已验证运行时可通过 `--runtime <directory>` 提供。`--cli <executable>` 用于选择集群控制器 CLI。

对于已完成的本地开发批次，请使用原生 local-sync 命令（或者在本地技术栈范围未变更时使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

准备阶段会返回关于守护监督、Console 以及确切本地技术栈选择的审查信息。应用该摘要可能会重启这些应用，请先审查影响范围和恢复限制。中断后请检查状态。如果候选版本已在提供经审查的状态，请使用 `local-sync --review <sha256> --reconcile`；它会观察完整验收状态而不会重启任何服务。必要时，可使用 `local-sync --review <sha256> --rollback` 请求还原。已过期的验收观察仍处于未确认状态，其本身不会授权另一次重启。设置 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在批次之间保留已验证的构建。状态检查、协调和恢复都会复用保留的证据，而不会启动构建。配套的本地命令包括 `local-stage`（仅暂存候选产物而不应用）、`local-cleanup`（`--status` 用于检查保留的本地产物）以及用于管理 Console 容器预留的 `local-sync --reserve-console` / `--discard-console`。

对于仅限后端的过渡，以下单独的命令会保留执行所有者。Xec 会运行已封装候选版本自身的 Node 和 CLI，以便准入检查理解其要求；在这些本地检查/应用操作中，`--cli` 不能用较旧的 CLI 替代：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

这些命令会保留执行所有者。Omnitron 会报告所需的执行所有者、guardian 或 schema 过渡，且必须遵循其各自经过审查的计划；这些变更绝不会静默合并到后端更新中。根据部署配置的要求，更新 Console 容器也是一项独立的服务操作。

CI 演练通过实际的 Xec CLI 针对回环注册表执行发布流程，涵盖部分发布、延迟可见性、摘要冲突以及确切的 Git 引用。验证测试涵盖失败和跳过的任务、丢失的派发响应、恢复的构建以及不完整的证据。更新测试则验证规划操作无法激活后端，且不会重复执行状态不确定的激活操作。

## 报告问题 {#report-a-problem}

请在[源码 Issue](https://github.com/omnitron-dev/omni/issues/new) 中包含软件包版本、Node.js 版本、操作系统、预期行为、实际观察到的行为以及最小复现示例。文档问题请在[网站仓库](https://github.com/omnitron-dev/website/issues/new)中报告。安全漏洞报告请遵循[安全策略](./security.md)。

所有贡献均采用本项目的 MIT 许可证。
