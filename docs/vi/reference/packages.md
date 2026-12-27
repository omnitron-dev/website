---
sidebar_position: 1
id: "vi/reference/packages"
slug: "/vi/docs/reference/packages"
title: "Danh mục gói"
description: "Tất cả các gói được phát hành từ monorepo, được phân nhóm theo vai trò."
locale: "vi"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Danh mục gói {#package-index}

Các gói này đến từ [registry riêng của Omnitron](../getting-started/package-registry.md). Hãy cấu hình dự án của bạn và kiểm tra quyền đọc trước khi chạy các lệnh cài đặt.

Hãy chọn gói theo thành phần của hệ thống mà bạn đang xây dựng. [Danh mục API](./api-index.mdx) liệt kê các điểm vào công khai và khai báo symbol tại commit được lập chỉ mục. Đối với source SDK hoặc ứng dụng sử dụng nhiều phiên bản kết hợp, hãy xem [hướng dẫn tương thích](./compatibility.md) và [ranh giới kết hợp](../foundations/composition.md).

## Phía máy chủ / Backend {#server-side--backend}

### Framework cốt lõi {#core-framework}

| Gói | Chức năng | Bắt buộc? |
| --- | --------- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend framework — DI, các module, vòng đời, **Netron phía máy chủ với đầy đủ 4 transport (HTTP/WS/TCP/Unix) tích hợp sẵn**, xác thực dữ liệu, xử lý lỗi | ✓ |

`@omnitron-dev/titan` là **độc lập và đầy đủ**. Netron phía máy chủ — bao gồm mọi transport — được đóng gói sẵn bên trong dưới dạng subpath export (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Không cần cài thêm gói nào khác cho máy chủ.

### Các module backend (tùy chọn) {#backend-modules-opt-in}

Các gói có thể cài đặt riêng lẻ từ cùng một bản phát hành workspace. Hãy cài đặt các peer dependency đã khai báo và các driver tùy chọn cho backend đã chọn; không suy diễn khả năng tương thích phiên bản độc lập từ ranh giới gói.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Xác thực JWT (HS256 / RS256 / ES256, JWKS, bộ nhớ đệm token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU và L2 adapter tùy chọn do bên gọi cung cấp |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migration + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Khám phá dịch vụ dựa trên Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus nội bộ tiến trình kèm lịch sử |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Kiểm tra health + readiness (theo chuẩn k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Khóa phân tán trên Redis (Lua script, quyền sở hữu bằng UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Dịch vụ tài liệu chạy trên Titan, lọc quyền truy cập, chỉnh sửa trực tiếp và adapter MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Dịch vụ SMTP, template và worker SQL outbox bền vững tùy chọn |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Bộ đếm / gauge / histogram gốc và lưu trữ chuỗi thời gian; hỗ trợ xuất văn bản tùy chọn |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Gửi thông báo đa kênh + DLQ + nhắn tin rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Trình quản lý tiến trình / worker pool / tự động mở rộng quy mô |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis client (cluster, sentinel, các instance đặt tên) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adapter lưu trữ đối tượng cục bộ và S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout có lưu trữ bền vững |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetry theo cơ chế store-and-forward (dựa trên WAL) |

## Phía trình duyệt / Frontend {#browser-side--frontend}

| Gói | Framework | Bắt buộc khi |
| --- | --------- | ------------ |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Không phụ thuộc framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bạn xây dựng client trình duyệt gọi đến backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Chỉ dành cho React** — lớp tùy chọn bên trên netron-browser | Frontend của bạn sử dụng React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Chỉ dành cho React** — hệ thống thiết kế MUI v9 | Frontend của bạn sử dụng React và bạn muốn dùng các thành phần dựng sẵn |

**Ma trận sử dụng:**

| Công nghệ Frontend | Cài đặt |
| ------------------ | ------- |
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
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Trình phân tích cú pháp Markdown/PDX, AST định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, biểu đồ và hợp đồng MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Bố cục tài liệu, hộp thoại tìm kiếm đa ngôn ngữ và runtime hydrate island chọn lọc |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Di chuyển nội dung Docusaurus và so sánh hợp đồng route/anchor |

## Trình giám sát (tùy chọn) {#supervisor-opt-in}

| Gói | Chức năng |
| --- | --------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Trình giám sát ứng dụng + CLI + bảng điều khiển web + máy chủ MCP. Tùy chọn. Xem [Titan và Omnitron](../foundations/titan-vs-omnitron.md). |

## Tiện ích dùng chung (không phụ thuộc framework) {#shared-utilities-framework-agnostic}

Các gói chuyên biệt. Được sử dụng nội bộ bởi toàn bộ các thành phần ở trên; có thể tái sử dụng trong các dự án không dùng Omnitron.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Vai trò, danh mục quyền và kiểm tra đã biên dịch không phụ thuộc bên thứ ba |
| [`@omnitron-dev/common`](../utilities/common.md) | Hàm kiểm tra kiểu, công cụ hỗ trợ promise, công cụ xử lý object, cấu trúc dữ liệu |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Định danh duy nhất an toàn cho URL và chống trùng lặp |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter bất đồng bộ hỗ trợ chạy song song/tuần tự/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack mở rộng hỗ trợ các kiểu JS gốc (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework cơ sở tri thức (nền tảng cho `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Tiện ích kiểm thử đa runtime (Node + Bun + Deno) |

### Thành phần nội bộ dùng chung {#shared-internals}

Còn hai gói khác tồn tại và được phát hành, nhưng bạn không cần cài đặt gói nào trong số đó: cả `titan` và `netron-browser` đều phụ thuộc vào chúng, và đó chính là mục đích — mỗi gói là một định nghĩa duy nhất thay cho cặp bản sao trước đây dễ bị lệch nhau ở hai đầu kết nối.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Gói tin truyền tải, định nghĩa dịch vụ, định danh và hệ thống phân cấp lỗi dùng chung. Không có dependency ngoài |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Các thành phần HTTP cơ bản không phụ thuộc môi trường — trình quản lý bộ nhớ đệm, trình quản lý thử lại, trình tạo truy vấn, proxy yêu cầu có thể cấu hình |

Phiên bản của chúng thay đổi theo các gói sử dụng chúng; hãy ghim phiên bản của các gói tiêu thụ đó, không ghim các gói này.

Xem [Giao thức và các thành phần HTTP cơ bản](./protocol.md) để tìm hiểu về các gói này và [Danh mục API](./api-index.mdx) để xem tất cả các điểm vào đã khai báo.

## Giấy phép {#license}

MIT cho mọi gói.

## Ma trận cài đặt {#install-matrices}

### Chỉ dịch vụ backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + client trình duyệt (bất kỳ framework nào) {#backend--browser-client-any-framework}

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

### Nền tảng đầy đủ được giám sát bởi Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Xem thêm {#see-also}

- [Cài đặt](../getting-started/installation.md) — chi tiết các cách cài đặt + subpath import
- [Titan và Omnitron](../foundations/titan-vs-omnitron.md) — những gì chạy được mà không cần Omnitron
- [Kiến trúc](../foundations/architecture.md) — cách các tầng kết hợp với nhau
- [So sánh](../comparison.md) — đối chiếu với các stack thay thế
