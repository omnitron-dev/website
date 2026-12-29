---
sidebar_position: 2
id: "vi/reference/glossary"
slug: "/vi/docs/reference/glossary"
title: "Bảng thuật ngữ"
description: "Mọi thuật ngữ được sử dụng xuyên suốt stack, kèm tham chiếu chéo."
locale: "vi"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Bảng thuật ngữ {#glossary}

Các thuật ngữ được sử dụng xuyên suốt stack. Có tham chiếu chéo; nhấp vào liên kết để xem trang chi tiết hơn.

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
tự động làm mới và đồng bộ giữa các tab.
→ [Xác thực netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Trình mở rộng worker-pool tích hợp sẵn của `titan-pm`.
Điều chỉnh `instances` dựa trên CPU / độ sâu hàng đợi / bộ nhớ.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Độ trễ tăng theo cấp số nhân giữa các lần thử lại.
`computeBackoff()` là primitive dùng chung.

**`BackendPool`** — Client RPC đa backend; định tuyến các lời gọi tới
các máy chủ Netron khác nhau theo mẫu tên dịch vụ.
→ [Đa backend](../frontend/netron/multi-backend.md)

**Block** — Thành phần tổng hợp cấp cao của Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Các block Prism](../frontend/prism/blocks.md)

**Bootstrap** — Điểm vào theo từng ứng dụng export
`defineSystem({...})`. Orchestrator import tệp này để nắm
cấu trúc liên kết tiến trình (process topology) của ứng dụng.
→ [Cấu hình](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` cho `useQuery`.
`args` được so sánh theo giá trị sâu (deep-equal).

**`@Cacheable`** — Ghi nhớ giá trị trả về của một phương thức trong `titan-cache`.

**`cuid`** — Trình tạo ID an toàn cho URL và chống đụng độ.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ngắt mạch sau N lần lỗi liên tiếp;
thất bại nhanh (fail-fast) trong khoảng thời gian chờ hồi phục. Chuyển sang trạng thái bán mở (half-open) với một lượt thăm dò.
→ [Browser client / Giao diện HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Chế độ khởi chạy theo từng ứng dụng trong đó một fork chạy
toàn bộ bootstrap từ đầu đến cuối. So sánh với **module-worker mode**.

**Cluster** — Tập hợp các Omnitron daemon có bầu chọn leader +
nhân bản trạng thái. Khác với **fleet** (không có bầu chọn).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT ràng buộc một access token ngắn hạn với
ID của một refresh token dài hạn thông qua HMAC. Vô hiệu hóa access
token ngay lập tức khi chuỗi làm mới (refresh chain) xoay vòng.

**Codegen** — Bước chuyển đổi giữa máy chủ và client (ví dụ:
OpenAPI → TS, protobuf → TS). Stack này **không** dùng codegen.

**Container** — Sổ đăng ký DI; phân giải và lưu cache các provider.
Được xây dựng trên primitive Nexus.

**Container identity check** — Cơ chế bảo vệ khi khởi động đảm bảo lớp
`Container` được các module của ứng dụng import về mặt vật lý là
cùng một lớp với container của daemon. Các phiên bản khác nhau sẽ gây ra
lỗi rõ ràng thay vì lỗi khó hiểu.

**Contextual injection** — Cùng một DI token, các provider khác nhau
được chọn theo ngữ cảnh yêu cầu (multi-tenant, đa môi trường).

**Contract** — Giao diện dịch vụ TypeScript. Giao ước
giữa máy chủ và client.

## D {#d}

**Daemon** — Tiến trình giám sát Omnitron chạy dài hạn.
Luôn hoạt động; mọi thứ khác (CLI, webapp) chỉ mang tính tạm thời.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Cú pháp metadata của TypeScript. `@Service`,
`@Public`, `@Inject`, v.v. Điều phối ngữ pháp DI + Netron.
→ [Danh mục decorator](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Hàm trong `omnitron.config.ts`
khai báo hệ sinh thái (ứng dụng, stack, hạ tầng,
giám sát).

**`defineSystem(definition)`** — Hàm trong `bootstrap.ts` của từng ứng dụng
khai báo cấu trúc liên kết tiến trình (`IProcessEntry[]`).

**DI** — Dependency injection (tiêm phụ thuộc). Container phân giải các phụ thuộc
được khai báo qua constructor hoặc `@Inject(token)`.

**Discovery** — Primitive khám phá dịch vụ (`titan-discovery`).
Sổ đăng ký dùng Redis với cơ chế heartbeat; nhận biết đa pod.

**DLQ** — Dead-letter queue (hàng đợi thư chết). Các thông báo gửi thất bại sẽ đi vào đây để
kiểm tra thủ công.

**DTO** — Data Transfer Object (đối tượng truyền dữ liệu). Cấu trúc định kiểu được trả về bởi một
phương thức RPC.

## E {#e}

**Ecosystem** — Cấu hình dự án cấp cao nhất (`omnitron.config.ts`).
Liệt kê các ứng dụng, stack, giám sát, hạ tầng.

**Edge** — Các runtime được thiết kế cho các yêu cầu ngắn hạn gần người dùng
(Cloudflare Workers, Deno Deploy). Không được Omnitron
daemon hỗ trợ (chỉ dùng Node).

**Event-bus** — Phân phối sự kiện liên dịch vụ. `titan-events`
cung cấp bus trong tiến trình; `titan-notifications` bổ sung cơ chế gửi bền vững
liên tiến trình.

## F {#f}

**Fan-out architecture** — Mô hình sản xuất: một ứng dụng định danh
+ N ứng dụng chuyên biệt dùng chung JWT + sổ đăng ký phiên Redis.

**`<Field>`** — Namespace trường biểu mẫu gắn kết RHF của Prism (`Field.Text`,
`Field.Select`, …), kết hợp với `zodResolver` và `<SchemaProvider>` tùy chọn
cho các trình tạo xác thực bản địa hóa.

**Fleet** — Danh mục các daemon từ xa được định danh theo bí danh (alias).
Tách biệt với **cluster** (có thêm cơ chế bầu chọn leader).

**`forFeature(...)`** — Module factory bổ sung thêm
cấu hình theo tính năng (repo, indicator, client có tên) sau
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Module factory cấp cao nhất. Cấu hình đồng bộ so với bất đồng bộ.

**`forWorker(...)`** — Factory dành riêng cho `titan-notifications` dùng cho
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

**Infrastructure subsystem** — Trình cấp phát khai báo của Omnitron
cho Postgres / Redis / S3 / các container tùy chỉnh.
→ [Hạ tầng](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI decorator đánh dấu tham số hoặc
thuộc tính để phân giải dựa trên token.

**`@Injectable()`** — Class decorator đánh dấu một lớp có thể
khởi tạo qua DI.

**`IProcessEntry`** — Đặc tả từng tiến trình trong `defineSystem`.
Trở thành đúng một fork (hoặc N fork nếu `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Các khóa công khai dùng để xác minh RS256
JWT; được xoay vòng qua URL.

**JWT** — JSON Web Token. Thông tin xác thực mặc định.

## K {#k}

**Kb** — Framework cơ sở tri thức cung cấp nền tảng cho `omnitron kb mcp`.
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

**Lua maintenance flag** — Cờ bật/tắt ở tầng Gateway trong Redis; bật
để trả về mã 503 kèm trang bảo trì mà không cần khởi động lại.

**Lumen** — Hệ thống biên dịch và xuất bản tài liệu (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Tổng quan về Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Chuẩn để các AI agent
khám phá và gọi công cụ. Máy chủ MCP của Omnitron cung cấp 60 công cụ định kiểu sẵn
(49 công cụ daemon + 11 công cụ KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Định dạng tuần tự hóa nhị phân. Định dạng truyền tải mặc định
của Netron; bảo toàn Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook theo từng lời gọi có thể cắm ghép. Ba giai đoạn:
trước yêu cầu / sau phản hồi / lỗi.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Một đơn vị cấu thành. Lớp có `@Module({...})`.
Khai báo providers + imports + exports.

**Module-worker mode** — Chế độ khởi chạy theo từng ứng dụng trong đó mỗi
`IProcessEntry` là một fork riêng biệt chỉ import duy nhất tệp module
của tiến trình đó. So sánh với **classic mode**.

## N {#n}

**Nexus** — DI container tùy chỉnh mà Titan sử dụng. Dựa trên
class-token; hỗ trợ contextual injection.

**Netron** — Mặt phẳng RPC của Titan. Cùng một `@Service` chạy trên bốn
transport. → [Netron](../titan/netron)

**Node** — Là một tiến trình Node.js HOẶC một node trong fleet (máy chủ).
Được phân biệt theo ngữ cảnh.

**`NodeInfo`** — Metadata từng node của Discovery: ID, địa chỉ,
dịch vụ, dấu thời gian.

## O {#o}

**`OmnitronDaemon`** — Dịch vụ RPC chính của daemon.
32 phương thức: start/stop/restart/scale/inspect/watch/v.v.
→ [Tham chiếu dịch vụ](../omnitron/services-reference.md)

**Operator** — Con người / agent điều khiển nền tảng qua CLI /
console / MCP. Ngoài ra: vai trò RBAC bậc trung
(`viewer < operator < admin`).

**Orchestrator** — Phân hệ bên trong daemon xử lý việc
khởi chạy theo từng ứng dụng (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Cân bằng tải Power-of-two-choices. Chọn ngẫu nhiên 2
worker; điều phối tới worker ít tải hơn. Cân bằng gần tối ưu.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Các decorator vòng đời
trên phương thức.

**`@Process()`** — Đánh dấu một lớp là tiến trình worker của
`titan-pm`.

**`@Public()`** — Công khai một phương thức trên Netron (lõi);
đánh dấu bỏ qua xác thực (titan-auth); đánh dấu worker IPC (titan-pm).
Ba decorator, tác dụng khác nhau — được phân biệt theo đường dẫn import.

**Pillar** — Tầng cấp cao nhất của stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider gốc cho các thành phần Prism;
thiết lập theme MUI, snackbar, v.v.

## Q {#q}

**Query cache** — Bộ nhớ đệm nhận biết React của netron-react được xây dựng trên
QueryCache. Cung cấp nền tảng cho `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (kiểm soát truy cập dựa trên vai trò). Ba vai trò tích hợp sẵn:
viewer, operator, admin.

**Reconciler** — Vòng lặp của phân hệ hạ tầng: đối chiếu dịch vụ được khai báo
với các container thực tế; tạo mới / tạo lại / khởi động lại /
gỡ bỏ.

**RLS** — Row-Level Security (bảo mật cấp dòng). Tính năng của Postgres; plugin Kysera của
`titan-database` thực thi cô lập tenant ở tầng SQL.

**Route** — Trong RPC: không có (dịch vụ sở hữu phương thức, không phải URL).
Trong webapp: đường dẫn `react-router-dom`.

## S {#s}

**Sandbox** — Phạm vi DI cô lập theo ngữ cảnh. Được sử dụng để
xử lý yêu cầu multi-tenant.

**Schema-aware form** — Mẫu `<SchemaProvider>` + `<Field>` của Prism.
Schema quyết định kiểu đầu vào, trường bắt buộc, và các ràng buộc.

**Service** — Lớp có `@Service('name@version')`. Công khai
các phương thức `@Public()` qua Netron.

**Service descriptor** — Metadata thời gian chạy về một dịch vụ:
tên, phiên bản, phương thức, schema. Được trả về bởi
`getServiceDescriptor`.

**Session** — Phiên xác thực người dùng. ID được lưu trong Redis dưới khóa
`omni:session:{sid}`; thu hồi tức thì bằng cách xóa khóa.

**Stack** — Môi trường có tên trong một dự án (dev / staging /
prod). Mỗi stack có thể có phần ghi đè hạ tầng riêng.

**Stale-while-revalidate** — Chiến lược cache: phục vụ dữ liệu cũ và làm mới
trong nền. Các tùy chọn cùng tên của `titan-cache` đã được khai báo nhưng chưa
được sử dụng bởi phần triển khai hiện tại.

## T {#t}

**TTL** — Time-to-live (thời gian tồn tại). Dùng cho mục cache, bản ghi
phiên, heartbeat của discovery.

**`titan-X`** — Gói workspace chính thức có thể cài đặt riêng lẻ (ví dụ:
`titan-auth`, `titan-cache`).

**Topology** — Khai báo theo từng tiến trình về `expose` /
`access` nhằm kiểm soát lưới dịch vụ (service mesh) liên tiến trình.

**Transport** — Định dạng truyền tải. Netron hỗ trợ bốn loại: HTTP, WS, TCP,
Unix.

**Tutorial** — Hướng dẫn 6 bước từng phần.
→ [Hướng dẫn từng bước](../tutorial)

## U {#u}

**Unix socket** — Cơ chế IPC cục bộ. Mặt phẳng quản lý mặc định của Omnitron
daemon (`~/.omnitron/daemon.sock`).

**Uptime bar** — Biểu đồ trực quan xanh/vàng/đỏ trong 90 ngày cho từng node
trên webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator chạy một zod schema trước
phần thân phương thức. Dữ liệu đầu vào không hợp lệ sẽ ném lỗi `Errors.validation`.

**Viewer** — Vai trò RBAC thấp nhất. Chỉ đọc: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log (nhật ký ghi trước). Được `titan-telemetry-relay` sử dụng để
lưu đệm bền vững.

**Worker pool** — Nhóm tiến trình đa thực thể với cân bằng tải P2C;
được quản lý bởi `titan-pm`.

## Z {#z}

**Zod** — Thư viện schema. Được sử dụng xuyên suốt cho xác thực dữ liệu,
cấu hình và các kiểu contract. Được tái xuất từ
`@omnitron-dev/titan/validation`.

**Zero codegen** — Đặc tính nổi bật của stack: không có
mã sinh tự động giữa server và client; trình biên dịch TypeScript
là nguồn chân lý duy nhất.

## Xem thêm {#see-also}

- [Tài liệu tham khảo các gói](./packages.md) — mọi gói npm
- [Kiến trúc](../foundations/architecture.md) — thành phần nào nằm ở đâu
- [So sánh](../comparison.md) — các thuật ngữ trong bối cảnh so sánh với lựa chọn thay thế
