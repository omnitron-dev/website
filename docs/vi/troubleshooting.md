---
sidebar_position: 4
id: "vi/troubleshooting"
slug: "/vi/docs/troubleshooting"
title: "Câu hỏi thường gặp + Khắc phục sự cố"
description: "Các câu hỏi thường gặp và những vướng mắc phổ biến trên toàn bộ stack."
locale: "vi"
canonicalId: "troubleshooting"
canonicalSha256: "fcb1599f71089c66"
---

# Câu hỏi thường gặp + Khắc phục sự cố {#faq-troubleshooting}

Đối với mã lỗi `E401`, lỗi thiếu phiên bản package, tính toàn vẹn của lockfile hoặc lỗi độ tuổi phát hành tối thiểu, hãy bắt đầu với [chẩn đoán registry](./getting-started/package-registry.md#troubleshooting).

Những câu hỏi và lỗi xuất hiện thường xuyên nhất. Trang của từng
module đều có riêng mục "Anti-patterns" — trang này tập hợp
những vấn đề mang tính xuyên suốt toàn hệ thống.

## Câu hỏi thường gặp {#faq}

### Tại sao lại dùng decorator? {#why-decorators}

Titan đọc các khai báo service, module và injection từ decorator của TypeScript. Với cấu hình đã phát hành, hãy bật `experimentalDecorators` cùng `emitDecoratorMetadata` và import `reflect-metadata` trước khi bootstrap. Các token tường minh dùng để định danh interface tại runtime. [Bắt đầu nhanh](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Tại sao lại xây dựng DI container riêng (Nexus)? {#why-a-custom-di-container-nexus}

Nexus quản lý các provider bên trong Titan. Một token xác định đối tượng cần resolve, provider mô tả cách khởi tạo nó, và scope kiểm soát thời gian tồn tại của instance. Một database pool có thể tồn tại suốt vòng đời của ứng dụng, trong khi request context chỉ gắn với một lần gọi. [Khai báo provider](./titan/di/providers.md) · [Các scope](./titan/di/scopes.md)

### Tại sao chọn MessagePack thay vì JSON cho giao thức truyền tải? {#why-messagepack-over-json-for-the-wire}

Giao thức nhị phân của Netron sử dụng MessagePack. Cả hai đầu kết nối phải thống nhất về các extension type khi một giá trị vượt ra ngoài kiểu số, chuỗi, object hoặc mảng thông thường. Titan đăng ký sẵn các codec cho những giá trị như `Date`, `Map` và `BigInt`. Kích thước sau khi mã hóa phụ thuộc vào nội dung thông điệp thực tế. [Kiểu truyền tải và mã mở rộng](./titan/netron/serialization.md)

### Tại sao chỉ dùng một daemon thay vì các sidecar cho từng ứng dụng? {#why-one-daemon-not-per-app-sidecars}

Mỗi node cung cấp một control plane duy nhất cho các ứng dụng đã đăng ký. CLI và Console sử dụng Netron để đọc trạng thái và yêu cầu các thao tác vòng đời. Với cơ chế thực thi thường trú (resident execution), owner nắm giữ các tiến trình ứng dụng còn guardian giám sát backend. Điều này cho phép thay thế backend mà vẫn giữ nguyên các ứng dụng đang chạy. [Minh họa kiến trúc node](./omnitron/architecture.md) · [Thay thế backend](./omnitron/backend-handoff.md)

### Tại sao lại dùng monorepo? {#why-monorepo}

Workspace cho phép người bảo trì thay đổi đồng bộ hợp đồng dịch vụ, client tương ứng và các bài test của chúng. Các ứng dụng nằm ở những repository riêng biệt có thể xuất bản các kiểu dùng chung thành một package. Dù theo cấu trúc nào thì vẫn cần có kế hoạch tương thích khi client và server được triển khai độc lập. [Cấu trúc workspace](./foundations/monorepo.md)

### Titan đã sẵn sàng cho môi trường production chưa? {#is-titan-production-ready}

Hãy đánh giá các luồng xử lý mà ứng dụng của bạn phụ thuộc vào. Kiểm thử quá trình khởi động, tắt ứng dụng an toàn (graceful shutdown), sự cố dependency, migration và khôi phục dưới mức tải tiêu biểu. Tài liệu hướng dẫn mức độ sẵn sàng sẽ liệt kê các mục cần kiểm tra, và trang tương thích sẽ chỉ rõ các runtime được hỗ trợ. [Sẵn sàng cho production](./deployment/production-readiness.md) · [Tương thích](./reference/compatibility.md)

### Tại sao không có module X? {#why-isnt-there-x-module}

Trang [bản đồ module](./titan/modules/module-map.mdx) liệt kê các tích hợp đã phát hành cùng trách nhiệm của từng phần. Đối với một tính năng đặc thù cho ứng dụng, hãy khai báo các provider, dependency và vòng đời của nó dưới dạng một module Titan. [Viết một module](./titan/modules-system/authoring-modules.md)

### Tôi có thể dùng Bun hoặc Deno không? {#can-i-use-bun-or-deno}

Daemon của Omnitron chạy trên Node.js. Một số package thư viện cũng có kiểm thử các API chọn lọc trên Bun và Deno. Hãy kiểm tra cặp package và runtime mà ứng dụng của bạn import. [Phạm vi kiểm thử đa runtime](./testing/cross-runtime.md) · [Tương thích](./reference/compatibility.md)

### Chính sách giá và giấy phép hoạt động như thế nào? {#how-does-pricing--licensing-work}

Repository công khai của Omnitron sử dụng giấy phép MIT. Giấy phép này quy định các điều khoản cho việc sử dụng và phân phối mã nguồn. Chi phí hosting, tên miền và bất kỳ dịch vụ bên ngoài nào bạn kích hoạt đều là các khoản phí riêng biệt. [Giấy phép](https://github.com/omnitron-dev/omni/blob/v0.4.39/LICENSE)

### Khi nào KHÔNG nên sử dụng stack này? {#when-should-i-not-use-this-stack}

Hãy chỉ chọn những package mà dự án của bạn thực sự cần. Lumen có thể xuất bản một trang web tĩnh lên bất kỳ web host thông thường nào. Xec có thể chạy độc lập một tác vụ tự động hóa đơn lẻ. Trình duyệt có thể gọi Netron thông qua `netron-browser` mà không cần React. Trình giám sát (supervisor) chỉ cần thiết khi bạn muốn một control plane bền vững cho các tiến trình và hạ tầng. [Các trường hợp sử dụng Lumen](./lumen/use-cases.md) · [Khởi tạo dự án](./omnitron/projects.md#choose-a-project) · [Tương thích](./reference/compatibility.md)

## Xử lý sự cố {#troubleshooting}

### Lỗi "Cannot resolve token X" {#cannot-resolve-token-x}

Container không tìm thấy provider cho token `X`. Các nguyên nhân:

| Nguyên nhân | Cách khắc phục |
| ----------- | -------------- |
| Module chưa được import | Thêm module đó vào `imports: [...]` của module cha |
| Thiếu provider | Thêm `{provide: TOKEN, useClass: ...}` vào `providers: [...]` |
| Phụ thuộc vòng (circular dependency) | Kiểm tra đường dẫn phụ thuộc và tách provider dùng chung ra hoặc thiết lập ranh giới rõ ràng |
| Đang cài đặt hai phiên bản `@omnitron-dev/titan` | Chạy `pnpm why @omnitron-dev/titan` — phải trả về đúng một phiên bản đã phân giải |
| Tham chiếu sai module (ví dụ: import ứng dụng `Foo` trong khi service nằm ở `Bar`) | Dùng `app.resolve(TOKEN)` để kiểm tra nội bộ, sau đó lần theo các khai báo |

### Lỗi "Container class identity mismatch" {#container-class-identity-mismatch}

Bạn sẽ gặp lỗi này khi khởi chạy ứng dụng dưới chế độ module-worker của Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Nguyên nhân: ứng dụng đang ghim một phiên bản `@omnitron-dev/titan` khác với phiên bản của daemon, **hoặc** workspace có các thư mục `node_modules` song song đang phân giải khác nhau.

Cách khắc phục: chạy `pnpm dedupe`, sau đó chạy `pnpm why @omnitron-dev/titan` — kết quả bắt buộc chỉ trả về một phiên bản đã phân giải. Nếu chưa được, hãy căn chỉnh lại dải phiên bản `peerDependencies` giữa các package.

### Ứng dụng khởi động được, nhưng request đầu tiên bị treo {#app-boots-but-first-request-hangs}

Nhiều khả năng một service nặng vẫn chưa được khởi tạo xong. Hãy eager-load nó trong `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Xem [Best practices / Eager-loading các service nặng](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher kích hoạt liên tục trong môi trường dev {#watcher-fires-constantly-in-dev}

Trước tiên hãy xác định loại watcher đang chạy. Các ứng dụng bootstrap sử dụng đồ thị import của esbuild; các ứng dụng chạy theo lệnh sử dụng filesystem watcher. Theo mặc định, các file test, dependency và thư mục output được sinh ra đều bị filesystem watcher bỏ qua, bao gồm `node_modules`, `dist`, `.turbo`, `coverage` và `.next`.

Các cấu hình bỏ qua bổ sung là **các phân đoạn đường dẫn (path segments)**, không phải biểu thức glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Không dùng `**/dist/**`: đây không phải là một phân đoạn khớp hợp lệ. Hãy kiểm tra đường dẫn bị thay đổi trong log và loại bỏ watcher dư thừa thay vì theo dõi các output được sinh ra từ các package bên ngoài của một ứng dụng bootstrap. Xem [phát triển với workspace dùng chung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Package mã nguồn trong workspace gặp lỗi khi đọc định nghĩa bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Nếu một package export trực tiếp mã nguồn lại import một module `.js` cùng cấp mà thực tế chỉ tồn tại dưới dạng TypeScript, việc nạp bằng Node thuần túy sẽ không đủ. Trình đọc định nghĩa phải biên dịch đồ thị workspace đó với cùng chính sách như trình đóng gói (bundler) của ứng dụng. Các decorator và parameter property cũng cần được biên dịch; chỉ thay đổi phần mở rộng import sẽ không giải quyết được contract đó.

Hãy kiểm tra owner đang hoạt động cũng như backend bằng `omnitron backend status`. Việc chuyển giao backend vẫn giữ nguyên mã đã nạp của owner. Hãy xác minh đường dẫn mã nguồn phát triển khớp với đúng runtime của owner trước khi khởi chạy workload; mọi thao tác thay thế owner cần thiết phải có kế hoạch tạm dừng và rollback cụ thể. Không sao chép các file JavaScript vào thư mục mã nguồn hoặc thay thế bằng một bản phát hành cố định trong khi vẫn tuyên bố rằng chế độ theo dõi mã nguồn backend đang bật.

### Lỗi "Daemon already running" {#daemon-already-running}

Chạy `omnitron backend status` và `omnitron status` để xác định backend đang phục vụ, owner của nó và các ứng dụng đang chạy. Chỉ riêng mã định danh tiến trình (PID) không thể xác lập quyền sở hữu sau khi khởi động lại. Đối với bản cập nhật runtime bị gián đoạn, hãy kiểm tra kế hoạch đã lưu bằng `omnitron runtime update status`; biên nhận của lệnh này cho biết hành động khôi phục được hỗ trợ. [Vòng đời Daemon](./omnitron/daemon.md) · [Cập nhật runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery chập chờn {#heartbeat--discovery-flapping}

Xác định tầng đã báo mất kết nối. `omnitron node check` kiểm tra kết nối của node đã đăng ký. Một ứng dụng sử dụng Titan Discovery tự duy trì heartbeat và TTL trong registry của riêng nó. Hãy so sánh khoảng cách heartbeat thực tế, độ trễ registry và TTL đã cấu hình trước khi thay đổi các ngưỡng. [Tinh chỉnh Discovery TTL](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build thất bại với lỗi "broken anchor" {#build-fails-with-broken-anchor}

Các liên kết Markdown trong Lumen sử dụng ID neo tiêu đề được tạo từ nội dung tiêu đề. Nếu bạn liên kết tới `#someAnchor` nhưng tiêu đề là `## Some long heading`, thì neo đúng là `#some-long-heading`.

Cách khắc phục: khớp đúng slug được tự động tạo ra. Chạy lại bản build; thông báo cảnh báo sẽ hiển thị đường dẫn đã phân giải.

### Component React re-render quá thường xuyên {#react-component-re-renders-too-often}

Trước tiên hãy phân biệt giữa một lần render React và một network request bằng bảng Network của trình duyệt. Netron React tạo cache key từ service, method và các tham số đã tuần tự hóa. Một mảng mới được cấp phát nhưng chứa cùng các giá trị vẫn có thể định danh cùng một truy vấn.

Nếu một request bị lặp lại, hãy kiểm tra key, tình trạng remount component, `staleTime`, cơ chế vô hiệu hóa cache (invalidation) và các thiết lập refetch. Nếu key và số lượng request đều ổn định, hãy dùng React profiler để tìm state hoặc lần render từ component cha đã thay đổi. [Cache truy vấn và các tùy chọn refetch](./frontend/netron/caching.md#cache-key)

### Lỗi TypeScript "Type X is not assignable to type Y" sau khi thay đổi phía server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

So sánh các tham số của phía gọi và kiểu trả về với khai báo service mới. Cập nhật phía tiêu thụ (consumer) và các bài test tương ứng theo đúng contract mong muốn. Nếu client và server được deploy tách biệt, hãy triển khai một bước chuyển tiếp tương thích trước khi bắt buộc áp dụng cấu trúc mới. [Service contract](./titan/netron/services.md)

### Lỗi "Maximum call stack exceeded" trong middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware bị đệ quy — thường do một middleware gọi `next()` nhưng lại đi vào chính middleware đó (quên điều kiện chặn, thử lại vô hạn).

Cách khắc phục: giới hạn số lần thử lại, đảm bảo `next()` chỉ được gọi đúng một lần cho mỗi lượt thực thi.

### Webapp báo lỗi ChunkLoadError sau khi deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML cũ được cache trong trình duyệt của người dùng cố tải các chunk JS đã bị xóa.

Cách khắc phục: bắt lỗi `ChunkLoadError` trong app shell (ví dụ: một listener `error`/`unhandledrejection` toàn cục hoặc một React error boundary) và tải lại trang một lần cho mỗi phiên để trình duyệt lấy HTML và chunk manifest mới.

### Lỗi Redis "ECONNREFUSED" khi khởi động dev {#redis-econnrefused-on-dev-boot}

Container hạ tầng chưa được khởi động. Có thể dùng một trong các lệnh sau:

- `omnitron up` (tự động cấp phát hạ tầng).
- `omnitron infra up` (chỉ khởi động hạ tầng).
- Kiểm tra bằng `omnitron infra status` (bí danh `ps`).

### Migration cơ sở dữ liệu bị khóa {#database-migration-locked}

Trình chạy không thể giành được khóa migration. Hãy kiểm tra quá trình deploy đang diễn ra và xem trạng thái migration trên cùng cơ sở dữ liệu đó. Trong PostgreSQL, `pg_locks` xác định tiến trình đang giữ advisory lock và `pg_stat_activity` xác định phiên làm việc (session) của chúng. Advisory lock ở cấp phiên sẽ được giải phóng khi kết nối đang giữ nó kết thúc. `pg_advisory_unlock_all()` chỉ có tác dụng với chính phiên gọi hàm đó.

Hãy để migration đang hoạt động hoàn tất hoặc sử dụng quy trình khôi phục của bản deploy đang nắm giữ khóa. Sau khi tiến trình giữ khóa kết thúc, hãy xác minh lịch sử migration và checksum trước khi thử lại. [Migration trong Omnitron](./omnitron/migrations.md) · [PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Lỗi "Health probe times out" {#health-probe-times-out}

Endpoint kiểm tra sức khỏe (health) mất nhiều thời gian hơn `health.timeout` (mặc định 5 giây).

Các nguyên nhân:
- Probe thực hiện truy vấn DB thực tế — lẽ ra nên dùng bản tóm tắt trạng thái sức khỏe đã được cache.
- Một chỉ báo (indicator) bị treo — chạy `omnitron health-check <app>` để xem báo cáo chi tiết theo từng probe và tìm chỉ báo bị chậm.

Cách khắc phục: cache sẵn kết quả health; đặt timeout riêng cho từng chỉ báo.

### Lỗi "JWT expired" dù vừa mới đăng nhập {#jwt-expired-but-i-just-signed-in}

Kiểm tra đồng hồ của bên xác thực so với service cấp phát và đối chiếu các claim về thời điểm hết hạn (expiry) cũng như thời điểm bắt đầu có hiệu lực (start-of-validity) của token với ngưỡng sai lệch thời gian (skew tolerance) đã cấu hình. Giữ token trong các công cụ đáng tin cậy của ứng dụng. Hãy khắc phục tình trạng lệch đồng hồ trước, sau đó rà soát lại thời gian sống của access token và cách xử lý refresh. [Cấp phát và xoay vòng token](./auth/token-issuance.md)

### Lệnh CLI không trả về kết quả {#cli-command-returns-nothing}

Dùng `--json` để xem kết quả thô. Hầu hết các lệnh sẽ ẩn đầu ra nếu không có gì để hiển thị.

```bash
omnitron --json status
```

### Pull request thất bại trên CI ở một test không liên quan {#pull-request-fails-ci-on-unrelated-test}

Kiểm tra trạng thái dùng chung giữa các bài test. Các nguyên nhân phổ biến:
- Chưa khôi phục `vi.useFakeTimers()` — bị rò rỉ sang test tiếp theo.
- Trạng thái mock dạng singleton — gọi `vi.clearAllMocks()` trong `beforeEach`.
- Dữ liệu dòng DB còn sót lại từ một test không rollback.
- Ghi file lên hệ thống tệp bên ngoài `tmp/`.

Chạy riêng test bị lỗi để cô lập nguyên nhân: `vitest run path/to/file.test.ts -t 'test name'`.

## Bước tiếp theo nên xem ở đâu {#where-to-look-next}

Nếu phần trên chưa giải quyết được vấn đề của bạn:

| Triệu chứng | Trang |
| ----------- | ----- |
| Lỗi đặc thù của một module | Trang của module đó → mục "Anti-patterns" |
| Lỗi RPC / giao tiếp truyền tải | [Netron transports](./frontend/netron/transports.md) + [lỗi](./frontend/netron/errors.md) |
| Lỗi xác thực / phân quyền | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon không khởi động được | [Daemon](./omnitron/daemon.md) |
| Lỗi kiểm thử | [Kiểm thử](./testing/index.md) |
| Chậm / CPU cao | [Observability](./omnitron/observability.md) |
| Hạ tầng (Postgres/Redis) | [Hạ tầng](./omnitron/infrastructure.md) |
| Component render sai | [Các component Prism](./frontend/prism/components.md) |
| Muốn đóng góp bản sửa lỗi | [Đóng góp](./community/contributing.md) |

## Xem thêm {#see-also}

- [So sánh](./comparison.md) — bối cảnh giải thích "vì sao chọn stack này"
- [Best practices](./omnitron/best-practices.md) — các mẫu thiết kế giúp phòng tránh hầu hết các sự cố ở trên
- [Kiến trúc](./foundations/architecture.md) — cách các tầng kết hợp với nhau
