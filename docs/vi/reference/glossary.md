---
sidebar_position: 2
id: "vi/reference/glossary"
slug: "/vi/docs/reference/glossary"
title: "Bảng thuật ngữ"
description: "Mọi thuật ngữ được sử dụng xuyên suốt toàn bộ stack, kèm tham chiếu chéo."
locale: "vi"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Bảng thuật ngữ {#glossary}

Các thuật ngữ được sử dụng xuyên suốt toàn bộ stack. Được liên kết chéo với nhau; hãy nhấp vào liên kết để đi tới trang chi tiết hơn.

## A {#a}

**Application** — Đối tượng Titan gốc được tạo bởi
`Application.create(module, options)`. Quản lý DI container,
các transport của Netron và các lifecycle hook.
→ [Application](../titan/application)

**`@Auth(opts)`** — Method decorator từ `@omnitron-dev/titan/decorators`
dùng để kiểm soát quyền truy cập lời gọi Netron RPC theo vai trò/quyền/chính sách.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` cung cấp riêng các decorator
`@RequireAuth` / `@RequireRole`.)
→ [Xác thực Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Trình quản lý trạng thái xác thực phía trình duyệt
(từ `@omnitron-dev/netron-browser`): lưu trữ token,
tự động làm mới và đồng bộ giữa các tab.
→ [Xác thực netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Bộ tự động co giãn worker pool tích hợp sẵn của `titan-pm`.
Điều chỉnh `instances` dựa trên CPU / độ sâu hàng đợi / bộ nhớ.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Khoảng trễ tăng theo cấp số nhân giữa các lần thử lại.
`computeBackoff()` là primitive dùng chung.

**`BackendPool`** — Trình quản lý connection pool tầng dưới được sử dụng bởi
`MultiBackendClient` (`createMultiBackendClient`) cho việc khởi tạo backend lười (lazy initialization),
trạng thái health/draining và vòng đời (`MultiBackendClient`
định tuyến các lời gọi tới máy chủ Netron theo mẫu tên service thông qua `ServiceRouter`).
→ [Đa backend](../frontend/netron/multi-backend.md)

**Block** — Thành phần tổng hợp cấp cao của Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, v.v.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Các block của Prism](../frontend/prism/blocks.md)

**Bootstrap** — Điểm vào theo từng ứng dụng dùng để export
`defineSystem({...})`. Orchestrator sẽ import tệp này để nắm bắt
cấu trúc liên kết tiến trình (process topology) của ứng dụng.
→ [Cấu hình](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` cho `useQuery`.
Các `args` được so sánh bằng deep-equal.

**`@Cacheable`** — Ghi nhớ giá trị trả về của phương thức trong `titan-cache`.

**`cuid`** — Trình tạo ID an toàn cho URL và chống xung đột.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ngắt mạch sau N lần thất bại liên tiếp;
fail-fast trong suốt khoảng thời gian cooldown. Chuyển sang half-open với một lần thăm dò (probe).
→ [Trình khách trình duyệt / Giao diện HTTP Fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Chế độ khởi chạy theo từng ứng dụng kiểu cũ (`mode: 'classic'`, `entry.script`)
fork một script độc lập duy nhất mà không cần `bootstrap` / `defineSystem()`.
So sánh với **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), chế độ này
nạp `defineSystem()` và giám sát các worker theo tiến trình cũng như theo pool.

**Cluster** — Tập hợp các daemon Omnitron có cơ chế bầu chọn leader +
sao chép trạng thái. Khác với **fleet** (không có bầu chọn leader).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT claim ràng buộc một access token ngắn hạn với
một ID của refresh token dài hạn thông qua HMAC. Vô hiệu hóa access
token ngay lập tức khi chuỗi refresh được xoay vòng (rotate).

**Codegen** — Bước biên dịch trung gian giữa máy chủ và máy khách (ví dụ:
OpenAPI → TS, protobuf → TS). Stack này sử dụng **zero** codegen (không sinh mã).

**Container** — Thanh ghi DI; phân giải và lưu cache các provider.
Được xây dựng trên primitive Nexus.

**Container identity check** — Cơ chế kiểm tra lúc khởi động đảm bảo lớp
`Container` được import bởi các module của ứng dụng về mặt vật lý là
cùng một lớp với container của daemon. Các phiên bản khác nhau sẽ gây ra
lỗi rõ ràng thay vì lỗi khó hiểu.

**Contextual injection** — Cùng một DI token, nhưng các provider khác nhau
được chọn theo từng ngữ cảnh request (đa thuê bao, đa môi trường).

**Contract** — Giao diện service TypeScript. Giao ước
giữa máy chủ và máy khách.

## D {#d}

**Daemon** — Tiến trình giám sát (supervisor) chạy dài hạn của Omnitron.
Luôn chạy nền; mọi thứ khác (CLI, webapp) chỉ tồn tại tạm thời.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Cú pháp metadata của TypeScript. `@Service`,
`@Public`, `@Inject`, v.v. Điều phối ngữ pháp DI + Netron.
→ [Danh mục decorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Hàm trong `omnitron.config.ts`
dùng để khai báo hệ sinh thái (các ứng dụng, stack, hạ tầng,
cơ chế giám sát).

**`defineSystem(definition)`** — Hàm trong `bootstrap.ts` của từng ứng dụng
dùng để khai báo cấu trúc liên kết tiến trình (`IProcessEntry[]`).

**DI** — Dependency Injection (tiêm phụ thuộc). Container phân giải các phụ thuộc
được khai báo qua constructor hoặc `@Inject(token)`.

**Discovery** — Primitive khám phá service (`titan-discovery`).
Thanh ghi dựa trên Redis kèm heartbeat; nhận biết đa pod.

**DLQ** — Dead-letter queue (hàng đợi thư chết). Các thông báo thất bại được đưa vào đây để
kiểm tra thủ công.

**DTO** — Data Transfer Object. Một cấu trúc dữ liệu có kiểu được trả về bởi một
phương thức RPC.

## E {#e}

**Ecosystem** — Cấu hình dự án cấp cao nhất (`omnitron.config.ts`).
Liệt kê các ứng dụng, stack, cơ chế giám sát và hạ tầng.

**Edge** — Các runtime được thiết kế cho các request ngắn hạn gần người dùng
(Cloudflare Workers, Deno Deploy). Không được hỗ trợ bởi Omnitron
daemon (chỉ hỗ trợ Node).

**Event-bus** — Cơ chế phân phối sự kiện liên service. `titan-events`
cung cấp bus trong cùng tiến trình; `titan-notifications` bổ sung cơ chế gửi bền vững liên tiến trình.

## F {#f}

**Fan-out architecture** — Mô hình triển khai production: một ứng dụng định danh
+ N ứng dụng chuyên biệt dùng chung JWT + thanh ghi phiên Redis.

**`<Field>`** — Namespace trường biểu mẫu gắn kết với RHF của Prism (`Field.Text`,
`Field.Select`, …), kết hợp với `zodResolver` và tùy chọn `<SchemaProvider>`
cho các bộ dựng xác thực đã bản địa hóa.

**Fleet** — Danh sách các daemon từ xa được định danh theo bí danh (alias).
Tách biệt với **cluster** (vốn có thêm cơ chế bầu chọn leader).

**`forFeature(...)`** — Module factory bổ sung thêm cấu hình
theo từng tính năng (repo, indicator, client có tên) sau
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Module factory cấp cao nhất. Cấu hình đồng bộ so với bất đồng bộ.

**`forWorker(...)`** — Factory dành riêng cho `titan-notifications` cho
worker pod (so với producer pod).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua đi kèm với Omnitron.
Được cấp phát theo từng stack; hỗ trợ chế độ bảo trì bằng Lua.

**Glossary** — Trang này.

## H {#h}

**Health probe** — Kiểm tra Live/Ready trả về trạng thái của
service. Được vận hành bởi các indicator của `titan-health`.

**Hook** — Lifecycle callback (`beforeStart`, `afterStart`,
`onHealthCheck`, v.v.) được khai báo trên `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Trình cấp phát khai báo của Omnitron
dành cho Postgres / Redis / S3 / các container tùy chỉnh.
→ [Hạ tầng](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI decorator đánh dấu một tham số hoặc
thuộc tính để phân giải theo token.

**`@Injectable()`** — Class decorator đánh dấu một lớp có thể
khởi tạo qua DI.

**`IProcessEntry`** — Đặc tả theo từng tiến trình trong `defineSystem`.
Trở thành đúng một tiến trình fork (hoặc N tiến trình nếu `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Các khóa công khai dùng để xác minh JWT ký bằng
RS256; được xoay vòng qua URL.

**JWT** — JSON Web Token. Thông tin xác thực mặc định.

## K {#k}

**Kb** — Framework cơ sở tri thức vận hành `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + các plugin đi kèm trong `titan-database` —
RLS, xóa mềm (soft-delete), timestamp, audit.

## L {#l}

**L1 / L2 cache** — Bộ nhớ đệm hai tầng: L1 trong tiến trình (LRU/LFU),
L2 trong Redis (bền vững).

**Leader election** — Điều phối dựa trên lease của PostgreSQL cho chế độ cluster
(`discovery: 'postgres'`, `leaseTtlMs` mặc định 15 giây, `heartbeatInterval`
mặc định 2 giây).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` trên các provider; `onStart`/`onStop` trên các lớp `@Module` và hook của `Application`).

**Logger** — Bộ ghi log có cấu trúc dựa trên pino; là module tích hợp sẵn.

**Lua maintenance flag** — Cờ bật/tắt cấp Gateway trong Redis; bật
để trả về mã 503 kèm trang bảo trì mà không cần khởi động lại.

**Lumen** — Trình biên dịch tài liệu và hệ thống xuất bản (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Tổng quan Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Chuẩn để các AI agent
khám phá và gọi các công cụ. Máy chủ MCP của Omnitron cung cấp 62 công cụ có kiểu
(51 công cụ daemon + 11 công cụ KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Định dạng tuần tự hóa nhị phân. Định dạng truyền tải
mặc định của Netron; bảo toàn Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook có thể gắn thêm cho mỗi lời gọi. Ba giai đoạn:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Một đơn vị cấu thành. Lớp có `@Module({...})`.
Khai báo providers + imports + exports.

**Module-worker mode** — Chế độ khởi chạy theo từng ứng dụng, trong đó mỗi
`IProcessEntry` là một fork riêng biệt chỉ import tệp module
của tiến trình đó. So sánh với **classic mode**.

## N {#n}

**Nexus** — DI container tùy chỉnh mà Titan sử dụng. Dựa trên
class-token; hỗ trợ contextual injection.

**Netron** — Tầng RPC của Titan. Cùng một `@Service` chạy trên bốn
transport. → [Netron](../titan/netron)

**Node** — Có thể là một tiến trình Node.js HOẶC một fleet node (máy chủ).
Được phân biệt rõ theo ngữ cảnh.

**`NodeInfo`** — Metadata theo từng node của Discovery: ID, địa chỉ,
các service, timestamp.

## O {#o}

**`OmnitronDaemon`** — Service RPC chính của daemon.
32 phương thức: start/stop/restart/scale/inspect/watch/v.v.
→ [Tham chiếu các service](../omnitron/services-reference.md)

**Operator** — Con người / agent điều khiển nền tảng qua CLI /
console / MCP. Ngoài ra còn là vai trò RBAC ở giữa
(`viewer < operator < admin`).

**Orchestrator** — Hệ thống con bên trong daemon xử lý việc
khởi chạy theo từng ứng dụng (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Cân bằng tải Power-of-two-choices. Chọn ngẫu nhiên 2
worker; điều phối tới worker ít tải hơn. Đạt cân bằng gần như tối ưu.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Các lifecycle decorator
trên phương thức.

**`@Process()`** — Đánh dấu một lớp là một tiến trình worker
của `titan-pm`.

**`@Public()`** — Công khai một phương thức trên Netron (core);
đánh dấu bỏ qua xác thực (titan-auth); đánh dấu worker IPC (titan-pm).
Ba decorator với hiệu ứng khác nhau — được phân biệt bằng đường dẫn import.

**Pillar** — Lớp trụ cột cấp cao nhất của stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider gốc cho các component của Prism;
thiết lập theme MUI, snackbar, v.v.

## Q {#q}

**Query cache** — Bộ nhớ đệm nhận biết React của netron-react được xây dựng trên
QueryCache. Vận hành `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (kiểm soát truy cập dựa trên vai trò). Ba vai trò tích hợp sẵn:
viewer, operator, admin.

**Reconciler** — Vòng lặp của hệ thống con hạ tầng: đối chiếu các service
đã khai báo với các container thực tế; tạo / tạo lại / khởi động lại /
xóa bỏ.

**RLS** — Row-Level Security (bảo mật cấp hàng). Tính năng của Postgres; plugin Kysera
của `titan-database` thực thi việc cô lập tenant ở tầng SQL.

**Route** — Trong RPC: không tồn tại (service sở hữu các phương thức, không phải URL).
Trong webapp: đường dẫn của react-router-dom.

## S {#s}

**Sandbox** — Phạm vi DI cô lập theo từng ngữ cảnh. Được sử dụng để
xử lý request đa thuê bao (multi-tenant).

**Schema-aware form** — Mẫu `<SchemaProvider>` + `<Field>` của
Prism. Schema quyết định kiểu input, tính bắt buộc và các ràng buộc.

**Service** — Lớp có `@Service('name@version')`. Công khai các
phương thức `@Public()` qua Netron.

**Service descriptor** — Metadata lúc chạy về một service:
tên, phiên bản, các phương thức, schema. Được trả về bởi
`getServiceDescriptor`.

**Session** — Phiên xác thực người dùng. Trong các ứng dụng Titan dùng `@omnitron-dev/titan-auth/preset/shared-session`,
các session ID được lưu trong Redis dưới khóa `omni:session:{sid}` với khả năng thu hồi
tức thì thông qua việc xóa khóa; các phiên của người vận hành Omnitron Console/daemon được lưu trong
PostgreSQL (`omnitron_sessions`).

**Stack** — Môi trường được đặt tên trong một dự án (dev / staging /
prod). Mỗi stack có thể có cấu hình ghi đè hạ tầng riêng.

**Stale-while-revalidate** — Chiến lược cache: phục vụ dữ liệu cũ và làm mới
ở chế độ nền. Các tùy chọn cùng tên của `titan-cache` hiện đã được khai báo nhưng chưa
được sử dụng bởi phần triển khai hiện tại.

## T {#t}

**TTL** — Time-to-live (thời gian sống). Được dùng cho các mục cache, bản ghi
phiên làm việc và heartbeat của discovery.

**`titan-X`** — Gói workspace chính thức có thể cài đặt riêng lẻ (ví dụ:
`titan-auth`, `titan-cache`).

**Topology** — Khai báo theo từng tiến trình về `expose` /
`access` nhằm kiểm soát service mesh liên tiến trình.

**Transport** — Giao thức truyền tải. Netron hỗ trợ bốn loại: HTTP, WS, TCP,
Unix.

**Tutorial** — Hướng dẫn từng bước gồm 6 phần.
→ [Hướng dẫn](../tutorial)

## U {#u}

**Unix socket** — Cơ chế IPC cục bộ. Mặt phẳng quản lý mặc định
của daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Biểu đồ trực quan hóa xanh/vàng/đỏ trong 90 ngày cho mỗi node
trên ứng dụng web.

## V {#v}

**`@Validate({ input: schema })`** — Method decorator gắn metadata xác thực
Zod để `ValidationMiddleware` sử dụng (ném ra `ValidationError`
từ `@omnitron-dev/titan/validation`). Xác thực wire tự động của Netron sử dụng
`@Contract(...)` ở cấp class và ném ra `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Vai trò RBAC thấp nhất. Chỉ đọc: liệt kê / kiểm tra /
trạng thái / chỉ số / tình trạng hoạt động / log.

## W {#w}

**WAL** — Write-Ahead Log. Được `titan-telemetry-relay` sử dụng để
đệm dữ liệu bền vững.

**Worker pool** — Nhóm tiến trình đa thực thể với cơ chế cân bằng tải
P2C; được quản lý bởi `titan-pm`.

## Z {#z}

**Zod** — Thư viện schema. Được sử dụng xuyên suốt cho xác thực,
cấu hình và các kiểu contract. Được re-export từ
`@omnitron-dev/titan/validation`.

**Zero codegen** — Đặc tính tiêu biểu của stack: không có
mã nguồn được sinh tự động giữa server và client; trình biên dịch TypeScript
là nguồn chân lý duy nhất.

## Xem thêm {#see-also}

- [Tham chiếu các gói](./packages.md) — mọi gói npm
- [Kiến trúc](../foundations/architecture.md) — thành phần nào nằm ở đâu
- [So sánh](../comparison.md) — các thuật ngữ trong ngữ cảnh các giải pháp thay thế
