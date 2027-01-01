---
sidebar_position: 4
id: "vi/troubleshooting"
slug: "/vi/docs/troubleshooting"
title: "Câu hỏi thường gặp + Xử lý sự cố"
description: "Các câu hỏi thường gặp và những vướng mắc phổ biến trên toàn bộ stack."
locale: "vi"
canonicalId: "troubleshooting"
canonicalSha256: "bbb794b5c7288622"
---

# Câu hỏi thường gặp + Xử lý sự cố {#faq-troubleshooting}

Đối với lỗi `E401`, thiếu phiên bản gói, tính toàn vẹn lockfile hoặc lỗi độ tuổi phát hành tối thiểu, hãy bắt đầu với [chẩn đoán registry](./getting-started/package-registry.md#troubleshooting).

Những câu hỏi và lỗi xuất hiện thường xuyên nhất. Mỗi trang của từng module
đều có một mục "Anti-patterns" riêng — trang này tổng hợp
các vấn đề xuyên suốt nhiều thành phần.

## Câu hỏi thường gặp {#faq}

### Tại sao lại dùng decorator? {#why-decorators}

Titan đọc các khai báo service, module và injection từ các TypeScript decorator. Với cấu hình đã phát hành, hãy bật `experimentalDecorators` và `emitDecoratorMetadata`, đồng thời import `reflect-metadata` trước khi khởi động (bootstrapping). Các token tường minh giúp định danh interface tại thời điểm chạy. [Bắt đầu nhanh](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Tại sao lại dùng DI container tùy biến (Nexus)? {#why-a-custom-di-container-nexus}

Nexus quản lý các provider bên trong Titan. Một token xác định đối tượng cần resolve, một provider mô tả cách khởi tạo nó, và scope kiểm soát thời gian tồn tại của instance đó. Một database pool có thể tồn tại suốt vòng đời ứng dụng trong khi ngữ cảnh request chỉ gắn với một lượt gọi. [Khai báo provider](./titan/di/providers.md) · [Scopes](./titan/di/scopes.md)

### Tại sao lại chọn MessagePack thay vì JSON cho giao thức truyền tải? {#why-messagepack-over-json-for-the-wire}

Giao thức nhị phân của Netron sử dụng MessagePack. Cả hai đầu kết nối phải thống nhất về các kiểu mở rộng (extension types) khi một giá trị vượt ra ngoài số, chuỗi, object hoặc mảng thông thường. Titan đăng ký sẵn codec cho các giá trị như `Date`, `Map` và `BigInt`. Kích thước sau khi mã hóa phụ thuộc vào các thông điệp thực tế. [Các kiểu truyền tải và mã mở rộng](./titan/netron/serialization.md)

### Tại sao dùng một daemon duy nhất thay vì sidecar cho từng ứng dụng? {#why-one-daemon-not-per-app-sidecars}

Mỗi node cung cấp một control plane duy nhất cho các ứng dụng đã đăng ký. CLI và Console sử dụng Netron để đọc trạng thái và yêu cầu thực hiện các thao tác vòng đời. Với mô hình resident execution, owner nắm giữ các tiến trình ứng dụng và guardian giám sát backend. Điều này cho phép thay thế backend mà vẫn giữ nguyên các ứng dụng đang chạy. [Kiến trúc node minh họa](./omnitron/architecture.md) · [Thay thế backend](./omnitron/backend-handoff.md)

### Tại sao lại sử dụng monorepo? {#why-monorepo}

Workspace cho phép người bảo trì thay đổi đồng thời service contract, client của nó và các bài kiểm thử liên quan. Các ứng dụng ở các repository tách biệt có thể xuất bản các kiểu dùng chung thành một gói riêng. Dù chọn cách bố trí nào, bạn vẫn cần kế hoạch tương thích khi client và server triển khai độc lập. [Bố cục workspace](./foundations/monorepo.md)

### Titan đã sẵn sàng cho môi trường production chưa? {#is-titan-production-ready}

Hãy đánh giá các luồng thực thi mà ứng dụng của bạn phụ thuộc vào. Kiểm tra quá trình khởi động, tắt ứng dụng an toàn (graceful shutdown), lỗi phụ thuộc, migration và khả năng phục hồi dưới mức tải đại diện. Hướng dẫn sẵn sàng vận hành liệt kê các mục cần kiểm tra, và trang tương thích xác định các runtime được hỗ trợ. [Mức độ sẵn sàng cho production](./deployment/production-readiness.md) · [Khả năng tương thích](./reference/compatibility.md)

### Tại sao không có module X? {#why-isnt-there-x-module}

[Bản đồ module](./titan/modules/module-map.mdx) liệt kê các tích hợp đã phát hành cùng trách nhiệm của chúng. Đối với một tính năng đặc thù của ứng dụng, hãy khai báo các provider, dependency và vòng đời của nó dưới dạng một Titan module. [Viết một module](./titan/modules-system/authoring-modules.md)

### Tôi có thể sử dụng Bun hoặc Deno không? {#can-i-use-bun-or-deno}

Omnitron daemon chạy trên Node.js. Một số gói thư viện cũng kiểm thử một vài API nhất định trên Bun và Deno. Hãy kiểm tra cặp gói và runtime mà ứng dụng của bạn import. [Phạm vi hỗ trợ đa runtime](./testing/cross-runtime.md) · [Khả năng tương thích](./reference/compatibility.md)

### Chính sách giá / cấp phép hoạt động như thế nào? {#how-does-pricing--licensing-work}

Repository công khai của Omnitron được cấp phép theo giấy phép MIT. Giấy phép này quy định các điều khoản sử dụng và phân phối mã nguồn. Chi phí hosting, tên miền và mọi dịch vụ bên ngoài mà bạn kích hoạt được tính riêng. [Giấy phép](https://github.com/omnitron-dev/omni/blob/v0.4.45/LICENSE)

### Khi nào KHÔNG nên sử dụng stack này? {#when-should-i-not-use-this-stack}

Hãy chọn đúng những gói mà dự án của bạn cần. Lumen có thể xuất bản một trang web tĩnh lên web host thông thường. Xec có thể chạy độc lập một tác vụ tự động hóa đơn lẻ. Trình duyệt có thể gọi Netron thông qua `netron-browser` mà không cần React. Supervisor chỉ phù hợp khi bạn cần một control plane bền vững cho các tiến trình và hạ tầng. [Các trường hợp sử dụng Lumen](./lumen/use-cases.md) · [Mẫu khởi tạo dự án](./omnitron/projects.md#choose-a-project) · [Khả năng tương thích](./reference/compatibility.md)

## Xử lý sự cố {#troubleshooting}

### Lỗi "Cannot resolve token X" {#cannot-resolve-token-x}

Container không thể tìm thấy provider cho token `X`. Nguyên nhân:

| Nguyên nhân | Cách khắc phục |
| ----- | --- |
| Chưa import module | Thêm module vào `imports: [...]` của module cha |
| Thiếu provider | Thêm `{provide: TOKEN, useClass: ...}` vào `providers: [...]` |
| Phụ thuộc vòng (circular dependency) | Kiểm tra đường dẫn phụ thuộc và tách provider dùng chung hoặc tạo ranh giới rõ ràng |
| Cài đặt hai phiên bản `@omnitron-dev/titan` | `pnpm why @omnitron-dev/titan` — phải báo cáo một phiên bản được phân giải duy nhất |
| Tham chiếu sai module (ví dụ: import ứng dụng `Foo` trong khi service nằm ở `Bar`) | Dùng `app.resolve(TOKEN)` để kiểm tra cấu trúc nội bộ, sau đó lần theo các khai báo |

### Lỗi "Container class identity mismatch" {#container-class-identity-mismatch}

Bạn sẽ gặp lỗi này khi khởi chạy ứng dụng ở chế độ module-worker của Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Nguyên nhân: ứng dụng đang ghim một phiên bản `@omnitron-dev/titan` khác với daemon, **hoặc** workspace có các thư mục `node_modules` song song phân giải khác nhau.

Cách khắc phục: chạy `pnpm dedupe`, sau đó `pnpm why @omnitron-dev/titan` — lệnh này phải trả về một phiên bản được phân giải duy nhất. Nếu không, hãy đồng bộ dải phiên bản peer-dependency giữa các package.

### Ứng dụng khởi động được, nhưng request đầu tiên bị treo {#app-boots-but-first-request-hangs}

Rất có thể một service nặng chưa được khởi tạo. Hãy eager-load trong `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Xem [Thực hành tốt nhất / Eager-loading các service nặng](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher kích hoạt liên tục trong môi trường dev {#watcher-fires-constantly-in-dev}

Trước tiên hãy xác định loại watcher đang chạy. Các ứng dụng dạng bootstrap sử dụng đồ thị import của esbuild; các ứng dụng chạy theo lệnh (command-based) sử dụng filesystem watcher. Theo mặc định, filesystem watcher bỏ qua các tệp kiểm thử, dependency và thư mục đầu ra được sinh tự động, bao gồm `node_modules`, `dist`, `.turbo`, `coverage` và `.next`.

Các mục bỏ qua bổ sung là **các phân đoạn đường dẫn (path segments)**, không phải biểu thức glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Không dùng `**/dist/**`: đó không phải là một phân đoạn khớp hợp lệ. Hãy kiểm tra đường dẫn thay đổi trong log và gỡ bỏ watcher dư thừa thay vì theo dõi đầu ra sinh tự động từ các package bên ngoài của ứng dụng bootstrap. Xem [phát triển workspace dùng chung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Package mã nguồn trong workspace bị lỗi khi đọc định nghĩa bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Nếu một package xuất mã nguồn trực tiếp (source-exporting package) import một module `.js` cùng cấp mà thực tế chỉ tồn tại dưới dạng TypeScript, việc tải bằng Node thuần túy là không đủ. Trình đọc định nghĩa phải biên dịch đồ thị workspace đó theo cùng chính sách với bundler của ứng dụng. Decorator và parameter property cũng yêu cầu biên dịch; chỉ thay đổi phần mở rộng trong câu lệnh import sẽ không giải quyết được giao ước đó.

Kiểm tra owner đang hoạt động cũng như backend bằng lệnh `omnitron backend status`. Quá trình chuyển giao backend (backend handoff) giữ nguyên mã đã được tải của owner. Hãy xác minh đường dẫn mã nguồn phát triển khớp với đúng runtime của owner trước khi khởi chạy workload; mọi thao tác thay thế owner cần thiết phải có kế hoạch tạm dừng và rollback cụ thể. Không sao chép tệp JavaScript vào thư mục mã nguồn hoặc thay thế bằng một bản phát hành cố định trong khi vẫn tuyên bố rằng tính năng theo dõi mã nguồn của backend đang được bật.

### Lỗi "Daemon already running" {#daemon-already-running}

Chạy `omnitron backend status` và `omnitron status` để xác định backend đang phục vụ, owner của nó và các ứng dụng đang chạy. Chỉ riêng mã định danh tiến trình (PID) không thể xác lập quyền sở hữu sau khi khởi động lại. Đối với bản cập nhật runtime bị gián đoạn, hãy kiểm tra kế hoạch đã lưu bằng `omnitron runtime update status`; biên nhận của nó sẽ chỉ rõ thao tác khôi phục được hỗ trợ. [Vòng đời daemon](./omnitron/daemon.md) · [Cập nhật runtime](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery bị chập chờn (flapping) {#heartbeat--discovery-flapping}

Xác định tầng đã báo cáo sự cố mất kết nối. Lệnh `omnitron node check` kiểm tra kết nối của node đã đăng ký. Một ứng dụng sử dụng Titan Discovery sẽ tự duy trì heartbeat và TTL riêng trong registry của nó. Hãy so sánh khoảng cách heartbeat thực tế, độ trễ registry và TTL đã cấu hình trước khi thay đổi các ngưỡng. [Tinh chỉnh TTL cho Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build thất bại với lỗi "broken anchor" {#build-fails-with-broken-anchor}

Liên kết Markdown trong Lumen sử dụng ID neo (anchor ID) của tiêu đề được suy ra từ nội dung tiêu đề. Nếu bạn liên kết tới `#someAnchor` nhưng tiêu đề là `## Some long heading`, thì anchor thực tế là `#some-long-heading`.

Cách khắc phục: dùng đúng slug được tạo tự động. Chạy lại quá trình build; cảnh báo sẽ hiển thị đường dẫn đã được phân giải.

### Component React re-render quá thường xuyên {#react-component-re-renders-too-often}

Trước tiên, hãy phân biệt giữa một lượt render của React và một request mạng bằng bảng Network của trình duyệt. Netron React tạo cache key từ service, method và các đối số đã được tuần tự hóa. Một mảng mới được cấp phát nhưng chứa các giá trị giống hệt nhau vẫn có thể trỏ tới cùng một truy vấn.

Nếu một request bị lặp lại, hãy kiểm tra key, việc remount component, `staleTime`, cơ chế invalidation và các tùy chọn refetch. Nếu key và số lượng request đều ổn định, hãy dùng React profiler để tìm state hoặc lượt render của component cha đã thay đổi. [Bộ nhớ đệm truy vấn và tùy chọn refetch](./frontend/netron/caching.md#cache-key)

### Lỗi TypeScript "Type X is not assignable to type Y" sau khi thay đổi server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

So sánh các đối số và kiểu trả về ở phía gọi hàm với khai báo service mới. Cập nhật phía consumer và các bài kiểm thử của nó theo giao ước dự kiến. Nếu client và server được triển khai tách biệt, hãy thêm bước chuyển tiếp tương thích trước khi bắt buộc sử dụng cấu trúc mới. [Giao ước service](./titan/netron/services.md)

### Lỗi "Maximum call stack exceeded" trong middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware bị đệ quy — thường do một middleware gọi `next()` nhưng lại đi vào chính middleware đó (quên điều kiện chặn, thử lại vô hạn).

Cách khắc phục: giới hạn số lần thử lại, đảm bảo `next()` chỉ được gọi đúng một lần cho mỗi lượt thực thi.

### Ứng dụng web báo lỗi ChunkLoadError sau khi triển khai {#webapp-shows-chunkloaderror-after-deploy}

Tệp HTML cũ được lưu đệm trong trình duyệt của người dùng đang cố tải các chunk JS đã bị xóa từ bản build trước.

Cách khắc phục (kết hợp cả hai):
1. **Giữ các chunk có hash của bản trước khả dụng qua nhiều lần phát hành:** chuyển tiếp các tài nguyên của bản build trước vào kho tài nguyên tĩnh bất biến của máy chủ thông qua `omnitron --json fleet publish-assets` (hoặc `carryPreviousBuildForward` / `publishLocalAssets` — xem [Kho tài nguyên tĩnh bất biến](./omnitron/releases.md#immutable-static-asset-pools)), và trả về mã `404` thực sự kèm `Cache-Control: no-store` cho các tài nguyên bị thiếu thay vì trả về trang HTML dự phòng của SPA.
2. **Khôi phục mượt mà trên trình duyệt:** sử dụng `useUpdateMonitor` / `isChunkLoadError` của Prism (hoặc bộ lắng nghe sự kiện toàn cục `error`/`unhandledrejection`) để tải lại trang một lần mỗi phiên khi bundle đang chạy bị thay thế.

### Ingress của máy chủ bị kẹt ở trạng thái `recoveryPending` hoặc xung đột thế hệ (generation conflict) {#host-ingress-recovery-pending}

Các lệnh `omnitron infra ingress apply`, `remove` hoặc `takeover` bị gián đoạn sẽ để lại một nhật ký phát hành bền vững (durable publication journal), hoặc một người vận hành khác đã tăng generation của host ingress trước khi lệnh apply của bạn chạy.

- Kiểm tra trạng thái trước: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Nếu `recoveryPending` là true sau khi gặp sự cố sập tiến trình hoặc tải lại thất bại, hãy đối soát nhật ký một cách tường minh bằng `omnitron --json infra ingress recover` trước khi thử lại bất kỳ đợt triển khai nào.
- Khi gặp xung đột generation, hãy đọc lại trạng thái, chạy lại `infra ingress validate` với `expectedGeneration` mới, và chỉ áp dụng manifest thuộc quyền sở hữu `(project, stack, app)` của bạn. Xem [Ingress công khai do máy chủ quản lý](./omnitron/infrastructure.md#host-owned-public-ingress).

### Quá trình nâng cấp backend hoặc tải lại gateway cục bộ bị chặn sau sự cố gián đoạn {#backend-upgrade-recovery}

- Nếu một backend ứng viên (candidate backend) thất bại sau khi công bố chứng chỉ hoặc thoát trong trạng thái giữ `unconfirmed`, hãy kiểm tra kế hoạch khôi phục bằng `omnitron backend installation --recovery` và `omnitron backend recover <checkpoint> --certified-candidate --check` (hoặc `omnitron backend recover --current-state --check`), sau đó chỉ áp dụng mã băm đánh giá khớp (`--review <digest>`). Xem [Chuyển giao backend](./omnitron/backend-handoff.md).
- Nếu việc khởi động lại Docker cục bộ làm đứt kết nối upstream của gateway, hãy xác minh và tải lại bằng `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Lỗi Redis "ECONNREFUSED" khi khởi động dev {#redis-econnrefused-on-dev-boot}

Container hạ tầng chưa được khởi động. Bạn có thể:

- Chạy `omnitron up` (tự động cấp phát hạ tầng).
- Chạy `omnitron infra up` (chỉ khởi động hạ tầng).
- Kiểm tra bằng `omnitron infra status` (bí danh `ps`).

### Migration cơ sở dữ liệu bị khóa {#database-migration-locked}

Trình chạy (runner) không thể giành được khóa migration. Hãy kiểm tra đợt triển khai đang diễn ra và xem xét trạng thái migration trên cùng cơ sở dữ liệu đó. Trong PostgreSQL, `pg_locks` cho biết tiến trình đang giữ advisory lock và `pg_stat_activity` xác định phiên làm việc tương ứng. Các advisory lock cấp phiên (session-level) sẽ được giải phóng khi kết nối nắm giữ nó kết thúc. Hàm `pg_advisory_unlock_all()` chỉ tác động lên chính phiên gọi nó.

Hãy đợi migration đang chạy hoàn tất hoặc sử dụng quy trình khôi phục của đợt triển khai đang giữ khóa. Sau khi tiến trình giữ khóa kết thúc, hãy xác minh lịch sử migration và checksum trước khi thử lại. [Migration trong Omnitron](./omnitron/migrations.md) · [Advisory lock trong PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Lỗi "Health probe times out" {#health-probe-times-out}

Endpoint kiểm tra sức khỏe mất nhiều thời gian hơn `health.timeout` (mặc định 5 giây).

Nguyên nhân:
- Probe thực hiện truy vấn DB trực tiếp — nên dùng bản tóm tắt trạng thái sức khỏe đã lưu đệm.
- Một chỉ báo (indicator) bị treo — chạy `omnitron health-check <app>` để xem báo cáo chi tiết từng probe và tìm ra chỉ báo bị chậm.

Cách khắc phục: lưu đệm trước kết quả kiểm tra sức khỏe; thiết lập timeout riêng cho từng chỉ báo.

### Lỗi "JWT expired" dù vừa mới đăng nhập {#jwt-expired-but-i-just-signed-in}

Kiểm tra đồng hồ của bên xác thực so với service cấp phát và đối chiếu các claim về thời điểm hết hạn (expiry) cũng như thời điểm bắt đầu có hiệu lực của token với ngưỡng sai lệch đồng hồ (skew tolerance) đã cấu hình. Giữ token trong các công cụ đáng tin cậy của ứng dụng. Xử lý độ lệch đồng hồ trước, sau đó kiểm tra lại thời gian sống của access token và luồng làm mới token. [Cấp phát và xoay vòng token](./auth/token-issuance.md)

### Lệnh CLI không trả về kết quả nào {#cli-command-returns-nothing}

Sử dụng `--json` để xem đầu ra thô. Hầu hết các lệnh sẽ ẩn đầu ra nếu không có gì để hiển thị.

```bash
omnitron --json status
```

### Pull-request thất bại CI ở một bài kiểm thử không liên quan {#pull-request-fails-ci-on-unrelated-test}

Kiểm tra trạng thái dùng chung giữa các bài kiểm thử. Các nguyên nhân phổ biến:
- `vi.useFakeTimers()` chưa được khôi phục — rò rỉ sang bài kiểm thử tiếp theo.
- Trạng thái mock singleton — thêm `vi.clearAllMocks()` trong `beforeEach`.
- Bản ghi DB còn sót lại từ một bài kiểm thử không thực hiện rollback.
- Thao tác ghi hệ thống tệp ra ngoài thư mục `tmp/`.

Chạy riêng bài kiểm thử bị lỗi: `vitest run path/to/file.test.ts -t 'test name'`.

## Nơi tra cứu tiếp theo {#where-to-look-next}

Nếu các mục trên chưa giải quyết được vấn đề:

| Triệu chứng | Trang tài liệu |
| ------- | ---- |
| Vấn đề riêng theo module | Trang của module đó → mục "Anti-patterns" |
| Vấn đề RPC / giao thức truyền tải | [Các transport của Netron](./frontend/netron/transports.md) + [xử lý lỗi](./frontend/netron/errors.md) |
| Vấn đề xác thực (Auth) | [Xác thực & RBAC](./omnitron/auth-rbac.md) |
| Daemon không khởi động | [Daemon](./omnitron/daemon.md) |
| Vấn đề kiểm thử | [Kiểm thử](./testing/index.md) |
| Chậm / CPU cao | [Khả năng quan sát (Observability)](./omnitron/observability.md) |
| Hạ tầng (Postgres/Redis) | [Hạ tầng](./omnitron/infrastructure.md) |
| Component hiển thị sai | [Các component Prism](./frontend/prism/components.md) |
| Muốn đóng góp bản sửa lỗi | [Đóng góp](./community/contributing.md) |

## Xem thêm {#see-also}

- [So sánh](./comparison.md) — bối cảnh cho câu hỏi "tại sao lại chọn stack này"
- [Thực hành tốt nhất](./omnitron/best-practices.md) — các mẫu thiết kế giúp phòng tránh hầu hết các sự cố nêu trên
- [Kiến trúc](./foundations/architecture.md) — cách các tầng kết hợp với nhau
