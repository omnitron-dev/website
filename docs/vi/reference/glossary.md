---
sidebar_position: 2
id: "vi/reference/glossary"
slug: "/vi/docs/reference/glossary"
title: "Bảng thuật ngữ"
description: "Mọi thuật ngữ được sử dụng trên toàn bộ stack, kèm tham chiếu chéo."
locale: "vi"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Bảng thuật ngữ {#glossary}

Các thuật ngữ được sử dụng trên toàn bộ stack. Được tham chiếu chéo; nhấp vào liên kết để
xem trang chi tiết.

## A {#a}

**Application** — Đối tượng Titan gốc được tạo bởi
`Application.create(module, options)`. Sở hữu DI container,
các transport của Netron và các lifecycle hook.
→ [Application](../titan/application)

**`@Auth(opts)`** — Method decorator từ `@omnitron-dev/titan/decorators`
dùng để kiểm soát quyền gọi Netron RPC theo vai trò/quyền hạn/chính sách.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` cung cấp riêng
các decorator `@RequireAuth` / `@RequireRole`.)
→ [Xác thực Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Trình quản lý trạng thái xác thực phía trình duyệt
(từ `@omnitron-dev/netron-browser`): lưu trữ token,
tự động làm mới, đồng bộ giữa các tab.
→ [Xác thực netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Bộ tự động co giãn worker-pool tích hợp sẵn của `titan-pm`.
Điều chỉnh `instances` dựa trên CPU / độ sâu hàng đợi / bộ nhớ.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Độ trễ theo cấp số nhân giữa các lần thử lại.
`computeBackoff()` là hàm nguyên thủy dùng chung.

**`BackendPool`** — Trình quản lý connection-pool nền tảng được
`MultiBackendClient` (`createMultiBackendClient`) sử dụng cho việc khởi tạo
backend lười (lazy), theo dõi trạng thái health/draining và vòng đời (`MultiBackendClient`
định tuyến các lệnh gọi tới các server Netron theo mẫu tên dịch vụ thông qua `ServiceRouter`).
→ [Đa backend](../frontend/netron/multi-backend.md)

**Block** — Thành phần tổng hợp cấp cao của Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, v.v.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Các block của Prism](../frontend/prism/blocks.md)

**Bootstrap** — Điểm vào theo từng ứng dụng xuất ra
`defineSystem({...})`. Orchestrator import tệp này để nắm bắt
cấu trúc liên kết tiến trình (process topology) của ứng dụng.
→ [Cấu hình](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` cho `useQuery`.
Các đối số được so sánh bằng deep-equal.

**`@Cacheable`** — Ghi nhớ (memoise) giá trị trả về của một phương thức trong `titan-cache`.

**`cuid`** — Trình tạo ID an toàn cho URL và chống xung đột.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ngắt mạch sau N lần thất bại liên tiếp;
fail-fast trong suốt khoảng thời gian chờ phục hồi (cooldown). Chuyển sang trạng thái half-open với một lần thăm dò.
→ [Browser client / Giao diện HTTP mượt mà](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Chế độ khởi chạy ứng dụng cũ (`mode: 'classic'`, `entry.script`)
fork một script độc lập duy nhất mà không có `bootstrap` / `defineSystem()`.
So sánh với **chế độ bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), vốn
tải `defineSystem()` và giám sát các worker theo tiến trình cũng như theo pool.

**Cluster** — Tập hợp các Omnitron daemon có bầu chọn leader +
sao chép trạng thái. Khác với **fleet** (không có bầu chọn).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT claim liên kết một access token ngắn hạn với
một refresh token id dài hạn thông qua HMAC. Vô hiệu hóa access
token ngay lập tức khi chuỗi refresh quay vòng (rotate).

**Codegen** — Bước biên dịch chuyển đổi giữa server và client (ví dụ:
OpenAPI → TS, protobuf → TS). Stack này sử dụng **không** (zero) codegen.

**Container** — Bộ đăng ký DI; phân giải và lưu cache các provider.
Được xây dựng trên nền tảng nguyên thủy Nexus.

**Container identity check** — Cơ chế bảo vệ khi khởi động nhằm đảm bảo
lớp `Container` được các module của ứng dụng import về mặt vật lý chính là
cùng một lớp với lớp của daemon. Các phiên bản khác nhau sẽ gây ra
lỗi tường minh thay vì lỗi bí ẩn khó tìm.

**Contextual injection** — Cùng một DI token, nhưng các provider khác nhau
được chọn theo ngữ cảnh yêu cầu (đa tenant, đa môi trường).

**Contract** — Interface dịch vụ TypeScript. Giao ước
giữa server và client.

## D {#d}

**Daemon** — Tiến trình giám sát Omnitron chạy dài hạn.
Luôn bật; mọi thứ khác (CLI, webapp) chỉ là tạm thời.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Cú pháp metadata của TypeScript. `@Service`,
`@Public`, `@Inject`, v.v. Điều khiển ngữ pháp DI + Netron.
→ [Danh mục Decorators](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Hàm trong `omnitron.config.ts`
dùng để khai báo hệ sinh thái (ứng dụng, stack, hạ tầng,
giám sát).

**`defineSystem(definition)`** — Hàm trong `bootstrap.ts` của từng ứng dụng
dùng để khai báo cấu trúc liên kết tiến trình (`IProcessEntry[]`).

**DI** — Dependency injection. Container phân giải các phụ thuộc
được khai báo qua constructor hoặc `@Inject(token)`.

**Discovery** — Cơ chế nguyên thủy khám phá dịch vụ (`titan-discovery`).
Registry dựa trên Redis có heartbeat; nhận biết đa pod.

**DLQ** — Dead-letter queue (Hàng đợi thư chết). Các thông báo thất bại sẽ rơi vào đây để
kiểm tra thủ công.

**DTO** — Data Transfer Object. Một cấu trúc định kiểu (typed shape) được trả về bởi một
phương thức RPC.

## E {#e}

**Ecosystem** — Cấu hình dự án cấp cao nhất (`omnitron.config.ts`).
Liệt kê các ứng dụng, stack, giám sát, hạ tầng.

**Edge** — Các runtime được thiết kế cho các yêu cầu ngắn hạn gần người dùng
(Cloudflare Workers, Deno Deploy). Không được hỗ trợ bởi Omnitron
daemon (chỉ hỗ trợ Node).

**Event-bus** — Phân phối sự kiện liên dịch vụ. `titan-events`
cung cấp một bus trong tiến trình; `titan-notifications` bổ sung khả năng gửi
bền vững liên tiến trình.

## F {#f}

**Fan-out architecture** — Mô hình triển khai production: một ứng dụng định danh
+ N ứng dụng chuyên biệt dùng chung JWT + registry phiên trên Redis.

**`<Field>`** — Namespace trường biểu mẫu gắn kết với RHF của Prism (`Field.Text`,
`Field.Select`, …), kết hợp với `zodResolver` và tùy chọn `<SchemaProvider>`
cho trình tạo kiểm định bản địa hóa.

**Fleet** — Danh sách các daemon từ xa được định danh bằng bí danh (alias).
Tách biệt với **cluster** (vốn bổ sung bầu chọn leader).

**`forFeature(...)`** — Factory của module dùng để thêm cấu hình bổ sung
theo từng tính năng (repo, indicator, named client) sau
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory cấp cao nhất của module. Cấu hình đồng bộ so với bất đồng bộ.

**`forWorker(...)`** — Factory dành riêng cho `titan-notifications` cho
worker pod (so với producer pod).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua đi kèm với Omnitron.
Được cấp phát theo từng stack; hỗ trợ chế độ bảo trì bằng Lua.

**Glossary** — Trang này.

## H {#h}

**Health probe** — Kiểm tra Live/Ready trả về trạng thái của
dịch vụ. Được vận hành bởi các indicator của `titan-health`.

**Hook** — Callback vòng đời (`beforeStart`, `afterStart`,
`onHealthCheck`, v.v.) được khai báo trên `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Bộ cấp phát khai báo (declarative provisioner) của Omnitron
cho Postgres / Redis / S3 / các container tùy chỉnh.
→ [Hạ tầng](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI decorator đánh dấu một tham số hoặc
thuộc tính để phân giải theo token.

**`@Injectable()`** — Class decorator đánh dấu một lớp có thể được
khởi tạo bởi DI.

**`IProcessEntry`** — Đặc tả theo từng tiến trình trong `defineSystem`.
Trở thành chính xác một fork (hoặc N nếu `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Các khóa công khai dùng để xác thực RS256
JWT; được xoay vòng theo URL.

**JWT** — JSON Web Token. Chứng chỉ xác thực mặc định.

## K {#k}

**Kb** — Framework cơ sở tri thức (knowledge-base) vận hành `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + các plugin đi kèm trong `titan-database` —
RLS, xóa mềm (soft-delete), dấu thời gian (timestamps), kiểm toán (audit).

## L {#l}

**L1 / L2 cache** — Bộ nhớ đệm hai tầng: L1 trong tiến trình (LRU/LFU),
L2 trong Redis (bền vững).

**Leader election** — Điều phối dựa trên lease của PostgreSQL cho chế độ cluster
(`discovery: 'postgres'`, `leaseTtlMs` mặc định 15 giây, `heartbeatInterval`
mặc định 2 giây).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` trên các provider; `onStart`/`onStop` trên các lớp `@Module` và các hook của `Application`).

**Logger** — Trình ghi nhật ký có cấu trúc dựa trên pino; module tích hợp sẵn.

**Lua maintenance flag** — Cờ bật/tắt ở cấp Gateway trong Redis; gạt cờ
để trả về mã 503 kèm trang bảo trì mà không cần khởi động lại.

**Lumen** — Hệ thống biên dịch và xuất bản tài liệu (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Tổng quan Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Chuẩn để các AI agent
khám phá và gọi công cụ. Máy chủ MCP của Omnitron cung cấp 62 công cụ định kiểu
(51 công cụ daemon + 11 công cụ KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Định dạng tuần tự hóa nhị phân. Định dạng truyền tải mặc định của Netron;
bảo toàn Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook có thể cắm ghép theo từng lệnh gọi. Ba giai đoạn:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Một đơn vị cấu thành. Lớp có `@Module({...})`.
Khai báo providers + imports + exports.

**Module-worker mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó mỗi
`IProcessEntry` là một fork riêng biệt chỉ import
tệp module của tiến trình đó. So sánh với **classic mode**.

## N {#n}

**Nexus** — DI container tùy chỉnh mà Titan sử dụng. Dựa trên
class-token; hỗ trợ contextual injection.

**Netron** — Tầng RPC của Titan. Cùng một `@Service` trên bốn
giao thức truyền tải. → [Netron](../titan/netron)

**Node** — Có thể là một tiến trình Node.js HOẶC một node trong fleet (máy chủ).
Được phân biệt theo ngữ cảnh.

**`NodeInfo`** — Metadata theo từng node của Discovery: ID, địa chỉ,
các dịch vụ, dấu thời gian.

## O {#o}

**`OmnitronDaemon`** — Dịch vụ RPC chính của daemon.
32 phương thức: start/stop/restart/scale/inspect/watch/v.v.
→ [Tham chiếu dịch vụ](../omnitron/services-reference.md)

**Operator** — Con người / agent vận hành nền tảng thông qua CLI /
console / MCP. Cũng là: vai trò RBAC ở mức giữa
(`viewer < operator < admin`).

**Orchestrator** — Hệ thống con bên trong daemon xử lý
việc khởi chạy từng ứng dụng (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Cân bằng tải Power-of-two-choices. Chọn ngẫu nhiên 2
worker; điều phối tới worker ít tải hơn. Đạt độ cân bằng gần tối ưu.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Các decorator vòng đời
trên phương thức.

**`@Process()`** — Đánh dấu một lớp là tiến trình worker của `titan-pm`.

**`@Public()`** — Công khai một phương thức trên Netron (core);
đánh dấu bỏ qua xác thực (titan-auth); đánh dấu worker IPC (titan-pm).
Ba decorator, tác dụng khác nhau — được phân biệt qua đường dẫn import.

**Pillar** — Tầng cao nhất của stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider gốc cho các thành phần Prism;
thiết lập giao diện MUI, snackbar, v.v.

## Q {#q}

**Query cache** — Bộ nhớ đệm nhận biết React của netron-react được xây dựng trên
QueryCache. Vận hành `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Kiểm soát truy cập dựa trên vai trò). Ba vai trò tích hợp sẵn:
viewer, operator, admin.

**Reconciler** — Vòng lặp của hệ thống con hạ tầng: so sánh các dịch vụ đã khai báo
với các container thực tế; tạo mới / tạo lại / khởi động lại /
gỡ bỏ.

**RLS** — Row-Level Security. Tính năng của Postgres; plugin Kysera của `titan-database`
thực thi cô lập tenant ở tầng SQL.

**Route** — Trong RPC: không có (các dịch vụ sở hữu các phương thức, không phải URL).
Trong webapp: đường dẫn react-router-dom.

## S {#s}

**Sandbox** — Phạm vi DI cô lập theo từng ngữ cảnh. Được sử dụng để
xử lý yêu cầu đa tenant.

**Schema-aware form** — Mẫu `<SchemaProvider>` + `<Field>` của Prism.
Schema điều khiển kiểu input, trường bắt buộc và các ràng buộc.

**Service** — Lớp có `@Service('name@version')`. Công khai
các phương thức `@Public()` qua Netron.

**Service descriptor** — Metadata thời gian chạy về một dịch vụ:
tên, phiên bản, các phương thức, schema. Được trả về bởi
`getServiceDescriptor`.

**Session** — Phiên xác thực người dùng. Trong các ứng dụng Titan sử dụng `@omnitron-dev/titan-auth/preset/shared-session`,
các session ID được lưu trong Redis dưới khóa `omni:session:{sid}` với khả năng
thu hồi tức thì bằng cách xóa; các phiên người dùng của Omnitron Console/daemon được lưu trong
PostgreSQL (`omnitron_sessions`).

**Stack** — Môi trường được đặt tên trong một dự án (dev / staging /
prod). Mỗi stack có thể có các ghi đè hạ tầng riêng.

**Stale-while-revalidate** — Chiến lược cache: phục vụ dữ liệu cũ và làm mới
ở chế độ nền. Các tùy chọn mang tên này của `titan-cache` đã được khai báo nhưng chưa được
triển khai hiện tại sử dụng.

## T {#t}

**TTL** — Time-to-live. Được dùng cho các mục cache, bản ghi phiên,
nhịp tim discovery.

**`titan-X`** — Gói workspace chính thức có thể cài đặt riêng (ví dụ:
`titan-auth`, `titan-cache`).

**Topology** — Khai báo theo từng tiến trình về `expose` /
`access` điều khiển service mesh liên tiến trình.

**Transport** — Định dạng truyền tải. Netron giao tiếp qua bốn giao thức: HTTP, WS, TCP,
Unix.

**Tutorial** — Hướng dẫn từng bước gồm 6 phần.
→ [Hướng dẫn](../tutorial)

## U {#u}

**Unix socket** — Cơ chế IPC cục bộ. Mặt phẳng quản lý mặc định
của daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Thanh trực quan hóa trạng thái xanh/vàng/đỏ
trong 90 ngày cho từng node trên ứng dụng web.

## V {#v}

**`@Validate({ input: schema })`** — Decorator chạy một schema zod trước
phần thân phương thức. Đầu vào không hợp lệ sẽ ném ra `Errors.validation`.

**Viewer** — Vai trò RBAC thấp nhất. Chỉ có quyền đọc:
liệt kê / kiểm tra / trạng thái / metrics / tình trạng hoạt động / nhật ký.

## W {#w}

**WAL** — Write-Ahead Log. Được `titan-telemetry-relay` sử dụng
để đệm dữ liệu bền vững.

**Worker pool** — Nhóm tiến trình đa thực thể với cân bằng tải
P2C; được quản lý bởi `titan-pm`.

## Z {#z}

**Zod** — Thư viện schema. Được sử dụng xuyên suốt cho việc xác thực,
cấu hình và các kiểu contract. Được re-export từ
`@omnitron-dev/titan/validation`.

**Zero codegen** — Đặc tính nổi bật của stack: không có mã nguồn
được sinh tự động giữa máy chủ và máy khách; trình biên dịch TypeScript
là nguồn chân lý duy nhất.

## Xem thêm {#see-also}

- [Tham chiếu các package](./packages.md) — mọi package npm
- [Kiến trúc](../foundations/architecture.md) — thành phần nào phù hợp ở đâu
- [So sánh](../comparison.md) — các thuật ngữ đặt trong bối cảnh với các giải pháp thay thế
