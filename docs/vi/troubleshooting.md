---
sidebar_position: 4
id: "vi/troubleshooting"
slug: "/vi/docs/troubleshooting"
title: "Câu hỏi thường gặp + Xử lý sự cố"
description: "Các câu hỏi phổ biến và những vướng mắc thường gặp trên toàn bộ stack."
locale: "vi"
canonicalId: "troubleshooting"
canonicalSha256: "ac0d472ed150c198"
---

# Câu hỏi thường gặp + Xử lý sự cố {#faq-troubleshooting}

Đối với lỗi `E401`, thiếu phiên bản gói, lỗi toàn vẹn lockfile hoặc lỗi thời gian phát hành tối thiểu, hãy bắt đầu với [chẩn đoán registry](./getting-started/package-registry.md#troubleshooting).

Những câu hỏi và lỗi xuất hiện thường xuyên nhất. Các trang
theo từng module đều có mục "Anti-patterns" — trang này tổng hợp
những vấn đề mang tính xuyên suốt toàn hệ thống.

## Câu hỏi thường gặp {#faq}

### Tại sao lại dùng decorator? {#why-decorators}

Titan đọc các khai báo service, module và injection từ TypeScript decorator. Đối với cấu hình được phát hành, hãy bật `experimentalDecorators` và `emitDecoratorMetadata`, đồng thời import `reflect-metadata` trước khi bootstrap. Các token tường minh giúp định danh interface tại runtime. [Khởi động nhanh](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Tại sao lại xây dựng DI container riêng (Nexus)? {#why-a-custom-di-container-nexus}

Nexus quản lý các provider bên trong Titan. Một token xác định đối tượng cần resolve, một provider mô tả cách khởi tạo nó, và scope kiểm soát thời gian tồn tại của instance. Một database pool có thể tồn tại suốt vòng đời ứng dụng trong khi request context chỉ thuộc về một lời gọi duy nhất. [Khai báo provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Tại sao lại dùng MessagePack thay vì JSON trên đường truyền? {#why-messagepack-over-json-for-the-wire}

Giao thức nhị phân của Netron sử dụng MessagePack. Cả hai đầu phải thống nhất về các kiểu mở rộng (extension type) khi một giá trị cần biểu diễn nhiều hơn kiểu số, chuỗi, đối tượng hay mảng thông thường. Titan đăng ký codec cho các giá trị như `Date`, `Map` và `BigInt`. Kích thước sau mã hóa phụ thuộc vào thông điệp thực tế. [Kiểu truyền tải và mã mở rộng](./titan/netron/serialization.md)

### Tại sao chỉ dùng một daemon thay vì sidecar cho từng ứng dụng? {#why-one-daemon-not-per-app-sidecars}

Mỗi node cung cấp một control plane duy nhất cho các ứng dụng đã đăng ký. CLI và Console sử dụng Netron để đọc trạng thái và yêu cầu các thao tác vòng đời. Với cơ chế thực thi thường trú (resident execution), owner nắm giữ các tiến trình ứng dụng và guardian giám sát backend. Điều này cho phép việc thay thế backend vẫn giữ nguyên các ứng dụng đang chạy. [Kiến trúc node minh họa](./omnitron/architecture.md) · [Thay thế backend](./omnitron/backend-handoff.md)

### Tại sao lại dùng monorepo? {#why-monorepo}

Workspace cho phép người bảo trì thay đổi contract của một service, client của nó và các bài kiểm thử cùng lúc. Các ứng dụng ở các repository riêng biệt có thể phát hành các kiểu dùng chung dưới dạng một gói. Dù theo bố cục nào, bạn vẫn cần có kế hoạch tương thích khi client và server được triển khai độc lập. [Bố cục workspace](./foundations/monorepo.md)

### Titan đã sẵn sàng cho production chưa? {#is-titan-production-ready}

Hãy đánh giá các luồng mà ứng dụng của bạn phụ thuộc vào. Kiểm thử quá trình khởi động, tắt ứng dụng an toàn (graceful shutdown), các dependency gặp lỗi, migration và khôi phục dưới tải đại diện. Tài liệu hướng dẫn mức độ sẵn sàng liệt kê các bước kiểm tra, còn trang tương thích xác định các runtime được hỗ trợ. [Mức độ sẵn sàng cho production](./deployment/production-readiness.md) · [Khả năng tương thích](./reference/compatibility.md)

### Tại sao chưa có module X? {#why-isnt-there-x-module}

Trang [bản đồ module](./titan/modules/module-map.mdx) liệt kê các tích hợp đã phát hành và trách nhiệm của chúng. Đối với một năng lực đặc thù của ứng dụng, hãy khai báo các provider, dependency và vòng đời của nó như một Titan module. [Viết một module](./titan/modules-system/authoring-modules.md)

### Tôi có thể dùng Bun hoặc Deno không? {#can-i-use-bun-or-deno}

Daemon Omnitron chạy trên Node.js. Một số gói thư viện cũng kiểm thử một số API được chọn trên Bun và Deno. Hãy kiểm tra cặp gói và runtime mà ứng dụng của bạn import. [Phạm vi kiểm thử đa runtime](./testing/cross-runtime.md) · [Khả năng tương thích](./reference/compatibility.md)

### Chính sách giá / cấp phép hoạt động như thế nào? {#how-does-pricing--licensing-work}

Repository công khai của Omnitron được cấp phép theo giấy phép MIT. Giấy phép này quy định các điều khoản sử dụng và phân phối mã nguồn. Chi phí hosting, tên miền và bất kỳ dịch vụ bên ngoài nào bạn bật là các khoản chi phí riêng biệt. [Giấy phép](https://github.com/omnitron-dev/omni/blob/v0.4.47/LICENSE)

### Khi nào KHÔNG nên sử dụng stack này? {#when-should-i-not-use-this-stack}

Hãy chọn đúng các gói mà dự án của bạn cần. Lumen có thể phát hành một trang web tĩnh lên bất kỳ máy chủ web thông thường nào. Xec có thể chạy độc lập một tác vụ tự động hóa đơn lẻ. Trình duyệt có thể gọi Netron thông qua `netron-browser` mà không cần React. Supervisor chỉ phù hợp khi bạn muốn có một control plane liên tục cho các tiến trình và hạ tầng. [Các trường hợp sử dụng Lumen](./lumen/use-cases.md) · [Mẫu khởi tạo dự án](./omnitron/projects.md#choose-a-project) · [Khả năng tương thích](./reference/compatibility.md)

## Xử lý sự cố {#troubleshooting}

### Lỗi "Cannot resolve token X" {#cannot-resolve-token-x}

Container không tìm thấy provider cho token `X`. Các nguyên nhân:

| Nguyên nhân | Cách khắc phục |
| ----------- | -------------- |
| Module chưa được import | Thêm module đó vào `imports: [...]` của module cha |
| Thiếu provider | Thêm `{provide: TOKEN, useClass: ...}` vào `providers: [...]` |
| Phụ thuộc vòng (Circular dependency) | Kiểm tra chuỗi phụ thuộc và tách phần provider dùng chung ra hoặc thiết lập ranh giới (boundary) tường minh |
| Cài đặt hai phiên bản `@omnitron-dev/titan` | Chạy `pnpm why @omnitron-dev/titan` — kết quả phải chỉ báo về một phiên bản được phân giải duy nhất |
| Tham chiếu sai module (ví dụ: import ứng dụng `Foo` trong khi service nằm ở `Bar`) | Dùng `app.resolve(TOKEN)` để kiểm tra nội bộ, sau đó lần ngược lại các khai báo |

### Lỗi "Container class identity mismatch" {#container-class-identity-mismatch}

Bạn sẽ gặp lỗi này khi khởi chạy một ứng dụng ở chế độ module-worker của Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Nguyên nhân: ứng dụng đã ghim (pin) một phiên bản `@omnitron-dev/titan` khác với phiên bản của daemon, **hoặc** workspace có nhiều thư mục `node_modules` song song phân giải ra các phiên bản khác nhau.

Cách khắc phục: chạy `pnpm dedupe`, sau đó chạy `pnpm why @omnitron-dev/titan` — bắt buộc phải trả về một phiên bản được phân giải duy nhất. Nếu chưa được, hãy đồng bộ các dải `peerDependency` giữa các package.

### Ứng dụng khởi động được, nhưng request đầu tiên bị treo {#app-boots-but-first-request-hangs}

Nhiều khả năng một service nặng chưa được khởi tạo. Hãy tải trước (eager-load) trong `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Xem [Thực hành tốt nhất / Tải trước các service nặng](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher kích hoạt liên tục trong môi trường dev {#watcher-fires-constantly-in-dev}

Trước tiên hãy xác định loại watcher đang chạy. Các ứng dụng bootstrap sử dụng đồ thị import của esbuild; các ứng dụng chạy theo lệnh (command-based) sử dụng filesystem watcher. Theo mặc định, filesystem watcher bỏ qua các file test, thư viện phụ thuộc và thư mục output được sinh ra, bao gồm `node_modules`, `dist`, `.turbo`, `coverage` và `.next`.

Các mục bỏ qua bổ sung là **đoạn đường dẫn (path segment)**, không phải biểu thức glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Không dùng `**/dist/**`: đây không phải là một đoạn đường dẫn hợp lệ để khớp. Hãy kiểm tra đường dẫn bị thay đổi trong log và gỡ bỏ watcher dư thừa thay vì theo dõi output được sinh ra từ các package bên ngoài của một ứng dụng bootstrap. Xem [phát triển workspace dùng chung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Package workspace mã nguồn gốc gặp lỗi khi đọc định nghĩa bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Nếu một package export trực tiếp mã nguồn gốc import một module `.js` cùng cấp mà thực tế chỉ tồn tại dưới dạng TypeScript, việc nạp bằng Node thuần túy sẽ không đủ. Trình đọc định nghĩa phải biên dịch đồ thị workspace đó với cùng chính sách như bundler của ứng dụng. Các decorator và parameter property cũng đòi hỏi phải được biên dịch; việc chỉ đổi phần mở rộng import sẽ không đáp ứng được hợp đồng đó.

Hãy kiểm tra active owner cũng như backend bằng lệnh `omnitron backend status`. Quá trình chuyển giao backend (backend handoff) giữ nguyên mã đã nạp của owner. Hãy xác minh đường dẫn mã nguồn phát triển khớp với chính xác runtime của owner trước khi chạy các workload; mọi thao tác thay thế owner bắt buộc phải đi kèm kế hoạch tạm dừng và rollback cụ thể. Không sao chép các file JavaScript vào thư mục mã nguồn hoặc thay thế bằng một bản phát hành cố định trong khi vẫn khai báo rằng chế độ theo dõi mã nguồn backend đang được bật.

### Lỗi "Daemon already running" {#daemon-already-running}

Chạy `omnitron backend status` và `omnitron status` để xác định backend đang phục vụ, owner của nó và các ứng dụng đang chạy. Chỉ riêng ID tiến trình (PID) không thể xác định quyền sở hữu sau khi khởi động lại. Đối với một bản cập nhật runtime bị gián đoạn, hãy kiểm tra kế hoạch đã lưu bằng lệnh `omnitron runtime update status`; biên nhận của nó sẽ chỉ ra hành động khôi phục được hỗ trợ. [Vòng đời daemon](./omnitron/daemon.md) · [Cập nhật runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery bị chập chờn (flapping) {#heartbeat--discovery-flapping}

Xác định tầng đã báo mất kết nối. Lệnh `omnitron node check` kiểm tra kết nối của node đã đăng ký. Một ứng dụng sử dụng Titan Discovery tự duy trì heartbeat và TTL trong registry của mình. Hãy so sánh khoảng trễ heartbeat thực tế, độ trễ registry và giá trị TTL đã cấu hình trước khi thay đổi các ngưỡng. [Hướng dẫn tinh chỉnh TTL của Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build thất bại với lỗi "broken anchor" {#build-fails-with-broken-anchor}

Các liên kết Markdown trong Lumen sử dụng anchor ID được sinh tự động từ các tiêu đề. Nếu bạn liên kết đến `#someAnchor` nhưng tiêu đề là `## Some long heading`, anchor thực tế sẽ là `#some-long-heading`.

Cách khắc phục: đặt anchor khớp với slug được sinh tự động. Chạy lại quá trình build; thông báo cảnh báo sẽ hiển thị đường dẫn đã được phân giải.

### Component React render lại quá thường xuyên {#react-component-re-renders-too-often}

Trước tiên hãy phân biệt giữa một lượt render của React và một network request bằng bảng Network của trình duyệt. Netron React tạo cache key từ service, phương thức và các tham số đã được tuần tự hóa (serialize). Một mảng mới được cấp phát chứa cùng các giá trị vẫn có thể định danh cùng một query.

Nếu một request bị lặp lại, hãy kiểm tra key, tình trạng component bị remount, `staleTime`, invalidation và các thiết lập refetch. Nếu key và số lượng request vẫn ổn định, hãy dùng React profiler để tìm state hoặc lượt render của component cha đã thay đổi. [Các tùy chọn query cache và refetch](./frontend/netron/caching.md#cache-key)

### Lỗi TypeScript "Type X is not assignable to type Y" sau khi thay đổi phía server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

So sánh các tham số và kiểu trả về ở phía gọi với khai báo service mới. Cập nhật phía consumer và các bài test của nó theo đúng hợp đồng dự kiến. Nếu client và server được triển khai tách biệt, hãy tạo một bước chuyển tiếp tương thích trước khi bắt buộc sử dụng cấu trúc dữ liệu mới. [Hợp đồng service](./titan/netron/services.md)

### Lỗi "Maximum call stack exceeded" trong middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware bị đệ quy — thường do một middleware gọi `next()` rồi đi vào lại chính middleware đó (quên điều kiện chặn, thử lại vô hạn).

Cách khắc phục: giới hạn số lần thử lại, đảm bảo `next()` được gọi đúng một lần cho mỗi lần thực thi.

### Webapp hiển thị lỗi ChunkLoadError sau khi triển khai {#webapp-shows-chunkloaderror-after-deploy}

HTML cũ được cache trong trình duyệt của người dùng cố tải các JS chunk đã bị xóa từ bản build trước đó.

Cách khắc phục (kết hợp cả hai):
1. **Giữ các chunk có hash cũ trực tuyến qua các lần phát hành:** chuyển tiếp các asset của bản build trước vào pool asset tĩnh bất biến (immutable static asset pool) của host thông qua `omnitron --json fleet publish-assets` (hoặc `carryPreviousBuildForward` / `publishLocalAssets` — xem [Pool asset tĩnh bất biến](./omnitron/releases.md#immutable-static-asset-pools)), và trả về mã `404` thực sự kèm `Cache-Control: no-store` cho các asset bị thiếu thay vì trả về SPA HTML fallback.
2. **Khôi phục sạch sẽ trên trình duyệt:** sử dụng `useUpdateMonitor` / `isChunkLoadError` của Prism (hoặc một listener `error`/`unhandledrejection` toàn cục) để tải lại trang một lần mỗi phiên khi bundle đang chạy bị thay thế.

### Host ingress bị kẹt ở trạng thái `recoveryPending` hoặc xung đột generation {#host-ingress-recovery-pending}

Một lệnh `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover`, hoặc `remove` bị gián đoạn sẽ để lại một publication journal bền vững, hoặc một người vận hành khác đã tăng generation của host ingress trước khi lệnh apply của bạn chạy.

- Kiểm tra trạng thái trước tiên: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Nếu `recoveryPending` là true sau một sự cố crash hoặc reload thất bại, hãy đối soát journal một cách tường minh bằng `omnitron --json infra ingress recover` trước khi thử triển khai lại.
- Khi gặp xung đột generation, hãy đọc lại trạng thái, chạy lại `infra ingress validate` với `expectedGeneration` mới và chỉ áp dụng owner manifest `(project, stack, app)` của bạn. Xem [Public ingress thuộc sở hữu của host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Nâng cấp backend hoặc reload gateway cục bộ bị chặn sau gián đoạn {#backend-upgrade-recovery}

- Nếu một backend ứng viên gặp lỗi sau khi xuất bản chứng chỉ hoặc thoát ra dưới trạng thái giữ `unconfirmed`, hãy kiểm tra kế hoạch khôi phục bằng `omnitron backend installation --recovery` và `omnitron backend recover <checkpoint> --certified-candidate --check` (hoặc `omnitron backend recover --current-state --check`), sau đó chỉ áp dụng mã digest rà soát khớp (`--review <digest>`). Xem [Chuyển giao backend](./omnitron/backend-handoff.md).
- Nếu việc khởi động lại Docker cục bộ làm hỏng kết nối upstream của gateway, hãy xác minh và tải lại bằng `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Lỗi Redis "ECONNREFUSED" khi khởi động môi trường dev {#redis-econnrefused-on-dev-boot}

Container hạ tầng chưa được bật. Bạn có thể thực hiện một trong các cách sau:

- `omnitron up` (tự động cấp phát hạ tầng).
- `omnitron infra up` (chỉ bật hạ tầng).
- Kiểm tra bằng `omnitron infra status` (bí danh `ps`).

### Database migration bị khóa {#database-migration-locked}

Trình chạy không thể lấy được khóa migration. Hãy kiểm tra đợt triển khai đang diễn ra và xem trạng thái migration của cùng cơ sở dữ liệu đó. Trong PostgreSQL, `pg_locks` xác định các tiến trình đang giữ advisory lock và `pg_stat_activity` xác định phiên làm việc của chúng. Các advisory lock cấp phiên (session-level) được giải phóng khi kết nối đang giữ khóa kết thúc. `pg_advisory_unlock_all()` chỉ ảnh hưởng đến chính phiên gọi nó.

Hãy để migration đang chạy hoàn tất hoặc sử dụng quy trình khôi phục của đợt triển khai đang giữ quyền sở hữu. Sau khi tiến trình giữ khóa kết thúc, hãy xác minh lịch sử migration và checksum trước khi thử lại. [Migration trong Omnitron](./omnitron/migrations.md) · [Advisory lock trong PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Lỗi "Health probe times out" {#health-probe-times-out}

Endpoint health mất nhiều thời gian hơn mức `health.timeout` (mặc định 5 giây).

Các nguyên nhân:
- Probe thực hiện truy vấn DB trực tiếp — đáng lẽ nên dùng bản tóm tắt health đã được cache.
- Một chỉ báo (indicator) bị treo — chạy `omnitron health-check <app>` để xem báo cáo chi tiết từng probe và tìm chỉ báo chạy chậm.

Cách khắc phục: cache trước kết quả health; đặt timeout cho từng chỉ báo riêng lẻ.

### Lỗi "JWT expired" nhưng tôi vừa mới đăng nhập {#jwt-expired-but-i-just-signed-in}

Kiểm tra thời gian của bên xác minh đối chiếu với service cấp phát và so sánh các claim hết hạn (expiry) và bắt đầu có hiệu lực (start-of-validity) của token với dung sai lệch đồng hồ (skew tolerance) đã cấu hình. Chỉ xử lý token trong các công cụ đáng tin cậy của ứng dụng. Hãy khắc phục độ lệch đồng hồ trước, sau đó kiểm tra lại thời hạn của access-token và cơ chế làm mới (refresh). [Cấp phát và xoay vòng token](./auth/token-issuance.md)

### Lệnh CLI không trả về gì {#cli-command-returns-nothing}

Dùng `--json` để xem đầu ra thô. Hầu hết các lệnh sẽ ẩn đầu ra nếu không có gì để hiển thị.

```bash
omnitron --json status
```

### Pull request thất bại trên CI ở một bài test không liên quan {#pull-request-fails-ci-on-unrelated-test}

Kiểm tra trạng thái dùng chung giữa các bài test. Những nguyên nhân phổ biến:
- `vi.useFakeTimers()` không được khôi phục — bị rò rỉ sang bài test tiếp theo.
- Trạng thái mock singleton — gọi `vi.clearAllMocks()` trong `beforeEach`.
- Dữ liệu dòng DB còn sót lại từ một bài test không thực hiện rollback.
- Các thao tác ghi filesystem ra ngoài thư mục `tmp/`.

Chạy riêng bài test bị lỗi: `vitest run path/to/file.test.ts -t 'test name'`.

## Xem tiếp ở đâu {#where-to-look-next}

Nếu câu hỏi ở trên vẫn chưa giúp ích được:

| Triệu chứng | Trang tài liệu |
| ----------- | -------------- |
| Vấn đề đặc thù của module | Trang của module đó → mục "Anti-patterns" |
| Vấn đề RPC / truyền tải (wire) | [Các transport của Netron](./frontend/netron/transports.md) + [xử lý lỗi](./frontend/netron/errors.md) |
| Vấn đề xác thực (Auth) | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon không khởi động được | [Daemon](./omnitron/daemon.md) |
| Vấn đề kiểm thử (Test) | [Kiểm thử](./testing/index.md) |
| Chậm / CPU cao | [Khả năng quan sát (Observability)](./omnitron/observability.md) |
| Hạ tầng (Postgres/Redis) | [Hạ tầng](./omnitron/infrastructure.md) |
| Component hiển thị sai | [Các component của Prism](./frontend/prism/components.md) |
| Muốn đóng góp bản sửa lỗi | [Đóng góp](./community/contributing.md) |

## Xem thêm {#see-also}

- [So sánh](./comparison.md) — bối cảnh lý giải "tại sao lại chọn stack này"
- [Thực hành tốt nhất](./omnitron/best-practices.md) — các mẫu thiết kế giúp ngăn ngừa hầu hết các sự cố ở trên
- [Kiến trúc](./foundations/architecture.md) — cách các tầng kết hợp với nhau
