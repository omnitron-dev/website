---
sidebar_position: 1
id: "vi/frontend/overview"
slug: "/vi/docs/frontend/overview"
title: "Tổng quan Frontend"
description: "Ba package bao quát mọi thứ phía trình duyệt trong một ứng dụng Titan."
locale: "vi"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Tổng quan Frontend {#frontend-overview}

> Netron **phía server** nằm ngay bên trong Titan
> (`@omnitron-dev/titan/netron`, bao gồm cả bốn
> transport). Phần này đề cập đến **phía trình duyệt**.

Các package phía trình duyệt:

| Package | Vai trò | Framework | Kích thước |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC transport (HTTP + WebSocket), middleware, xác thực, pool đa backend | **Không phụ thuộc framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hooks, cache query/mutation, guard xác thực, devtools | **Chỉ dành cho React** — lớp tùy chọn phía trên netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design system: các component MUI v9, blocks, layouts, forms, hooks | **Chỉ dành cho React** (MUI v9 là của React) — tùy chọn | Phụ thuộc vào các component và peer được chọn; các module không dùng sẽ bị loại bỏ |

`netron-browser` hoạt động ở mọi nơi. Thêm `netron-react` + `prism`
**chỉ** dành cho các ứng dụng React. Với Vue / Svelte / Solid / Angular / Lit,
hãy dùng trực tiếp `netron-browser` và bọc các lời gọi trong các primitive
phản ứng (reactivity) của framework bạn.

## Cách chúng kết hợp {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Một màn hình điển hình:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Ba package, một màn hình, không cần codegen.

## Kiểu dữ liệu end-to-end {#end-to-end-types}

Không có tệp schema, không có bước codegen, không cần đồng bộ thủ công.
Trình biên dịch TypeScript là nguồn chân lý duy nhất:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Mọi thay đổi chữ ký phương thức trên server sẽ làm bản build thất bại ở
mọi nơi gọi trong cùng một lượt chạy `tsc`.

## Kết nối ứng dụng từ đầu {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router sẽ render trang được chọn bên trong các provider về mạng, xác thực và giao diện (theme). `useService` gọi các service do backend đang kết nối công bố. API xác thực gồm `login` / `logout`
(từ `useAuth()`) cùng các route guard `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — xem
[netron-react / Xác thực](./netron/auth.md) để biết toàn bộ API.

## Hỗ trợ đa backend sẵn sàng {#multi-backend-out-of-the-box}

Bạn cần giao tiếp với nhiều Netron server? Hãy đổi `NetronProvider` sang
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Đa backend](./netron/react.md#multi-backend-support).

## Thành phần nào nằm ở đâu {#what-lives-where}

| Bạn cần… | Hãy sử dụng |
| --------- | --------- |
| Theme, màu sắc, typography | `@omnitron-dev/prism/theme` |
| Khung dashboard / xác thực / data-grid | `@omnitron-dev/prism/blocks` |
| Bố cục sidebar + topbar | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Trường biểu mẫu | `@omnitron-dev/prism` hoặc `@omnitron-dev/prism/components` |
| Biểu mẫu nhận biết schema | `@omnitron-dev/prism/forms` |
| Trạng thái UI được lưu trữ (mở sidebar, chế độ tối) | `@omnitron-dev/prism/state` |
| Các React hook thuần (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Lời gọi RPC an toàn kiểu bên trong component | `useService` từ `@omnitron-dev/netron-react` |
| Dữ liệu thời gian thực qua WebSocket | `useSubscription` từ `@omnitron-dev/netron-react` |
| Luồng đăng nhập + route guard | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Thiết lập đa backend | `MultiBackendProvider` từ `@omnitron-dev/netron-react` |
| RPC client thuần (không dùng React) | `createClient` từ `@omnitron-dev/netron-browser` |
| Đồng bộ xác thực giữa các tab | `AuthenticationClient` từ `@omnitron-dev/netron-browser` |
| Cache, retry, circuit breaker | `@omnitron-dev/netron-browser` (giao diện HTTP fluent) / `@omnitron-dev/netron-http-core` |

## Chiến lược đóng gói bundle {#bundle-strategy}

| Giai đoạn | Mục tiêu bundle |
| ----- | ----------- |
| Lần hiển thị đầu tiên (màn hình xác thực) | Tải màn hình xác thực và các provider của nó |
| Khung giao diện đã xác thực | Tải thêm bố cục dashboard và điều hướng dùng chung sau khi xác thực |
| Trang theo từng route | Tải lười với `React.lazy()` và đo lường các chunk route được xuất ra |
| Biểu đồ / trình soạn thảo / bản đồ | Tải các engine và style cùng với các route sử dụng chúng |

Các named import từ gốc và `@omnitron-dev/prism/components` sẽ loại bỏ các
module không sử dụng. Các subpath công khai như `components/card`, `components/chart`,
`components/map`, `components/editor` và `components/emoji-picker` cũng
sẵn có để kết hợp tường minh và tải lười. Chỉ các export được khai báo mới là
công khai; không có ánh xạ wildcard từ mọi thư mục nguồn.

Hãy import tệp CSS đầu vào được ghi tài liệu của từng component khi cần. CSS vẫn được giữ lại trong
đầu ra production. Bước kiểm tra gói lưu trữ xác minh rằng một thành phần sử dụng `Card`
đơn giản không giữ lại các engine tùy chọn và các dependency về lịch, bản đồ cũng như
stylesheet đã chọn vẫn được giữ nguyên. Điều này không đưa ra cam kết kích thước cho toàn bộ ứng dụng:
hãy đo lường các request ban đầu, các route chunk và các peer dependency dùng chung trong bản
build production thực tế.

## Tham chiếu production {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) được xây dựng hoàn toàn
từ ba package này. Khoảng 20 trang, đa backend, RBAC đầy đủ,
subscription thời gian thực, devtools — xem
[Console](../omnitron/console.md) để biết sơ đồ route.

## Đọc tiếp {#read-on}

- [Prism](./prism/index.md) — tìm hiểu sâu về design system
- [netron-browser](./netron/browser.md) — transport client
- [netron-react](./netron/react.md) — các React hook
