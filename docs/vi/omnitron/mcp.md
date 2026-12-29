---
sidebar_position: 15
id: "vi/omnitron/mcp"
slug: "/vi/docs/omnitron/mcp"
title: "MCP + Cơ sở tri thức"
description: "Tích hợp AI agent thông qua Model Context Protocol — các công cụ kb + quản lý."
locale: "vi"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + cơ sở tri thức {#mcp-knowledge-base}

Omnitron đi kèm một máy chủ Model Context Protocol cung cấp
**hai bề mặt tương tác** cho các AI agent (Claude, trợ lý IDE, CI bot,
agent review mã nguồn):

1. **Cơ sở tri thức (Knowledge base)** — tìm kiếm ngữ nghĩa + toàn văn trên toàn bộ
   codebase, cùng khả năng truy cập có cấu trúc tới các bề mặt API, module,
   pattern và gotcha.
2. **Mặt phẳng quản lý (Management plane)** — ứng dụng, hạ tầng, giám sát, secret,
   sao lưu, triển khai và pipeline thông qua danh mục công cụ MCP đã được triển khai. Các thao tác chỉ hỗ trợ CLI vẫn giữ nguyên ở CLI.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/mcp/` và
`apps/omnitron/src/commands/kb.ts`.

Máy chủ quản lý stdio hiện tại kết nối thông qua Unix socket quản trị của chủ sở hữu daemon. Nó chỉ phù hợp với một agent host cục bộ đáng tin cậy. Việc lọc các công cụ hiển thị trong host đó không phải là cơ chế ủy quyền phía máy chủ. Xem [Agent và các thao tác ủy quyền](./agents.md) trước khi nhúng một agent vào Console nhiều người dùng.

## Khởi động máy chủ {#starting-the-server}

```bash
omnitron kb mcp
```

Chỉ vậy thôi. Máy chủ chạy trên stdio (định dạng truyền tải MCP) và
tiếp tục chạy cho đến khi client đóng luồng. Cấu hình của agent host
thường đấu nối nó như sau:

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

Cấu hình chính xác tùy thuộc vào từng host (Claude Desktop, plugin IDE,
các agent tùy chỉnh).

## Những gì agent nhìn thấy {#what-the-agent-sees}

Hai bề mặt được đăng ký có điều kiện dựa trên những gì đang khả dụng:

| Nhóm công cụ | Yêu cầu | Khi không khả dụng |
| ------------ | ------- | ------------------ |
| `kb.*` | KB đã được lập chỉ mục (`omnitron kb index`) | "Run `omnitron kb index` first" |
| `apps.*` | Daemon đang chạy | "Run `omnitron up` to start the daemon" |
| `infra.*` | Daemon đang chạy | (tương tự) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon đang chạy | (tương tự) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon đang chạy | (tương tự) |

Khi một thành phần phụ thuộc không khả dụng, tên các công cụ tương ứng vẫn hiển thị dưới dạng stub **UNAVAILABLE**. Việc gọi một trong số đó sẽ trả về lỗi giải thích cách khởi động daemon hoặc lập chỉ mục KB. Dữ liệu bị thiếu không được biểu diễn dưới dạng kết quả rỗng thành công.

## Công cụ KB {#kb-tools}

| Công cụ | Mục đích |
| ------- | -------- |
| `kb.query` | Tìm kiếm kết hợp ngữ nghĩa + toàn văn trên tri thức mã nguồn. Phù hợp cho các câu hỏi mở. |
| `kb.get_api` | Bề mặt API của một class / interface / type — chữ ký hàm, decorator, thành viên, kế thừa |
| `kb.get_module` | Thông tin module: tổng quan, đặc tả, dependency, dependent, gotcha |
| `kb.repo_map` | Bản đồ kiến trúc nén (2-5K token). **Bắt đầu từ đây để định hướng.** |
| `kb.get_pattern` | Một development pattern theo tên kèm mã nguồn |
| `kb.list_patterns` | Tất cả các pattern hiện có |
| `kb.get_gotchas` | Các cạm bẫy đã biết và cảnh báo quan trọng (thiết yếu trước khi sửa đổi mã nguồn chưa quen thuộc) |
| `kb.search_symbols` | Tìm kiếm class / interface / type theo tên hoặc loại |
| `kb.dependencies` | Đồ thị phụ thuộc của một module — phụ thuộc vào + bị phụ thuộc bởi |
| `kb.index` | Kích hoạt lập chỉ mục lại (tăng dần hoặc toàn bộ) từ phía agent |
| `kb.status` | Tình trạng chỉ mục, số lượng mục, dấu thời gian lập chỉ mục gần nhất |

Các agent thường bắt đầu bằng `kb.repo_map` (định hướng), sau đó đến
`kb.query` (tìm kiếm), rồi `kb.get_api` (xác minh chữ ký) trước khi
thực hiện thay đổi.

## Công cụ quản lý — apps {#management-tools--apps}

| Công cụ | Tác dụng |
| ------- | -------- |
| `apps.list` | Danh sách các ứng dụng đang được quản lý |
| `apps.start` | Khởi động một ứng dụng theo tên |
| `apps.stop` | Dừng một ứng dụng (graceful + tùy chọn ép dừng) |
| `apps.restart` | Dừng + khởi động lại |
| `apps.status` | Tổng quan toàn bộ daemon |
| `apps.logs` | Xem log mới nhất (số dòng + mức độ + grep) |
| `apps.scale` | Thay đổi kích thước pool `process` tường minh trong `name` thành `count` thực thể cho đến khi khởi động lại |
| `apps.inspect` | Chẩn đoán chuyên sâu cho một ứng dụng |

`apps.scale` yêu cầu cả ba trường: `name`, `process`, và một số nguyên dương
`count`. Nó chỉ thay đổi một pool đã được khai báo sẵn; các ứng dụng cổ điển và
singleton sẽ từ chối. Trường `ProcessInfoDto.processes` trả về chứa kích thước
quan sát được của pool đã chọn. Cấu hình vẫn không thay đổi, việc khởi động lại sẽ khôi phục
kích thước ban đầu, và cơ chế tự động co giãn sau đó có thể điều chỉnh lại nó. Owner hiện tại
phải hỗ trợ `processPoolResize@1`; việc chỉ cập nhật backend không nâng cấp
owner đó. Nếu kết quả một lời gọi RPC chưa rõ ràng, hãy kiểm tra tiến trình trước khi thử lại.

## Công cụ quản lý — infra {#management-tools--infra}

| Công cụ | Tác dụng |
| ------- | -------- |
| `infra.status` | Trạng thái hạ tầng đầy đủ: container, image, port, health |
| `infra.containers` | Danh sách các container đang được quản lý |
| `infra.connection` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `infra.start` / `infra.stop` | Khởi động hoặc dừng một container được quản lý |
| `infra.logs` | Xem log mới nhất của một container |
| `infra.log_stats` | Bộ đếm thu nạp log (đã lưu, đã bỏ, đang đệm) |

> Không có `infra.psql` hay `infra.redis`. Cả hai từng được liệt kê ở đây
> và đều gọi các RPC không tồn tại; không có dịch vụ nào thực thi
> một câu lệnh SQL hay lệnh Redis tùy ý, và việc bổ sung một dịch vụ như vậy
> để bất kỳ ai mà agent giao tiếp cùng cũng có thể chạm tới là quyết định thuộc về
> người vận hành chứ không phải một lỗ hổng cần lấp đầy. Hãy dùng `omnitron infra psql` trên
> máy chủ, nơi phạm vi ảnh hưởng chỉ giới hạn ở người đang gõ lệnh.
>
> Việc cấp phát hạ tầng (`infra.up` / `infra.down`) cũng chỉ dành cho CLI:
> nó khởi động và dừng các container cho toàn bộ một stack, đây không phải
> thứ nên giao mặc định cho một agent.

## Công cụ quản lý — monitoring {#management-tools--monitoring}

| Công cụ | Tác dụng |
| ------- | -------- |
| `monitoring.snapshot` | Số liệu có giới hạn, tóm tắt cảnh báo và bằng chứng mất dữ liệu thu nạp; các nguồn dữ liệu thiếu phần được chỉ rõ |
| `metrics.series` | Tên ứng dụng/chỉ số tường minh và khung thời gian lịch sử có giới hạn |
| `alerts.active` | Đọc tối đa 100 cảnh báo đang kích hoạt mà không xác nhận (acknowledge) chúng |
| `health.check` | Kiểm tra chủ động cho một ứng dụng, hoặc toàn bộ nền tảng khi bỏ qua `app` |
| `metrics.get` | Ảnh chụp nhanh chỉ số tổng hợp |
| `metrics.app` | Chỉ số theo từng ứng dụng |
| `logs.query` | Log đã lưu. Bộ lọc toàn văn là `search`; phân trang bằng `limit` / `offset` |
| `logs.tail` | Các mục mới nhất, theo thứ tự cũ nhất trước — poll để theo dõi gần thời gian thực |
| `logs.stats` | Số lượng bản ghi đã lưu chính xác; có thể quét một kho lưu trữ lớn, vì vậy tránh poll thường xuyên |

## Công cụ quản lý — control plane {#management-tools--control-plane}

| Công cụ | Tác dụng |
| ------- | -------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Vòng đời stack |
| `project.list` / `project.scan` / `project.apps` | Sổ đăng ký dự án |
| `secret.list` / `secret.get` / `secret.set` | Quản lý secret |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sao lưu cơ sở dữ liệu |
| `deploy.history` | Bản ghi thao tác ứng dụng cũ được lưu lại; hãy triển khai thông qua `stack.start` với `release` tường minh |
| `fleet.status` / `fleet.summary` | Các node và số liệu thống kê trong fleet |
| `k8s.pods` / `k8s.scale` | Các pod Kubernetes + co giãn |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Tự động hóa Xec của quản trị viên; `pipeline.run` và `pipeline.prepare` yêu cầu `expectedRevision` từ định nghĩa đã được xem xét |

Không được cung cấp, và hoàn toàn có chủ đích: `stack.create` (việc tạo stack là
`omnitron stack create`, và làm sai sẽ khiến hạ tầng bị kẹt ở trạng thái lơ lửng), `deploy.build`, `cluster.status`,
`fleet.health`, và hai công cụ `webapp.*` — console được
quản lý bởi một lệnh CLI chạy Docker cục bộ, không có
dịch vụ nào đứng phía sau.

Hãy sử dụng phản hồi `tools/list` đã đăng ký làm danh mục thực tế đang hoạt động. Nó phụ thuộc vào các dịch vụ daemon và KB khả dụng đối với tiến trình này. Các handler định kiểu chặt gọi những phương thức RPC hiện có thay vì giả định rằng mọi lệnh CLI đều có một service endpoint.

Xem [bằng chứng giám sát có giới hạn](./observability.md#bounded-queries-and-agent-evidence) và [tự động hóa Xec](./automation.md) để biết các giới hạn, thẩm quyền và hành vi hủy bỏ.

## Vòng đời chỉ mục KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Chỉ mục nằm tại `~/.omnitron/kb.db` (SurrealKV). Lược đồ dữ liệu:

- **Symbols** — class, interface, type, function, enum
- **Modules** — các package kèm tổng quan, dependency, gotcha
- **Patterns** — các công thức phát triển chuẩn mực
- **Gotchas** — các cạm bẫy đã biết theo từng module
- **Docs** — tài liệu markdown dài được lập chỉ mục song song với symbol

Tìm kiếm kết hợp (hybrid search) phối hợp giữa:
- Toàn văn BM25 trên tên + tài liệu
- Embedding ngữ nghĩa (khi khả dụng) cho các truy vấn dạng
  "câu hỏi mở"

Cả hai chỉ mục đều được cập nhật trong quá trình chạy `omnitron kb index`.

## Chiến lược lập chỉ mục cho monorepo {#indexing-strategy-for-a-monorepo}

Việc lập chỉ mục lại theo mặc định là tăng dần (lưu cache manifest), nên một lệnh
`omnitron kb index` thông thường sau một loạt chỉnh sửa rất nhẹ nhàng — hãy gắn
nó vào một pre-commit hook hoặc chạy thủ công khi bạn đã thay đổi
các bề mặt công khai. Đối với CI / môi trường đọc production:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Quá trình lập chỉ mục lại toàn bộ có tính lũy đẳng (idempotent) và bị chặn giới hạn — thường chỉ mất vài phút
ngay cả trên các codebase lớn.

Biến môi trường `OMNITRON_ROOT` chọn thư mục gốc được lập chỉ mục (mặc định là `cwd`).
Hữu ích khi chạy máy chủ MCP từ bên ngoài thư mục
dự án.

## Viết công cụ mới (mở rộng MCP) {#tool-authoring-extend-mcp}

Các công cụ nằm trong `apps/omnitron/src/mcp/tool-groups/`. Mỗi
nhóm export một hàm factory:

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
`apps/omnitron/src/mcp/types.ts`); các factory nhóm hiện có
(`createKbTools`, `createAppsTools`, …) đều nhận client/service liên quan
dưới dạng kiểu `any` lỏng lẻo. Các handler trả về một object thô
hoặc chuỗi — `McpBridge` sẽ gọi `JSON.stringify` lên nó và bọc nó
trong envelope `{ content: [...] }`; đừng tự tạo envelope đó
nếu không bạn sẽ mã hóa hai lần (double-encode).

Trường `description` là **thứ mà agent đọc để quyết định
có gọi công cụ hay không**. Hãy viết nó thật cụ thể.

## Thực hành tốt nhất cho các công cụ agent có thể gọi {#best-practices-for-agent-callable-tools}

- **Thao tác nguyên tử (Atomic).** Một công cụ, một kết quả — đừng gộp
  "deploy + scale + restart" vào một công cụ duy nhất.
- **Lũy đẳng (Idempotent) bất cứ khi nào có thể.** Agent sẽ thử lại khi gặp lỗi
  tạm thời; các công cụ không lũy đẳng sẽ gây ra lỗi thực thi lặp (double-spend).
- **Lược đồ đầu vào chặt chẽ.** JSON schema với các ràng buộc `required` và
  `enum` — thu hẹp các kịch bản lỗi của agent.
- **Thông báo lỗi mang tính mô tả.** Khi công cụ thất bại, hãy trả về thông điệp
  rõ ràng để agent có thể tự khắc phục (ví dụ: "App not found.
  Available: api, worker, scheduler.").
- **Mẫu đọc-rồi-ghi (Read-then-write).** Cung cấp một thao tác `list` / `status` cho
  mọi thao tác `do` — các agent luôn kiểm tra trước khi hành động.
- **Giới hạn các tác dụng phụ nguy hiểm.** Các công cụ thay đổi hoặc ghi đè
  dữ liệu bền vững (`backup.restore`, `stack.stop`) nên yêu cầu
  cờ xác nhận tường minh hoặc digest đã được xem xét.

## Mô hình xác thực {#auth-model}

Máy chủ MCP **kế thừa độ tin cậy từ Unix socket cục bộ**. Lệnh
`kb mcp` không nhận bất kỳ cờ kết nối nào — nó luôn khởi tạo một
daemon client cục bộ (`createDaemonClient()`) giao tiếp với
`~/.omnitron/daemon.sock`. Nếu tiến trình agent có thể chạm tới
socket đó, nó sẽ chạy với quyền admin (cùng mô hình với CLI). Một tiến trình khác
chạy dưới một OS user khác → daemon khác →
phạm vi quyền hạn khác.

> **Hiện tại chưa có cơ chế truyền tải MCP từ xa/qua TCP.** `kb mcp` không có
> tùy chọn `--daemon-url` hay `--token`; máy chủ không thể trỏ tới một
> daemon từ xa. Để điều khiển một máy chủ từ xa, hãy chạy máy chủ MCP **ngay trên
> máy chủ đó** (qua phiên SSH hoặc bên trong container của nó) để nó
> chạm tới được socket cục bộ ở đó, và giới hạn quyền truy cập cấp OS
> của agent một cách tương ứng.

Hãy khớp quyền hạn của agent với phạm vi dự kiến của nó. Vì quyền truy cập socket cục bộ
về bản chất tương đương admin, kiểm soát mạnh mẽ nhất chính là *nơi*
bạn chạy máy chủ MCP và daemon của máy chủ *nào* mà nó có thể tiếp cận.

## Các quy trình agent phổ biến {#common-agent-workflows}

### "X làm gì?" {#what-does-x-do}

1. `kb.repo_map` → định hướng
2. `kb.query "X"` → tìm các mục liên quan
3. `kb.get_api "X"` hoặc `kb.get_module "X"` → xem chi tiết
4. Agent trả lời từ kết quả

### "Nền tảng có đang hoạt động ổn định không?" {#is-the-platform-healthy}

1. `apps.status` → tổng quan daemon
2. `health.check` → kiểm tra sức khỏe tổng hợp
3. `metrics.get` → tổng hợp CPU/bộ nhớ
4. `apps.logs` → bộ lọc lỗi gần đây
5. Agent tóm tắt

### "Sửa lỗi triển khai thất bại này" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (và `stack.status` để xem trạng thái stack trực tiếp) → thành phần nào đã lỗi
2. `apps.logs <appName> --level error --grep deploy` → ngữ cảnh
3. `kb.get_gotchas <appName>` → các vấn đề đã biết
4. `apps.inspect <appName>` → trạng thái trực tiếp
5. Agent đề xuất bản sửa lỗi; người vận hành xác nhận

### "Khởi tạo khung cho ứng dụng mới" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → khung chuẩn
2. `kb.get_module "<related-app>"` → ví dụ tương tự
3. Agent tạo các tệp; người vận hành xem xét

## Chi phí và độ trễ {#cost-and-latency}

- **Lời gọi công cụ** tới daemon gần như miễn phí (RPC qua Unix
  socket).
- **Truy vấn KB** có tìm kiếm ngữ nghĩa sẽ tải các mô hình embedding —
  khởi động nguội mất thêm 1-2 giây; các truy vấn tiếp theo dưới một giây.
- **Bản thân máy chủ MCP** rất nhẹ (~50-100 MB bộ nhớ thường trú).

Hãy chạy nó như một tiến trình đồng hành lâu dài cho phiên agent của bạn;
việc khởi động lại theo từng prompt sẽ làm tăng độ trễ đáng kể.

## Các anti-pattern {#anti-patterns}

- **Chạy máy chủ MCP cạnh socket daemon production**
  mà không cân nhắc kỹ. Quyền truy cập local-socket tương đương quyền quản trị — hãy giữ
  máy chủ trên các máy chủ dev/staging, hoặc đặt các công cụ có tính phá hủy sau lớp
  xác nhận của người vận hành, vì hiện tại chưa có cơ chế phân quyền theo từng token
  cho bề mặt MCP.
- **Bỏ qua `kb index`** trong CI trước khi đánh giá mã nguồn dựa trên MCP.
  KB lỗi thời khiến agent đưa ra câu trả lời sai một cách tự tin.
- **Các công cụ thực hiện nhiều hành động một cách nguyên tử.** Agent
  không thể thử lại các phần thành công một nửa; daemon sẽ rơi vào
  trạng thái được áp dụng dở dang.
- **Các công cụ thay đổi trạng thái mà không liệt kê trước.** Agent hoạt động tốt hơn
  khi chúng có thể xem trạng thái hiện tại trước khi hành động.
- **Các công cụ chung chung kiểu "execute SQL" / "run command".** Phạm vi ảnh hưởng
  rộng, khó kiểm toán, khó để agent sử dụng chính xác.
  Các công cụ chuyên biệt theo từng miền hẹp sẽ hiệu quả hơn.

## Xem thêm {#see-also}

- [CLI / Cơ sở tri thức](./cli.md#knowledge-base-mcp)
- [Cấu hình](./configuration.md) — cấu hình daemon
- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — mô hình tin cậy Unix-socket cục bộ
- [Thực hành tốt nhất](./best-practices.md)
