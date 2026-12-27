---
sidebar_position: 1
id: "vi/reference/packages"
slug: "/vi/docs/reference/packages"
title: "Danh mục gói"
description: "Mọi gói được phát hành từ monorepo, được phân nhóm theo vai trò."
locale: "vi"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Danh mục gói {#package-index}

Các gói này đến từ [registry Omnitron riêng tư](../getting-started/package-registry.md). Hãy cấu hình dự án của bạn và kiểm tra quyền đọc trước khi chạy các lệnh cài đặt.

Hãy chọn gói theo phần hệ thống mà bạn đang xây dựng. [Chỉ mục API](./api-index.mdx) liệt kê các điểm vào công khai và khai báo ký hiệu tại commit được lập chỉ mục. Đối với source SDK hoặc ứng dụng hỗn hợp phiên bản, hãy kiểm tra [hướng dẫn tương thích](./compatibility.md) và [ranh giới kết hợp](../foundations/composition.md).

## Phía máy chủ / Backend {#server-side--backend}

### Framework cốt lõi {#core-framework}

| Gói | Mô tả | Bắt buộc? |
| --- | ----- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — DI, module, vòng đời, **Netron phía máy chủ tích hợp sẵn cả 4 giao thức truyền tải (HTTP/WS/TCP/Unix)**, xác thực dữ liệu, lỗi | ✓ |

`@omnitron-dev/titan` có tính **tự chủ hoàn toàn**. Netron phía máy chủ
— bao gồm mọi giao thức truyền tải — được đóng gói sẵn bên trong dưới dạng subpath
export (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Không cần thêm gói nào khác cho phía máy chủ.

### Các module backend (tùy chọn) {#backend-modules-opt-in}

Các gói có thể cài đặt riêng lẻ từ cùng một bản phát hành workspace. Hãy cài đặt các
peer dependency đã khai báo và các driver tùy chọn cho backend được chọn; không suy diễn khả năng
tương thích phiên bản độc lập từ ranh giới gói.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Xác thực JWT (HS256 / RS256 / ES256, JWKS, bộ nhớ đệm token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU và bộ điều hợp L2 tùy chọn do bên gọi cung cấp |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migration + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Khám phá dịch vụ dựa trên Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus trong tiến trình kèm lịch sử |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Kiểm tra health + readiness probe (theo chuẩn k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Khóa phân tán Redis (Lua script, quyền sở hữu UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Dịch vụ tài liệu do Titan lưu trữ, lọc quyền truy cập, chỉnh sửa trực tiếp và bộ điều hợp MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Dịch vụ SMTP, template và worker SQL outbox bền vững tùy chọn |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Counter / gauge / histogram gốc và lưu trữ chuỗi thời gian; xuất dạng văn bản tùy chọn |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Gửi thông báo đa kênh + DLQ + nhắn tin rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Trình quản lý tiến trình / nhóm worker / tự động mở rộng quy mô |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis client (cluster, sentinel, named instance) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Bộ điều hợp đối tượng cục bộ và S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout có cơ chế lưu trữ bền vững |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetry lưu-và-chuyển-tiếp (dựa trên WAL) |

## Phía trình duyệt / Frontend {#browser-side--frontend}

| Gói | Framework | Bắt buộc khi |
| --- | --------- | ------------ |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Độc lập framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bạn xây dựng ứng dụng khách trình duyệt gọi tới backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Chỉ dành cho React** — lớp tùy chọn trên nền netron-browser | Frontend của bạn sử dụng React |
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
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` tùy chọn) |
| Web Worker | Chỉ `netron-browser` |

## Supervisor (tùy chọn) {#supervisor-opt-in}

| Gói | Mô tả |
| --- | ----- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Trình giám sát ứng dụng + CLI + web console + máy chủ MCP. Tùy chọn. Xem [Titan và Omnitron](../foundations/titan-vs-omnitron.md). |

## Tiện ích dùng chung (độc lập framework) {#shared-utilities-framework-agnostic}

Các gói chuyên biệt. Được dùng nội bộ bởi toàn bộ các thành phần
trên; có thể tái sử dụng trong các dự án không dùng Omnitron.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Vai trò, danh mục quyền và kiểm tra đã biên dịch không phụ thuộc bên ngoài |
| [`@omnitron-dev/common`](../utilities/common.md) | Type predicate, tiện ích promise, công cụ đối tượng, cấu trúc dữ liệu |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID duy nhất an toàn cho URL và chống xung đột |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter bất đồng bộ hỗ trợ song song/tuần tự/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack mở rộng hỗ trợ các kiểu JS gốc (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework cơ sở tri thức (nền tảng cho `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Tiện ích kiểm thử đa runtime (Node + Bun + Deno) |

### Thành phần nội bộ dùng chung {#shared-internals}

Có thêm hai gói được phát hành, nhưng bạn không cần cài đặt
gói nào trong số đó: cả `titan` và `netron-browser` đều phụ thuộc vào chúng, và
đó chính là mục đích — mỗi gói là một định nghĩa duy nhất thay cho
hai bản sao trước đây dễ bị lệch nhau ở hai đầu đường truyền.

| Gói | Mục đích |
| --- | -------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Gói tin truyền tải, định nghĩa dịch vụ, định danh và hệ thống phân cấp lỗi dùng chung. Không phụ thuộc bên ngoài |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Thành phần HTTP cơ bản độc lập môi trường — trình quản lý bộ nhớ đệm, trình quản lý thử lại, trình tạo truy vấn, proxy yêu cầu có thể cấu hình |

Phiên bản của chúng thay đổi theo các gói tiêu thụ chúng; hãy ghim
phiên bản của những gói đó, không ghim các gói này.

Xem [Giao thức và các thành phần HTTP cơ bản](./protocol.md) để biết thêm về các gói này và
[Chỉ mục API](./api-index.mdx) để xem tất cả các điểm vào đã khai báo.

## Giấy phép {#license}

MIT cho mọi gói.

## Ma trận cài đặt {#install-matrices}

### Chỉ dịch vụ backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + browser client (bất kỳ framework nào) {#backend--browser-client-any-framework}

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

### Nền tảng đầy đủ do Omnitron giám sát {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Xem thêm {#see-also}

- [Cài đặt](../getting-started/installation.md) — đường dẫn cài đặt chi tiết + subpath import
- [Titan và Omnitron](../foundations/titan-vs-omnitron.md) — những gì chạy được mà không cần Omnitron
- [Kiến trúc](../foundations/architecture.md) — cách các tầng kết hợp với nhau
- [So sánh](../comparison.md) — so sánh với các stack thay thế
