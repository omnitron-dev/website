---
sidebar_position: 15
id: "vi/omnitron/mcp"
slug: "/vi/docs/omnitron/mcp"
title: "MCP + Cơ sở tri thức"
description: "Tích hợp AI agent qua Model Context Protocol — công cụ kb + quản lý."
locale: "vi"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + cơ sở tri thức {#mcp-knowledge-base}

Omnitron cung cấp sẵn một máy chủ Model Context Protocol phơi bày
**hai bề mặt** cho các AI agent (Claude, trợ lý IDE, bot CI,
agent review code):

1. **Cơ sở tri thức (Knowledge base)** — tìm kiếm ngữ nghĩa + toàn văn trên toàn bộ
   codebase, cùng quyền truy cập có cấu trúc tới các bề mặt API, module,
   pattern và gotcha.
2. **Mặt phẳng quản lý (Management plane)** — ứng dụng, hạ tầng, giám sát, secret,
   bản sao lưu, triển khai và pipeline thông qua danh mục công cụ MCP đã triển khai. Các thao tác chỉ có trên CLI vẫn chỉ dùng qua CLI.

Đã được kiểm chứng dựa trên `apps/omnitron/src/mcp/` và
`apps/omnitron/src/commands/kb.ts`.

Máy chủ quản lý stdio hiện tại kết nối thông qua Unix socket quản trị của chủ sở hữu daemon. Nó chỉ phù hợp với một agent host cục bộ đáng tin cậy. Việc lọc các công cụ hiển thị trong host đó không phải là ủy quyền phía máy chủ. Xem [Agent và các thao tác được ủy quyền](./agents.md) trước khi nhúng một agent vào Console đa người dùng.

## Khởi động máy chủ {#starting-the-server}

```bash
omnitron kb mcp
```

Chỉ vậy thôi. Máy chủ chạy trên stdio (định dạng truyền tải của MCP) và
tiếp tục chạy cho đến khi client đóng luồng. Cấu hình agent host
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

Cấu hình chính xác tùy thuộc vào từng host (Claude Desktop, plugin IDE,
agent tùy chỉnh).

## Những gì agent nhìn thấy {#what-the-agent-sees}

Hai bề mặt, được đăng ký có điều kiện tùy theo thành phần nào đang khả dụng:

| Nhóm công cụ | Yêu cầu | Khi không khả dụng |
| ------------ | ------- | ------------------ |
| `kb.*` | KB đã được lập chỉ mục (`omnitron kb index`) | "Hãy chạy `omnitron kb index` trước" |
| `apps.*` | Daemon đang chạy | "Hãy chạy `omnitron up` để khởi động daemon" |
| `infra.*` | Daemon đang chạy | (tương tự) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon đang chạy | (tương tự) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon đang chạy | (tương tự) |

Khi một thành phần phụ thuộc không khả dụng, tên các công cụ tương ứng vẫn hiển thị dưới dạng stub **UNAVAILABLE**. Khi gọi một công cụ như vậy, hệ thống sẽ trả về lỗi giải thích cách khởi động daemon hoặc lập chỉ mục KB. Dữ liệu bị thiếu không được trả về dưới dạng kết quả rỗng thành công.

## Các công cụ KB {#kb-tools}

| Công cụ | Mục đích |
| ------- | -------- |
| `kb.query` | Tìm kiếm kết hợp ngữ nghĩa + toàn văn trên tri thức mã nguồn. Dành cho các câu hỏi mở. |
| `kb.get_api` | Bề mặt API của một class / interface / type — chữ ký, decorator, thành viên, kế thừa |
| `kb.get_module` | Thông tin module: tổng quan, spec, dependency, dependent, gotcha |
| `kb.repo_map` | Bản đồ kiến trúc nén (2-5K token). **Hãy bắt đầu tại đây để định hướng.** |
| `kb.get_pattern` | Một pattern phát triển được đặt tên kèm mã nguồn |
| `kb.list_patterns` | Tất cả các pattern hiện có |
| `kb.get_gotchas` | Các cạm bẫy đã biết và cảnh báo quan trọng (thiết yếu trước khi chỉnh sửa mã nguồn chưa quen thuộc) |
| `kb.search_symbols` | Tìm kiếm class / interface / type theo tên hoặc loại |
| `kb.dependencies` | Đồ thị phụ thuộc cho một module — phụ thuộc vào (depends-on) + bị phụ thuộc (dependents) |
| `kb.index` | Kích hoạt lập chỉ mục lại (tăng dần hoặc toàn bộ) từ agent |
| `kb.status` | Trạng thái sức khỏe chỉ mục và số lượng bản ghi |

Các agent thường bắt đầu bằng `kb.repo_map` (định hướng), sau đó
`kb.query` (tìm kiếm), rồi `kb.get_api` (xác minh chữ ký) trước khi
thực hiện thay đổi.

## Công cụ quản lý — ứng dụng {#management-tools--apps}

| Công cụ | Tác dụng |
| ------- | -------- |
| `apps.list` | Danh sách các ứng dụng đang được quản lý |
| `apps.start` | Khởi động một ứng dụng theo tên |
| `apps.stop` | Dừng một ứng dụng (dừng nhẹ nhàng + tùy chọn ép buộc) |
| `apps.restart` | Dừng + khởi động lại |
| `apps.status` | Tổng quan toàn bộ daemon |
| `apps.logs` | Xem log cuối (số dòng + mức log + grep) |
| `apps.scale` | Thay đổi kích thước pool `process` tường minh trong `name` thành `count` thực thể cho đến khi khởi động lại |
| `apps.inspect` | Chẩn đoán chuyên sâu cho một ứng dụng |

`apps.scale` yêu cầu cả ba trường: `name`, `process` và một số nguyên dương
`count`. Nó chỉ thay đổi một pool đã được khai báo từ trước; các ứng dụng cổ điển và
singleton sẽ từ chối. Trường `ProcessInfoDto.processes` trả về chứa kích thước quan sát được
của pool đã chọn. Cấu hình vẫn giữ nguyên không đổi, việc khởi động lại sẽ khôi phục kích thước
ban đầu, và cơ chế tự động co giãn (auto-scaling) sau đó có thể điều chỉnh lại nó. Tiến trình sở hữu
hiện tại phải hỗ trợ `processPoolResize@1`; việc chỉ cập nhật backend sẽ không nâng cấp
tiến trình sở hữu đó. Nếu kết quả một lời gọi RPC chưa rõ ràng, hãy kiểm tra tiến trình trước khi thử lại.

## Công cụ quản lý — hạ tầng {#management-tools--infra}

| Công cụ | Tác dụng |
| ------- | -------- |
| `infra.status` | Toàn bộ trạng thái hạ tầng: container, image, port, health |
| `infra.containers` | Danh sách các container được quản lý |
| `infra.connection` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `infra.start` / `infra.stop` | Khởi động hoặc dừng một container được quản lý |
| `infra.logs` | Xem log cuối của một container |
| `infra.log_stats` | Bộ đếm thu nạp log (đã lưu, đã bỏ qua, đang đệm) |

> Không có `infra.psql` hay `infra.redis`. Cả hai từng được liệt kê ở đây
> và đều gọi các RPC không tồn tại; không có dịch vụ nào thực thi
> câu lệnh SQL hay lệnh Redis tùy ý, và việc bổ sung một dịch vụ như vậy
> để bất kỳ ai agent giao tiếp đều gọi được là quyết định thuộc về
> người vận hành chứ không phải lỗ hổng cần lấp đầy. Hãy dùng `omnitron infra psql` trên
> máy chủ host, nơi phạm vi ảnh hưởng giới hạn ở chính người gõ lệnh.
>
> Việc cấp phát hạ tầng (`infra.up` / `infra.down`) cũng chỉ có trên CLI:
> thao tác này khởi động và dừng toàn bộ container của một stack, không phải là
> thứ nên giao mặc định cho agent.

## Công cụ quản lý — giám sát {#management-tools--monitoring}

| Công cụ | Tác dụng |
| ------- | -------- |
| `monitoring.snapshot` | Metric có giới hạn, tóm tắt cảnh báo và bằng chứng mất mát dữ liệu thu nạp; các nguồn không đầy đủ được chỉ rõ |
| `metrics.series` | Tên ứng dụng/metric tường minh và cửa sổ lịch sử có giới hạn |
| `alerts.active` | Đọc tối đa 100 cảnh báo đang kích hoạt mà không xác nhận (acknowledge) chúng |
| `health.check` | Kiểm tra chủ động cho một ứng dụng, hoặc toàn bộ nền tảng khi bỏ trống `app` |
| `metrics.get` | Ảnh chụp nhanh metric tổng hợp |
| `metrics.app` | Metric theo từng ứng dụng |
| `logs.query` | Log đã lưu. Bộ lọc toàn văn là `search`; phân trang bằng `limit` / `offset` |
| `logs.tail` | Các bản ghi mới nhất, sắp xếp từ cũ nhất đến mới nhất — thăm dò định kỳ (poll) để theo dõi gần thời gian thực |
| `logs.stats` | Số lượng bản ghi đã lưu chính xác; có thể quét kho lưu trữ lớn nên tránh thăm dò thường xuyên |

## Công cụ quản lý — mặt phẳng điều khiển {#management-tools--control-plane}

| Công cụ | Tác dụng |
| ------- | -------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Vòng đời của stack |
| `project.list` / `project.scan` / `project.apps` | Sổ đăng ký dự án |
| `secret.list` / `secret.get` / `secret.set` | Quản lý secret |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sao lưu cơ sở dữ liệu |
| `deploy.history` | Bản ghi thao tác ứng dụng cũ được lưu lại; triển khai thông qua `stack.start` với `release` tường minh |
| `fleet.status` / `fleet.summary` | Các node trong fleet và số lượng |
| `k8s.pods` / `k8s.scale` | Các pod Kubernetes + co giãn (scaling) |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Tự động hóa Xec dành cho quản trị viên; `pipeline.run` và `pipeline.prepare` yêu cầu `expectedRevision` từ định nghĩa đã rà soát |

Không được cung cấp, và hoàn toàn có chủ đích: `stack.create` (việc tạo stack là
`omnitron stack create`, và làm sai sẽ khiến hạ tầng bị kẹt), `deploy.build`, `cluster.status`,
`fleet.health` và hai công cụ `webapp.*` — console được
quản lý bởi một lệnh CLI chạy Docker cục bộ, không có
dịch vụ nào phía sau.

Hãy sử dụng phản hồi `tools/list` đã đăng ký làm danh mục trực tiếp. Nó phụ thuộc vào các dịch vụ daemon và KB khả dụng đối với tiến trình này. Các handler có kiểu dữ liệu rõ ràng gọi tới các phương thức RPC hiện có thay vì giả định mọi lệnh CLI đều có một endpoint dịch vụ.

Xem [bằng chứng giám sát có giới hạn](./observability.md#bounded-queries-and-agent-evidence) và [tự động hóa Xec](./automation.md) để biết các giới hạn, thẩm quyền và hành vi hủy bỏ.

## Vòng đời chỉ mục KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Chỉ mục nằm tại `~/.omnitron/kb.db` (SurrealKV). Lược đồ:

- **Symbols** — class, interface, type, function, enum
- **Modules** — các package kèm tổng quan, dependency, gotcha
- **Patterns** — các công thức phát triển chuẩn mực
- **Gotchas** — các cạm bẫy đã biết theo từng module
- **Docs** — tài liệu markdown dài được lập chỉ mục song song với symbol

Tìm kiếm kết hợp (Hybrid search) phối hợp giữa:
- Tìm kiếm toàn văn BM25 trên tên + tài liệu
- Vector nhúng ngữ nghĩa (khi khả dụng) cho các truy vấn dạng
  "câu hỏi mở"

Cả hai chỉ mục đều được cập nhật trong quá trình chạy `omnitron kb index`.

## Chiến lược lập chỉ mục cho monorepo {#indexing-strategy-for-a-monorepo}

Việc lập chỉ mục lại mặc định chạy theo kiểu tăng dần (lưu cache manifest), vì vậy chạy
lệnh `omnitron kb index` thông thường sau một loạt chỉnh sửa rất ít tốn kém — bạn có thể gắn
nó vào pre-commit hook hoặc chạy thủ công khi đã thay đổi
các bề mặt công khai. Đối với các lượt đọc trên CI / production:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Quá trình lập chỉ mục lại toàn bộ có tính lũy đẳng và giới hạn thời gian — thường chỉ mất vài phút
ngay cả trên các codebase lớn.

Biến môi trường `OMNITRON_ROOT` chọn thư mục gốc được lập chỉ mục (mặc định là `cwd`).
Hữu ích khi chạy máy chủ MCP từ bên ngoài thư mục
dự án.

## Viết công cụ mới (mở rộng MCP) {#tool-authoring-extend-mcp}

Các công cụ nằm trong `apps/omnitron/src/mcp/tool-groups/`. Mỗi
nhóm xuất ra một factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Đăng ký trong lệnh `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Interface định nghĩa công cụ là `IMcpToolDef` (trong
`apps/omnitron/src/mcp/types.ts`). Các factory nhóm công cụ daemon
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) nhận một `DaemonClient` có kiểu dữ liệu chặt chẽ và phân giải các dịch vụ RPC
đích qua `await client.service<T>(serviceName)` (chỉ có `createKbTools` nhận
`kbService: any` với kiểu lỏng lẻo). Các handler trả về một
object thô hoặc chuỗi — `McpBridge` sẽ gọi `JSON.stringify` và bọc nó
trong phong bì `{ content: [...] }`; đừng tự tạo phong bì đó
nếu không bạn sẽ mã hóa hai lần.

Trường `description` là **thứ agent đọc để quyết định
xem có gọi công cụ hay không**. Hãy viết thật cụ thể.

## Thực hành tốt nhất cho các công cụ agent có thể gọi {#best-practices-for-agent-callable-tools}

- **Thao tác nguyên tử.** Một công cụ, một kết quả — đừng gộp chung
  "deploy + scale + restart" vào một công cụ.
- **Lũy đẳng (idempotent) khi có thể.** Agent thường thử lại khi gặp lỗi
  tạm thời; các công cụ không lũy đẳng dễ gây ra lỗi thực thi trùng lặp.
- **Schema đầu vào chặt chẽ.** JSON schema với các ràng buộc `required` và
  `enum` — giúp thu hẹp các trường hợp lỗi của agent.
- **Thông báo lỗi mang tính mô tả.** Khi công cụ thất bại, hãy trả về thông điệp
  rõ ràng để agent có thể tự khắc phục (ví dụ: "Không tìm thấy ứng dụng.
  Các ứng dụng khả dụng: api, worker, scheduler.").
- **Mẫu đọc-trước-ghi-sau.** Cung cấp một thao tác `list` / `status` cho
  mỗi thao tác `do` — agent sẽ kiểm tra trước khi hành động.
- **Giới hạn các tác dụng phụ nguy hiểm.** Các công cụ làm biến đổi hoặc ghi đè
  dữ liệu bền vững (`backup.restore`, `stack.stop`) nên yêu cầu
  cờ xác nhận tường minh hoặc mã băm (digest) đã được rà soát.

## Mô hình xác thực {#auth-model}

Máy chủ MCP **kế thừa sự tin cậy của Unix-socket cục bộ**. Lệnh
`kb mcp` không nhận bất kỳ cờ kết nối nào — nó luôn tạo một
daemon client cục bộ (`createDaemonClient()`) giao tiếp với
`~/.omnitron/daemon.sock`. Nếu tiến trình agent có thể truy cập socket đó,
nó sẽ chạy với quyền quản trị (cùng mô hình với CLI). Một tiến trình khác
chạy dưới một người dùng hệ điều hành khác → daemon khác →
phạm vi quyền hạn khác.

> **Hiện chưa có giao thức truyền tải MCP từ xa/TCP.** `kb mcp` không có
> tùy chọn `--daemon-url` hay `--token`; máy chủ không thể trỏ tới một
> daemon từ xa. Để điều khiển một máy chủ từ xa, hãy chạy máy chủ MCP **ngay trên
> máy chủ đó** (qua phiên SSH hoặc bên trong container của nó) để nó
> kết nối tới socket cục bộ tại đó, và giới hạn quyền truy cập cấp hệ điều hành
> của agent tương ứng.

Hãy điều chỉnh quyền hạn của agent tương xứng với phạm vi dự kiến. Do quyền truy cập
local-socket về bản chất là quyền quản trị, biện pháp kiểm soát mạnh nhất là *nơi*
bạn chạy máy chủ MCP và daemon của máy chủ *nào* mà nó có thể tiếp cận.

## Các quy trình phổ biến của agent {#common-agent-workflows}

### "X làm gì?" {#what-does-x-do}

1. `kb.repo_map` → định hướng tổng quan
2. `kb.query "X"` → tìm các mục liên quan
3. `kb.get_api "X"` hoặc `kb.get_module "X"` → xem chi tiết
4. Agent trả lời dựa trên kết quả

### "Nền tảng có đang hoạt động ổn định không?" {#is-the-platform-healthy}

1. `apps.status` → tổng quan daemon
2. `health.check` → trạng thái sức khỏe tổng hợp
3. `metrics.get` → số liệu tổng hợp CPU/bộ nhớ
4. `apps.logs` → lọc lỗi gần đây
5. Agent tóm tắt kết quả

### "Sửa bản triển khai bị lỗi này" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (và `stack.status` cho trạng thái stack trực tiếp) → xem bước nào bị lỗi
2. `apps.logs <appName> --level error --grep deploy` → xem ngữ cảnh
3. `kb.get_gotchas <appName>` → các vấn đề đã biết
4. `apps.inspect <appName>` → trạng thái trực tiếp
5. Agent đề xuất cách sửa; người vận hành xác nhận

### "Khởi tạo khung ứng dụng mới" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → khung khởi tạo chuẩn
2. `kb.get_module "<related-app>"` → ví dụ tương tự
3. Agent sinh tệp; người vận hành rà soát

## Chi phí và độ trễ {#cost-and-latency}

- **Các lệnh gọi công cụ** tới daemon gần như miễn phí (Unix socket
  RPC).
- **Truy vấn KB** bằng tìm kiếm ngữ nghĩa sẽ tải các mô hình embedding —
  khởi động nguội (cold start) tốn thêm 1-2s; các truy vấn tiếp theo chỉ mất dưới một giây.
- **Bản thân máy chủ MCP** rất nhẹ (~50-100 MB bộ nhớ thường trú).

Hãy chạy nó như một tiến trình đồng hành dài hạn trong phiên làm việc của agent;
việc khởi động lại ở mỗi prompt sẽ làm tăng độ trễ đáng kể.

## Các anti-pattern cần tránh {#anti-patterns}

- **Chạy máy chủ MCP cạnh socket của daemon production**
  mà không cân nhắc kỹ. Quyền truy cập local-socket là quyền quản trị — hãy giữ
  máy chủ trên các host dev/staging, hoặc chặn các công cụ có tính phá hủy sau bước
  xác nhận của người vận hành, vì hiện tại chưa có cơ chế phân quyền theo từng token
  cho giao diện MCP.
- **Bỏ qua `kb index`** trong CI trước khi review code dựa trên MCP.
  KB lỗi thời khiến agent tự tin đưa ra câu trả lời sai.
- **Các công cụ thực hiện nhiều hành động cùng lúc theo kiểu nguyên tử.** Agent
  không thể thử lại các phần thành công một phần; daemon sẽ kết thúc với
  trạng thái áp dụng dở dang.
- **Các công cụ thay đổi trạng thái mà không liệt kê trước.** Agent hoạt động tốt hơn
  khi có thể xem trạng thái hiện tại trước khi hành động.
- **Các công cụ chung chung kiểu "execute SQL" / "run command".** Phạm vi ảnh hưởng
  rộng, khó kiểm toán, và khó để agent sử dụng chính xác.
  Các công cụ chuyên biệt theo miền với phạm vi hẹp luôn hiệu quả hơn.

## Xem thêm {#see-also}

- [CLI / Cơ sở tri thức](./cli.md#knowledge-base-mcp)
- [Cấu hình](./configuration.md) — cấu hình daemon
- [Daemon / Luồng xác thực](./daemon.md#auth-flow) — mô hình tin cậy qua Unix-socket cục bộ
- [Thực hành tốt nhất](./best-practices.md)
