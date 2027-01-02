---
id: "zh/omnitron/files"
slug: "/zh/docs/omnitron/files"
title: "文件工作区"
description: "通过统一的经审计 Console 与 CLI 契约，在 Omnitron 节点间浏览、编辑和传输文件。"
locale: "zh"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# 文件工作区 {#file-workspace}

在 Console 中打开**文件**。**A** 和 **B** 两个面板默认都会在本地守护进程上打开。每个面板都可以持有指向本地和远程位置的标签页。打开“文件”页面本身不会连接任何远程文件系统。节点必须运行兼容版本的 Omnitron 守护进程。节点升级或策略变更后，使用面板的**刷新**按钮即可重新加载其可用根目录和目录列表。连接失败与权限错误会一直显示，直到重试成功为止；不可用的节点不会被当作空文件系统处理。文件操作通过经过身份验证的 Netron 网格完成，无需 SFTP 服务器，也无需在浏览器中保存 SSH 凭据。

**本地即指守护进程所在的主机。**“上传”和“下载”是相对于运行浏览器的计算机而言的。选择项目并不会限制文件系统权限：这是一个管理员工作区。

## 从选择位置开始 {#start-with-a-location}

1. 如需在本地操作，直接在任意面板中浏览即可。要打开其他位置，请点击该面板中的 **+** 并选择一个节点。如需比较同一节点上的两个目录，再次选择该节点即可。按 Escape 可取消操作，不会打开标签页，也不会读取远程文件系统。
2. 仅导出一个文件区域的节点会直接打开该区域。默认的**文件系统**即守护进程主机上的 `/`，受其操作系统权限约束。如果节点导出了多个区域，请从中选择一个；只读区域会有相应标记。标签页会保留其所属节点、区域以及目录历史记录。如需切换节点或区域，请新开一个标签页。若某个区域的访问权限被撤销，标签页会直接提示该状态，而不会自动切换到其他区域。
3. 点击目录名称，或按 Enter / Right 键即可打开目录。每个非根目录列表中都包含 **..**；在其上按 Enter 或按 Left 键可返回上级目录。即使在空目录或经筛选的目录中，上级目录行也始终可用，且永远不会成为选中或变更操作的目标。你可以使用路径面包屑、后退/前进、上级目录或路径编辑器进行导航。每个面板最多支持八个可独立导航的标签页。
4. 通过复选框或 Space 键选择条目；按住 Shift 并点击可连续选择范围。紧凑型导航工具栏会以 **A → B** 或 **B → A** 的形式清晰展示复制方向，并提供带有名称的图标操作按钮，用于新建文件夹、上传以及切换面板焦点。执行复制时，会在启动守护进程任务前让你核对确切的源路径与目标路径。
5. 打开**传输**可查看传输阶段、文件/字节进度、当前路径、失败信息，以及暂停/恢复/取消操作。对于选中的目录，复制对话框还提供“归档”以及“打包并恢复”选项。任务队列会明确区分源快照、编码、编码字节传输、恢复和发布等阶段；仅完成字节传输并不意味着目标端已准备就绪。

在较窄的窗口中，A/B 切换器每次只显示一个面板，同时不会丢弃另一个面板的状态。在较宽的窗口中，可以拖动分隔条，或将焦点移至分隔条并按 Left/Right 键来调整宽度。列表在面板内部滚动。目录每页最多包含 200 个条目；点击**加载下 200 项**可扩展当前列表。筛选和排序仅作用于已加载的条目，目录始终排在最前。隐藏条目可通过面板菜单查看。

| 快捷键（焦点位于面板内部时） | 操作 |
| --- | --- |
| Tab / Shift+Tab | 通过键盘或指针进入后，在两个文件面板之间切换 |
| Escape | 在列表与面板工具栏之间切换；在工具栏中按 Tab 遵循常规控件焦点顺序 |
| F6 / Shift+F6 | 离开面板，跳转到 Console 的下一个/上一个区域 |
| Enter / Space | 打开/选中当前聚焦的条目 |
| Left / Right | 返回上级目录 / 打开当前聚焦的目录 |
| Up / Down | 上下移动行焦点 |
| Alt+Left / Alt+Right / Alt+Up | 后退 / 前进 / 返回上级目录 |
| Ctrl/Command+L | 编辑相对于根目录的路径 |
| F2 / F4 / F5 | 重命名 / 编辑 / 核对并复制到另一面板 |
| Delete | 核对并将所选条目移至回收站 |

从侧边栏通过键盘进入面板时，焦点会落在与指针点击进入时相同的列表焦点目标上。点击输入框或选择器会保持原生的输入行为；对话框和编辑器各自接管其内部按键。活动光标仅显示在其所属面板中，与已选文件相互独立。长按导航键可连续移动行焦点。

面板菜单还提供新建文件、新建文件夹、上传、下载以及从回收站恢复等功能。符号链接会显示在列表中，但不会自动跟随；请直接导航到其真实目标路径。特殊文件、套接字和设备文件不会作为常规文件内容打开。

## 在不丢失他人修改的情况下编辑 {#edit-without-losing-another-writers-change}

编辑器按需加载，支持最大 1 MiB 的 UTF-8 文件、最多八个缓冲区、查找/替换、撤销、行号显示以及 JSON/JavaScript/TypeScript 语法高亮。按 Ctrl/Command+S 可保存已修改的可写缓冲区。切换主题、自动换行、语言标签或只读状态时，会保留 CodeMirror 实例、光标位置和撤销历史。编辑器会自动聚焦当前活动文档，显示行列号与选区长度，并为长行提供“自动换行”控制。在对话框内按 F6 可在标签页、工具栏和文档之间循环切换焦点；按 Escape 可最小化编辑器而不丢弃缓冲区。当编辑器最小化或你切换到 Console 的其他页面时，缓冲区仍会保留在内存中；若尝试卸载页面，系统会提示存在未保存的缓冲区。缓冲区会在退出登录时清除，且不会存储在浏览器存储中。

保存操作必须携带读取文件时返回的版本标识。若版本已过期，保存会被拒绝，同时缓冲区内容保持不变。**另存为副本**会创建一个不同文件名的文件，而不会覆盖原文件。**重新加载**在替换当前缓冲区之前需要确认。关闭存在未保存修改的缓冲区也需要确认。在工作区内重命名文件或其父目录会同步更新已打开缓冲区的位置，不会丢失未保存的文本；不过原本已过期的版本仍保持过期状态。UTF-8 BOM 以及统一的 LF/CRLF/CR 换行符都会被保留。包含混合换行符的文件仅以只读方式预览。二进制数据和更大的文件请改用传输或下载功能。

暂存的常规文件会在原子发布前执行同步落盘。现有文本文件会保留所有者/所属组以及基本权限位。文本替换或复制操作不会保留 ACL、扩展属性、稀疏文件布局以及硬链接关系。版本检查仅用于串行化 Omnitron 自身的写入操作，并非针对无关进程的操作系统级比较并交换（CAS）。请避免通过其他特权程序并发编辑同一文件。

## 按节点配置访问权限 {#configure-access-per-node}

默认的 `/` 导出并不会将守护进程权限提升至 root。不可读的目录和文件会返回权限错误。请在每个节点上的 `~/.omnitron/config.json` 中独立进行配置，通过常规的受控发布流程重启节点，然后检查**文件 → 节点 → 根目录**。请将 `files` 字段合并到现有的 JSON 对象中，并保留原有的角色、认证与传输设置。这是守护进程配置，而非项目 `omnitron.config.ts` 中的 `daemon` 配置块。

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| 配置 | 效果 |
| --- | --- |
| 省略 `files`，或设为 `files: { enabled: true }` | 授予对 `/` 文件系统根目录的管理员访问权限 |
| `files.roots: [...]` | 使用显式导出的根目录替换默认配置，最多支持 32 个根目录 |
| 在根目录上设置 `readOnly: true` | 禁止编辑、上传、作为复制目标、重命名、移至回收站和恢复操作 |
| `files.roots: []` 或 `files.enabled: false` | 不导出任何目录 |

根目录 ID 是稳定的 API 标识符；标签仅用于界面展示。路径必须为绝对路径。相对于根目录的请求路径会拒绝路径遍历、保留的暂存名称、控制字符以及符号链接组件。在守护进程的整个生命周期内，根目录会固定绑定到其规范路径和文件系统标识。更改已绑定的目录需要重新审查配置并重启守护进程。这些检查用于约束 API 客户端，并不构成针对本地特权进程并发替换目录竞争条件的操作系统级沙箱。对于不可信的本地工作负载，请使用操作系统身份隔离或挂载隔离。

结构安全保护在每个节点上独立强制执行，不依赖于 Console。导出的根目录以及固定的关键主机目录（包括 `/etc`、`/usr`、`/var`、macOS 的 `/System` 和 `/Users`，及其结构别名/子目录）均不能被重命名或移至回收站。可为根目录添加 `protectedPaths`，使用相对于根目录的路径来保护特定于应用的条目。受保护的条目及其祖先目录无法被重新定位（重命名或移走）；其下的普通子项仍可根据现有的根目录权限进行浏览、编辑和重命名。这是一种结构性保护，而非全面性的文件系统写锁或操作系统沙箱。自定义路径会在固定保护规则的基础上叠加生效。

重命名仅在同一父目录内修改单个名称。UI 和节点端都会拒绝空名称、保留名称、斜杠、控制字符以及超过 255 个 UTF-8 字节的名称。表单会在提交前进行校验；直接发起的 API/CLI 请求也会在节点端执行相同的检查。随根目录信息一同返回的 `protectedPaths` 仅作为 UI 提示投影，不构成授权依据。较旧的节点需要更新后端才能强制执行新策略。

临时写入文件与可恢复的回收站项目存放在目标文件系统中条目父目录下的私有 `.omnitron-files` 目录中。该目录必须归守护进程用户所有，且权限模式为 0700。它会在目录列表中隐藏，且无法通过 API 寻址。这样即便导出 `/`，也无需对 `/` 本身拥有写权限，同时避免了跨文件系统原子重命名的问题。

## 传输协议与恢复 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是供 Console 和 CLI 共用的面向人工操作的服务。每个公共方法都需要 `admin` 权限；敏感操作会独立于缓存的传输层授权，重新校验当前的人工会话。内容读取和写入意图均会记录审计日志。必需的意图持久化采用故障关闭（fail-closed）策略。文件内容和分块载荷不会写入审计详情。

`OmnitronFileNode` 是经过认证的网格（mesh）端点。它要求带有 `mesh:` 主体的已签名 `service_role` 身份，并暴露 `invoke`（强类型的 v1 文件请求联合类型，绝不接受任意 RPC 名称或 shell 命令）以及 `confirmArchiveRetirement`（仅限从节点使用的接收端通知，用于在确认控制面发布版本提升后验证已退役的传输归档）。控制面对等方会对执行者身份进行命名空间隔离；上传凭证和回收站归该执行者所有。主节点通过现有的 `SlaveConnector` 解析已注册的节点 ID。人工浏览器凭据无法调用此网格端点。集群 TCP 传输层会将已验证的对等方身份传递到服务守卫和审计共用的同一调用上下文中；若缺少身份则采用故障关闭策略。

上传准入带有调用方生成的幂等键，并在发起远程开始请求前持久化，从而确保响应丢失时不会分配另一个会话。复制操作首先创建有界的清单，随后每次传输一个经过校验的数据块。接收节点在推进其持久化确认之前会同步字节数据。仅当重复帧的内容与已确认内容匹配时，才会接受该重复帧。每个数据块均受 SHA-256 保护；提交（commit）操作会记录目标文件的完整哈希值。普通文件发布采用从私有暂存区进行的无覆盖链接（no-overwrite link）方式，因此部分写入的文件不会以其最终名称对外可见。若提交响应丢失，系统会根据已记录的目标 inode 和凭证进行对账核对，而不会盲目作为新复制任务重试。

普通文件传输通过现有的 Netron RPC（`capacity = 1`）使用串行 256 KiB base64 帧，以大约三分之一的编码开销换取有界内存和显式背压控制。已准入的本地不可变归档传输可协商使用最大 2 MiB 的 base64 帧（通过流水线最多支持 `min(6, floor(4 MiB / limit))` 个在途 RPC，并按序持久化退役）以及最大 8 MiB 的接收端纯摘要 TAR 成员复用（`reuseArchiveChunk`）。跨节点的字节数据目前经由协调守护进程中转，而不经过浏览器。对等节点间的二进制直连流仍属于未来的协议优化方向，并非当前保证的能力。

协调器将清单和进度持久化在现有的守护进程状态存储中。重启后，既有作业会变为 **interrupted**（已中断）状态，需要显式执行恢复（Resume）。新作业会持久化其原始请求，因此显式恢复操作可以重试中断的规划阶段；没有保存该请求的旧版作业则需要重新发起复制。已保存的归档计划始终会复用其已准入的不可变快照，而不会静默重新采集发生变更的源文件。暂停（Pause）会在下一个检查点生效；当前正在传输的数据块允许完成。在规划期间以及各个传输块之间都会重新校验当前权限。当结果明确时，取消（Cancel）操作会移除未完成的暂存内容；它绝不会回滚已发布的文件。对于状态不明确的提交，必须先完成对账核对，然后才能取消。

在普通 **Files**（文件）模式下，目标位置的现有文件绝不会被覆盖，而现有目录可以接收额外复制进来的条目。复制是逐文件操作，而非事务性的目录树快照：源文件发生变更会导致对应文件的版本校验失败，而此前已完成的文件会保留下来。清单创建后源目录发生的变更，不会使该清单变成实时镜像。

| 限制项 | 当前值 |
| --- | --- |
| 文本编辑器 | 1 MiB UTF-8，8 个浏览器缓冲区 |
| 目录 | 10,000 个条目；每页 200 个 |
| 复制清单 | 200 个选定源项，10,000 个条目，32 级路径组件 |
| 单文件 / 复制载荷 | 100 GiB |
| 并发协调器作业数 | 4 |
| 单节点归档准备 / 还原并发数 | 2 / 2 |
| 并发节点请求 / 未完成写入数 | 32 / 32 |
| 保留作业数 | 100；已确认清理的已完成/已取消作业会让出空间（待处理的目录传输凭证会在淘汰时保留） |
| 节点上传 / 回收站凭证数 | 各 1,000 条；未完成的写入和未还原的回收站条目绝不会自动过期 |
| 便携式浏览器下载 | 32 MiB；更大的文件请使用 CLI |

协调器仅在持久化其下一个游标之后才会确认最终凭证；这样做可以在不删除已发布文件的情况下释放凭证容量。浏览器和 CLI 上传会在收到成功的提交响应后进行确认。当日志写满时，未确认的已完成/已中止凭证可在 30 天后被回收；已还原的回收站凭证在日志写满时也可被回收。若达到上限且没有可回收的记录，操作会显式失败；文件不会被静默清除。还原操作会利用原始文件系统标识对账核对“移动已成功但日志确认失败”的情况；若目标位置存在无关内容，仍会判定为冲突。回收站条目在还原或由管理员在工作区外部处理前会持续占用磁盘空间。目前尚未实现永久清除和可配置的磁盘配额。请勿将工作区用作备份系统。

浏览器的上传/下载进度归属于当前页面；离开或关闭页面可能会中断这些操作，并且卸载工作区（包括在访问权限被撤销之后）会同步关闭传输准入，使待处理的 Promise 不会继续发起后续调用。如果多条目移入回收站过程中某个条目在中途失败，系统会报告精确的部分进度（`Moved to trash: X of Y confirmed... Z not attempted`）。即使对于空文件（0 字节），浏览器下载也会在严格的 EOF 和大小限制下读取并校验首个数据块。节点间传输由守护进程负责持有。当浏览器上传丢失发布响应后，请先查看界面显示的凭证再决定是否重试，切勿想当然地认为网络错误就意味着文件未发布。

## 通过归档复制目录 {#copy-a-directory-through-an-archive}

选中恰好一个目录，选择另一面板中的目标位置，然后打开“复制”（Copy）。
输出模式需要显式指定：

| 模式 | 结果 |
| --- | --- |
| **Files** | 普通递归复制；每个文件单独发布 |
| **Archive** | 在目标位置生成一个新归档文件，不进行解压 |
| **Pack & restore** | 传输并校验源归档文件，然后将其还原到目标位置的一个新文件夹中 |

在对选定节点完成能力探测后，格式选择器才会显示。当所需编解码器通过探测时，受支持的适配器涵盖 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 以及 7-Zip。归档生成能力会在源节点上进行检查；还原操作还要求目标节点具备相应的解码器。当前的目标节点探测要求本地存在可用的编码器/解码器配对；仅安装了解码器的环境不会被上报为可用。7-Zip 目前仅支持生成归档文件。系统绝不会仅根据文件扩展名推断格式，也不会仅仅因为可执行文件存在就将其显示为可用。选定的归档文件名必须以对应格式的扩展名结尾；还原后的文件夹则使用经过校验的普通名称。能力信息会显示其观测时间，在节点恢复可用后可重试探测；普通复制始终保持可用。

源节点会创建一个带有有界清单的私有快照，在编码前校验每个文件并重新检查目录树。系统仅接受普通文件和目录：不接受符号链接、设备文件、导出的根目录或受保护的结构目录树。限制为最多 10,000 个条目、32 级路径组件，以及源字节数和编码后字节数各不超过 100 GiB。源快照存储和编码数据在任务完成或取消前会持续占用磁盘空间。暂停会在检查点停止协调器的工作；节点上已准入的快照/还原任务仍可继续完成。处于活跃状态的原生归档任务也会阻塞后端交接；关停流程会先取消并排空这些任务，再释放其日志。取消操作会请求执行清理，并保留未解决的发布记录以便显式恢复。

归档文件使用常规的原子文件发布凭证。还原的目录使用独占的目标预留和已记录的文件系统标识：现有条目绝不会被替换，且文件夹可能会在已校验的内容逐步发布期间提前可见。这**不是**原子的目录树重命名操作。已确认的向 `~/.omnitron/releases/<release>`（当未设置 `OMNITRON_RELEASES_DIR` 时）写入的网格目录上传还会记录私有物理发布凭证（`files:release-ack:<uploadId>`），以便控制器日后通过 `OmnitronFileNode.confirmArchiveRetirement` 通知空闲的从节点，在确认版本提升后安全回收已被取代的发布归档。队列会标记未完成的发布；恢复操作会核对同一份凭证，而不会重新发起另一次复制。使用方必须等待状态变为 **completed**（已完成）后才能使用该文件夹。归档工具仅输出字节流；它们不会自行选择文件系统路径，也不会将归档条目直接解压到公共目录中。路径、长度和哈希值均由已准入的清单决定。还原后的文件会保留清单中的基本权限位。便携式归档编码在保留可执行位/属组位/其他用户位的同时，会确保文件具备所有者可读权限、目录具备所有者读/写/搜索权限；所有权、ACL 和扩展属性不会被传输。

如果复制或取消已完成，但无法确认源快照删除或目标凭证清理，结果会保持为已完成/已取消状态，并附带 **cleanup pending**（待清理）标记。**重试清理**（Retry cleanup，CLI 为 `files resume`）仅会重试该清理步骤，不会重复传输或覆盖目标位置。此类作业会一直保留，直到清理得到确认为止。

## CLI {#cli}

`omnitron files` 使用同一套服务。所有命令均支持全局 `--json` 模式。本地 CLI 拥有受信任的本地套接字身份；它不会继承浏览器账户，因此其传输与回收站所有权是相互独立的。

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` 用于请求目录的下一页。`files save <path> --from <local-file> --version <version>` 执行带版本校验的保存；`--version new` 表示新建文件且不替换已有文件。执行 `omnitron --json files save` 成功后会返回包含新修订版本的文件元数据，可将此修订版本用于下一次带校验的编辑。`files rename <path> --to <root-relative-path> --version <version>` 和 `files trash <path> --version <version>` 均要求提供显式观测到的版本号；重命名的目标路径必须保留在同一个父目录中。恢复操作可使用 `files trash-list --root <id>` 和 `files restore <trash-id> --node <id>`。`files mkdir <path> --root <id>` 用于创建目录。

`files upload <path> --from <local-file> --root <id>` 用于流式上传经过校验的数据分块。`files download <path> --to <new-local-file> --root <id>` 会在本地暂存并拒绝覆盖已有文件。当上传结果不明确时，可通过 `files upload-status <id>`、`files upload-finish <id>` 和 `files upload-abort <id>` 在选定的 `--node` 上检查或核对对应凭证。finish 操作不能发布不完整的数据；abort 操作也不能丢弃处于未决提交（committing）状态的凭证。

## 类型化 API 客户端 {#typed-api-clients}

同一经认证的服务也可通过 `@omnitron-dev/omnitron/dto/services` 中的 `IOmnitronFilesService` 获取。请通过现有的已认证 Netron 连接获取其 `OmnitronFiles` 代理；人工操作调用需要与 Console 相同的有效管理员会话。请勿直接调用内部网格（mesh）端点。

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

返回的任务是准入结果，而非完成回执。请读取 `transfers` 并使用 `controlTransfer` 进行暂停、恢复或取消。请等待 **completed** 状态并单独检查 `cleanupPending`；`bytes === totalBytes` 并不能确认已完成恢复或发布。系统能力在观测后仍可能发生变化，因此准入和执行阶段都会再次校验所选格式。

| 契约 | 含义 |
| --- | --- |
| `FileLocation` | 已注册节点、导出的根目录以及相对于根目录的路径 |
| `FileRoot`、`FileEntry` | 根目录策略以及观测到的元数据/版本；元数据并不授予权限 |
| `FileDocument` | 用于校验保存的有界 UTF-8 内容、BOM 和版本 |
| `FileArchiveCapabilities` | 观测到的节点格式、支持的输出模式及限制 |
| `FileTransfer` | 持久化阶段、进度、发布凭证、错误和清理状态 |

`FILE_ARCHIVE_FORMATS` 列出了协议格式，但并不代表这些格式已在节点上安装。`fileNameError` 和 `fileStructureError` 用于辅助性的 UI 校验；节点会独立强制执行名称、结构及授权检查。

## 设计参考与扩展点 {#design-references-and-extension-points}

该交互模型横向对比了桌面、终端和浏览器环境中具有代表性的管理器，并非旨在列举所有文件管理器。

| 参考对象 | 应用原则 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 与[传输队列](https://winscp.net/eng/docs/ui_queue) | 独立窗格、显式的源/目标端、后台进度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 双面板操作与服务器到服务器的传输任务 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效的键盘导航与集成编辑 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 标签页、快速导航与渐进式详情展示 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的源/目标端划分与独立视图 |
| [File Browser](https://github.com/filebrowser/filebrowser) 与 [Filestash](https://www.filestash.app/sftp-client.html) | 集导航、传输和编辑于一体的浏览器工作区 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 编辑时保持可见的远程身份标识 |

Prism 提供了带独立关闭控件的标签页、表格视口、确认对话框、主题及应用布局。MUI 提供了表格、菜单、面包屑导航、响应式对话框及无障碍控件。CodeMirror 提供了按需懒加载的代码编辑引擎，而非另行引入一套富文本编辑器。添加该工作区无需重新构建任何共享的 Titan/Prism 包。

后续规划刻意与 v1 契约相分离，包括：直接认证二进制传输、持久化浏览器上传对账、目录比对/同步、递归索引搜索、可配置的回收站保留期限/配额、更丰富的预览编解码器，以及按根目录可选的委托 Agent 授权。Agent 访问必须是对人工权限的显式降权，而不能是将管理员令牌直接交给提供方 SDK。请参阅[Agent 架构](./agents.md)与[访问控制](./access.md)。

处于活跃状态的归档快照与恢复任务会阻塞后端交接，直至其处理完成。守护进程关闭时，会在关闭私有暂存存储前取消并排空其子进程。
