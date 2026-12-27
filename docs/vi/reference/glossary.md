---
sidebar_position: 2
id: "vi/reference/glossary"
slug: "/vi/docs/reference/glossary"
title: "Bảng thuật ngữ"
description: "Mọi thuật ngữ được sử dụng trên toàn bộ stack, kèm tham chiếu chéo."
locale: "vi"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Bảng thuật ngữ {#glossary}

Các thuật ngữ được sử dụng trên toàn bộ stack. Có tham chiếu chéo; nhấp vào để xem trang chi tiết hơn.

## A {#a}

**Application** — Đối tượng Titan gốc được tạo bởi
`Application.create(module, options)`. Sở hữu DI container,
các transport của Netron và các lifecycle hook.
→ [Application](../titan/application)

**`@Auth(opts)`** — Method decorator từ `titan-auth` dùng để
kiểm soát quyền truy cập một lời gọi RPC theo vai trò. `@Auth({roles: ['admin']})`.
→ [Các decorator xác thực](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Trình quản lý trạng thái xác thực phía trình duyệt
(từ `@omnitron-dev/netron-browser/auth`): lưu trữ token,
tự động làm mới, đồng bộ giữa các tab.
→ [Xác thực netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Bộ tự động co giãn worker-pool tích hợp sẵn của `titan-pm`.
Điều chỉnh `instances` dựa trên CPU / độ sâu hàng đợi / bộ nhớ.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Độ trễ tăng theo cấp số nhân giữa các lần thử lại.
`computeBackoff()` là hàm cơ sở dùng chung.

**`BackendPool`** — RPC client đa backend; định tuyến các lời gọi đến
các máy chủ Netron khác nhau theo mẫu tên service.
→ [Đa backend](../frontend/netron/multi-backend.md)

**Block** — Thành phần tổng hợp cấp cao của Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Các block Prism](../frontend/prism/blocks.md)

**Bootstrap** — Điểm vào theo từng ứng dụng dùng để export
`defineSystem({...})`. Bộ điều phối (orchestrator) import tệp này để nắm được
cấu trúc tiến trình của ứng dụng.
→ [Cấu hình](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` cho `useQuery`.
Các đối số được so sánh theo giá trị sâu (deep-equal).

**`@Cacheable`** — Ghi nhớ (memoise) giá trị trả về của một phương thức trong `titan-cache`.

**`cuid`** — Trình tạo ID an toàn cho URL và chống xung đột.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ngắt mạch sau N lần thất bại liên tiếp;
thất bại nhanh (fail-fast) trong khoảng thời gian chờ phục hồi (cooldown). Mở nửa chừng (half-open) với một lần thăm dò.
→ [Browser client / Giao diện HTTP mượt mà](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó một fork chạy
toàn bộ bootstrap từ đầu đến cuối. So sánh với **module-worker mode**.

**Cluster** — Tập hợp các daemon Omnitron có bầu chọn leader +
nhân bản trạng thái. Khác với **fleet** (không có bầu chọn).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim trong JWT dùng để ràng buộc access token ngắn hạn với
ID của refresh token dài hạn thông qua HMAC. Vô hiệu hóa access
token ngay lập tức khi chuỗi refresh được xoay vòng.

**Codegen** — Bước chuyển đổi mã nguồn giữa server và client (ví dụ:
OpenAPI → TS, protobuf → TS). Stack này sử dụng **zero** codegen (hoàn toàn không sinh mã).

**Container** — Sổ đăng ký DI; phân giải và lưu cache các provider.
Được xây dựng trên nền tảng gốc Nexus.

**Container identity check** — Cơ chế kiểm tra khi khởi động nhằm đảm bảo lớp
`Container` được import bởi các module của ứng dụng về mặt vật lý
là cùng một lớp với lớp của daemon. Các phiên bản khác nhau gây ra
lỗi tường minh thay vì lỗi khó hiểu.

**Contextual injection** — Cùng một DI token, nhưng các provider khác nhau
được chọn theo ngữ cảnh request (đa tenant, đa môi trường).

**Contract** — Interface dịch vụ TypeScript. Hợp đồng giao tiếp
giữa server và client.

## D {#d}

**Daemon** — Tiến trình giám sát chạy dài hạn của Omnitron.
Luôn hoạt động; mọi thành phần khác (CLI, webapp) đều mang tính tạm thời.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Cú pháp metadata của TypeScript. `@Service`,
`@Public`, `@Inject`, v.v. Điều khiển ngữ pháp DI + Netron.
→ [Danh mục decorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Hàm trong `omnitron.config.ts`
dùng để khai báo hệ sinh thái (ứng dụng, stack, hạ tầng,
giám sát).

**`defineSystem(definition)`** — Hàm trong `bootstrap.ts` của từng ứng dụng
dùng để khai báo cấu trúc tiến trình (`IProcessEntry[]`).

**DI** — Dependency injection (tiêm phụ thuộc). Container phân giải các phụ thuộc
được khai báo qua constructor hoặc `@Inject(token)`.

**Discovery** — Cơ chế khám phá dịch vụ (`titan-discovery`).
Sổ đăng ký dựa trên Redis kèm heartbeat; hỗ trợ đa pod.

**DLQ** — Dead-letter queue (hàng đợi thư chết). Các thông báo gửi thất bại sẽ nằm ở đây để
kiểm tra thủ công.

**DTO** — Data Transfer Object (đối tượng truyền dữ liệu). Cấu trúc có kiểu dữ liệu được trả về bởi một
phương thức RPC.

## E {#e}

**Ecosystem** — Cấu hình dự án cấp cao nhất (`omnitron.config.ts`).
Liệt kê các ứng dụng, stack, cơ chế giám sát, hạ tầng.

**Edge** — Các runtime được thiết kế cho các request ngắn hạn gần người dùng
(Cloudflare Workers, Deno Deploy). Không được hỗ trợ bởi Omnitron
daemon (chỉ hỗ trợ Node).

**Event-bus** — Hệ thống phân phối sự kiện liên dịch vụ. `titan-events`
cung cấp bus trong cùng tiến trình; `titan-notifications` bổ sung khả năng gửi bền vững
liên tiến trình.

## F {#f}

**Fan-out architecture** — Mô hình triển khai production: một ứng dụng định danh
+ N ứng dụng chuyên biệt dùng chung JWT + sổ đăng ký phiên trên Redis.

**`@Field`** — Trường biểu mẫu nhận biết schema của Prism. Đọc zod
schema từ `<SchemaProvider>` để xác định kiểu / trường bắt buộc / ràng buộc.

**Fleet** — Danh sách các daemon từ xa được định danh bằng bí danh (alias).
Tách biệt với **cluster** (vốn có thêm cơ chế bầu chọn leader).

**`forFeature(...)`** — Factory của module giúp bổ sung cấu hình
theo từng tính năng (repository, indicator, client có đặt tên) sau
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory của module cấp cao nhất. Cấu hình đồng bộ so với bất đồng bộ.

**`forWorker(...)`** — Factory riêng của `titan-notifications` dành cho
worker pod (so với producer pod).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua đi kèm với Omnitron.
Được cấp phát theo từng stack; hỗ trợ chế độ bảo trì bằng Lua.

**Glossary** — Trang này.

## H {#h}

**Health probe** — Kiểm tra Live/Ready trả về trạng thái của
service. Được vận hành bởi các indicator của `titan-health`.

**Hook** — Callback vòng đời (`beforeStart`, `afterStart`,
`onHealthCheck`, v.v.) được khai báo trên `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Trình cấp phát khai báo (declarative provisioner)
của Omnitron cho Postgres / Redis / S3 / các container tùy chỉnh.
→ [Hạ tầng](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI decorator đánh dấu một tham số hoặc
thuộc tính để phân giải dựa trên token.

**`@Injectable()`** — Class decorator đánh dấu một lớp có thể
được khởi tạo bởi DI.

**`IProcessEntry`** — Đặc tả cho từng tiến trình trong `defineSystem`.
Trở thành chính xác một fork (hoặc N fork nếu `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Các khóa công khai dùng để xác thực JWT chuẩn RS256;
được xoay vòng qua URL.

**JWT** — JSON Web Token. Chứng thực xác thực mặc định.

## K {#k}

**Kb** — Framework cơ sở tri thức vận hành lệnh `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + các plugin đi kèm trong `titan-database` —
RLS, xóa mềm (soft-delete), dấu thời gian, nhật ký kiểm toán (audit).

## L {#l}

**L1 / L2 cache** — Bộ nhớ đệm hai tầng: L1 trong tiến trình (LRU/LFU),
L2 trong Redis (bền vững).

**Leader election** — Biến thể Raft đơn giản hóa cho chế độ cluster.
Thời gian chờ bầu chọn 5–15 giây, heartbeat mỗi 2 giây.

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`,
được kích hoạt theo thứ tự phụ thuộc.

**Logger** — Trình ghi nhật ký có cấu trúc dựa trên pino; là module tích hợp sẵn.

**Lua maintenance flag** — Cờ bật/tắt ở tầng Gateway trong Redis; bật lên
để trả về mã 503 kèm trang bảo trì mà không cần khởi động lại.

## M {#m}

**MCP** — Model Context Protocol. Chuẩn để các AI agent
khám phá và gọi công cụ. MCP server của Omnitron cung cấp ~40 công cụ.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Định dạng tuần tự hóa nhị phân. Định dạng truyền tải mặc định
của Netron; bảo toàn được Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook có thể cắm ghép theo từng lời gọi. Ba giai đoạn:
trước request / sau response / lỗi.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Một đơn vị cấu thành. Lớp được gắn `@Module({...})`.
Khai báo providers + imports + exports.

**Module-worker mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó mỗi
`IProcessEntry` là một fork riêng biệt chỉ import tệp
module của tiến trình đó. So sánh với **classic mode**.

## N {#n}

**Nexus** — DI container tùy biến mà Titan sử dụng. Dựa trên
class-token; hỗ trợ contextual injection.

**Netron** — Tầng RPC của Titan. Cùng một `@Service` hoạt động qua bốn
giao thức truyền tải. → [Netron](../titan/netron)

**Node** — Hoặc là một tiến trình Node.js HOẶC một node trong fleet (máy chủ).
Được phân biệt dựa theo ngữ cảnh.

**`NodeInfo`** — Metadata của từng node trong Discovery: ID, địa chỉ,
các service, dấu thời gian.

## O {#o}

**`OmnitronDaemon`** — Service RPC chính của daemon.
Gồm 26 phương thức: start/stop/restart/scale/inspect/v.v.

**Operator** — Con người / agent điều khiển nền tảng qua CLI /
console / MCP. Ngoài ra: vai trò RBAC ở mức giữa
(`viewer < operator < admin`).

**Orchestrator** — Phân hệ bên trong daemon xử lý việc
khởi chạy từng ứng dụng (bộ nạp bootstrap, trình biên dịch ts-compiler, bộ theo dõi tệp file-watcher,
bộ phân giải phụ thuộc dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Cân bằng tải Power-of-two-choices. Chọn ngẫu nhiên 2 worker;
điều phối tới worker ít tải hơn. Đạt mức cân bằng gần như tối ưu.

**PaaS** — Platform-as-a-Service (Nền tảng dưới dạng dịch vụ). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Các lifecycle decorator
trên phương thức.

**`@Process()`** — Đánh dấu một lớp là worker process của `titan-pm`.

**`@Public()`** — Công khai một phương thức trên Netron (core);
đánh dấu bỏ qua xác thực (titan-auth); đánh dấu worker IPC (titan-pm).
Ba decorator có tác dụng khác nhau — phân biệt qua đường dẫn import.

**Pillar** — Tầng cấp cao nhất của stack: Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Provider gốc cho các component của Prism;
thiết lập theme MUI, snackbar, v.v.

## Q {#q}

**Query cache** — Bộ nhớ đệm nhận biết React của netron-react được xây dựng trên
QueryCache. Vận hành `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Kiểm soát truy cập dựa trên vai trò). Ba vai trò tích hợp sẵn:
viewer, operator, admin.

**Reconciler** — Vòng lặp của phân hệ hạ tầng: đối chiếu các
service được khai báo với các container thực tế; tạo mới / tạo lại / khởi động lại /
xóa bỏ.

**RLS** — Row-Level Security (Bảo mật cấp hàng). Tính năng của Postgres; plugin
Kysera của `titan-database` thực thi cô lập tenant ở tầng SQL.

**Route** — Trong RPC: không có khái niệm này (service sở hữu các phương thức, không phải URL).
Trong webapp: đường dẫn của react-router-dom.

## S {#s}

**Sandbox** — Phạm vi DI cô lập theo từng ngữ cảnh. Được dùng cho
xử lý request đa tenant.

**Schema-aware form** — Mô hình `<SchemaProvider>` + `<Field>`
của Prism. Schema quyết định kiểu input, tính bắt buộc và các ràng buộc.

**Service** — Lớp được gắn `@Service('name@version')`. Công khai
các phương thức `@Public()` qua Netron.

**Service descriptor** — Metadata lúc chạy về một service:
tên, phiên bản, các phương thức, các schema. Được trả về bởi
`getServiceDescriptor`.

**Session** — Phiên xác thực người dùng. ID được lưu trong Redis tại khóa
`omni:session:{sid}`; thu hồi tức thì bằng cách xóa khóa.

**Stack** — Môi trường được đặt tên trong một dự án (dev / staging /
prod). Mỗi stack có thể có cấu hình ghi đè hạ tầng riêng.

**Stale-while-revalidate** — Chiến lược cache: trả về dữ liệu cũ (stale) và làm mới
ở chế độ nền. Các tùy chọn có tên này của `titan-cache` đã được khai báo nhưng chưa
được triển khai sử dụng trong bản hiện tại.

## T {#t}

**TTL** — Time-to-live (Thời gian tồn tại). Dùng cho các mục cache, bản ghi
phiên, heartbeat của discovery.

**`titan-X`** — Gói workspace chính thức có thể cài đặt riêng lẻ (ví dụ:
`titan-auth`, `titan-cache`).

**Topology** — Khai báo `expose` / `access` theo từng tiến trình
nhằm kiểm soát service mesh liên tiến trình.

**Transport** — Định dạng/kênh truyền tải. Netron hỗ trợ bốn loại: HTTP, WS, TCP,
Unix.

**Tutorial** — Bài hướng dẫn từng bước gồm 6 phần.
→ [Hướng dẫn](../tutorial)

## U {#u}

**Unix socket** — Cơ chế IPC cục bộ. Mặt phẳng quản lý mặc định của
Omnitron daemon (`~/.omnitron/daemon.sock`).

**Uptime bar** — Thanh trực quan hóa 90 ngày với màu xanh/vàng/đỏ cho từng node
trong webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator chạy một zod schema trước
phần thân phương thức. Dữ liệu đầu vào không hợp lệ sẽ ném ra `Errors.validation`.

**Viewer** — Vai trò RBAC thấp nhất. Chỉ đọc: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Được `titan-telemetry-relay` sử dụng để
đệm dữ liệu bền vững.

**Worker pool** — Nhóm tiến trình đa thực thể với cân bằng tải P2C;
được quản lý bởi `titan-pm`.

## Z {#z}

**Zod** — Thư viện schema. Được sử dụng xuyên suốt cho kiểm tra hợp lệ (validation),
cấu hình và các kiểu dữ liệu hợp đồng (contract). Được re-export từ
`@omnitron-dev/titan/validation`.

**Zero codegen** — Đặc tính nổi bật của stack: không có
mã nguồn được sinh ra giữa server và client; trình biên dịch TypeScript
là nguồn chân lý duy nhất.

## Xem thêm {#see-also}

- [Tham chiếu các gói](./packages.md) — toàn bộ các gói npm
- [Kiến trúc](../foundations/architecture.md) — thành phần nào nằm ở đâu
- [So sánh](../comparison.md) — các thuật ngữ trong bối cảnh so sánh với các giải pháp thay thế
