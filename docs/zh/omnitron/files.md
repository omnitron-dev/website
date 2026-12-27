---
id: "zh/omnitron/files"
slug: "/zh/docs/omnitron/files"
title: "文件工作区"
description: "通过同一套经过审计的 Console 与 CLI 契约，在各个 Omnitron 节点间浏览、编辑和传输文件。"
locale: "zh"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# 文件工作区 {#file-workspace}

在 Console 中打开**文件**。面板 **A** 和 **B** 均默认打开本地守护进程所在位置。每个面板都可以容纳本地和远程位置的标签页。打开“文件”页面本身不会联系远程文件系统。节点必须运行兼容的 Omnitron 守护进程。节点升级或策略变更后，请使用面板的**刷新**按钮重新加载其可用根目录和目录列表。连接与权限失败状态会一直保持可见，直到重试成功；不可用的节点不会被视为空文件系统。文件操作通过经过身份认证的 Netron 网格完成，无需 SFTP 服务器，也无需在浏览器中保存 SSH 凭据。

**“本地”指守护进程所在的主机。**上传和下载则针对运行浏览器的计算机而言。选择项目不会限制文件系统权限：这是一个管理员工作区。

## 从选定位置开始 {#start-with-a-location}

1. 如需在本地工作，可直接在任一面板中浏览。如需打开其他位置，请点击该面板中的 **+** 并选择一个节点。如需比较同一节点上的两个目录，再次选择该节点即可。按 Escape 键可取消操作，不会打开标签页或读取远程文件系统。
2. 仅导出一个文件区域的节点会直接打开该区域。默认的**文件系统**为守护进程主机上的 `/`（受其操作系统权限限制）。如果节点导出了多个区域，请从中选择一个；只读区域会带有标记。标签页会保留其节点、区域和目录历史记录。如需切换节点或区域，请打开新标签页。如果某个区域的访问权限被撤销，该标签页会直接报告错误，而不会自动切换到其他区域。
3. 可通过点击目录名称、按 Enter 或 Right 键打开目录。每个非根目录列表都包含 **..**；在其上按 Enter 或按 Left 键可返回上级目录。即使在空目录或经过过滤的目录中，上级目录行也始终可用，且永远不会成为选中或变更操作的目标。可使用路径面包屑、后退/前进、上级目录或路径编辑器进行导航。每个面板最多支持八个可独立导航的标签页。
4. 可通过复选框或按 Space 键选择条目；按住 Shift 并点击可连续选择范围。紧凑型导航工具栏会以 **A → B** 或 **B → A** 的形式清晰显示复制方向，并提供带有名称标识的新建文件夹、上传和面板聚焦图标操作。执行复制前会先核对确切的源路径和目标路径，然后再启动守护进程任务。
5. 打开**传输**以查看阶段、文件/字节进度、当前路径、失败信息以及暂停/恢复/取消操作。对于选中的目录，复制对话框还提供“归档”和“打包并恢复”选项。传输队列会区分源快照、编码、编码字节传输、恢复和发布阶段；仅凭已传输字节数并不代表目标位置已准备就绪。

在窄窗口中，A/B 切换按钮一次只显示一个面板，同时不会丢弃另一个面板的状态。在较宽的窗口中，可拖动分隔条，或将焦点移至分隔条并按 Left/Right 键来调整宽度。列表在面板内部滚动。目录每页最多包含 200 个条目；点击**加载下 200 个条目**可扩展当前列表。过滤和排序仅作用于已加载的条目；目录优先排在前面。隐藏条目可通过面板菜单查看。

| 焦点位于面板内时的快捷键 | 操作 |
| --- | --- |
| Tab / Shift+Tab | 通过键盘或指针进入后，在文件面板间切换 |
| Escape | 在列表与面板工具之间切换；在工具栏中按 Tab 将按常规控件顺序移动 |
| F6 / Shift+F6 | 离开面板并移至下一个/上一个 Console 区域 |
| Enter / Space | 打开/选择当前聚焦的条目 |
| Left / Right | 返回上级目录 / 打开当前聚焦的目录 |
| Up / Down | 上下移动行焦点 |
| Alt+Left / Alt+Right / Alt+Up | 后退 / 前进 / 上级目录 |
| Ctrl/Command+L | 编辑相对于根目录的路径 |
| F2 / F4 / F5 | 重命名 / 编辑 / 预览复制到另一面板 |
| Delete | 预览将所选条目移至回收站 |

从侧边栏通过键盘进入与通过指针进入会落在同一个列表焦点目标上。点击输入框或选择器时保持原生输入行为；对话框和编辑器会接管各自的快捷键。活动光标仅显示在其所属面板中，与已选中的文件相互独立。长按导航键可连续移动行焦点。

面板菜单还提供新建文件、新建文件夹、上传、下载和从回收站恢复等功能。符号链接会显示出来但不会被自动跟随；请直接导航到真实目标路径。特殊文件、套接字和设备不会作为常规文件内容打开。

## 编辑而不丢失其他写入者的更改 {#edit-without-losing-another-writers-change}

编辑器按需加载，支持最大 1 MiB 的 UTF-8 文件、八个缓冲区、查找/替换、撤销、行号以及 JSON/JavaScript/TypeScript 语法高亮。按 Ctrl/Command+S 可保存已修改的可写缓冲区。更改主题、自动换行、语言标签或只读状态时，都会保留当前的 CodeMirror 实例、光标位置和撤销历史。编辑器会自动聚焦当前活动文档，显示行/列号及选区长度，并提供用于处理长行的换行（Wrap）控制。在对话框内按 F6 可在标签页、工具和文档之间循环切换；按 Escape 可最小化编辑器而不会丢弃缓冲区。当编辑器最小化或切换到 Console 其他部分时，缓冲区仍保留在内存中；若存在未保存的缓冲区，离开或刷新页面时会弹出警告。登出时缓冲区会被清除，且不会存储在浏览器本地存储中。

保存操作需要提交读取时返回的版本号。过期的版本会被拒绝，同时缓冲区内容保持不变。**另存副本**会创建不同的文件名而不会覆盖原文件。**重新加载**在替换当前缓冲区前需要确认。关闭未保存的脏缓冲区也需要确认。在工作区内重命名文件或其父目录会同步更新已打开缓冲区的位置，且不会丢失未保存的文本；已经过期的版本依然保持过期状态。UTF-8 BOM 以及统一的 LF/CRLF/CR 行尾格式会被保留。混合行尾格式的文件将以只读方式预览。二进制数据和更大的文件请改用传输或下载功能。

暂存的常规文件会在原子发布前完成数据同步。现有文本文件会保留属主/属组及基本权限位。ACL、扩展属性、稀疏文件布局和硬链接关系不会在文本替换或复制操作中保留。版本检查用于串行化 Omnitron 的写入操作；它并非针对无关进程的操作系统级比较并交换（CAS）机制。请避免同时通过其他特权程序并发编辑同一文件。

## 按节点配置访问权限 {#configure-access-per-node}

默认的 `/` 导出不会将守护进程提权至 root。不可读的目录和文件会返回权限错误。请在 `~/.omnitron/config.json` 中独立配置每个节点，通过常规受控发布流程重启节点，并在**文件 → 节点 → 根目录**中进行检查。将 `files` 字段合并到现有的 JSON 对象中，并保留原有的角色、认证和传输设置。这是守护进程级配置，而非项目 `omnitron.config.ts` 中的 `daemon` 配置块。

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
| 省略 `files`，或设置 `files: { enabled: true }` | 授予对 `/` 文件系统根目录的管理员访问权限 |
| `files.roots: [...]` | 使用显式导出路径替换默认配置，最多支持 32 个根目录 |
| 在某个根目录下设置 `readOnly: true` | 禁止编辑、上传、作为复制目标、重命名、移入回收站及恢复操作 |
| `files.roots: []` 或 `files.enabled: false` | 不导出任何目录 |

根目录 ID 是稳定的 API 标识符，而标签仅用于界面展示。路径必须为绝对路径。相对于根目录的请求路径会拒绝路径遍历、保留的暂存名称、控制字符以及符号链接组件。在守护进程的整个生命周期内，根目录都会固定绑定到其规范路径和文件系统标识。更改已固定的目录需要审查配置并重启守护进程。这些检查仅约束 API 客户端，无法构成针对本地特权进程竞态替换目录的操作系统级沙箱。对于存在恶意风险的本地工作负载，请使用操作系统身份或挂载隔离。

每个节点都会独立于 Console 强制执行结构安全保护。导出的根目录以及固定的关键主机目录（包括 `/etc`、`/usr`、`/var`、macOS 的 `/System` 和 `/Users`，以及它们的结构别名/子目录）均无法被重命名或移至回收站。可为根目录添加 `protectedPaths`，使用相对于根目录的路径来指定应用专属的受保护条目。受保护条目及其祖先目录无法被重新定位；其常规子项仍可按照现有根目录权限进行浏览、编辑和重命名。这是一种结构性保护，而非全面性的文件系统写锁或操作系统沙箱。自定义路径会在固定防护规则的基础上叠加生效。

重命名仅在同一父目录内更改单个条目名称。UI 和节点都会拒绝空名称/保留名称、斜杠、控制字符以及超过 255 个 UTF-8 字节的名称。表单会在提交前进行校验；直接发起的 API/CLI 请求也会在节点侧接受同样的检查。随根目录一同返回的 `protectedPaths` 仅作为 UI 提示投影，并不作为权限认证依据。较旧版本的节点需要更新后端才能强制执行新策略。

临时写入和可恢复的回收站数据存放在目标文件系统上该条目父目录内的私有 `.omnitron-files` 目录中。该目录必须归守护进程用户所有，且权限模式为 0700。它在目录列表中保持隐藏，且无法通过 API 直接访问。这种设计使得导出 `/` 时无需拥有 `/` 目录本身的写权限，同时避免了跨文件系统的原子重命名问题。

## 传输协议与恢复 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是 Console 和 CLI 共用的面向人工操作的服务。每个公共方法都需要 `admin` 权限；敏感调用会独立于缓存的传输层授权，重新验证当前人工会话。内容读取和写入意图均会受到审计。必需的意图持久化采用故障关闭（fail-closed）策略。文件内容和分块载荷不会写入审计详情。

`OmnitronFileNode` 是经过身份验证的网格（mesh）端点。它要求具有 `mesh:` 主体的已签名 `service_role` 身份，并且仅接受带类型的 v1 文件请求联合体，绝不接受任意 RPC 名称或 shell 命令。控制平面节点（peer）会对操作者（actor）身份进行命名空间隔离；上传凭据和回收站均归属该操作者所有。主节点通过现有的 `SlaveConnector` 解析已注册的节点 ID。人工浏览器凭证无法调用此内部端点。集群（fleet）TCP 传输会将已验证的对端身份传递至服务守卫（guard）和审计所使用的同一调用上下文中；缺失身份将故障关闭。

上传准入机制包含一个由调用方生成的幂等键，该幂等键在发送远程开始请求之前持久化，以避免响应丢失时重新分配新会话。复制操作首先创建有界清单（manifest），然后每次传输一个经过校验的数据块。接收节点在推进持久化确认之前会先同步字节。只有当重复帧与已确认的内容一致时才会被接受。每个数据块均由 SHA-256 保护；提交（commit）操作会记录完整的目标哈希值。常规文件的发布采用来自私有暂存区（staging）的无覆盖链接，因此未完成的文件不会以其最终名称对外可见。丢失的提交响应会根据已记录的目标 inode 和凭据进行对账协调，而不会盲目地作为新复制任务重试。

当前传输层在现有的 Netron RPC 之上使用 256 KiB 的 base64 帧。它提供有界内存控制和显式背压，编码开销约为三分之一。跨节点字节流目前经由协调守护进程中转，而不经过浏览器。节点间直接二进制流和并行自适应传输通道属于未来的协议优化，并非当前保证的能力。

协调器将清单和进度持久化保存在现有的守护进程状态存储中。重启后，任务会变为 **interrupted** 状态并需要显式执行恢复（Resume）。新任务会持久化其原始请求，因此显式恢复可以重试被中断的规划阶段。没有该请求的旧版任务则需要重新发起复制。已保存的归档计划始终会复用其已准入的不可变快照，而不会静默重新捕获已更改的源文件。暂停（Pause）在下一个检查点生效；正在传输的数据块可以完成。在规划期间以及传输数据块之间都会重新检查当前权限。当结果已知时，取消（Cancel）操作会移除未完成的暂存文件；它绝不会回滚已发布的文件。对于状态不明确的提交，必须在取消前完成对账协调。

在普通 **Files** 模式下，绝不会覆盖目标位置已有的文件，而已有的目录可以接收额外复制的条目。复制是逐文件操作，而非事务性的目录树快照：源文件发生变更会导致该文件的版本检查失败，而此前已完成的文件仍会保留。源目录在清单创建之后发生变更，并不会使清单变成实时镜像。

| 限制项 | 当前值 |
| --- | --- |
| 文本编辑器 | 1 MiB UTF-8，8 个浏览器缓冲区 |
| 目录 | 10,000 个条目；每页 200 个 |
| 复制清单 | 200 个选定源项，10,000 个条目，32 级路径组件 |
| 单文件 / 复制载荷 | 100 GiB |
| 并发协调器任务数 | 4 |
| 单节点归档准备 / 恢复并发数 | 2 / 2 |
| 并发节点请求 / 未完成写入数 | 32 / 32 |
| 保留任务数 | 100；已确认清理的已完成/已取消任务会腾出空间 |
| 节点上传/回收站凭据 | 各 1,000 条；未完成的写入和未还原的回收站条目绝不会自动过期 |
| 浏览器便携下载 | 32 MiB；更大文件请使用 CLI |

协调器仅在持久化其下一个游标之后才会确认最终凭据；这可以在不删除已发布文件的情况下释放凭据容量。浏览器和 CLI 上传会在收到成功提交响应后进行确认。当日志已满时，未确认的已完成/已中止凭据可在 30 天后被回收。已还原的回收站凭据在容量满时也可被回收。若达到上限且没有可回收记录，操作将显式失败；文件不会被静默清除。对于移动已成功但日志确认失败的情况，还原操作会使用原始文件系统标识进行对账协调；若目标位置存在无关内容，则仍视为冲突。回收站内容会持续占用磁盘空间，直到被还原或由管理员在工作区外部处理。永久清除和可配置的磁盘配额功能尚未实现。请勿将此工作区用作备份系统。

浏览器的上传/下载进度归属于当前页面；离开或关闭页面可能会中断这些操作，而卸载工作区（包括权限被撤销后）会同步关闭传输准入，从而避免挂起的 Promise 发起后续调用。若批量移入回收站过程中某个条目失败，多条目回收站操作会报告精确的部分进度（`Moved to trash: X of Y confirmed... Z not attempted`）。即使是空文件（0 字节），浏览器下载也会在严格的 EOF 和大小限制下读取并校验首个分块。节点到节点的传输由守护进程托管。浏览器上传丢失发布响应后，请先检查界面显示的凭据再重试。切勿因网络错误而假定文件尚未发布。

## 通过归档复制目录 {#copy-a-directory-through-an-archive}

仅选中一个目录，选择另一面板中的目标位置，然后打开 Copy（复制）。
输出模式是显式指定的：

| 模式 | 结果 |
| --- | --- |
| **Files** | 普通递归复制；每个文件分别发布 |
| **Archive** | 在目标位置生成一个新归档文件，不解压 |
| **Pack & restore** | 传输并校验源归档文件，然后将其还原到目标位置的一个新文件夹中 |

在对所选节点完成能力探测后，界面会显示格式选择器。当所需编解码器通过探测时，受支持的适配器涵盖 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 和 7-Zip。归档能力在源节点上检查；还原操作还要求目标节点具备解码器。当前的目标节点探测要求本地存在可用的编码器/解码器组合；仅安装了解码器的环境不会被通告为可用。7-Zip 目前仅用于生成归档文件。系统绝不会根据文件扩展名推断格式，也不会仅仅因为存在可执行文件就将其显示为可用。所选的归档文件名必须以对应格式的扩展名结尾；还原后的文件夹则使用经过校验的普通名称。能力信息会显示观测时间，在节点不可用之后可以重试探测；在此期间普通复制仍可正常使用。

源节点会创建一个带有界清单的私有快照，在编码前校验每个文件并重新检查目录树。仅接受常规文件和目录：不支持符号链接、设备文件、导出的根目录或受保护的结构目录树。限制为 10,000 个条目、32 级路径组件，以及源数据和编码后字节各 100 GiB。在任务完成或取消之前，源快照存储和编码数据都会占用磁盘空间。暂停会在检查点停止协调器的工作；节点上已准入的快照或还原任务可以继续完成。活跃的原生归档任务还会阻塞后端交接（handoff）；关机流程会在释放日志前取消并排空这些任务。取消操作会请求清理，并保留未决的发布状态以便进行显式恢复。

归档文件使用常规的原子文件发布凭据。还原目录则使用独占式的目标预留和已记录的文件系统标识：已有条目绝不会被替换，并且在已校验内容逐步发布期间，该文件夹可能提前变得可见。这**不是**原子性的目录树重命名。队列会标记未完成的发布；恢复操作会针对同一凭据进行对账协调，而不是重新启动另一次复制。使用方必须等待任务达到 **completed** 状态后再使用该文件夹。归档工具仅输出字节流；它们既不决定文件系统路径，也不将归档条目直接解压到公共目录中。路径、长度和哈希值均由已准入的清单决定。还原的文件会保留清单中的基本权限位。便携式归档编码会保留可执行/组/其他用户权限位，同时确保文件具有所有者可读权限、目录具有所有者可读/写/搜索权限；所有权（ownership）、ACL 和扩展属性不会被传输。

如果复制或取消已完成，但无法确认源快照删除或目标凭据清理，则结果将保持为 completed/cancelled 并附带 **cleanup pending** 状态。**Retry cleanup**（CLI 命令 `files resume`）仅会重试该清理操作，不会重复传输或覆盖目标内容。此类任务将被保留，直到清理得到确认为止。

## CLI {#cli}

`omnitron files` 使用相同的服务。所有命令均支持全局 `--json` 模式。本地 CLI 拥有受信任的本地套接字身份；它不会继承浏览器账户，因此其传输与回收站所有权是相互独立的。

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

`files list --after <name> --revision <version>` 用于请求下一页目录列表。`files save <path> --from <local-file> --version <version>` 执行带版本校验的保存；`--version new` 表示新建而不替换现有文件。执行 `omnitron --json files save` 成功后会返回包含新修订版本的文件元数据。请使用该修订版本进行下一次带校验的编辑。`files rename <path> --to <root-relative-path> --version <version>` 和 `files trash <path> --version <version>` 需要提供显式观测到的版本号；重命名目标必须保留在同一父目录下。使用 `files trash-list --root <id>` 和 `files restore <trash-id> --node <id>` 进行恢复。`files mkdir <path> --root <id>` 用于创建目录。

`files upload <path> --from <local-file> --root <id>` 会流式传输经过校验的数据块。`files download <path> --to <new-local-file> --root <id>` 会先在本地暂存并拒绝覆盖已有文件。当某次上传状态不明确时，可使用 `files upload-status <id>`、`files upload-finish <id>` 和 `files upload-abort <id>` 在所选 `--node` 上检查或对账协调其凭据。finish 无法发布不完整的数据；abort 无法丢弃处于未决提交中的凭据。

## 带类型的 API 客户端 {#typed-api-clients}

同一经过身份验证的服务也可通过 `@omnitron-dev/omnitron/dto/services` 中的 `IOmnitronFilesService` 访问。请通过现有的已认证 Netron 连接获取其 `OmnitronFiles` 代理；人工调用需要与 Console 相同的实时管理员会话。请勿直接调用内部网格端点。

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

返回的任务是一个准入结果，而非完成凭据。请读取 `transfers` 并使用 `controlTransfer` 来暂停、恢复或取消任务。等待任务达到 **completed** 状态，并单独检查 `cleanupPending`；`bytes === totalBytes` 并不代表已确认完成还原或发布。由于节点能力在观测之后可能发生变化，准入和执行阶段都会再次校验所选格式。

| 契约 | 含义 |
| --- | --- |
| `FileLocation` | 已注册节点、导出根目录以及相对于根目录的路径 |
| `FileRoot`, `FileEntry` | 根目录策略以及观测到的元数据/版本；元数据本身不授予权限 |
| `FileDocument` | 用于带校验保存的有界 UTF-8 内容、BOM 和版本 |
| `FileArchiveCapabilities` | 观测到的节点格式、支持的输出模式及限制 |
| `FileTransfer` | 持久化阶段、进度、发布证据、错误及清理状态 |

`FILE_ARCHIVE_FORMATS` 列出了协议支持的格式，并不代表节点上已安装这些格式。`fileNameError` 和 `fileStructureError` 用于辅助性的 UI 校验；节点会独立强制执行名称、结构和授权检查。

## 设计参考与扩展点 {#design-references-and-extension-points}

该交互模型对比了桌面、终端和浏览器环境中的代表性文件管理器，而非旨在列举所有文件管理器。

| 参考 | 借鉴原则 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 与[传输队列](https://winscp.net/eng/docs/ui_queue) | 独立窗格、明确的源/目标区分、后台进度展示 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 双面板操作与服务器间操作 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效的键盘导航与集成编辑 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 标签页、快速导航与渐进式详情展示 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的源/目标区分与独立视图 |
| [File Browser](https://github.com/filebrowser/filebrowser) 与 [Filestash](https://www.filestash.app/sftp-client.html) | 集导航、传输与编辑于一体的浏览器工作区 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 编辑时清晰可见的远程标识 |

Prism 提供了带独立关闭控件的标签页、表格视口、确认对话框、主题以及应用布局。MUI 提供了表格、菜单、面包屑导航、响应式对话框和无障碍控件。CodeMirror 提供了懒加载的代码编辑引擎，而非引入第二个富文本编辑器。添加该工作区无需重新构建任何共享的 Titan/Prism 包。

后续演进特性有意与 v1 契约相分离：经过身份认证的直接二进制传输、持久化浏览器上传对账、目录比对与同步、递归索引搜索、可配置的回收站保留期与配额、更丰富的预览编解码器，以及可选的按根目录委派的智能体授权。智能体访问权限必须是对人工权限的显式降权约束，而不能将管理员令牌直接交给提供方 SDK。参见[智能体架构](./agents.md)和[访问控制](./access.md)。

活跃的归档快照与恢复任务在完成前会阻塞后端交接。守护进程关闭时，会先取消并排空其子进程，然后再关闭私有暂存存储。
