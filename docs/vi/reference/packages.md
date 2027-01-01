---
sidebar_position: 1
id: "vi/reference/packages"
slug: "/vi/docs/reference/packages"
title: "Danh mục gói"
description: "Mọi gói được phát hành từ monorepo, được nhóm theo vai trò."
locale: "vi"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Danh mục gói {#package-index}

Các gói này đến từ [registry Omnitron nội bộ](../getting-started/package-registry.md). Hãy cấu hình dự án của bạn và kiểm tra quyền đọc trước khi chạy các lệnh cài đặt.

Chọn gói dựa theo phần hệ thống bạn đang xây dựng. [Chỉ mục API](./api-index.mdx) liệt kê các điểm đầu vào công khai và các khai báo biểu tượng tại commit được lập chỉ mục. Đối với source SDK hoặc ứng dụng dùng kết hợp nhiều phiên bản, hãy xem [hướng dẫn tương thích](./compatibility.md) và [ranh giới cấu thành](../foundations/composition.md).

## Phía máy chủ / Backend {#server-side--backend}

### Framework cốt lõi {#core-framework}

| Gói | Mô tả | Bắt buộc? |
| --- | ----- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — DI, module, vòng đời, **Netron phía máy chủ tích hợp sẵn cả 4 transport (HTTP/WS/TCP/Unix)**, xác thực dữ liệu, xử lý lỗi | ✓ |

`@omnitron-dev/titan` là gói **tự hoàn chỉnh**. Netron phía máy chủ —
bao gồm mọi transport — được đóng gói sẵn bên trong dưới dạng subpath
export (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Không cần cài thêm gói nào cho máy chủ.

### Các module backend (tùy chọn) {#backend-modules-opt-in}

Các gói có thể cài đặt riêng lẻ từ cùng một bản phát hành của workspace. Hãy cài đặt các
peer được khai báo và các driver tùy chọn cho backend đã chọn; không suy luận khả năng
tương thích phiên bản độc lập từ ranh giới gói.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Xác thực JWT/JWKS (HS256 / RS256 / ES256), các preset shared-session, session-authority và `service-token`, transport cookie/bearer token và khôi phục quyền chủ sở hữu |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU và bộ điều hợp L2 tùy chọn do bên gọi cung cấp |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migration + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Khám phá dịch vụ dựa trên Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus trong tiến trình kèm lịch sử |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Probe kiểm tra sức khỏe và độ sẵn sàng (theo chuẩn k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Khóa phân tán Redis (Lua script, quyền sở hữu theo UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Dịch vụ tài liệu do Titan lưu trữ, lọc quyền truy cập, chỉnh sửa trực tiếp và bộ điều hợp MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Dịch vụ SMTP, template và worker SQL outbox bền vững tùy chọn |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Counter / gauge / histogram gốc và lưu trữ chuỗi thời gian; hỗ trợ xuất văn bản tùy chọn |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Gửi thông báo đa kênh + DLQ + nhắn tin rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Trình quản lý tiến trình / worker pool / tự động mở rộng quy mô |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis client (cluster, sentinel, các thực thể được đặt tên) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Bộ điều hợp đối tượng cục bộ và S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout có lưu trữ bền vững |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetry lưu trữ và chuyển tiếp (dựa trên WAL) |

## Phía trình duyệt / Frontend {#browser-side--frontend}

| Gói | Framework | Bắt buộc khi |
| --- | --------- | ------------ |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Không phụ thuộc framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bạn xây dựng browser client gọi đến backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Chỉ dành cho React** — lớp tùy chọn phía trên netron-browser | Frontend của bạn sử dụng React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Chỉ dành cho React** — hệ thống thiết kế MUI v9 | Frontend của bạn sử dụng React và bạn muốn dùng các thành phần dựng sẵn |

**Ma trận sử dụng:**

| Stack frontend | Cài đặt |
| -------------- | ------- |
| Vanilla JS / TypeScript | Chỉ `netron-browser` |
| Vue 3 | Chỉ `netron-browser` (bọc trong `reactive`/`ref`) |
| Svelte | Chỉ `netron-browser` (bọc trong store) |
| Solid | Chỉ `netron-browser` (bọc trong signal) |
| Angular | Chỉ `netron-browser` (bọc trong service / RxJS) |
| Lit | Chỉ `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ tùy chọn `prism`) |
| Web Worker | Chỉ `netron-browser` |

## Tài liệu và xuất bản (Lumen) {#documentation-and-publishing-lumen}

| Gói | Vai trò |
| --- | ------- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Trình biên dịch tài liệu tĩnh, đồ thị corpus, cổng xác minh, tìm kiếm Pagefind và CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Trình phân tích cú pháp Markdown/PDX, AST định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, sơ đồ và hợp đồng MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Bố cục tài liệu, hộp thoại tìm kiếm đã bản địa hóa và runtime hydrate island chọn lọc |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Di chuyển nội dung Docusaurus và đối chiếu hợp đồng route/anchor |

## Supervisor (tùy chọn) {#supervisor-opt-in}

| Gói | Mô tả |
| --- | ----- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Trình giám sát ứng dụng + CLI + giao diện web console + máy chủ MCP. Tùy chọn. Xem [Titan so với Omnitron](../foundations/titan-vs-omnitron.md). |

## Tiện ích dùng chung (không phụ thuộc framework) {#shared-utilities-framework-agnostic}

Các gói tập trung vào một chức năng cụ thể. Được sử dụng nội bộ bởi toàn bộ các gói
ở trên; có thể tái sử dụng trong các dự án không dùng Omnitron.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Vai trò, danh mục quyền và kiểm tra đã biên dịch không có phụ thuộc ngoài |
| [`@omnitron-dev/common`](../utilities/common.md) | Type predicate, trình trợ giúp promise, công cụ xử lý đối tượng, cấu trúc dữ liệu |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID duy nhất an toàn cho URL và chống xung đột |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter bất đồng bộ hỗ trợ parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack mở rộng hỗ trợ các kiểu JS gốc (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework cơ sở tri thức (nền tảng cho `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Tiện ích kiểm thử đa runtime (Node + Bun + Deno) |

### Thành phần nội bộ dùng chung {#shared-internals}

Có thêm hai gói tồn tại và được phát hành, nhưng bạn không cần cài đặt
trực tiếp gói nào trong số đó: cả `titan` và `netron-browser` đều phụ thuộc vào chúng, và
đó chính là mục tiêu — mỗi gói là một định nghĩa duy nhất thay cho việc trước đây từng có
hai bản sao trôi dạt khác nhau ở hai đầu đường truyền.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Các gói tin truyền tải, định nghĩa dịch vụ, định danh và hệ thống phân cấp lỗi dùng chung. Không có phụ thuộc ngoài |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Các thành phần HTTP cơ bản không phụ thuộc môi trường — trình quản lý cache, trình quản lý thử lại, trình tạo truy vấn, proxy yêu cầu có thể cấu hình |

Phiên bản của chúng thay đổi cùng với các gói sử dụng chúng; hãy ghim phiên bản của
các gói đó, không ghim trực tiếp những gói này.

Xem [Giao thức và các thành phần HTTP cơ bản](./protocol.md) để tìm hiểu về các gói này và
[Chỉ mục API](./api-index.mdx) để xem tất cả các điểm đầu vào được khai báo.

## Giấy phép {#license}

MIT cho mọi gói.

## Ma trận cài đặt {#install-matrices}

### Chỉ dịch vụ backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + browser client (mọi framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Toàn bộ nền tảng do Omnitron giám sát {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Xem thêm {#see-also}

- [Cài đặt](../getting-started/installation.md) — đường dẫn cài đặt chi tiết + subpath import
- [Titan so với Omnitron](../foundations/titan-vs-omnitron.md) — những gì chạy được khi không có Omnitron
- [Kiến trúc](../foundations/architecture.md) — cách các lớp cấu thành với nhau
- [So sánh](../comparison.md) — đối chiếu với các stack thay thế
