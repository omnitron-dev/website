---
sidebar_position: 1
id: "zh/community/contributing"
slug: "/zh/docs/community/contributing"
title: "参与贡献"
description: "配置源码或文档仓库并验证局部更改。"
locale: "zh"
canonicalId: "community/contributing"
canonicalSha256: "8726291470933d8a"
---

# 参与贡献 {#contributing}

Omnitron 维护两个公开仓库：

| 仓库 | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 运行时、包、监督器、CLI 和 Web 控制台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文档站点 |

每个仓库都有各自的包清单与锁文件。请独立选择它们的存放位置。文档源码检查会将单独获取的 Omni 检出副本路径作为显式参数接收；文档站点不会从父目录自动发现它。请将下文示例中的绝对路径替换为你自己的路径。

## 开发运行时 {#work-on-the-runtime}

请遵循你所构建包对应的[运行时要求](../getting-started/installation.md#prerequisites)，并使用工作区 `package.json` 中声明的 pnpm 版本。
运行依赖外部服务的测试需要 Docker。在安装依赖前，请先[检查包访问权限](../getting-started/package-registry.md#access)。本项目会通过 Omnitron 注册表路由平台包和第三方依赖。常规安装无需账号。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在运行整个工作区的检查之前，先运行相关包的检查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 会检查 Node.js 实现以及所有服务端测试。`typecheck:tests` 则单独运行后者。服务端测试夹具会保留后端的严格设置，并采用 Vitest 使用的模块解析方式。`pnpm -F @omnitron/console typecheck` 会依据相同的 Prism 和浏览器契约，检查浏览器端实现及所有 Console 测试。这些命令都会在工作区 CI 的类型检查任务中执行。能够成功执行的测试还必须满足其当前的公共类型定义；切勿通过类型断言来掩盖过时的夹具字段或缺失的验证证据。

将测试路径直接传递给 pnpm 脚本，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目录下的 `pnpm test` 会运行整个工作区测试套件。`pnpm test:ci` 会启动一个专用的 Compose 项目来运行该套件，并在执行成功或失败后清理相关测试资源。CI 除了运行针对性的发布门禁和安全门禁之外，还会运行完整测试套件；通过专项门禁不能替代完整运行。如需在本地反复运行测试，请改用 `pnpm test:up` 和 `pnpm test:down`。在 CI 中，基于 Redis 的测试套件同样使用真实的基础设施。`USE_MOCK_REDIS=true` 是一种仅限单元测试的显式模式；当 Redis 不可用时，系统不会静默回退到该模式。请阅读[测试指南](../testing/index.md)，了解单元测试、集成测试和跨运行时测试之间的区别。

## 统一更新依赖 {#update-dependencies-together}

请先在独立的检出目录中更新清单和锁文件，并在构建和测试通过后再变更运行中的部署。请使用 `package.json` 中锁定的包管理器版本；较旧版本的 pnpm 无法读取由 pnpm 12 生成的所有锁文件。工作区将解析规则、补丁以及显式的生命周期脚本权限保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

请审查主版本迁移和 peer 依赖范围。跨主版本的传递性安全覆盖需要针对实际调用的 API 进行兼容性检查；仅修改其解析版本并不能证明兼容性。请保留包管理器的供应链检查，并审查针对特定版本的例外情况。运行受影响的运行时、浏览器端和 CLI 路径的相关检查。

该工作区采用 `pnpm-workspace.yaml` 中声明的提升式（hoisted）pnpm 布局。这为知识库（KB）提取工具链启用了标准的 `bundledDependencies` 归档打包：`ts-morph` 及其依赖树会从经过测试的锁文件中打包。这样可将修正后的 glob 实现保留在发布的包中。使用方可以自行选择安装布局，无需使用 Omnitron 的工作区覆盖配置。当变更工作区布局时，请使用 `pnpm install --frozen-lockfile` 重新安装；本地包管理器配置不得覆盖版本库中跟踪的布局。

工作区将原生 TypeScript 7 编译器安装为 `@typescript/native`，并通过 `@typescript/typescript6` npm 别名将当前兼容的 Compiler API 安装为 `typescript`。`tsc` 使用原生编译器；ESLint 和基于 API 的工具则使用兼容包。这两者均为开发工具，而非应用程序运行时的必需依赖。

`pnpm check:packages` 会打包每个公开的工作区包，并验证归档中是否存在所有声明的导出、类型定义和命令入口点。CI 会在构建之后运行该命令。添加 `--install-consumer /absolute/new/directory` 参数，可在三个独立安装环境中测试这些归档包。CLI 运行时和 Lumen 各自使用常规的 `npm install` 安装，完整 SDK 则使用 `npm ci` 从全新的锁文件安装。每个安装环境都会验证归档包并审计其生产依赖。发布准备阶段要求通过该审计以及公开运行时检查，包括 TypeScript 提取和 SQLite 日志写入/读取测试。若审计不可用或报告存在漏洞，发布准备将会失败；仅靠干净的工作区审计无法替代此使用方检查。

当某个库内嵌了开发依赖时，请在 `package.json#tsup.noExternal` 中列出其确切名称，并在 tsup 构建中使用该列表。源码检查会接受该构建输入；但归档检查会拒绝任何在使用方机器上仍需依赖该包的 JavaScript 导入或类型声明。

Netron React 同时提供了 ESM 和 CommonJS 类型声明。测试包利用 Node.js 22.12+ 原生的 `require(esm)` 支持来实现其 CommonJS 入口条件。请使用相同的包构建产物验证使用方应用程序，并确保 Titan 在每个应用中解析为单一实例。请保留先前的锁文件、构建产物和状态快照以供回滚。若某个不可变实验锁定了较旧的运行时，则在升级环境时需要单独注册；替换其已记录的哈希值会改变实验本身，而非复现实验。

Omnitron 工作区在根清单中锁定了 Xec。包清单和提交的锁文件共同标识了每个依赖项及其完整性校验。工作区配置中声明了覆盖配置和补丁。复现旧版本构建时，请检出对应的标签发布版本，包括 `vendor/` 目录下记录的所有归档文件。更新这些输入时，请运行依赖检查与包使用方检查；切勿向 Omnitron 添加第二套 SSH 传输实现。

自 Omnitron 0.4.13 起，备份恢复需要满足 Xec Core 0.13.2 的执行所有权契约。发布准备流程会在变更版本或启动构建之前，同时检查声明的应用依赖和已安装的包。本地隔离构建会在冻结安装（frozen install）之后重复该检查。更新该契约时，请先发布所需的 Xec 包并更新锁文件，然后再进行发布准备；缺失该契约将导致显式失败。现有的密封归档仍可在不重新构建的情况下进行检查或发布。仓库驱动程序依然是锁定的已发布 CLI；本地构建的 Xec 二进制文件不能替代必需的已发布运行时契约。

针对 Omnitron 源码进行开发的使用方，可以在同一个检出目录中使用相对路径 `link:` 依赖。请保持其清单与工作区覆盖配置一致。发布构建器会通过干净的 Git 克隆来复现该布局，并检查每个框架链接是否都解析到所选的克隆目录中。pnpm 12 锁文件包含用于工具链和应用包的独立 YAML 文档；发布工具会跨这些文档读取应用导入图。

## 参与文档开发 {#work-on-the-documentation}

将 website 仓库克隆到你选择的目录中。使用其已发布的渲染器进行安装、预览或构建站点时，无需 Omni 源码检出目录：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

开发服务器启动后会打印其本地访问 URL。在提交更改前，请在 website 仓库根目录下运行以下检查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

生产构建会拒绝存在损坏页面链接或锚点的文档。请使用 `pnpm serve` 基于生产构建测试搜索功能；本地搜索索引是在构建过程中生成的。

源码清单检查还需要 `src/data/api-index.json` 中记录的 Omni 源码修订版本。对于仅涉及文本的更改，以下命令会在该修订版本上创建一个独立的源码检出目录。请在 website 仓库根目录下运行它们，并为 `OMNI_SOURCE_DIR` 选择一个尚未使用的目标路径；该路径无需与 website 共享父目录：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

这些清单检查无需安装或构建 Omni 运行时。对于已有的源码检出目录，请先将 `OMNI_SOURCE_DIR` 设为其绝对路径，并在 website 根目录下运行 `pnpm check:source "$OMNI_SOURCE_DIR"` 之前，使用 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 验证其提交哈希。

这些检查会将文档中的清单、CLI 命令、包子路径、默认值、服务名称和目录覆盖范围与源码进行比对，还会根据该检出目录的精确提交校验生成的 API 索引。但它们无法验证每个文档示例都能实际运行；请亲自执行你所修改的示例。

在为较新的公开 API 编写文档时，请将 `OMNI_SOURCE_DIR` 设为包含这些更改的干净、已提交的平台源码检出目录。在 website 根目录下运行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，并与指南更改一并审查生成的索引。在推送 website 更改之前，请先推送该精确的 Omni 提交：CI 会在验证文档之前检出该提交，且源码声明链接也会指向它。未推送的源码修订版本在检出时会因 `upload-pack: not our ref` 而失败；请推送已审查的源码，然后在不修改版本号锁定的情况下重新运行检查。站点渲染器和实时示例仍会使用 website 锁文件中已发布的 Lumen 和 Prism 版本。

## 编写实用的页面 {#write-a-useful-page}

首先说明预期结果和前置条件。为可运行示例使用完整的文件名，并将代码片段明确标注为节选。在配置默认值、错误情况、生命周期行为以及后续操作步骤会影响读者时，应予以详细说明。

- 使用句首大写格式、显式标注代码块语言并使用相对链接。
- 仅保留与实际依赖或集成相关的第三方引用。
- 使用中性的示例名称和保留的示例域名。
- 链接到全新检出目录即可解析的公开源码路径。
- 将提案标记为 **Design RFC**，并与已发布的 API 区分开来。
- 将新增页面添加到 `src/data/sidebars.json` 中，以便读者发现。

## 修改代码 {#change-the-code}

遵循所在包现有的代码约定和仓库规范。在重构过程中，必须在同一次更改中移除被替代的实现、别名及其调用方。同步更新公开导出、测试和文档，并在公共契约发生变化时编写迁移说明。针对缺陷修复，请添加能够复现该失败行为的回归测试。

保持纯类型导入的显式声明，并为相对 ESM 导入使用 `.js` 扩展名。使用仓库配置的 lint 和代码格式化规则。

## 提交更改 {#submit-a-change}

在你修改的仓库中发起一个聚焦单一主题的 Pull Request。说明所解决的问题、变更后的行为以及你实际运行的检查命令。当代码与手册需要同步修改时，请关联相应的文档 PR。

请使用描述性的约定式提交标题，例如
`fix(titan-cache): invalidate tagged entries` 或
`docs(netron): explain HTTP startup`。

## 发布流程 {#release-process}

该仓库使用 Xec 作为脚本引擎。通过 `pnpm install --frozen-lockfile` 安装的固定版本 CLI 来运行已提交到仓库的配方；`pnpm release` 与 `pnpm exec xec release` 是同一个入口。无需临时发布账号或个人 shell 环境配置。

相关实现位于 `.xec/commands/` 目录下：`release`、`release-build`、`check-packages`、`reproduce` 和 `update`。它们直接向 Xec 注册选项、参数及更新子命令；不存在第二个参数解析器或备用发布脚本。可使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或具体子命令的 `--help` 查看帮助。未知选项、多余参数以及冲突的发布操作都会在执行前失败。

在干净的 `main` 分支上，选择一个尚未使用的稳定版 `VERSION`，并在 `CHANGELOG.md` 的 `## [Unreleased]` 下记录变更内容。随后检查包清单和发布计划。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

空运行（dry run）会检查远程标签和包的可用性，而不会预留该版本号。要执行完整发布，指定发布者在操作主机上运行下一条命令。**该操作会推送源码和标签、发布软件包并创建 GitHub Release。** 它不会影响正在运行的服务。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 会在 GitHub 上请求 Linux 构建准备，并等待该精确提交上所需的源码 CI 作业完成。在本地发布者上传之前，Xec 会校验已封存的构建批次和标签。只有在归档校验、版本校验、Git 修订版本校验以及发布说明校验全部通过后，才会生成最终的 `complete: true` 回执。`--published` 会独立于本地归档，将公共仓库元数据与 GitHub 标签及清单进行比对。

### 本地准备 {#prepare-a-release-locally}

如果需要分步进行本地准备与后续发布，请从该精确的源码提交开始。

```sh
pnpm exec xec release <version> --prepare
```

该命令会提交同步后的公开版本号，在隔离的源码导出目录中构建并检查包归档，并在使用方验收通过后创建本地附注标签。后续发布将直接使用这些已验收的归档。独立构建比对、CI 以及原生升级切换/回滚属于下文所述的独立运行时验证（qualification）；npm 发布不要求先通过该验证，也不会激活安装实例。

构建生产端（producer）仅构建并冻结其运行时一次。Xec 会对每个公开包仅打包一次，附加精确的源码溯源信息（provenance），进行校验，并在使用方验收前保留生成的不可变批次。使用方检查直接读取完全相同的归档字节；绝不会重新打包替代产物。此契约需要已发布的 Xec Ops 支持。对于 Omnitron 0.4.39，工作区和 CLI 将兼容的 Xec 包固定在 `^0.13.10`。请保留仓库中已提交的锁文件。

如果验收失败，请从相同的干净提交和输入条件重新运行 `--prepare`。Xec 会校验 `producer.json` 和每一个归档文件，然后在全新的纯源码快照中运行验收。它会安装验证工具，但不会重新构建生产端。仅在验收和清理都成功完成后，才会写入最终的 `release.json`。输入变更或归档损坏会触发明确的拒绝错误，而不会像缓存未命中那样静默启动另一次构建。

运行时验证会核验已验收的首次构建，并从全新检出与冻结依赖安装中再执行一次构建。因此，准备阶段与运行时验证总计会进行两次独立的干净构建。两者使用相同的提交、Node 版本、平台、架构、固定版本 pnpm 与构建策略，且均禁用构建缓存读取。环境变量采用显式替换而非叠加：仅选取所需的系统/工具/缓存设置及公开 Vite 输入；排除守护进程权限和外部环境中的 Turbo 凭据。回执会绑定环境与配置摘要、冻结锁文件以及已安装的 Xec 驱动闭包（closure），同时不记录任何凭据值。`NODE_OPTIONS` 可用于设置资源和诊断限制，但不得向生产端注入外部加载器。两个生产端均在已提交的 pnpm 策略下运行待处理的依赖构建，且不恢复原生副作用缓存。最终封存的运行时、Console 以及规范化后的包归档必须完全一致。若准备阶段证据缺失、发生变更或不兼容，验证将立即中止。CI 和原生作业仍会各自执行针对目标环境的构建。在未提供准备产物时，独立的 `pnpm check:reproducibility` 门禁会执行两次全新构建。

在每次工作区构建中，`pnpm build` 会在同一个 Turbo 任务图中请求 `build` 和 `build:titan`，从而确保共享前置任务只执行一次，同时严格遵守已声明的依赖顺序。完整的工作区测试作业会先完成该构建，然后再以 `TURBO_FORCE=true` 运行 `pnpm test:ci --only`：每个常规包的测试都会在不恢复缓存结果的情况下实际执行，且其构建前置产物均已就绪。日常开发命令 `pnpm test:ci` 仍会自动构建前置依赖。这些改进消除了重复工作；实际发布耗时取决于本地和远程运行的完成情况。

CI 可复现性作业会在运行 `pnpm check:reproducibility` 之前安装相同的冻结工作区依赖，并由该命令调用固定版本的 Xec 引擎。全新的运行器不依赖全局安装的 Xec 或其他作业的构建输出。

为托管安装实例的升级切换运行运行时验证：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 仅推送用于 CI 的精确源码分支；如果 Git 推送由其他步骤单独处理，可省略该选项。独立构建比对、CI 以及原生升级切换/回滚会并发执行。`.xec/release-policy.mjs` 负责选择 CI 执行器和精确的 Node 版本。本仓库使用 GitHub Actions；而实际应用部署并不依赖 GitHub。

运行时验证会将每项结果与候选提交、上一版本后端、策略及构建 Node 版本绑定。它要求所有已配置的 CI 作业均通过，且在每个已配置的 Node 版本上完成原生升级切换与回滚测试。这些检查用于准入运行时更新；仅通过 npm 验收并不足以满足要求。若工作流触发响应丢失，系统会根据已保存的操作意图进行对账协调；重复执行该命令不会触发重复派发。失败的原生运行会保持失败状态，请先排查原因，再显式重试 GitHub 运行；恢复验证时，Xec 会观测其新的重试记录。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

准备阶段证据保存在 `.release-artifacts/qualification/<commit>/preparation/` 下：运行时的 `BUILD.json` 用于记录构建生产过程，而 `PREPARATION.json`、`sdk/` 和 `sdk-inventory.json` 仅在 Xec 封存已验收批次后才会最终定稿。仅凭 `BUILD.json` 并不能作为使用方验收或发布的授权依据。验证目录中保存有包含各阶段证据的 `qualification.json`，以及已通过验收的独立构建的 `QUALIFICATION.json`、运行时归档和 SDK 归档。恢复执行时，已完成的阶段会被重新校验并复用。残缺的构建目录不构成有效回执。重复运行 `--qualify` 会恢复该运行时验证流程，而不会发布软件包。

`pnpm exec xec release <version> --status` 会检查已验收的 npm 归档和发布回执，期间不执行构建、不派发工作流，也不修改任何回执。它报告的是包发布就绪状态，而非运行时激活就绪状态。

原生 CI 会保留实际经过测试的 Linux 运行时。Xec 会下载这些运行时，校验其源码、运行编号、尝试次数、归档校验和及运行时摘要，并使用 Omnitron 的归档校验器进行解压。如需使用外部构建卷，请将发布检出目录、临时目录及包管理器缓存均置于该卷上。在 Unix 系统上，Xec 要求 `.release-artifacts` 及其版本目录必须是真实目录，归属发布操作者且权限模式为 `0700`。请在 `origin` 指向项目仓库的该检出目录中完成后续操作。

包准备阶段会联合验证 CLI 与 Netron React、完整的公开 SDK，以及独立的 Lumen 包。Lumen 的 SSR、MCP 和浏览器检查会使用已安装的包及其可选依赖。可前往 `.release-artifacts/<version>/<commit>/` 下查看 `release.json`、SHA-512 摘要和 `NOTES.md`。

发布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
```

发布阶段会校验已验收的归档清单、规范的生产端与验收回执、源码提交、发布配方、发布策略以及依赖锁文件。若缺少验收记录、清理未完成或证据发生变更，发布将被阻止。发布过程不会重复执行构建、使用方检查或运行时目录树哈希计算；发布进程可以使用与记录中的生产端不同的 Node 版本或环境。

只有受管理的发布者才能上传已封存的归档。GitHub 工作流以匿名方式下载依赖，无法执行发布。即使是单独准备的批次，本地操作者也必须确保 `main` 分支上该精确修订版本的源码 CI 推送已成功完成。

### 注册表访问与恢复 {#browser-approval-for-a-package-batch}

保留原始版本提交、附注标签以及 `.release-artifacts/` 目录。使用 `pnpm exec xec release "$VERSION" --status` 来确定剩余步骤。

| 观察结果 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一提交上重复执行原始 `--ship --managed-registry` 命令，以定位已记录的 GitHub 请求。 |
| `awaiting-acceptance` | 重复执行 `--prepare` 以进行本地准备。Xec 会复用已封装的归档文件。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 会在推送标签前检查整个批次。 |
| `partial-publication` | 检查原始上传回执。在解决所有不确定状态后，结合精确的远程标签使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 验证 `--published`。如果缺少 GitHub Release，请单独进行恢复。 |

不确定的上传可能实际上已经成功。继续前，请与注册表运维人员确认已存储的版本。保持日志完好无损。将二次上传作为测试手段是不安全的。

要恢复缺失的 GitHub Release，请将 `CHECKOUT` 设置为包含原始归档文件、发布说明和回执的原始标签干净检出根目录。当前驱动程序会验证该标签和已下载的归档文件，并可创建 GitHub Release。它无法上传软件包或修改现有 Release。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果资格验证在本地准备之后发现缺陷，请在同一仓库的干净检出目录中保留已准备好的提交及其原始归档文件。将修复提交到 `main`，然后从 `main` 运行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 会验证旧的已封装产物，拒绝存在任何发布日志或远程标签的情况，并在通过比较并交换（compare-and-swap）移除旧本地标签之前，将附注对象保留在 `refs/release-attempts/` 下。它绝不会修改 npm 版本或远程引用。随后在新提交上重复执行准备流程。已提交的发布必须以完全相同的字节恢复，或使用新版本号。

### 托管控制器更新 {#managed-controller-updates}

Xec 通过 Omnitron 现有的生命周期 API 协调更新。守护进程负责角色检查、不可变运行时固定（pin）、操作锁、进度追踪和回滚。Xec 不会通过 SSH 停止服务，也不会另行实现进程所有者。

在通过资格验证的检出目录中，为选定的已注册远程节点准备更新：

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

该配方会导入保留的原生运行时、暂存匹配的变体并返回持久化的 Omnitron 计划，但不会激活它们。请在应用前审阅该计划及其影响：

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

被阻塞或不确定的操作会保留其回执，并返回非零退出状态码及控制器的拒绝原因。迁移不兼容需要单独执行数据库过渡；该配方不会绕过此类拒绝。

使用 `--request-id <uuid>` 复用已知的规划请求。在激活响应丢失后，请检查或协调该 ID，切勿盲目重放激活操作。来自其他构建器的已验证运行时可通过 `--runtime <directory>` 提供。`--cli <executable>` 用于选择集群控制器 CLI。

对于已完成的本地开发批次，请使用原生的 local-sync 命令：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

准备阶段会返回对监管进程、Console 以及确切本地堆栈选择的审阅信息。应用摘要可能会重启这些应用，因此请先审阅影响范围和恢复限制。发生中断后，请先检查状态。如果候选版本已经在提供已审阅的状态，请使用 `local-sync --review <sha256> --reconcile`；它会在不重启任何组件的情况下完成完整验收观测。需要恢复时，请使用 `local-sync --review <sha256> --rollback` 请求回退。已过期的验收观测仍处于未确认状态，本身不会授权再次重启。设置 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在批次之间保留已验证的构建产物。状态检查、协调和恢复操作均会复用保留的证据，而不会触发新的构建。

对于仅后端的过渡更新，以下独立命令会保留执行所有者。Xec 会运行已封装候选版本自带的 Node 和 CLI，以便准入检查能够理解其要求；对于这些本地检查/应用操作，不能使用 `--cli` 替代旧版 CLI：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

这些命令会保留执行所有者。所需的执行所有者、守护者（guardian）或模式（schema）过渡会由 Omnitron 报告，并且必须遵循其自身的已审阅计划，绝不会静默并入后端更新中。当部署配置有要求时，更新 Console 容器也是一项独立的服务操作。

CI 演练会针对回环注册表通过实际的 Xec CLI 执行发布流程，覆盖部分发布、延迟可见性、摘要冲突以及精确 Git 引用等场景。资格验证测试覆盖失败和跳过的作业、丢失的分发响应、恢复的构建以及不完整的证据。更新测试则验证规划阶段不会激活后端，且不会重复执行不确定的激活操作。

## 报告问题 {#report-a-problem}

请在[源码 Issue](https://github.com/omnitron-dev/omni/issues/new) 中包含软件包版本、Node.js 版本、操作系统、预期行为、实际观察到的行为以及最小复现步骤。文档问题请在[官网仓库](https://github.com/omnitron-dev/website/issues/new)中报告。安全漏洞报告请遵循[安全策略](./security.md)。

所有贡献均遵循项目的 MIT 许可证。
