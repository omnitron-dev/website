---
sidebar_position: 4
id: "vi/troubleshooting"
slug: "/vi/docs/troubleshooting"
title: "Câu hỏi thường gặp + Khắc phục sự cố"
description: "Các câu hỏi thường gặp và những trở ngại phổ biến trong toàn bộ stack."
locale: "vi"
canonicalId: "troubleshooting"
canonicalSha256: "40d98bd36f424760"
---

# Câu hỏi thường gặp + Khắc phục sự cố {#faq-troubleshooting}

Đối với `E401`, thiếu phiên bản gói, lỗi toàn vẹn lockfile hoặc lỗi độ tuổi phát hành tối thiểu, hãy bắt đầu với [chẩn đoán registry](./getting-started/package-registry.md#troubleshooting).

Những câu hỏi và lỗi thường gặp nhất. Mỗi trang của từng module đều có một mục "Anti-patterns" — trang này tổng hợp các vấn đề xuyên suốt nhiều thành phần.

## Câu hỏi thường gặp {#faq}

### Tại sao lại dùng decorator? {#why-decorators}

Titan đọc các khai báo service, module và injection từ các TypeScript decorator. Với cấu hình đã công bố, hãy bật `experimentalDecorators`, `emitDecoratorMetadata` và import `reflect-metadata` trước khi khởi động (bootstrap). Các token tường minh giúp định danh interface tại thời điểm chạy (runtime). [Bắt đầu nhanh](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Tại sao lại dùng DI container tùy biến (Nexus)? {#why-a-custom-di-container-nexus}

Nexus quản lý các provider bên trong Titan. Một token xác định đối tượng cần phân giải (resolve), một provider mô tả cách khởi tạo đối tượng đó, và scope kiểm soát thời gian tồn tại của instance. Một database pool có thể tồn tại suốt vòng đời ứng dụng trong khi request context chỉ gắn với một lời gọi duy nhất. [Khai báo provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Tại sao dùng MessagePack thay vì JSON trên đường truyền? {#why-messagepack-over-json-for-the-wire}

Giao thức nhị phân của Netron sử dụng MessagePack. Cả hai đầu kết nối phải thống nhất về các kiểu mở rộng (extension type) khi một giá trị cần biểu diễn nhiều hơn kiểu số, chuỗi, object hoặc mảng thuần túy. Titan đăng ký các codec cho những giá trị như `Date`, `Map` và `BigInt`. Kích thước sau khi mã hóa phụ thuộc vào các thông điệp thực tế. [Kiểu dữ liệu truyền tải và mã mở rộng](./titan/netron/serialization.md)

### Tại sao dùng một daemon duy nhất thay vì các sidecar cho từng ứng dụng? {#why-one-daemon-not-per-app-sidecars}

Mỗi node cung cấp một control plane duy nhất cho các ứng dụng đã đăng ký. CLI và Console sử dụng Netron để đọc trạng thái và yêu cầu các thao tác vòng đời. Với chế độ thực thi thường trú (resident execution), owner giữ các tiến trình ứng dụng và guardian giám sát backend. Điều này cho phép thay thế backend mà vẫn giữ nguyên các ứng dụng đang chạy. [Kiến trúc node minh họa](./omnitron/architecture.md) · [Thay thế backend](./omnitron/backend-handoff.md)

### Tại sao lại dùng monorepo? {#why-monorepo}

Workspace cho phép người bảo trì thay đổi đồng thời hợp đồng dịch vụ (service contract), client và các bài kiểm thử của chúng cùng lúc. Các ứng dụng ở repository riêng biệt có thể xuất bản các kiểu dùng chung dưới dạng một package. Dù theo cấu trúc nào, bạn vẫn cần có kế hoạch tương thích khi client và server được triển khai độc lập. [Cấu trúc workspace](./foundations/monorepo.md)

### Titan đã sẵn sàng cho môi trường production chưa? {#is-titan-production-ready}

Hãy đánh giá các luồng xử lý mà ứng dụng của bạn phụ thuộc vào. Kiểm thử quá trình khởi động, tắt ứng dụng an toàn (graceful shutdown), lỗi phụ thuộc, migration và khả năng phục hồi dưới mức tải đại diện. Tài liệu hướng dẫn sẵn sàng liệt kê các mục cần kiểm tra, và trang tương thích xác định các runtime được hỗ trợ. [Mức độ sẵn sàng cho production](./deployment/production-readiness.md) · [Tính tương thích](./reference/compatibility.md)

### Tại sao chưa có module X? {#why-isnt-there-x-module}

[Bản đồ module](./titan/modules/module-map.mdx) liệt kê các tích hợp đã phát hành và trách nhiệm của chúng. Đối với tính năng đặc thù của ứng dụng, hãy khai báo các provider, dependency và vòng đời của nó dưới dạng một Titan module. [Viết một module](./titan/modules-system/authoring-modules.md)

### Tôi có thể dùng Bun hoặc Deno không? {#can-i-use-bun-or-deno}

Omnitron daemon chạy trên Node.js. Một số gói thư viện cũng kiểm thử các API chọn lọc trên Bun và Deno. Hãy kiểm tra cặp package và runtime mà ứng dụng của bạn import. [Phạm vi kiểm thử đa runtime](./testing/cross-runtime.md) · [Tính tương thích](./reference/compatibility.md)

### Chính sách giá / giấy phép hoạt động như thế nào? {#how-does-pricing--licensing-work}

Repository công khai của Omnitron sử dụng giấy phép MIT. Giấy phép này quy định các điều khoản cho việc sử dụng và phân phối mã nguồn. Chi phí hosting, tên miền và bất kỳ dịch vụ bên ngoài nào bạn kích hoạt đều được tính riêng. [Giấy phép](https://github.com/omnitron-dev/omni/blob/v0.4.49/LICENSE)

### Khi nào KHÔNG nên sử dụng stack này? {#when-should-i-not-use-this-stack}

Hãy chọn đúng những package mà dự án của bạn cần. Lumen có thể xuất bản một trang tĩnh lên bất kỳ web host thông thường nào. Xec có thể chạy độc lập một tác vụ tự động hóa đơn lẻ. Trình duyệt có thể gọi Netron thông qua `netron-browser` mà không cần React. Supervisor chỉ phù hợp khi bạn cần một control plane thường trực cho các tiến trình và hạ tầng. [Các trường hợp sử dụng Lumen](./lumen/use-cases.md) · [Khởi tạo dự án](./omnitron/projects.md#choose-a-project) · [Tính tương thích](./reference/compatibility.md)

## Khắc phục sự cố {#troubleshooting}

### Lỗi "Cannot resolve token X" {#cannot-resolve-token-x}

Container không tìm thấy provider cho token `X`. Các nguyên nhân:

| Nguyên nhân | Cách khắc phục |
| ----- | --- |
| Module chưa được import | Thêm module đó vào `imports: [...]` của module cha |
| Thiếu provider | Thêm `{provide: TOKEN, useClass: ...}` vào `providers: [...]` |
| Phụ thuộc vòng (circular dependency) | Kiểm tra chuỗi phụ thuộc và tách provider dùng chung hoặc tạo ranh giới rõ ràng |
| Cài đặt hai phiên bản `@omnitron-dev/titan` | Chạy `pnpm why @omnitron-dev/titan` — chỉ được báo về một phiên bản đã resolve |
| Tham chiếu sai module (ví dụ: import ứng dụng `Foo` trong khi service nằm ở `Bar`) | Dùng `app.resolve(TOKEN)` để kiểm tra nội bộ, sau đó lần theo các khai báo |

### Lỗi "Container class identity mismatch" {#container-class-identity-mismatch}

Bạn sẽ thấy lỗi này khi khởi chạy ứng dụng ở chế độ module-worker của Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Nguyên nhân: ứng dụng ghim một phiên bản `@omnitron-dev/titan` khác với daemon, **hoặc** workspace có các thư mục `node_modules` song song đang resolve ra các phiên bản khác nhau.

Cách khắc phục: chạy `pnpm dedupe`, sau đó chạy `pnpm why @omnitron-dev/titan` — kết quả phải trả về đúng một phiên bản đã resolve. Nếu chưa được, hãy căn chỉnh lại dải phiên bản peer-dependency giữa các package.

### Ứng dụng khởi động được, nhưng request đầu tiên bị treo {#app-boots-but-first-request-hangs}

Nhiều khả năng một service nặng vẫn chưa được khởi tạo. Hãy eager-load trong `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Xem [Thực hành tốt nhất / Eager-load các service nặng](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher kích hoạt liên tục trong môi trường dev {#watcher-fires-constantly-in-dev}

Trước tiên hãy xác định loại watcher đang chạy. Các ứng dụng bootstrap sử dụng đồ thị import của esbuild; các ứng dụng dựa trên lệnh (command-based) sử dụng filesystem watcher. Các tệp test, dependencies và thư mục output được sinh ra mặc định được filesystem watcher bỏ qua, bao gồm `node_modules`, `dist`, `.turbo`, `coverage` và `.next`.

Các mục bỏ qua bổ sung là **các phân đoạn đường dẫn (path segments)**, không phải biểu thức glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Không dùng `**/dist/**`: đây không phải là một phân đoạn khớp hợp lệ. Hãy kiểm tra đường dẫn thay đổi trong log và loại bỏ watcher dư thừa thay vì theo dõi output được sinh ra từ các package bên ngoài của ứng dụng bootstrap. Xem [phát triển workspace dùng chung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Package workspace dạng source gặp lỗi khi đọc định nghĩa bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Nếu một package export source-code có import một module `.js` cùng cấp mà chỉ tồn tại dưới dạng TypeScript, việc nạp bằng Node thuần là chưa đủ. Trình đọc định nghĩa (definition reader) phải biên dịch đồ thị workspace đó với cùng chính sách như trình đóng gói (bundler) của ứng dụng. Decorator và parameter properties cũng cần được biên dịch; chỉ đổi phần mở rộng import sẽ không đáp ứng được hợp đồng đó.

Hãy kiểm tra owner đang hoạt động cũng như backend bằng `omnitron backend status`. Quá trình chuyển giao backend (backend handoff) giữ nguyên mã đã nạp của owner. Hãy xác minh đường dẫn source phát triển khớp chính xác với runtime của owner trước khi khởi chạy các workload; mọi thao tác thay thế owner bắt buộc phải đi kèm kế hoạch tạm dừng và rollback cụ thể. Không sao chép các tệp JavaScript vào thư mục source hoặc thay thế bằng một bản release cố định trong khi vẫn khai báo rằng tính năng theo dõi source của backend đang được bật.

### Lỗi "Daemon already running" {#daemon-already-running}

Chạy `omnitron backend status` và `omnitron status` để xác định backend đang phục vụ, owner của nó và các ứng dụng đang chạy. Chỉ riêng process ID không thể xác định quyền sở hữu sau khi khởi động lại. Đối với một bản cập nhật runtime bị gián đoạn, hãy kiểm tra kế hoạch đã lưu bằng `omnitron runtime update status`; biên nhận (receipt) của nó sẽ chỉ rõ thao tác khôi phục được hỗ trợ. [Vòng đời daemon](./omnitron/daemon.md) · [Cập nhật runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery bị chập chờn {#heartbeat--discovery-flapping}

Xác định tầng đã báo cáo mất kết nối. `omnitron node check` kiểm tra kết nối tới node đã đăng ký. Một ứng dụng sử dụng Titan Discovery tự duy trì heartbeat và TTL riêng trong registry của nó. Hãy so sánh khoảng cách heartbeat thực tế, độ trễ registry và TTL đã cấu hình trước khi thay đổi các ngưỡng. [Tinh chỉnh Discovery TTL](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build thất bại với lỗi "broken anchor" {#build-fails-with-broken-anchor}

Các liên kết Markdown trong Lumen sử dụng ID neo tiêu đề (heading anchor ID) được suy ra từ chính tiêu đề. Nếu bạn liên kết đến `#someAnchor` nhưng tiêu đề là `## Some long heading`, neo tương ứng sẽ là `#some-long-heading`.

Cách khắc phục: khớp đúng với slug được tự động tạo. Chạy lại lệnh build; thông báo cảnh báo sẽ hiển thị đường dẫn đã resolve.

### React component re-render quá thường xuyên {#react-component-re-renders-too-often}

Trước tiên hãy phân biệt giữa một lần render của React và một network request bằng bảng Network của trình duyệt. Netron React tạo cache key từ service, method và các tham số đã tuần tự hóa (serialized arguments). Một mảng mới được cấp phát nhưng chứa cùng các giá trị vẫn có thể định danh cùng một truy vấn.

Nếu một request lặp lại, hãy kiểm tra key, số lần component remount, `staleTime`, cơ chế invalidation và các thiết lập refetch. Nếu key và số lượng request đều ổn định, hãy dùng React profiler để tìm state hoặc lần render của component cha đã thay đổi. [Cache truy vấn và tùy chọn refetch](./frontend/netron/caching.md#cache-key)

### Lỗi TypeScript "Type X is not assignable to type Y" sau khi thay đổi phía server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

So sánh tham số và kiểu trả về ở phía caller với khai báo service mới. Cập nhật phía consumer và các bài test của nó theo đúng hợp đồng dự kiến. Nếu client và server được deploy tách biệt, hãy đưa ra bước chuyển tiếp tương thích trước khi bắt buộc sử dụng cấu trúc mới. [Hợp đồng service](./titan/netron/services.md)

### Lỗi "Maximum call stack exceeded" trong middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware đệ quy — thường do một middleware gọi `next()` nhưng lại đi vào chính middleware đó (quên điều kiện chặn, retry vô hạn).

Cách khắc phục: giới hạn số lần retry, đảm bảo `next()` chỉ được gọi đúng một lần cho mỗi lượt thực thi.

### Webapp hiển thị ChunkLoadError sau khi deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML cũ được cache trong trình duyệt của người dùng cố gắng tải các JS chunk đã bị xóa từ bản build trước đó.

Cách khắc phục (kết hợp cả hai):
1. **Giữ các chunk có hash của bản trước tiếp tục hoạt động qua các bản release:** chuyển tiếp các asset của bản build trước vào pool static asset bất biến trên host thông qua `omnitron --json fleet publish-assets` (hoặc `carryPreviousBuildForward` / `publishLocalAssets` — xem [Pool static asset bất biến](./omnitron/releases.md#immutable-static-asset-pools)), và trả về mã `404` thực sự kèm `Cache-Control: no-store` cho các asset bị thiếu thay vì fallback về HTML của SPA.
2. **Khôi phục mượt mà trên trình duyệt:** dùng `useUpdateMonitor` / `isChunkLoadError` của Prism (hoặc listener toàn cục cho `error`/`unhandledrejection`) để tải lại trang một lần mỗi phiên khi bundle đang hoạt động đã bị thay thế.

### Host ingress bị kẹt ở trạng thái `recoveryPending` hoặc xung đột generation {#host-ingress-recovery-pending}

Một lệnh `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` hoặc `remove` bị gián đoạn sẽ để lại nhật ký xuất bản bền vững (durable publication journal), hoặc một người vận hành khác đã tăng generation của host ingress trước khi lệnh apply của bạn chạy.

- Kiểm tra trạng thái trước: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Nếu `recoveryPending` là true sau khi gặp sự cố crash hoặc reload thất bại, hãy chủ động đối soát nhật ký bằng `omnitron --json infra ingress recover` trước khi thử lại bất kỳ đợt deploy nào.
- Khi gặp xung đột generation, hãy đọc lại trạng thái, chạy lại `infra ingress validate` với `expectedGeneration` mới, và chỉ apply owner manifest `(project, stack, app)` của bạn. Xem [Public ingress do host quản lý](./omnitron/infrastructure.md#host-owned-public-ingress).

### Quá trình nâng cấp backend hoặc reload local gateway bị chặn sau khi gián đoạn {#backend-upgrade-recovery}

- Nếu một backend ứng viên (candidate backend) thất bại sau khi công bố chứng chỉ hoặc thoát trong trạng thái giữ `unconfirmed`, hãy kiểm tra kế hoạch khôi phục bằng `omnitron backend installation --recovery` và `omnitron backend recover <checkpoint> --certified-candidate --check` (hoặc `omnitron backend recover --current-state --check`), sau đó chỉ áp dụng đúng review digest khớp (`--review <digest>`). Xem [Chuyển giao backend](./omnitron/backend-handoff.md).
- Nếu việc khởi động lại Docker cục bộ làm hỏng kết nối upstream của gateway trên một checkout không thay đổi, hãy xem trước quá trình khôi phục bằng `omnitron stack revalidate <project> <stack> --checkout-restart` và áp dụng review digest khớp (`--review <sha256>`). Khi đồng thời áp dụng thay đổi `lua/*.lua` giữa hai Git SHA đầy đủ khác nhau, hãy xem trước bằng `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` và áp dụng với `--review <sha256>`.

### Redis báo "ECONNREFUSED" khi khởi động dev {#redis-econnrefused-on-dev-boot}

Container hạ tầng chưa được bật. Thực hiện một trong các cách sau:

- `omnitron up` (tự động cấp phát hạ tầng).
- `omnitron infra up` (chỉ bật hạ tầng).
- Kiểm tra `omnitron infra status` (bí danh `ps`).

### Database migration bị khóa {#database-migration-locked}

Trình chạy không thể lấy được khóa migration. Hãy kiểm tra đợt deploy đang diễn ra và xem xét trạng thái migration trên cùng database đó. Trong PostgreSQL, `pg_locks` xác định tiến trình giữ advisory lock và `pg_stat_activity` xác định session của chúng. Advisory lock ở cấp session sẽ được giải phóng khi kết nối đang giữ nó kết thúc. `pg_advisory_unlock_all()` chỉ có tác dụng trên chính session gọi hàm đó.

Hãy chờ migration đang chạy hoàn tất hoặc sử dụng quy trình khôi phục của đợt deploy đang sở hữu khóa. Sau khi tiến trình giữ khóa kết thúc, hãy xác minh lịch sử migration và các checksum trước khi thử lại. [Omnitron migrations](./omnitron/migrations.md) · [PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Lỗi "Health probe times out" {#health-probe-times-out}

Endpoint kiểm tra sức khỏe (health endpoint) mất nhiều thời gian hơn `health.timeout` (mặc định 5 giây).

Các nguyên nhân:
- Probe thực hiện một truy vấn DB thực sự — đáng lẽ phải dùng bản tóm tắt trạng thái sức khỏe đã cache.
- Một chỉ báo (indicator) bị treo — chạy `omnitron health-check <app>` để xem báo cáo chi tiết từng probe và tìm ra chỉ báo bị chậm.

Cách khắc phục: cache trước kết quả kiểm tra sức khỏe; thiết lập timeout riêng cho từng chỉ báo.

### Lỗi "JWT expired" dù vừa đăng nhập {#jwt-expired-but-i-just-signed-in}

Kiểm tra thời gian của bên xác minh so với service cấp phát và đối chiếu các claim thời hạn hết hiệu lực (expiry) và thời điểm bắt đầu hiệu lực (start-of-validity) của token với ngưỡng sai lệch đồng hồ (skew tolerance) đã cấu hình. Giữ token trong các công cụ đáng tin cậy của ứng dụng. Khắc phục độ lệch đồng hồ trước, sau đó xem lại thời gian sống của access-token và cơ chế xử lý refresh. [Cấp phát và luân chuyển token](./auth/token-issuance.md)

### Lệnh CLI không trả về kết quả {#cli-command-returns-nothing}

Dùng `--json` để xem đầu ra thô. Hầu hết các lệnh sẽ ẩn đầu ra nếu không có gì để hiển thị.

```bash
omnitron --json status
```

### Pull request thất bại trên CI ở một test không liên quan {#pull-request-fails-ci-on-unrelated-test}

Kiểm tra trạng thái dùng chung giữa các bài test. Các nguyên nhân phổ biến:
- `vi.useFakeTimers()` không được khôi phục — rò rỉ sang test tiếp theo.
- Trạng thái mock singleton — dùng `vi.clearAllMocks()` trong `beforeEach`.
- Bản ghi DB còn sót lại từ một test không rollback.
- Ghi file ra hệ thống tệp bên ngoài thư mục `tmp/`.

Chạy cô lập bài test bị lỗi: `vitest run path/to/file.test.ts -t 'test name'`.

## Nên xem tiếp ở đâu {#where-to-look-next}

Nếu các câu hỏi trên vẫn chưa giúp được bạn:

| Triệu chứng | Trang |
| ------- | ---- |
| Vấn đề riêng theo module | Trang của module đó → mục "Anti-patterns" |
| Vấn đề RPC / giao thức truyền tải | [Các transport của Netron](./frontend/netron/transports.md) + [lỗi](./frontend/netron/errors.md) |
| Vấn đề xác thực | [Xác thực & RBAC](./omnitron/auth-rbac.md) |
| Daemon không khởi động được | [Daemon](./omnitron/daemon.md) |
| Vấn đề kiểm thử | [Kiểm thử](./testing/index.md) |
| Chậm / CPU cao | [Khả năng quan sát (Observability)](./omnitron/observability.md) |
| Hạ tầng (Postgres/Redis) | [Hạ tầng](./omnitron/infrastructure.md) |
| Component render sai | [Các component của Prism](./frontend/prism/components.md) |
| Muốn đóng góp bản sửa lỗi | [Đóng góp](./community/contributing.md) |

## Xem thêm {#see-also}

- [So sánh](./comparison.md) — bối cảnh giải thích "vì sao chọn stack này"
- [Thực hành tốt nhất](./omnitron/best-practices.md) — các mẫu thiết kế giúp ngăn ngừa phần lớn các vấn đề trên
- [Kiến trúc](./foundations/architecture.md) — cách các tầng kết hợp với nhau
