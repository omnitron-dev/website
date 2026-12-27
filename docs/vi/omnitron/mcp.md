---
sidebar_position: 15
id: "vi/omnitron/mcp"
slug: "/vi/docs/omnitron/mcp"
title: "MCP + Cơ sở tri thức"
description: "Tích hợp AI agent qua Model Context Protocol — công cụ kb và quản lý."
locale: "vi"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + cơ sở tri thức {#mcp-knowledge-base}

Omnitron cung cấp một máy chủ Model Context Protocol mở ra
**hai bề mặt** cho các AI agent (Claude, trợ lý IDE, bot CI,
agent duyệt mã nguồn):

1. **Cơ sở tri thức (Knowledge base)** — tìm kiếm ngữ nghĩa + toàn văn trên toàn bộ
   mã nguồn, cùng với quyền truy cập có cấu trúc vào các bề mặt API, module,
   mẫu thiết kế và các điểm cần lưu ý (gotchas).
2. **Mặt phẳng quản lý (Management plane)** — ứng dụng, hạ tầng, giám sát, bí mật,
   sao lưu, triển khai và pipeline thông qua danh mục công cụ MCP đã triển khai. Các thao tác chỉ dành cho CLI vẫn giữ nguyên ở CLI.

Đã kiểm chứng đối chiếu với `apps/omnitron/src/mcp/` và
`apps/omnitron/src/commands/kb.ts`.

Máy chủ quản lý stdio hiện tại kết nối thông qua Unix socket quản trị của chủ sở hữu daemon. Nó chỉ phù hợp cho một máy chủ agent cục bộ đáng tin cậy. Việc lọc các công cụ hiển thị ở máy chủ đó không phải là ủy quyền phía máy chủ. Xem [Agent và các thao tác được ủy quyền](./agents.md) trước khi nhúng một agent vào Console đa người dùng.

## Khởi động máy chủ {#starting-the-server}

```bash
omnitron kb mcp
```

Chỉ vậy thôi. Máy chủ chạy trên stdio (định dạng truyền dẫn MCP) và
tiếp tục chạy cho đến khi client đóng luồng. Cấu hình máy chủ agent
thường kết nối nó như sau:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

Cấu hình chính xác tùy thuộc vào từng máy chủ (Claude Desktop, plugin IDE,
agent tùy chỉnh).

## Những gì agent nhìn thấy {#what-the-agent-sees}

Hai bề mặt, được đăng ký có điều kiện dựa trên những gì khả dụng:

| Nhóm công cụ | Yêu cầu | Khi không khả dụng |
| ------------ | ------- | ------------------ |
| `kb.*` | Đã đánh chỉ mục KB (`omnitron kb index`) | "Chạy `omnitron kb index` trước" |
| `apps.*` | Daemon đang chạy | "Chạy `omnitron up` để khởi động daemon" |
| `infra.*` | Daemon đang chạy | (tương tự) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon đang chạy | (tương tự) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon đang chạy | (tương tự) |

Khi một phần phụ thuộc không khả dụng, tên các công cụ tương ứng vẫn hiển thị dưới dạng stub **UNAVAILABLE**. Gọi một công cụ như vậy sẽ trả về lỗi giải thích cách khởi động daemon hoặc đánh chỉ mục KB. Dữ liệu bị thiếu không được trình bày như một kết quả rỗng thành công.

## Các công cụ KB {#kb-tools}

| Công cụ | Mục đích |
| ------- | -------- |
| `kb.query` | Tìm kiếm kết hợp ngữ nghĩa + toàn văn trên tri thức mã nguồn. Các câu hỏi mở. |
| `kb.get_api` | Bề mặt API của một class / interface / type — chữ ký, decorator, thành viên, kế thừa |
| `kb.get_module` | Thông tin module: tổng quan, đặc tả, các phụ thuộc, bên phụ thuộc, gotchas |
| `kb.repo_map` | Bản đồ kiến trúc nén (2-5K token). **Bắt đầu tại đây để định hướng.** |
| `kb.get_pattern` | Một mẫu phát triển được đặt tên kèm mã nguồn |
| `kb.list_patterns` | Tất cả các mẫu hiện có |
| `kb.get_gotchas` | Các cạm bẫy đã biết và cảnh báo quan trọng (thiết yếu trước khi sửa đổi mã nguồn chưa quen) |
| `kb.search_symbols` | Tìm kiếm class / interface / type theo tên hoặc loại |
| `kb.dependencies` | Đồ thị phụ thuộc cho một module — phụ thuộc vào + bên phụ thuộc |
| `kb.index` | Kích hoạt đánh chỉ mục lại (tăng dần hoặc toàn bộ) từ agent |
| `kb.status` | Tình trạng chỉ mục, số lượng mục, dấu thời gian đánh chỉ mục lần cuối |

Các agent thường mở đầu bằng `kb.repo_map` (định hướng), sau đó là
`kb.query` (tìm kiếm), rồi `kb.get_api` (xác minh chữ ký) trước khi
thực hiện thay đổi.

## Công cụ quản lý — apps {#management-tools--apps}

| Công cụ | Tác dụng |
| ------- | -------- |
| `apps.list` | Danh sách kiểm kê các ứng dụng được quản lý |
| `apps.start` | Khởi động một ứng dụng theo tên |
| `apps.stop` | Dừng một ứng dụng (dừng nhẹ nhàng + tùy chọn buộc dừng) |
| `apps.restart` | Dừng + khởi động |
| `apps.status` | Tổng quan toàn bộ daemon |
| `apps.logs` | Xem log cuối (số dòng + mức độ + grep) |
| `apps.scale` | Thay đổi kích thước pool `process` tường minh trong `name` thành `count` thực thể cho đến khi khởi động lại |
| `apps.inspect` | Chẩn đoán sâu cho một ứng dụng |

`apps.scale` yêu cầu cả ba trường: `name`, `process` và một số nguyên dương
`count`. Nó chỉ thay đổi một pool đã khai báo hiện có; các ứng dụng cổ điển và
singleton sẽ từ chối. Giá trị `ProcessInfoDto.processes` trả về chứa kích thước
quan sát được của pool đã chọn. Cấu hình vẫn không đổi, việc khởi động lại sẽ khôi phục
kích thước ban đầu, và tự động mở rộng (automatic scaling) có thể điều chỉnh lại sau đó. Chủ sở hữu hiện tại
phải hỗ trợ `processPoolResize@1`; một bản cập nhật chỉ ở backend sẽ không nâng cấp
chủ sở hữu đó. Nếu kết quả RPC không xác định, hãy kiểm tra tiến trình trước khi thử lại.

## Công cụ quản lý — infra {#management-tools--infra}

| Công cụ | Tác dụng |
| ------- | -------- |
| `infra.status` | Trạng thái hạ tầng đầy đủ: container, image, cổng, tình trạng sức khỏe |
| `infra.containers` | Danh sách kiểm kê các container được quản lý |
| `infra.connection` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `infra.start` / `infra.stop` | Khởi động hoặc dừng một container được quản lý |
| `infra.logs` | Xem phần cuối log của một container |
| `infra.log_stats` | Bộ đếm thu nạp log (đã lưu, bị loại bỏ, đang đệm) |

> Không có `infra.psql` hoặc `infra.redis`. Cả hai từng được liệt kê ở đây
> và đều gọi các RPC không tồn tại; không có dịch vụ nào
> thực thi một câu lệnh SQL hoặc lệnh Redis tùy ý, và việc thêm
> một dịch vụ mà bất kỳ ai agent giao tiếp đều tiếp cận được là quyết định dành cho
> người vận hành hơn là một khoảng trống cần lấp đầy. Hãy dùng `omnitron infra psql` trên
> máy chủ, nơi phạm vi ảnh hưởng chỉ giới hạn ở người đang gõ lệnh.
>
> Việc cấp phát (`infra.up` / `infra.down`) cũng chỉ dành cho CLI:
> nó khởi động và dừng các container cho cả một stack, đây không phải là
> thứ nên giao cho agent theo mặc định.

## Công cụ quản lý — monitoring {#management-tools--monitoring}

| Công cụ | Tác dụng |
| ------- | -------- |
| `monitoring.snapshot` | Số liệu có giới hạn, tóm tắt cảnh báo và bằng chứng mất dữ liệu thu nạp; các nguồn không đầy đủ được nêu rõ |
| `metrics.series` | Tên ứng dụng/số liệu tường minh và cửa sổ lịch sử có giới hạn |
| `alerts.active` | Đọc tối đa 100 cảnh báo đang kích hoạt mà không xác nhận (acknowledge) chúng |
| `health.check` | Kiểm tra chủ động cho một ứng dụng, hoặc toàn bộ nền tảng khi bỏ qua `app` |
| `metrics.get` | Ảnh chụp tổng hợp các số liệu |
| `metrics.app` | Số liệu theo từng ứng dụng |
| `logs.query` | Log đã lưu. Bộ lọc toàn văn là `search`; phân trang với `limit` / `offset` |
| `logs.tail` | Các mục gần nhất, cũ nhất trước — thăm dò (poll) để gần thời gian thực |
| `logs.stats` | Số lượng bản ghi đã lưu chính xác; có thể quét kho lưu trữ lớn, vì vậy tránh thăm dò thường xuyên |

## Công cụ quản lý — control plane {#management-tools--control-plane}

| Công cụ | Tác dụng |
| ------- | -------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Vòng đời stack |
| `project.list` / `project.scan` / `project.apps` | Sổ đăng ký dự án |
| `secret.list` / `secret.get` / `secret.set` | Quản lý bí mật |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sao lưu cơ sở dữ liệu |
| `deploy.history` | Bản ghi thao tác ứng dụng cũ được lưu lại; triển khai thông qua `stack.start` với `release` tường minh |
| `fleet.status` / `fleet.summary` | Các node và số lượng trong fleet |
| `k8s.pods` / `k8s.scale` | Các pod Kubernetes + mở rộng quy mô |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Tự động hóa Xec dành cho quản trị viên; lệnh run yêu cầu `expectedRevision` từ định nghĩa đã được rà soát |

Không được cung cấp, và đó là chủ đích: `stack.create` (tạo stack là
`omnitron stack create`, và làm sai sẽ làm mắc kẹt
hạ tầng), `deploy.build`, `cluster.status`,
`fleet.health`, và hai công cụ `webapp.*` — console được
quản lý bởi một lệnh CLI chạy Docker cục bộ, không có
dịch vụ nào phía sau nó.

Sử dụng phản hồi `tools/list` đã đăng ký làm danh mục trực tiếp. Nó phụ thuộc vào các dịch vụ daemon và KB khả dụng đối với tiến trình này. Các hàm xử lý định kiểu gọi các phương thức RPC hiện có thay vì giả định mọi lệnh CLI đều có một endpoint dịch vụ.

Xem [bằng chứng giám sát có giới hạn](./observability.md#bounded-queries-and-agent-evidence) và [tự động hóa Xec](./automation.md) để biết các giới hạn, thẩm quyền và hành vi hủy bỏ.

## Vòng đời chỉ mục KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Chỉ mục nằm tại `~/.omnitron/kb.db` (SurrealKV). Lược đồ:

- **Symbols** — class, interface, type, function, enum
- **Modules** — các gói kèm tổng quan, phần phụ thuộc, gotchas
- **Patterns** — các công thức phát triển chuẩn mực
- **Gotchas** — các cạm bẫy đã biết theo từng module
- **Docs** — tài liệu markdown dài được đánh chỉ mục cùng với các symbol

Tìm kiếm kết hợp (hybrid search) phối hợp:
- Toàn văn BM25 trên tên + tài liệu
- Vector ngữ nghĩa (khi khả dụng) cho kiểu "câu hỏi mở"

Cả hai chỉ mục đều được cập nhật trong quá trình chạy `omnitron kb index`.

## Chiến lược đánh chỉ mục cho monorepo {#indexing-strategy-for-a-monorepo}

Việc đánh chỉ mục lại mặc định là tăng dần (dựa trên cache manifest), vì vậy
chạy `omnitron kb index` thông thường sau một loạt chỉnh sửa rất nhẹ nhàng — hãy gắn
nó vào pre-commit hook hoặc chạy thủ công khi bạn đã thay đổi
các bề mặt công khai. Đối với các lượt đọc trên CI / production:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Quá trình đánh chỉ mục lại toàn bộ có tính bất biến (idempotent) và bị giới hạn — thường chỉ mất vài phút
ngay cả trên các mã nguồn lớn.

Biến môi trường `OMNITRON_ROOT` chọn thư mục gốc được đánh chỉ mục (mặc định là `cwd`).
Hữu ích khi chạy máy chủ MCP từ bên ngoài thư mục
dự án.

## Viết công cụ (mở rộng MCP) {#tool-authoring-extend-mcp}

Các công cụ nằm trong `apps/omnitron/src/mcp/tool-groups/`. Mỗi
nhóm xuất ra một hàm factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Đăng ký trong lệnh `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Interface định nghĩa công cụ là `IMcpToolDef` (trong
`apps/omnitron/src/mcp/types.ts`); các hàm factory nhóm hiện có
(`createKbTools`, `createAppsTools`, …) đều nhận client/service liên quan
dưới dạng `any` định kiểu lỏng. Các hàm xử lý trả về một đối tượng hoặc chuỗi
thô — `McpBridge` sẽ `JSON.stringify` nó và bọc nó
trong vỏ `{ content: [...] }`; đừng tự tạo lớp vỏ đó
nếu không bạn sẽ mã hóa hai lần.

Trường `description` là **thứ mà agent đọc để quyết định
có gọi công cụ hay không**. Hãy viết nó thật cụ thể.

## Các thực hành tốt nhất cho công cụ agent có thể gọi {#best-practices-for-agent-callable-tools}

- **Thao tác nguyên tử.** Một công cụ, một kết quả — đừng gộp
  "deploy + scale + restart" vào một công cụ duy nhất.
- **Bất biến (idempotent) khi có thể.** Agent sẽ thử lại khi gặp lỗi
  tạm thời; các công cụ không bất biến sẽ gây ra lỗi thực thi trùng lặp.
- **Lược đồ đầu vào nghiêm ngặt.** JSON schema với các ràng buộc `required` và
  `enum` — thu hẹp các chế độ lỗi của agent.
- **Thông báo lỗi mô tả rõ ràng.** Khi một công cụ thất bại, hãy trả về thông báo
  rõ ràng để agent có thể khắc phục (ví dụ: "App not found.
  Available: api, worker, scheduler.").
- **Mẫu đọc-rồi-ghi.** Mở một lệnh `list` / `status` cho
  mỗi thao tác `do` — agent sẽ kiểm tra trước khi hành động.
- **Giới hạn các tác dụng phụ nguy hiểm.** Các công cụ hủy dữ liệu
  (`infra.down --volumes`, `backup.restore`) nên yêu cầu
  cờ xác nhận tường minh.

## Mô hình xác thực {#auth-model}

Máy chủ MCP **kế thừa sự tin cậy của Unix-socket cục bộ**. Lệnh
`kb mcp` không nhận cờ kết nối — nó luôn tạo một
client daemon cục bộ (`createDaemonClient()`) giao tiếp với
`~/.omnitron/daemon.sock`. Nếu tiến trình agent có thể tiếp cận socket đó,
nó chạy với quyền quản trị (cùng mô hình với CLI). Một tiến trình khác
chạy dưới một người dùng OS khác → daemon khác →
phạm vi khác.

> **Hiện chưa có phương thức truyền tải MCP từ xa/TCP.** `kb mcp` không có
> tùy chọn `--daemon-url` hay `--token`; máy chủ không thể trỏ tới một
> daemon từ xa. Để điều khiển một máy chủ từ xa, hãy chạy máy chủ MCP **trên
> máy chủ đó** (qua phiên SSH hoặc bên trong container của nó) để nó
> tiếp cận được socket cục bộ tại đó, và giới hạn quyền truy cập cấp OS
> của agent tương ứng.

Khớp quyền hạn của agent với phạm vi dự kiến của nó. Vì quyền truy cập local-socket
thực chất là quyền quản trị, biện pháp kiểm soát mạnh nhất là *nơi*
bạn chạy máy chủ MCP và daemon của máy chủ *nào* mà nó có thể tiếp cận.

## Các quy trình phổ biến của agent {#common-agent-workflows}

### "X làm gì?" {#what-does-x-do}

1. `kb.repo_map` → định hướng
2. `kb.query "X"` → tìm các mục liên quan
3. `kb.get_api "X"` hoặc `kb.get_module "X"` → chi tiết
4. Agent trả lời từ kết quả

### "Nền tảng có khỏe mạnh không?" {#is-the-platform-healthy}

1. `apps.status` → tổng quan daemon
2. `health.check` → kiểm tra sức khỏe tổng hợp
3. `metrics.get` → tổng hợp CPU/bộ nhớ
4. `apps.logs` → lọc lỗi gần đây
5. Agent tóm tắt

### "Sửa bản triển khai đang lỗi này" {#fix-this-failing-deploy}

1. `deploy.status <runId>` → điều gì đã thất bại
2. `apps.logs <appName> --level error --grep deploy` → ngữ cảnh
3. `kb.get_gotchas <appName>` → các vấn đề đã biết
4. `apps.inspect <appName>` → trạng thái trực tiếp
5. Agent đề xuất bản sửa lỗi; người vận hành xác nhận

### "Khởi tạo khung một ứng dụng mới" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → khung chuẩn mực
2. `kb.get_module "<related-app>"` → ví dụ tương tự
3. Agent tạo các tệp; người vận hành rà soát

## Chi phí và độ trễ {#cost-and-latency}

- **Các lời gọi công cụ** đến daemon về cơ bản là miễn phí (Unix socket
  RPC).
- **Các truy vấn KB** với tìm kiếm ngữ nghĩa sẽ nạp các mô hình embedding —
  khởi động nguội (cold start) tốn thêm 1-2 giây; các truy vấn tiếp theo chỉ mất dưới một giây.
- **Bản thân MCP server** rất nhẹ (~50-100 MB bộ nhớ thường trú).

Hãy chạy nó như một tiến trình đồng hành lâu dài với phiên làm việc của agent;
việc khởi động lại ở mỗi prompt sẽ gây ra độ trễ đáng kể.

## Các mẫu thiết kế nên tránh {#anti-patterns}

- **Chạy MCP server cạnh socket của daemon production**
  mà không cân nhắc kỹ. Quyền truy cập qua socket cục bộ là quyền admin — hãy giữ
  server trên các máy chủ dev/staging, hoặc đặt các công cụ mang tính phá hủy phía sau
  bước xác nhận của người vận hành, vì hiện tại bề mặt MCP chưa hỗ trợ phân quyền theo từng token.
- **Bỏ qua `kb index`** trong CI trước khi review code bằng MCP.
  KB lỗi thời sẽ khiến agent đưa ra kết luận sai một cách đầy tự tin.
- **Các công cụ thực hiện nhiều hành động trong một thao tác.** Agent
  không thể thử lại khi chỉ thành công một phần; daemon sẽ rơi vào
  trạng thái áp dụng dang dở.
- **Các công cụ thay đổi trạng thái mà không liệt kê trước.** Agent hoạt động hiệu quả hơn
  khi chúng có thể xem được trạng thái hiện tại trước khi hành động.
- **Các công cụ chung chung kiểu "execute SQL" / "run command".** Phạm vi ảnh hưởng
  rộng, khó kiểm toán và khó để agent sử dụng chính xác.
  Các công cụ chuyên biệt, phạm vi hẹp luôn hiệu quả hơn.

## Xem thêm {#see-also}

- [CLI / Cơ sở tri thức](./cli.md#knowledge-base-mcp)
- [Cấu hình](./configuration.md) — cấu hình daemon
- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — mô hình tin cậy qua Unix-socket cục bộ
- [Thực hành tốt nhất](./best-practices.md)
