---
sidebar_position: 1
id: "vi/frontend/overview"
slug: "/vi/docs/frontend/overview"
title: "Tổng quan về Frontend"
description: "Ba package bao phủ toàn bộ phía trình duyệt trong một ứng dụng Titan."
locale: "vi"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# Tổng quan về Frontend {#frontend-overview}

> Netron **phía server** nằm ngay bên trong Titan
> (`@omnitron-dev/titan/netron`, bao gồm cả bốn tầng
> truyền tải). Phần này đề cập đến **phía trình duyệt**.

Các package phía trình duyệt:

| Package | Vai trò | Framework | Kích thước |
| ------- | ------- | --------- | ---------- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Tầng truyền tải RPC (HTTP + WebSocket), middleware, xác thực, pool đa backend | **Không phụ thuộc framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hooks, cache query/mutation, guard xác thực, devtools | **Chỉ dành cho React** — lớp tùy chọn phía trên netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design system: các component MUI v9, block, layout, form, hook | **Chỉ dành cho React** (MUI v9 là React) — tùy chọn | Phụ thuộc vào các component và peer được chọn; các module không dùng sẽ bị loại bỏ |

`netron-browser` hoạt động ở mọi nơi. **Chỉ** thêm `netron-react` + `prism`
cho các ứng dụng React. Đối với Vue / Svelte / Solid / Angular / Lit,
hãy dùng trực tiếp `netron-browser` và bọc các lời gọi bằng các
primitive phản ứng của framework bạn.

## Cách chúng kết hợp với nhau {#how-they-compose}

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

Không có file schema, không có bước codegen, không cần đồng bộ thủ công.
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

Một thay đổi chữ ký phương thức trên server sẽ làm lỗi build ở mọi
nơi gọi trong cùng một lượt chạy `tsc`.

## Khởi tạo ứng dụng từ đầu {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router render trang được chọn bên trong các provider về mạng, xác thực và theme. `useService` gọi các service được backend đã kết nối công bố. API xác thực là `login` / `logout`
(từ `useAuth()`) cùng các route guard `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — xem
[netron-react / Xác thực](./netron/auth.md) để biết đầy đủ bề mặt API.

## Đa backend tích hợp sẵn {#multi-backend-out-of-the-box}

Giao tiếp với nhiều server Netron? Hãy thay `NetronProvider` bằng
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

| Bạn muốn… | Hãy dùng |
| --------- | -------- |
| Theme, màu sắc, kiểu chữ | `@omnitron-dev/prism/theme` |
| Khung dashboard / xác thực / data-grid | `@omnitron-dev/prism/blocks` |
| Layout sidebar + topbar | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Trường form | `@omnitron-dev/prism` hoặc `@omnitron-dev/prism/components` |
| Form nhận biết schema | `@omnitron-dev/prism/forms` |
| Trạng thái UI được lưu bền vững (mở sidebar, chế độ tối) | `@omnitron-dev/prism/state` |
| Các React hook thuần (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Gọi RPC an toàn kiểu bên trong component | `useService` từ `@omnitron-dev/netron-react` |
| Dữ liệu thời gian thực qua WebSocket | `useSubscription` từ `@omnitron-dev/netron-react` |
| Luồng đăng nhập + các route guard | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Thiết lập đa backend | `MultiBackendProvider` từ `@omnitron-dev/netron-react` |
| RPC client thuần (không dùng React) | `createClient` từ `@omnitron-dev/netron-browser` |
| Đồng bộ xác thực giữa các tab | `AuthenticationClient` từ `@omnitron-dev/netron-browser` |
| Cache, retry, circuit breaker | `@omnitron-dev/netron-browser` (giao diện HTTP dạng fluent) / `@omnitron-dev/netron-http-core` |

## Chiến lược bundle {#bundle-strategy}

| Giai đoạn | Mục tiêu bundle |
| --------- | --------------- |
| Lần vẽ đầu tiên (màn hình xác thực) | Tải màn hình xác thực và các provider của nó |
| Khung ứng dụng đã xác thực | Bổ sung layout dashboard và thanh điều hướng dùng chung sau khi xác thực |
| Từng trang theo route | Lazy-load bằng `React.lazy()` và đo lường các route chunk được tạo ra |
| Biểu đồ / trình soạn thảo / bản đồ | Tải engine và style cùng với các route có sử dụng chúng |

Các lệnh named import từ root và `@omnitron-dev/prism/components` sẽ loại bỏ các
module không được sử dụng. Các subpath công khai như `components/card`, `components/chart`,
`components/map`, `components/editor` và `components/emoji-picker` cũng có sẵn
để ghép nối tường minh và lazy loading. Chỉ các export đã khai báo mới là
công khai; không có ánh xạ wildcard từ mọi thư mục nguồn.

Hãy import entry CSS được ghi trong tài liệu của từng component khi cần. CSS vẫn được giữ lại
trong output production. Bước kiểm tra package archive xác minh rằng một nơi tiêu thụ `Card`
đơn giản không giữ lại các engine tùy chọn và các dependency về lịch, bản đồ và
stylesheet đã chọn vẫn được giữ lại. Nó không đưa ra cam kết về kích thước cho toàn bộ ứng dụng:
hãy đo lường các request ban đầu, các route chunk và các peer dependency dùng chung trong bản
build production thực tế.

## Tham chiếu production {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) được xây dựng hoàn toàn
từ ba package này. ~20 trang, đa backend, RBAC đầy đủ,
subscription thời gian thực, devtools — xem
[Console](../omnitron/console.md) để biết sơ đồ route.

## Đọc tiếp {#read-on}

- [Prism](./prism/index.md) — tìm hiểu sâu về design system
- [netron-browser](./netron/browser.md) — transport client
- [netron-react](./netron/react.md) — các React hook
