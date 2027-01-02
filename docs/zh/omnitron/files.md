---
id: "zh/omnitron/files"
slug: "/zh/docs/omnitron/files"
title: "文件工作区"
description: "通过统一的受审计 Console 与 CLI 契约，在 Omnitron 节点之间浏览、编辑和传输文件。"
locale: "zh"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# 文件工作区 {#file-workspace}

在 Console 中打开**文件**。面板 **A** 和 **B** 最初都会在本地守护进程上打开。每个面板都可以容纳用于本地和远程位置的标签页。打开“文件”页面本身不会联系远程文件系统。节点必须运行兼容的 Omnitron 守护进程。在节点升级或策略变更后，请使用面板的**刷新**按钮重新加载其可用的根目录和目录列表。连接和权限失败状态会一直保持可见，直到重试成功；不可用的节点不会被视为空文件系统。文件操作通过经过身份验证的 Netron 网格网络执行，无需 SFTP 服务器或由浏览器持有 SSH 凭据。

**“本地”指的是守护进程所在的主机。** 上传和下载针对的是运行浏览器的计算机。选择项目不会限制文件系统权限：这是一个管理员工作区。

## 从位置开始 {#start-with-a-location}

1. 要在本地工作，请直接在任一面板中浏览。要打开其他位置，请按该面板中的 **+** 并选择一个节点。要比较同一节点上的两个目录，请再次选择该节点。按 Escape 键可取消操作，不会打开标签页或读取远程文件系统。
2. 仅导出一个文件区域的节点会直接将其打开。默认的**文件系统**是守护进程主机上的 `/`，受其操作系统权限约束。如果节点导出多个区域，请选择其中一个；只读区域会有相应标记。标签页会保留其节点、区域和目录历史记录。要更改节点或区域，请打开另一个标签页。如果对某个区域的访问权限被撤销，标签页会报告该情况，而不会切换到其他区域。
3. 点击目录名称、按 Enter 或 Right 键可打开目录。每个非根目录列表都包含 **..**；在其上按 Enter 或按 Left 键可返回上级目录。上级目录行在空目录或已过滤的目录中仍会保留，并且永远不会成为选择或变更操作的目标。您可以使用路径面包屑、后退/前进、上级目录或路径编辑器进行导航。每个面板最多支持八个可独立导航的标签页。
4. 使用复选框或 Space 键选择条目；按住 Shift 并点击可选择一个范围。紧凑的导航工具栏会以 **A → B** 或 **B → A** 的形式清晰显示复制方向，并提供带有名称的图标操作，用于“新建文件夹”、“上传”和切换面板焦点。复制操作会在启动守护进程任务之前，先让您核对确切的源路径和目标路径。
5. 打开**传输**可查看当前阶段、文件/字节进度、当前路径、失败信息以及暂停/恢复/取消操作。对于选定的目录，复制对话框还会提供“归档”以及“打包并还原”选项。队列会区分源快照、编码、编码字节传输、还原和发布阶段；仅完成字节传输并不意味着目标位置已就绪。

在窄窗口中，A/B 切换开关一次只显示一个面板，同时不会丢弃另一个面板的状态。在较宽的窗口中，您可以拖动分隔条，或将其聚焦后按 Left/Right 键来调整宽度。列表在面板内部滚动。目录分页最多包含 200 个条目；点击**加载接下来的 200 项**可扩展当前列表。过滤和排序仅应用于已加载的条目；目录会排在最前面。隐藏条目可通过面板菜单查看。

| 快捷键（当焦点位于面板内时） | 操作 |
| --- | --- |
| Tab / Shift+Tab | 在通过键盘或指针进入后切换文件面板 |
| Escape | 在列表与面板工具之间切换；在工具栏中使用 Tab 按常规控件顺序移动 |
| F6 / Shift+F6 | 离开当前面板，前往下一个/上一个 Console 区域 |
| Enter / Space | 打开 / 选择当前聚焦的条目 |
| Left / Right | 返回上级目录 / 打开当前聚焦的目录 |
| Up / Down | 移动行焦点 |
| Alt+Left / Alt+Right / Alt+Up | 后退 / 前进 / 上级目录 |
| Ctrl/Command+L | 编辑相对于根目录的路径 |
| F2 / F4 / F5 | 重命名 / 编辑 / 预览并确认复制到另一面板 |
| Delete | 预览并确认将所选条目移至回收站 |

从侧边栏通过键盘进入时，焦点会落在与指针进入相同的列表焦点目标上。点击输入框或选择器会保持原生的输入行为；对话框和编辑器各自独立处理按键。活动光标仅在其所属的面板中显示，与已选中的文件相互独立。长按导航键可连续移动行焦点。

面板菜单还提供“新建文件”、“新建文件夹”、“上传”、“下载”和“从回收站还原”。符号链接会显示出来，但不会被自动跟随；请直接导航至其真实目标路径。特殊文件、套接字和设备文件不会作为常规文件内容打开。

## 在编辑时不丢失其他写入方的更改 {#edit-without-losing-another-writers-change}

编辑器按需加载，支持最大 1 MiB 的 UTF-8 文件、最多八个缓冲区、查找/替换、撤销、行号显示以及 JSON/JavaScript/TypeScript 语法高亮。按 Ctrl/Command+S 可保存已修改的可写缓冲区。更改主题、自动换行、语言标签和只读状态时，会保留当前的 CodeMirror 实例、光标位置和撤销历史记录。编辑器会自动聚焦于活动文档，显示当前行/列号与选区长度，并为长行提供自动换行控件。在对话框内按 F6 可在标签页、工具栏和文档内容之间循环切换；按 Escape 可最小化编辑器而不丢弃缓冲区。当编辑器最小化或您导航到 Console 的其他部分时，缓冲区会保留在内存中；页面卸载时会针对未保存的缓冲区发出警告。缓冲区会在退出登录时被清除，且不会存储在浏览器存储中。

保存操作需要携带读取时返回的版本号。过时的版本会被拒绝，同时保持缓冲区内容不变。**保存副本**会创建一个不同的文件名而不会覆盖原文件。**重新加载**在替换当前缓冲区之前需要确认。关闭未保存的缓冲区也需要确认。在工作区内重命名文件或其父目录时，会更新已打开缓冲区的位置而不会丢失未保存的文本；已经过时的版本仍将保持过时状态。UTF-8 BOM 以及统一的 LF/CRLF/CR 换行符均会被保留。包含混合换行符的文件仅以只读方式预览。二进制数据和较大的文件请改用传输或下载功能。

暂存的常规文件会在原子发布之前完成同步。现有的文本文件会保留所有者/所属组以及基本权限位。文本替换或复制操作不会保留 ACL、扩展属性、稀疏文件布局和硬链接关系。版本检查仅用于串行化 Omnitron 的写入操作，它并非针对无关进程的操作系统级比较并交换。请避免通过其他特权程序并发编辑同一文件。

## 按节点配置访问权限 {#configure-access-per-node}

默认的 `/` 导出不会将守护进程提权为 root。不可读的目录和文件会返回权限错误。请在 `~/.omnitron/config.json` 中独立配置每个节点，通过常规的受控发布流程重启节点，然后检查**文件 → 节点 → 根目录**。请将 `files` 字段合并到现有的 JSON 对象中，并保留其角色、身份验证和传输设置。这是守护进程配置，而不是项目 `omnitron.config.ts` 中的 `daemon` 代码块。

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
| 省略 `files`，或 `files: { enabled: true }` | 授予对 `/` 文件系统根目录的管理员访问权限 |
| `files.roots: [...]` | 使用显式导出替换默认设置，最多支持 32 个根目录 |
| 在某个根目录上设置 `readOnly: true` | 拒绝编辑、上传、作为复制目标、重命名、移至回收站和还原操作 |
| `files.roots: []` 或 `files.enabled: false` | 不导出任何目录 |

根目录 ID 是稳定的 API 标识符，而标签仅用于展示。路径必须为绝对路径。相对于根目录的请求路径会拒绝路径穿越、保留的暂存名称、控制字符以及符号链接组件。在守护进程的整个生命周期内，根目录会固定绑定到其规范路径和文件系统标识。更改已固定的目录需要审查配置并重启守护进程。这些检查仅约束 API 客户端，不能针对竞态替换目录的本地特权进程构成操作系统级沙箱。对于不受信任的本地工作负载，请使用操作系统身份隔离或挂载隔离。

结构安全性在每个节点上独立于 Console 强制执行。已导出的根目录以及固定的主机关键目录（包括 `/etc`、`/usr`、`/var`、macOS 的 `/System` 和 `/Users`，及其结构别名/子目录）均无法被重命名或移至回收站。您可以为根目录添加 `protectedPaths`，使用相对于根目录的路径来指定特定于应用程序的受保护条目。受保护条目及其祖先目录无法被重新定位；而其下的普通子项仍可依据现有根目录权限进行浏览、编辑和重命名。这是一种结构保护机制，而非全面文件系统写入锁或操作系统沙箱。自定义路径会与固定保护规则叠加生效。

重命名操作仅会在同一父目录下更改单个名称。UI 和节点端都会拒绝空名称、保留名称、斜杠、控制字符以及超过 255 个 UTF-8 字节的名称。表单会在提交前进行校验；直接发起的 API/CLI 请求也会接受相同的节点端检查。随根目录一同返回的 `protectedPaths` 仅作为 UI 提示投影，而非授权依据。较旧的节点需要更新后端才能强制执行新策略。

临时写入文件和可恢复的回收站内容存放在位于目标文件系统上、对应条目父目录中的私有 `.omnitron-files` 目录内。该目录必须归守护进程用户所有，且权限模式为 0700。它在目录列表中是隐藏的，且无法通过 API 寻址访问。这样既允许导出 `/` 而无需对 `/` 具备写入权限，又能避免跨文件系统原子重命名带来的问题。

## 传输协议与恢复 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是由 Console 和 CLI 共享的面向人工操作的服务。每个公开方法都需要 `admin` 权限；敏感调用会独立于已缓存的传输授权重新验证当前人工会话。内容读取和写入意图均会记录审计。必需的意图持久化采用故障关闭（fail closed）策略。文件内容与分块载荷不会写入审计详情。

`OmnitronFileNode` 是经过身份认证的网格（mesh）端点。它要求具有 `mesh:` 主体的已签名 `service_role` 身份，仅接受类型化的 v1 文件请求联合类型，绝不接受任意 RPC 名称或 shell 命令。控制平面节点（peer）会对操作者（actor）身份进行命名空间隔离；上传凭证与回收站均归属该操作者所有。主节点通过现有的 `SlaveConnector` 解析已注册的节点 ID。人工浏览器凭据无法调用此内部端点。集群 TCP 传输会将已验证的对端身份传递至服务守卫与审计所使用的同一调用上下文中；缺失身份将故障关闭。

上传准入使用由调用方生成的幂等键，在发送远程 begin 请求之前即完成持久化，从而避免响应丢失导致分配另一个会话。复制操作首先创建受限的清单（manifest），然后一次传输一个经过验证的数据块。接收节点在推进其持久化确认之前会先同步字节数据。仅当重复帧与已确认的内容匹配时才会被接受。每个数据块均受 SHA-256 保护；提交（commit）时会记录完整的目标哈希值。普通文件发布采用来自私有暂存区的无覆盖链接，因此不完整的文件不会以最终名称对外可见。丢失的提交响应会根据已记录的目标 inode 与凭证进行协调对账，而不是盲目作为新的复制操作重试。

普通文件传输通过现有的 Netron RPC（`capacity = 1`）使用串行 256 KiB base64 帧，在带来约三分之一编码开销的同时提供有界内存与显式背压。获准的本地不可变归档传输会协商最高 2 MiB 的 base64 帧（通过有序持久化完成机制实现最多 `min(6, floor(4 MiB / limit))` 个并发在途 RPC 的流水线传输）以及最高 8 MiB 的仅摘要接收端 TAR 成员复用（`reuseArchiveChunk`）。跨节点字节目前经由协调守护进程中转，而不经过浏览器。点对点直接二进制流仍是未来的协议优化方向，而非当前保证。

协调器将清单与进度持久化在现有的守护进程状态存储中。重启后的作业会变为 **已中断（interrupted）** 状态，需要显式恢复（Resume）。新作业会持久化其原始请求，因此显式恢复可以重试被中断的规划阶段。没有该请求的旧版作业则需要发起新的复制。已保存的归档计划始终会复用其获准的不可变快照，而不会静默重新捕获已更改的源文件。暂停会在下一个检查点生效；正在传输中的数据块可以完成。在规划期间以及传输块之间会重新检查当前权限。当结果明确时，取消操作会移除未完成的暂存数据；但它绝不会回滚已发布的文件。对于结果不明确的提交，必须先进行协调对账才能取消。

在普通 **文件（Files）** 模式下，现有目标文件绝不会被覆盖，而现有目录可以接收额外复制的条目。复制是逐文件操作，而非事务性目录树快照：源文件变更会导致对应文件的版本检查失败，而先前已完成的文件则会保留。清单创建后源目录发生变更，并不会使清单变成实时镜像。

| 限制项 | 当前值 |
| --- | --- |
| 文本编辑器 | 1 MiB UTF-8，8 个浏览器缓冲区 |
| 目录 | 10,000 个条目；每页 200 个 |
| 复制清单 | 200 个所选源、10,000 个条目、32 个路径组件 |
| 文件 / 复制载荷 | 100 GiB |
| 并发协调器作业数 | 4 |
| 单节点归档准备 / 恢复并发数 | 2 / 2 |
| 并发节点请求数 / 未完成写入数 | 32 / 32 |
| 保留作业数 | 100；已确认清理的已完成/已取消作业会释放名额 |
| 节点上传 / 回收站凭证 | 各 1,000 个；未完成写入与未恢复的回收站项目永不自动过期 |
| 便携式浏览器下载 | 32 MiB；更大文件请使用 CLI |

协调器仅在持久化下一个游标后才确认最终凭证；这样做可以在不删除已发布文件的情况下释放凭证容量。浏览器和 CLI 上传会在收到成功的提交响应后进行确认。当日志已满时，未确认的已完成/已中止凭证可在 30 天后回收。当容量已满时，已恢复的回收站凭证也可以回收。若达到上限且没有可回收的记录，操作会显式失败；文件不会被静默清除。如果移动操作在日志确认失败前已成功完成，恢复（Restore）操作会使用原始文件系统标识对其协调对账；若目标位置存在无关文件，则仍视为冲突。回收站中的项目在恢复或由管理员在工作区外部处理前会持续占用磁盘空间。永久清除和可配置磁盘配额尚未实现。请勿将工作区用作备份系统。

浏览器上传/下载进度归属于当前页面；离开或关闭页面可能会中断这些操作，而卸载工作区（包括访问权限被撤销后）会同步关闭传输准入，从而避免挂起的 Promise 发起后续调用。如果批量移至回收站的过程中某个条目失败，系统会报告精确的部分进度（`Moved to trash: X of Y confirmed... Z not attempted`）。即便是空文件（0 字节），浏览器下载也会读取并验证初始分块，并严格执行 EOF 和大小边界检查。节点到节点的传输由守护进程持有。当浏览器上传丢失发布响应后，请先检查显示的凭证再重试，切勿假设网络错误就意味着文件未发布。

## 通过归档复制目录 {#copy-a-directory-through-an-archive}

准确选择一个目录，选择另一面板中的目标位置，然后打开“复制（Copy）”。输出模式是显式指定的：

| 模式 | 结果 |
| --- | --- |
| **文件（Files）** | 普通递归复制；每个文件单独发布 |
| **归档（Archive）** | 在目标位置生成一个新的归档文件，不进行解压 |
| **打包并恢复（Pack & restore）** | 传输并验证源归档文件，然后将其恢复到新的目标文件夹中 |

在对所选节点完成能力探测后，格式选择器才会出现。当所需编解码器通过探测时，受支持的适配器涵盖 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 以及 7-Zip。归档可用性会在源节点上检查；恢复操作还要求目标节点具备解码器。当前的目标端探测要求本地具备可用的编码器/解码器组合；仅安装了解码器的环境不会被通告为可用。7-Zip 目前仅支持生成归档文件。系统绝不会从文件扩展名推断格式，也不会仅因存在可执行文件就将其显示为可用。所选归档文件名必须以该格式的扩展名结尾；恢复后的文件夹则使用经验证的普通名称。能力信息会显示其观测时间，若节点曾不可用可稍后重试探测；普通复制模式始终可用。

源节点会创建一个带有受限清单的私有快照，验证每个文件并在编码前重新检查目录树。仅接受普通文件和目录：不支持符号链接、设备文件、导出的根目录或受保护的结构目录树。限制为 10,000 个条目、32 个路径组件，且源字节数与编码后字节数上限各为 100 GiB。在完成或取消之前，源快照存储和编码数据会持续占用磁盘。暂停会在检查点停止协调器工作；节点上已准入的快照/恢复任务可以继续完成。活跃的原生归档任务还会阻塞后端交接（handoff）；关机时会在释放其日志之前先取消并排空这些任务。取消操作会请求清理，并保留未解决的发布以便显式恢复。

归档文件使用常规的原子文件发布凭证。恢复的目录使用独占的目标预留以及已记录的文件系统标识：现有条目绝不会被替换，且文件夹在发布其已验证内容的过程中即可能变为可见状态。这**并非**原子的目录树重命名。队列会标记未完成的发布；恢复（Resume）会协调同一张凭证，而不是启动另一次复制。使用方必须等待状态变为 **已完成（completed）** 后才能使用该文件夹。归档工具仅输出字节流；它们不会选择文件系统路径，也不会将归档条目解压到公共目录中。路径、长度与哈希值均由获准的清单决定。恢复后的文件会保留清单中的基本权限位。便携式归档编码在保留可执行/属组/其他用户权限位的同时，会确保文件具备所有者读权限、目录具备所有者读/写/搜索权限；所有权、ACL 及扩展属性不会被传输。

如果复制或取消已完成，但无法确认源快照移除或目标凭证清理是否完成，结果会保持已完成/已取消状态并附带 **等待清理（cleanup pending）** 标记。**重试清理（Retry cleanup）**（CLI 命令为 `files resume`）仅会重试该清理操作，不会重复传输，也不会覆盖目标位置。此类作业会一直保留，直到清理得到确认为止。

## CLI {#cli}

`omnitron files` 使用同一个服务。所有命令均支持全局 `--json` 模式。本地 CLI 拥有受信任的本地套接字身份；它不会继承浏览器账户，因此其传输与回收站所有权是相互独立的。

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

`files list --after <name> --revision <version>` 用于请求目录的下一页。`files save <path> --from <local-file> --version <version>` 执行带版本检查的保存；`--version new` 表示仅新建而不替换。成功执行的 `omnitron --json files save` 会返回包含新修订版本的文件元数据，下次进行带版本检查的编辑时请使用该修订版本。`files rename <path> --to <root-relative-path> --version <version>` 和 `files trash <path> --version <version>` 需要提供显式观测到的版本号；重命名目标必须保留在同一父目录下。恢复操作请使用 `files trash-list --root <id>` 和 `files restore <trash-id> --node <id>`。`files mkdir <path> --root <id>` 用于创建目录。

`files upload <path> --from <local-file> --root <id>` 以流式方式传输经过验证的分块。`files download <path> --to <new-local-file> --root <id>` 会在本地暂存并拒绝覆盖已有文件。当上传结果不明确时，可通过 `files upload-status <id>`、`files upload-finish <id>` 和 `files upload-abort <id>` 在所选 `--node` 上检查或协调对账其凭证。Finish 无法发布不完整的数据；abort 无法丢弃处于提交中且尚未解决的凭证。

## 类型化 API 客户端 {#typed-api-clients}

同一经过身份认证的服务也可通过 `@omnitron-dev/omnitron/dto/services` 中的 `IOmnitronFilesService` 使用。请通过现有的已认证 Netron 连接获取其 `OmnitronFiles` 代理；人工调用需要与 Console 相同的有效管理员会话。请勿直接调用内部网格端点。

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

返回的作业是一个准入结果，而非完成凭证。请读取 `transfers` 并使用 `controlTransfer` 进行暂停、恢复或取消。请等待状态变为 **已完成（completed）** 并单独检查 `cleanupPending`；`bytes === totalBytes` 并不能确认已完成恢复或发布。节点能力在观测后可能会发生变化，因此准入与执行阶段都会再次验证所选格式。

| 契约 | 含义 |
| --- | --- |
| `FileLocation` | 已注册节点、导出根目录及相对根目录的路径 |
| `FileRoot`, `FileEntry` | 根目录策略以及观测到的元数据/版本；元数据本身不授予权限 |
| `FileDocument` | 用于带版本检查保存的受限 UTF-8 内容、BOM 与版本号 |
| `FileArchiveCapabilities` | 观测到的节点格式、支持的输出模式及限制 |
| `FileTransfer` | 持久化阶段、进度、发布凭证、错误信息及清理状态 |

`FILE_ARCHIVE_FORMATS` 列出的是协议支持的所有格式，并不代表节点上已安装相应工具。`fileNameError` 和 `fileStructureError` 用于提供建议性的 UI 校验；节点会独立强制执行名称、结构及授权检查。

## 设计参考与扩展点 {#design-references-and-extension-points}

该交互模型对比了桌面、终端和浏览器环境中的代表性文件管理器，并非旨在穷举所有文件管理器。

| 参考对象 | 应用原则 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 与[传输队列](https://winscp.net/eng/docs/ui_queue) | 独立窗格、明确的源端/目标端以及后台进度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 双面板操作与服务器间传输作业 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效的键盘导航与集成编辑 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 标签页、快速导航与渐进式详情展示 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的源端/目标端区分与独立视图 |
| [File Browser](https://github.com/filebrowser/filebrowser) 与 [Filestash](https://www.filestash.app/sftp-client.html) | 集导航、传输与编辑于一体的浏览器工作区 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 编辑时可见的远程身份标识 |

Prism 提供带独立关闭控件的标签页、表格视口、确认对话框、主题及应用布局。MUI 提供表格、菜单、面包屑导航、响应式对话框及无障碍控件。CodeMirror 提供按需懒加载的代码编辑引擎，而非再引入第二个富文本编辑器。添加该工作区无需重新构建任何共享的 Titan/Prism 包。

后续规划有意识地与 v1 契约相分离，包括：经过身份认证的直接二进制传输、持久化浏览器上传对账、目录比对/同步、递归索引搜索、可配置的回收站保留期限/配额、更丰富的预览编解码器，以及可选的按根目录委托 Agent 授权。Agent 访问权限必须是人类权限的显式收敛下放，而不能是将管理员令牌直接交给提供方 SDK。请参阅 [Agent 架构](./agents.md) 与[访问控制](./access.md)。

处于活动状态的归档快照和恢复任务会阻塞后端交接，直到其处理完成。守护进程关闭时，会先取消并排空相关子进程，然后再关闭私有暂存存储。
