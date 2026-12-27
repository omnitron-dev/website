---
sidebar_position: 1
id: "vi/frontend/netron/index"
slug: "/vi/docs/frontend/netron"
title: "Tổng quan"
description: "Netron RPC phía trình duyệt — netron-browser + netron-react."
locale: "vi"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron trên trình duyệt {#netron-in-the-browser}

> **Lưu ý về Netron phía máy chủ:** máy chủ nằm ngay bên trong
> chính Titan tại `@omnitron-dev/titan/netron` — bao gồm cả
> bốn giao thức truyền tải (HTTP / WebSocket / TCP / Unix). Bạn không cần
> cài đặt gói riêng cho máy chủ. Phần này
> chỉ đề cập đến các trình khách **phía trình duyệt**.

Hai gói đảm nhiệm phía trình duyệt của Netron RPC:

| Gói | Vai trò | Framework |
| --- | ------- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Tầng truyền tải — HTTP, WebSocket, middleware, xác thực, đa backend | **Độc lập framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Các hook, provider, bộ nhớ đệm, devtools dành riêng cho React | **Chỉ dành cho React** |

Đối với ứng dụng React, bạn cài đặt cả hai. Đối với ứng dụng không dùng React, chỉ cần cài đặt
`netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Cách chúng liên kết với nhau {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` là nền tảng** và hoạt động trong mọi
môi trường JavaScript. **`netron-react` là một lớp tùy chọn**
bổ sung phần kết nối cho React: bộ nhớ đệm, suspense, các provider, devtools,
và các hook đa backend. Đối với ứng dụng Vue / Svelte / Solid / Angular / Lit,
hãy bọc trực tiếp các lệnh gọi `netron-browser` trong các thành phần phản ứng (reactivity primitive) của framework bạn dùng.

## Tìm hiểu sâu {#deep-dives}

Các tài liệu tham khảo tập trung theo chủ đề:

- [Truyền tải](./transports.md) — chọn endpoint HTTP hoặc WebSocket, lựa chọn trên React và hành vi kết nối lại
- [Middleware](./middleware.md) — pipeline ba giai đoạn, middleware tích hợp sẵn, middleware tùy chỉnh
- [Bộ nhớ đệm](./caching.md) — bộ nhớ đệm LRU, stale-while-revalidate, vô hiệu hóa theo thẻ
- [Trình quản lý xác thực](./auth.md) — luân chuyển token, đồng bộ liên tab, hết thời gian không hoạt động
- [Đa backend](./multi-backend.md) — `MultiBackendProvider`, định tuyến, các hook theo từng backend
- [Xử lý lỗi](./errors.md) — lỗi có định kiểu, phân loại thử lại, circuit breaker
- [Kiểm thử](./testing.md) — TestNetronProvider, các mẫu tích hợp
- [SSR](./ssr.md) — khử thủy hóa / thủy hóa (dehydration / hydration)

## Bắt đầu nhanh — một backend {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## Bắt đầu nhanh — đa backend {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'events.',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## Xem thêm {#see-also}

- [Tích hợp Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  các trình hỗ trợ re-export thông qua Prism
- [Titan / Netron](../../titan/netron.md) — phía máy chủ
- [Kiến trúc](../../titan/concepts/architecture.md) — bức tranh toàn cảnh
  xuyên suốt hệ thống
