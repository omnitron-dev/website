---
id: "zh/omnitron/files"
slug: "/zh/docs/omnitron/files"
title: "文件工作区"
description: "通过经过审计的同一套 Console 与 CLI 契约，跨 Omnitron 节点浏览、编辑和传输文件。"
locale: "zh"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# 文件工作区 {#file-workspace}

在 Console 中打开 **Files**。面板 **A** 和 **B** 都会在本地守护进程上打开。每个面板都可以包含本地和远程位置的标签页。打开 Files 不会连接远程文件系统。节点必须运行兼容的 Omnitron 守护进程。在节点升级或策略变更后，请使用面板的 **Refresh** 按钮重新加载其可用的根目录和目录列表。连接和权限失败状态会一直保持可见，直到重试成功；不可用的节点不会被视为空文件系统。文件操作使用经过身份验证的 Netron 网格（mesh）；不需要 SFTP 服务器，也不需要浏览器保存 SSH 凭据。

**“本地”指的是守护进程所在主机。** 上传（Upload）和下载（Download）指代运行浏览器的计算机。选择项目不会限制文件系统权限：这是一个管理员工作区。

## 从一个位置开始 {#start-with-a-location}

1. 要在本地操作，直接在任一面板中浏览即可。要打开其他位置，请按该面板中的 **+** 并选择一个节点。要对比同一节点上的两个目录，再次选择该节点即可。按 Escape 键可取消操作，不会打开标签页，也不会读取远程文件系统。
2. 仅导出一个文件区域的节点会直接打开该区域。默认的 **Filesystem** 是守护进程主机上的 `/`，受限于其操作系统权限。如果节点导出了多个区域，请从中选择一个；只读区域会带有标记。标签页会保留其节点、区域和目录历史记录。要更改节点或区域，请打开另一个标签页。如果某个区域的访问权限被撤销，标签页会报告该情况，而不会自动切换到其他区域。
3. 点击目录名称、按 Enter 或 Right（右方向键）即可打开目录。每个非根目录列表都包含 **..**；在其上按 Enter 或按 Left（左方向键）可返回上级目录。在空目录或经过过滤的目录中，上级目录行仍然可用，且永远不会成为选中或变更操作的目标。可使用路径面包屑、后退/前进、上级目录或路径编辑器进行导航。每个面板支持八个可独立导航的标签页。
4. 使用复选框或 Space（空格键）选择条目；Shift+单击可连续选择一个范围。紧凑的导航工具栏会持续以 **A → B** 或 **B → A** 显示复制方向，并提供带有名称的图标操作，用于新建文件夹、上传和切换面板焦点。执行复制操作时，会在启动守护进程任务前先确认精确的源路径和目标路径。
5. 打开 **Transfers** 可查看阶段、文件/字节进度、当前路径、失败信息以及暂停/继续/取消操作。对于选中的目录，复制对话框还提供“归档（Archive）”和“打包并恢复（Pack & restore）”选项。队列会区分源快照、编码、编码字节传输、恢复和发布阶段；仅凭已传输字节数并不意味着目标端已准备就绪。

在较窄的窗口中，A/B 切换器每次显示一个面板，同时不会丢弃另一个面板的状态。在较宽的窗口中，可以拖动分隔条，或将焦点移至分隔条并按 Left/Right 键来调整宽度。列表在面板内部滚动。每个目录分页最多包含 200 个条目；点击 **Load next 200 entries**（加载下 200 项）可扩展当前列表。过滤和排序仅作用于已加载的条目；目录排在最前。隐藏条目可通过面板菜单查看。

| 焦点位于面板内时的快捷键 | 操作 |
| --- | --- |
| Tab / Shift+Tab | 通过键盘或指针进入面板后，切换文件面板 |
| Escape | 在列表与面板工具之间切换；在工具栏中按 Tab 遵循常规控件导航 |
| F6 / Shift+F6 | 离开当前面板，移至下一个/上一个 Console 区域 |
| Enter / Space | 打开 / 选中当前聚焦的条目 |
| Left / Right | 返回上级目录 / 打开当前聚焦的目录 |
| Up / Down | 移动行焦点 |
| Alt+Left / Alt+Right / Alt+Up | 后退 / 前进 / 上级目录 |
| Ctrl/Command+L | 编辑相对于根目录的路径 |
| F2 / F4 / F5 | 重命名 / 编辑 / 预览并确认复制到另一面板 |
| Delete | 预览并确认将所选条目移至回收站 |

从侧边栏通过键盘进入面板时，焦点会落到与指针进入相同的列表焦点目标上。点击输入框或选择器会保留原生输入行为；对话框和编辑器各自独立接管其按键事件。活动光标仅在其所属面板中显示，且独立于已选中的文件。按住导航键会连续移动行焦点。

面板菜单还提供新建文件、新建文件夹、上传、下载和从回收站恢复等功能。符号链接会显示出来但不会被跟随跳转；请直接导航到真实目标路径。特殊文件、套接字和设备文件不会作为常规内容打开。

## 在不丢失其他写入者更改的情况下进行编辑 {#edit-without-losing-another-writers-change}

编辑器按需加载，支持最大 1 MiB 的 UTF-8 文件、最多八个缓冲区、查找/替换、撤销、行号以及 JSON/JavaScript/TypeScript 语法高亮。Ctrl/Command+S 可保存已修改的可写缓冲区。更改主题、自动换行、语言标签和只读状态时，会保留 CodeMirror 实例、光标位置和撤销历史记录。编辑器会自动聚焦当前活动文档，显示行/列号与选区长度，并提供用于长行的自动换行（Wrap）控件。在对话框内按 F6 可在标签页、工具栏和文档之间循环切换；按 Escape 可最小化编辑器而不丢弃缓冲区。当编辑器最小化或您导航到 Console 的其他部分时，缓冲区会保留在内存中；页面卸载前会对未保存的缓冲区发出警告。缓冲区会在退出登录时清除，不会存入浏览器存储。

保存操作需要提供读取时返回的版本号。过期的版本会被拒绝，同时保留缓冲区内容不变。**Save copy**（保存副本）会创建不同的文件名而不会覆盖原文件。**Reload**（重新加载）在替换当前缓冲区之前需要确认。关闭未保存的缓冲区也需要确认。在工作区内重命名文件或其上级目录会同步更新已打开缓冲区的路径，而不会丢失未保存的文本；原本已过期的版本仍保持过期状态。UTF-8 BOM 以及统一的 LF/CRLF/CR 行尾换行符都会被保留。混合换行符的文件会以只读方式预览。二进制数据和更大的文件请改用传输或下载功能。

暂存的常规文件会在原子发布前执行同步落盘。现有文本文件会保留所有者/所属组以及基本权限位。ACL、扩展属性、稀疏文件布局和硬链接关系不会通过文本替换或复制操作保留。版本检查用于串行化 Omnitron 的写入操作；它们并非针对无关进程的操作系统级比较并交换（compare-and-swap）。请避免同时通过其他特权程序编辑同一文件。

## 按节点配置访问权限 {#configure-access-per-node}

默认的 `/` 导出不会将守护进程提权为 root。不可读的目录和文件会返回权限错误。请在 `~/.omnitron/config.json` 中独立配置每个节点，通过常规的受控发布流程重启它，并在 **Files → Node → Root** 中检查配置状态。请将 `files` 字段合并到现有的 JSON 对象中；保留其角色、身份验证和传输设置。这是守护进程配置，而不是项目 `omnitron.config.ts` 中的 `daemon` 配置块。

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
| 省略 `files`，或 `files: { enabled: true }` | 对 `/` 文件系统根目录拥有管理员访问权限 |
| `files.roots: [...]` | 用显式导出的目录替换默认配置，最多 32 个根目录 |
| 在根目录上设置 `readOnly: true` | 拒绝编辑、上传、作为复制目标、重命名、移至回收站和恢复操作 |
| `files.roots: []` 或 `files.enabled: false` | 不导出任何目录 |

根目录 ID 是稳定的 API 标识符；标签（label）仅用于界面展示。路径必须为绝对路径。相对于根目录的请求路径会拒绝路径遍历、保留的暂存名称、控制字符以及符号链接组件。在守护进程的整个生命周期内，根目录会固定绑定到其规范路径和文件系统标识。更改已绑定的目录需要进行配置审查并重启守护进程。这些检查用于约束 API 客户端；它们并不构成针对本地特权进程并发替换目录竞态条件的操作系统沙箱。对于不可信的本地工作负载，请使用操作系统身份/挂载隔离。

结构安全性在每个节点上独立于 Console 强制执行。导出的根目录以及固定的关键主机目录（包括 `/etc`、`/usr`、`/var`、macOS 的 `/System` 和 `/Users`，及其结构别名/子目录）均不能被重命名或移至回收站。可为根目录添加 `protectedPaths`，使用相对于根目录的路径来指定应用专属条目。受保护的条目及其祖先目录无法被重新定位（移动或重命名）；普通子项仍可根据现有根目录权限进行浏览、编辑和重命名。这属于结构性保护，而非全局文件系统写入锁或操作系统沙箱。自定义路径会叠加在固定安全保护规则之上。

重命名操作仅在同一父目录内更改单个名称。UI 和节点端都会拒绝空名称或保留名称、斜杠、控制字符以及超过 255 个 UTF-8 字节的名称。表单会在提交前进行校验；直接发起的 API/CLI 请求也会接受相同的节点端检查。随根目录返回的 `protectedPaths` 仅是供 UI 参考的提示性投影，而非授权依据。较旧的节点需要更新后端才能强制执行新策略。

临时写入文件和可恢复的回收站数据存放在目标文件系统上条目父目录中的私有 `.omnitron-files` 目录下。该目录必须属于守护进程用户且权限模式为 0700。它会在目录列表中隐藏，且无法通过 API 直接寻址。这使得导出 `/` 时无需在 `/` 根目录下拥有写入权限，并避免了跨文件系统原子重命名的问题。

## 传输协议与恢复 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是 Console 与 CLI 共用的面向人工操作的服务。所有公共方法均需要 `admin` 权限；敏感调用会独立于已缓存的传输授权重新验证当前的人工会话。内容读取和写入意图均会受到审计。必需的意图持久化采用故障关闭（fail-closed）策略。文件内容和分块载荷不会写入审计详情。

`OmnitronFileNode` 是经过身份验证的网格（mesh）端点。它需要带有 `mesh:` 主体的已签名 `service_role` 身份，并且仅接受类型化的 v1 文件请求联合类型，绝不接受任意 RPC 名称或 shell 命令。控制平面节点会对执行者身份进行命名空间隔离；上传回执和回收站归该执行者所有。主节点通过现有的 `SlaveConnector` 解析已注册的节点 ID。人工浏览器凭据无法调用此内部端点。集群 TCP 传输会将已验证的节点身份传递到服务守卫和审计所使用的同一调用上下文中；缺失身份时将按故障关闭处理。

上传准入具有由调用方生成的幂等键，并在发送远程开始请求之前持久化，从而避免响应丢失时分配另一个会话。复制操作首先创建有界清单，然后一次传输一个经过校验的数据块。接收节点会先同步字节数据，再推进其持久化确认。仅当重复帧的内容与已确认内容一致时才会被接受。每个数据块均受 SHA-256 保护；提交操作会记录完整的目标哈希值。常规文件发布使用来自私有暂存区的无覆盖链接，因此不完整的文件不会以其最终名称可见。丢失的提交响应会根据已记录的目标 inode 和回执进行核对，而不会盲目地作为新复制重试。

当前传输基于现有的 Netron RPC 使用 256 KiB 的 base64 帧。它提供有界内存和显式背压，编码开销约为三分之一。跨节点字节当前经过协调守护进程，而不是浏览器。节点直连二进制流和并行自适应传输通道是未来的协议优化方向，而非当前保证。

协调器将清单和进度持久化在现有的守护进程状态存储中。重启后的作业会变为 **interrupted**（已中断）状态，需要显式恢复。新作业会持久化其原始请求，因此显式恢复可以重试中断的规划过程；不含该请求的旧版作业则需要发起新的复制。已保存的归档计划始终复用其已准入的不可变快照，而不会静默重新捕获已变更的源文件。暂停操作会在下一个检查点生效；正在传输中的数据块可以完成传输。系统会在规划期间以及各传输块之间重新检查当前权限。当结果已知时，取消操作会移除未完成的暂存内容，但绝不会回滚已发布的文件。对于结果不明确的提交，必须在取消前完成核对。

在普通的 **Files** 模式下，绝不会覆盖已存在的目标文件，而现有目录可以接收额外复制的条目。复制是逐文件操作，而非事务性目录树快照：源文件发生变更会导致对应文件的版本检查失败，但此前已完成的文件仍会保留。源目录在清单创建之后发生变化时，清单也不会变成实时镜像。

| 限制项 | 当前值 |
| --- | --- |
| 文本编辑器 | 1 MiB UTF-8，8 个浏览器缓冲区 |
| 目录 | 10,000 个条目；每页 200 个 |
| 复制清单 | 200 个已选源项，10,000 个条目，32 个路径层级 |
| 单文件 / 复制载荷 | 100 GiB |
| 并发协调器作业数 | 4 |
| 单节点归档准备 / 还原并发数 | 2 / 2 |
| 并发节点请求 / 未完成写入数 | 32 / 32 |
| 保留作业数 | 100；已确认完成清理的已完成/已取消作业会腾出空间 |
| 节点上传/回收站回执 | 各 1,000 条；未完成的写入与未还原的回收站项目永不自动过期 |
| 便携式浏览器下载 | 32 MiB；更大的文件请使用 CLI |

协调器仅在持久化其下一个游标之后才会确认最终回执；这会释放回执容量，而不会删除已发布的文件。浏览器和 CLI 上传在收到成功提交后进行确认。当日志已满时，未确认的已完成/已中止回执可在 30 天后被回收。当容量已满时，已还原的回收站回执也可以被回收。如果达到上限且没有可回收记录，则会显式失败；文件不会被静默清除。对于在日志确认失败前实际已成功的移动操作，还原功能会使用原始文件系统身份进行核对；若目标位置存在无关文件，仍将视为冲突。回收站中的内容会持续占用磁盘空间，直到被还原或由管理员在工作区外部处理。目前尚未实现永久清除和可配置磁盘配额。请勿将该工作区用作备份系统。

浏览器上传/下载进度归属于当前页面；离开或关闭页面可能会中断这些操作。节点间传输由守护进程负责。当浏览器上传丢失其发布响应后，请先查看页面显示的回执，再决定是否重试。不要假定网络错误就意味着文件未发布。

## 通过归档复制目录 {#copy-a-directory-through-an-archive}

选择且仅选择一个目录，在另一个面板中选定目标位置，然后打开 Copy（复制）。
输出模式是显式指定的：

| 模式 | 结果 |
| --- | --- |
| **Files** | 普通递归复制；每个文件单独发布 |
| **Archive** | 在目标位置生成一个新归档文件，不进行解压 |
| **Pack & restore** | 传输并校验源端归档，然后还原到目标位置的新文件夹中 |

在对所选节点完成能力探测后，界面会显示格式选择器。当所需编解码器通过探测时，受支持的适配器涵盖 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 以及 7-Zip。归档可用性会在源节点检查；而还原操作还要求目标节点具备相应的解码器。当前的目标端探测要求本地具备可用的编码器/解码器配对；仅安装了解码器的环境不会被通告为可用。7-Zip 目前仅支持生成归档文件。系统绝不会仅根据文件扩展名推断格式，也不会仅仅因为存在某个可执行文件就将其显示为可用。所选归档文件名必须以该格式的扩展名结尾；还原生成的文件夹则使用经过校验的普通名称。能力信息会显示其观测时间，如果节点此前不可用，可以在之后重试探测；在此期间普通复制仍可正常使用。

源端会创建一个带有有界清单的私有快照，校验每个文件，并在编码前再次检查目录树。系统仅接受常规文件和目录：不接受符号链接、设备文件、导出根目录或受保护的结构目录树。限制为 10,000 个条目、32 个路径层级，以及源数据与编码后数据各 100 GiB。在任务完成或取消之前，源端快照存储和编码数据会持续占用磁盘空间。暂停操作会在检查点停止协调器工作；节点上已准入的快照/还原任务可以继续完成。活跃的原生归档任务还会阻塞后端交接；关机时会在释放其日志之前取消并排空这些任务。取消操作会请求清理，并保留未决的发布记录以便进行显式恢复。

归档文件使用常规的原子文件发布回执。还原目录则使用独占式的目标预留和已记录的文件系统身份：绝不会替换现有条目，并且当已校验的内容正在发布时，该文件夹就可能已经可见。这**不是**一次原子的目录树重命名。队列会标记未完成的发布；Resume（恢复）会核对同一份回执，而不是发起另一次复制。使用方必须等待状态变为 **completed**（已完成）后才能使用该文件夹。归档工具仅输出字节流；它们不会自行选择文件系统路径，也不会将归档条目直接解压到公共目录中。路径、长度和哈希均由已准入的清单决定。还原的文件保留清单中的基础权限位。可移植归档编码会保留可执行/组/其他用户权限位，同时确保文件具有所有者读取权限、目录具有所有者读取/写入/查找权限；所有权、ACL 和扩展属性不会被传输。

如果复制或取消已完成，但无法确认源快照移除或目标回执清理，结果将保持为已完成/已取消并带有 **cleanup pending**（待清理）标记。**Retry cleanup**（重试清理，对应 CLI 命令 `files resume`）仅会重试该清理步骤，不会重复传输或覆盖目标位置。此类作业会一直保留，直到清理得到确认为止。

## CLI {#cli}

`omnitron files` 使用同一套服务。所有命令均支持全局 `--json` 模式。本地 CLI 拥有受信任的本地套接字身份；它不会继承浏览器账号，因此其传输任务与回收站的所有权是相互独立的。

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

`files list --after <name> --revision <version>` 用于请求下一页目录列表。`files save <path> --from <local-file> --version <version>` 执行带校验的保存；`--version new` 表示仅新建而不替换。成功执行 `omnitron --json files save` 会返回包含新修订版本的文件元数据，可在下一次带校验编辑时使用该修订版本。`files rename <path> --to <root-relative-path> --version <version>` 和 `files trash <path> --version <version>` 需要显式指定已观测到的版本号；重命名的目标路径必须保留在同一父目录下。使用 `files trash-list --root <id>` 和 `files restore <trash-id> --node <id>` 进行恢复。`files mkdir <path> --root <id>` 用于创建目录。

`files upload <path> --from <local-file> --root <id>` 会以流式方式发送经过校验的分块。`files download <path> --to <new-local-file> --root <id>` 会在本地暂存并拒绝覆盖现有文件。当上传结果不明确时，可使用 `files upload-status <id>`、`files upload-finish <id>` 和 `files upload-abort <id>` 在指定的 `--node` 上检查/核对其回执。finish 无法发布不完整的数据；abort 无法丢弃处于未决提交状态的回执。

## 类型化 API 客户端 {#typed-api-clients}

通过 `@omnitron-dev/omnitron/dto/services` 导出的 `IOmnitronFilesService` 也可访问相同的经过身份验证的服务。请通过现有的已认证 Netron 连接获取其 `OmnitronFiles` 代理；人工调用需要与 Console 相同的有效管理员会话。请勿直接调用内部网格端点。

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

返回的作业是一个准入结果，而非完成回执。请读取 `transfers`，并使用 `controlTransfer` 进行暂停、恢复或取消。需等待状态变为 **completed**（已完成），并单独检查 `cleanupPending`；仅凭 `bytes === totalBytes` 并不能确认已完成还原或发布。能力在观测之后可能会发生变化，因此准入和执行阶段都会再次校验所选格式。

| 契约类型 | 含义 |
| --- | --- |
| `FileLocation` | 已注册节点、导出根目录以及相对于根目录的路径 |
| `FileRoot`, `FileEntry` | 根目录策略以及观测到的元数据/版本；元数据本身不授予权限 |
| `FileDocument` | 有界 UTF-8 内容、BOM 以及用于带校验保存的版本号 |
| `FileArchiveCapabilities` | 观测到的节点格式、支持的输出模式以及限制条件 |
| `FileTransfer` | 持久化阶段、进度、发布凭据、错误信息以及清理状态 |

`FILE_ARCHIVE_FORMATS` 列出了协议支持的格式，但这并不代表它们已在节点上安装。`fileNameError` 和 `fileStructureError` 用于辅助 UI 进行提示性校验；节点会独立强制执行名称、结构及授权检查。

## 设计参考与扩展点 {#design-references-and-extension-points}

该交互模型对比了桌面、终端与浏览器环境中的代表性文件管理器，而非旨在穷举所有文件管理器。

| 参考对象 | 应用原则 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 与[传输队列](https://winscp.net/eng/docs/ui_queue) | 独立窗格、明确的源与目标、后台进度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 双面板操作与服务器间传输作业 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效的键盘导航与集成编辑 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 标签页、快速导航与渐进式详情展示 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的源/目标区分与独立视图 |
| [File Browser](https://github.com/filebrowser/filebrowser) 与 [Filestash](https://www.filestash.app/sftp-client.html) | 集导航、传输与编辑于一体的浏览器工作区 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 编辑时保持可见的远程身份标识 |

Prism 提供带独立关闭控件的标签页、表格视口、确认对话框、主题以及应用布局。MUI 提供表格、菜单、面包屑导航、响应式对话框与无障碍控件。CodeMirror 提供按需懒加载的代码编辑引擎，而非再引入第二个富文本编辑器。添加该工作区无需重新构建任何共享的 Titan/Prism 包。

后续演进工作刻意与 v1 契约分离：直接的已认证二进制传输、持久化的浏览器上传对账、目录比对与同步、递归索引搜索、可配置的回收站保留期限与配额、更丰富的预览编解码器，以及可选的按根目录委托的智能体授权。智能体访问权限必须是对人类权限的显式降权约束，而非交给提供商 SDK 的管理员令牌。参见[智能体架构](./agents.md)与[访问控制](./access.md)。

正在进行的归档快照与恢复任务会阻塞后端交接，直到其完成稳定。守护进程关闭时，会先取消并排空其子进程，再关闭私有暂存存储。
