---
sidebar_position: 2
id: "vi/reference/glossary"
slug: "/vi/docs/reference/glossary"
title: "Bảng thuật ngữ"
description: "Mọi thuật ngữ được sử dụng xuyên suốt hệ thống, kèm liên kết tham chiếu chéo."
locale: "vi"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Bảng thuật ngữ {#glossary}

Các thuật ngữ được sử dụng xuyên suốt hệ thống. Có tham chiếu chéo; nhấp vào liên kết để xem trang chi tiết hơn.

## A {#a}

**Application** — Đối tượng Titan gốc được tạo bởi
`Application.create(module, options)`. Sở hữu DI container,
các transport của Netron và các lifecycle hook.
→ [Application](../titan/application)

**`@Auth(opts)`** — Method decorator từ `@omnitron-dev/titan/decorators`
dùng để kiểm soát quyền truy cập lời gọi Netron RPC theo vai trò/quyền/chính sách.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` cung cấp riêng
các decorator `@RequireAuth` / `@RequireRole`.)
→ [Xác thực Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Trình quản lý trạng thái xác thực phía trình duyệt
(từ `@omnitron-dev/netron-browser`): lưu trữ token,
tự động làm mới, đồng bộ giữa các tab.
→ [Xác thực netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Bộ tự động co giãn worker pool tích hợp sẵn của `titan-pm`.
Điều chỉnh `instances` dựa trên CPU / độ sâu hàng đợi / bộ nhớ.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Khoảng trễ tăng theo hàm mũ giữa các lần thử lại.
`computeBackoff()` là hàm nguyên thủy dùng chung.

**`BackendPool`** — RPC client đa backend; định tuyến các lời gọi đến
những máy chủ Netron khác nhau theo mẫu tên service.
→ [Đa backend](../frontend/netron/multi-backend.md)

**Block** — Thành phần tổng hợp cấp cao của Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Các block của Prism](../frontend/prism/blocks.md)

**Bootstrap** — Điểm vào theo từng ứng dụng dùng để export
`defineSystem({...})`. Orchestrator import tệp này để nắm được
cấu trúc liên kết tiến trình của ứng dụng.
→ [Cấu hình](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` cho `useQuery`.
Các đối số được so sánh bằng nhau sâu (deep-equal).

**`@Cacheable`** — Ghi nhớ (memoise) giá trị trả về của một phương thức trong `titan-cache`.

**`cuid`** — Trình tạo ID an toàn cho URL và chống xung đột.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ngắt mạch sau N lần lỗi liên tiếp;
trả lỗi nhanh (fail-fast) trong khoảng thời gian chờ hồi phục. Chuyển sang nửa mở (half-open) với một lượt thăm dò.
→ [Browser client / Giao diện HTTP dạng Fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó một fork chạy
toàn bộ bootstrap từ đầu đến cuối. Đối chiếu với **module-worker mode**.

**Cluster** — Tập hợp các Omnitron daemon có bầu chọn leader +
sao chép trạng thái. Khác với **fleet** (không có bầu chọn).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim trong JWT gắn kết access token ngắn hạn với
id của refresh token dài hạn thông qua HMAC. Vô hiệu hóa access
token ngay lập tức khi chuỗi refresh được xoay vòng.

**Codegen** — Bước biên dịch mã giữa server và client (ví dụ:
OpenAPI → TS, protobuf → TS). Hệ thống này **không dùng** codegen.

**Container** — Bộ đăng ký DI; phân giải và lưu cache các provider.
Được xây dựng trên nền tảng nguyên thủy Nexus.

**Container identity check** — Cơ chế kiểm tra khi khởi động nhằm đảm bảo
lớp `Container` được các module của ứng dụng import về mặt vật lý
là cùng một lớp với lớp của daemon. Các phiên bản khác nhau sẽ gây ra
lỗi rõ ràng thay vì lỗi khó hiểu.

**Contextual injection** — Cùng một DI token, nhưng các provider khác nhau
được chọn theo từng ngữ cảnh yêu cầu (đa tenant, đa môi trường).

**Contract** — Interface service bằng TypeScript. Giao ước
giữa server và client.

## D {#d}

**Daemon** — Tiến trình giám sát Omnitron chạy dài hạn.
Luôn hoạt động; mọi thành phần khác (CLI, webapp) chỉ mang tính tạm thời.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Cú pháp metadata của TypeScript. `@Service`,
`@Public`, `@Inject`, v.v. Định hình ngữ pháp cho DI + Netron.
→ [Danh mục Decorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Hàm trong `omnitron.config.ts`
dùng để khai báo hệ sinh thái (các ứng dụng, stack, hạ tầng,
giám sát).

**`defineSystem(definition)`** — Hàm trong `bootstrap.ts` của từng ứng dụng
dùng để khai báo cấu trúc liên kết tiến trình (`IProcessEntry[]`).

**DI** — Dependency injection (tiêm phụ thuộc). Container phân giải các phụ thuộc
được khai báo qua constructor hoặc `@Inject(token)`.

**Discovery** — Thành phần nguyên thủy khám phá dịch vụ (`titan-discovery`).
Bộ đăng ký dựa trên Redis kèm heartbeat; nhận biết đa pod.

**DLQ** — Hàng đợi thư chết (Dead-letter queue). Các thông báo gửi thất bại sẽ được đưa vào đây để
kiểm tra thủ công.

**DTO** — Data Transfer Object (Đối tượng truyền dữ liệu). Cấu trúc định kiểu được trả về bởi một
phương thức RPC.

## E {#e}

**Ecosystem** — Cấu hình dự án cấp cao nhất (`omnitron.config.ts`).
Liệt kê các ứng dụng, stack, giám sát, hạ tầng.

**Edge** — Các runtime được thiết kế cho những yêu cầu ngắn hạn gần người dùng
(Cloudflare Workers, Deno Deploy). Không được Omnitron
daemon hỗ trợ (chỉ hỗ trợ Node).

**Event-bus** — Cơ chế phân phối sự kiện liên dịch vụ. `titan-events`
cung cấp bus nội tiến trình; `titan-notifications` bổ sung khả năng
gửi bền vững liên tiến trình.

## F {#f}

**Fan-out architecture** — Mô hình triển khai production: một ứng dụng định danh
+ N ứng dụng chuyên biệt dùng chung JWT + bộ đăng ký phiên trên Redis.

**`<Field>`** — Namespace trường biểu mẫu gắn kết với RHF của Prism (`Field.Text`,
`Field.Select`, …), kết hợp với `zodResolver` và các trình dựng kiểm tra hợp lệ bản địa hóa `<SchemaProvider>`
tùy chọn.

**Fleet** — Danh sách các daemon từ xa được định danh bằng bí danh (alias).
Tách biệt với **cluster** (có thêm cơ chế bầu chọn leader).

**`forFeature(...)`** — Module factory bổ sung cấu hình theo từng
tính năng (repo, indicator, client định danh) sau
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Module factory cấp cao nhất. Cấu hình đồng bộ so với bất đồng bộ.

**`forWorker(...)`** — Factory dành riêng cho `titan-notifications` cho
worker pod (đối lập với producer pod).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua được đóng gói kèm Omnitron.
Được cấp phát theo từng stack; hỗ trợ chế độ bảo trì bằng Lua.

**Glossary** — Trang này.

## H {#h}

**Health probe** — Kiểm tra Live/Ready trả về trạng thái của
dịch vụ. Vận hành bởi các indicator của `titan-health`.

**Hook** — Callback vòng đời (`beforeStart`, `afterStart`,
`onHealthCheck`, v.v.) được khai báo trên `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Trình cấp phát khai báo của Omnitron
cho Postgres / Redis / S3 / các container tùy chỉnh.
→ [Hạ tầng](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI decorator đánh dấu một tham số hoặc
thuộc tính để phân giải theo token.

**`@Injectable()`** — Class decorator đánh dấu một lớp có thể được
khởi tạo thông qua DI.

**`IProcessEntry`** — Đặc tả theo từng tiến trình trong `defineSystem`.
Trở thành chính xác một fork (hoặc N nếu `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Các khóa công khai dùng để xác minh JWT
thuật toán RS256; được xoay vòng theo URL.

**JWT** — JSON Web Token. Thông tin xác thực mặc định.

## K {#k}

**Kb** — Framework cơ sở tri thức vận hành `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + các plugin đi kèm trong `titan-database` —
RLS, xóa mềm (soft-delete), dấu thời gian, kiểm toán (audit).

## L {#l}

**L1 / L2 cache** — Bộ nhớ đệm hai tầng: L1 nội tiến trình (LRU/LFU),
L2 trên Redis (bền vững).

**Leader election** — Cơ chế điều phối dựa trên lease của PostgreSQL cho chế độ cluster
(`discovery: 'postgres'`, `leaseTtlMs` mặc định 15 s, `heartbeatInterval`
mặc định 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` trên các provider; `onStart`/`onStop` trên các lớp `@Module` và các hook của `Application`).

**Logger** — Trình ghi log có cấu trúc dựa trên pino; module tích hợp sẵn.

**Lua maintenance flag** — Cờ bật/tắt cấp Gateway trong Redis; bật
để trả về mã 503 kèm trang bảo trì mà không cần khởi động lại.

**Lumen** — Hệ thống biên dịch và xuất bản tài liệu (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Tổng quan Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Chuẩn để các AI agent
khám phá và gọi công cụ. Máy chủ MCP của Omnitron cung cấp 62 công cụ định kiểu
(51 công cụ daemon + 11 công cụ KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Định dạng tuần tự hóa nhị phân. Định dạng truyền tải mặc định của
Netron; bảo toàn Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook có thể cắm ghép theo từng lời gọi. Ba giai đoạn:
trước yêu cầu / sau phản hồi / khi có lỗi.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Một đơn vị cấu thành. Lớp có `@Module({...})`.
Khai báo các provider + import + export.

**Module-worker mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó mỗi
`IProcessEntry` là một fork riêng biệt chỉ import tệp module của
tiến trình đó. Đối chiếu với **classic mode**.

## N {#n}

**Nexus** — DI container tùy chỉnh mà Titan sử dụng. Dựa trên
class-token; hỗ trợ contextual injection.

**Netron** — Lớp RPC của Titan. Cùng một `@Service` hoạt động qua bốn loại
transport. → [Netron](../titan/netron)

**Node** — Có thể là một tiến trình Node.js HOẶC một nút trong fleet (máy chủ).
Được phân biệt theo ngữ cảnh.

**`NodeInfo`** — Metadata theo từng node của Discovery: ID, địa chỉ,
các service, dấu thời gian.

## O {#o}

**`OmnitronDaemon`** — Dịch vụ RPC chính của daemon.
32 phương thức: start/stop/restart/scale/inspect/watch/v.v.
→ [Tham chiếu dịch vụ](../omnitron/services-reference.md)

**Operator** — Người dùng / agent điều khiển nền tảng qua CLI /
console / MCP. Ngoài ra: vai trò RBAC ở mức trung bình
(`viewer < operator < admin`).

**Orchestrator** — Hệ thống con bên trong daemon đảm nhiệm việc
khởi chạy từng ứng dụng (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Cân bằng tải Power-of-two-choices. Chọn ngẫu nhiên 2
worker; điều phối đến worker ít tải hơn. Đạt mức cân bằng gần như tối ưu.

**PaaS** — Platform-as-a-Service (Nền tảng như một dịch vụ). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Các decorator vòng đời
gắn trên phương thức.

**`@Process()`** — Đánh dấu một lớp là tiến trình worker của
`titan-pm`.

**`@Public()`** — Công khai một phương thức trên Netron (core);
đánh dấu bỏ qua xác thực (titan-auth); đánh dấu IPC của worker (titan-pm).
Ba decorator với tác dụng khác nhau — được phân biệt qua đường dẫn import.

**Pillar** — Tầng cấp cao nhất của hệ thống: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider gốc cho các thành phần Prism;
thiết lập MUI theme, snackbar, v.v.

## Q {#q}

**Query cache** — Bộ nhớ đệm nhận biết React của netron-react được xây dựng trên
QueryCache. Vận hành `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kiểm soát truy cập dựa trên vai trò (Role-Based Access Control). Ba vai trò tích hợp sẵn:
viewer, operator, admin.

**Reconciler** — Vòng lặp của hệ thống con hạ tầng: đối chiếu các dịch vụ
đã khai báo với các container thực tế; tạo / tạo lại / khởi động lại /
gỡ bỏ.

**RLS** — Bảo mật cấp hàng (Row-Level Security). Tính năng của Postgres; plugin Kysera
của `titan-database` thực thi cô lập tenant tại tầng SQL.

**Route** — Trong RPC: không có khái niệm này (service sở hữu các phương thức, không phải URL).
Trong webapp: đường dẫn của react-router-dom.

## S {#s}

**Sandbox** — Phạm vi DI cô lập theo từng ngữ cảnh. Dùng để
xử lý yêu cầu đa tenant.

**Schema-aware form** — Mẫu `<SchemaProvider>` + `<Field>`
của Prism. Schema quyết định kiểu nhập liệu, tính bắt buộc và các ràng buộc.

**Service** — Lớp có `@Service('name@version')`. Công khai
các phương thức `@Public()` qua Netron.

**Service descriptor** — Metadata lúc chạy (runtime) về một service:
tên, phiên bản, các phương thức, các schema. Được trả về bởi
`getServiceDescriptor`.

**Session** — Phiên xác thực của người dùng. ID được lưu trong Redis dưới khóa
`omni:session:{sid}`; thu hồi tức thì bằng cách xóa khóa.

**Stack** — Môi trường được đặt tên trong một dự án (dev / staging /
prod). Mỗi stack có thể có các ghi đè cấu hình hạ tầng riêng.

**Stale-while-revalidate** — Chiến lược cache: phục vụ dữ liệu cũ và làm mới
ở chế độ nền. Các tùy chọn cùng tên của `titan-cache` đã được khai báo nhưng chưa được
sử dụng trong bản triển khai hiện tại.

## T {#t}

**TTL** — Thời gian tồn tại (Time-to-live). Dùng cho các mục cache, bản ghi
phiên, heartbeat của discovery.

**`titan-X`** — Gói workspace chính thức có thể cài đặt riêng lẻ (ví dụ:
`titan-auth`, `titan-cache`).

**Topology** — Khai báo theo từng tiến trình gồm `expose` /
`access` để kiểm soát service mesh liên tiến trình.

**Transport** — Định dạng truyền tải. Netron hỗ trợ bốn loại: HTTP, WS, TCP,
Unix.

**Tutorial** — Hướng dẫn từng bước gồm 6 phần.
→ [Hướng dẫn](../tutorial)

## U {#u}

**Unix socket** — Cơ chế IPC cục bộ. Kênh quản lý mặc định của
Omnitron daemon (`~/.omnitron/daemon.sock`).

**Uptime bar** — Thanh hiển thị trực quan trạng thái hoạt động 90 ngày với màu xanh/vàng/đỏ cho từng node
trong webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator chạy một zod schema trước
thân phương thức. Dữ liệu đầu vào không hợp lệ sẽ ném ra lỗi `Errors.validation`.

**Viewer** — Vai trò RBAC thấp nhất. Chỉ đọc: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Nhật ký ghi trước (Write-Ahead Log). Được `titan-telemetry-relay` sử dụng để
tạo bộ đệm bền vững.

**Worker pool** — Nhóm tiến trình đa thực thể với cân bằng tải P2C;
được quản lý bởi `titan-pm`.

## Z {#z}

**Zod** — Thư viện schema. Được sử dụng xuyên suốt cho việc xác thực,
cấu hình và các kiểu contract. Được tái xuất (re-export) từ
`@omnitron-dev/titan/validation`.

**Zero codegen** — Đặc trưng nổi bật của ngăn xếp công nghệ này: không có
mã sinh tự động giữa server và client; trình biên dịch TypeScript
là nguồn chân lý duy nhất.

## Xem thêm {#see-also}

- [Tham chiếu các gói](./packages.md) — mọi gói npm
- [Kiến trúc](../foundations/architecture.md) — thành phần nào nằm ở đâu
- [So sánh](../comparison.md) — các thuật ngữ trong bối cảnh các giải pháp thay thế
