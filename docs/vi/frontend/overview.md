---
sidebar_position: 1
id: "vi/frontend/overview"
slug: "/vi/docs/frontend/overview"
title: "Tổng quan về frontend"
description: "Ba gói bao quát toàn bộ phía trình duyệt trong một ứng dụng Titan."
locale: "vi"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Tổng quan về frontend {#frontend-overview}

> Netron **phía máy chủ** nằm ngay bên trong Titan
> (`@omnitron-dev/titan/netron`, bao gồm cả bốn
> transport). Phần này trình bày **phía trình duyệt**.

Các gói phía trình duyệt:

| Gói | Vai trò | Framework | Kích thước |
| --- | ------- | --------- | ---------- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, xác thực, pool đa backend | **Độc lập framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hooks, cache query/mutation, auth guard, devtools | **Chỉ dành cho React** — lớp tùy chọn phía trên netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Hệ thống thiết kế: thành phần MUI v9, block, layout, form, hook | **Chỉ dành cho React** (MUI v9 là React) — tùy chọn | Phụ thuộc vào các thành phần và peer được chọn; các module không dùng sẽ bị loại bỏ |

`netron-browser` hoạt động ở mọi nơi. **Chỉ** thêm `netron-react` + `prism`
cho các ứng dụng React. Với Vue / Svelte / Solid / Angular / Lit,
hãy dùng trực tiếp `netron-browser` và bọc các lời gọi trong cơ chế
reactive gốc của framework bạn.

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

Ba gói, một màn hình, không cần codegen.

## Kiểu dữ liệu end-to-end {#end-to-end-types}

Không có tệp schema, không có bước codegen, không cần đồng bộ thủ công. Trình biên dịch
TypeScript chính là nguồn chân lý duy nhất:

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

Một thay đổi chữ ký phương thức trên máy chủ sẽ làm lỗi build ở
mọi nơi gọi trong cùng một lượt chạy `tsc`.

## Kết nối ứng dụng từ đầu {#wiring-an-app-from-scratch}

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

Router render trang được chọn bên trong các provider mạng, xác thực và giao diện. `useService` gọi các dịch vụ được phát hành bởi backend đang kết nối. API xác thực gồm `login` / `logout`
(từ `useAuth()`) cùng các route guard `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — xem
[netron-react / Xác thực](./netron/auth.md) để biết toàn bộ bề mặt API.

## Hỗ trợ đa backend mặc định {#multi-backend-out-of-the-box}

Cần giao tiếp với nhiều máy chủ Netron? Hãy thay `NetronProvider` bằng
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
| Giao diện, màu sắc, kiểu chữ | `@omnitron-dev/prism/theme` |
| Khung dashboard / xác thực / data-grid | `@omnitron-dev/prism/blocks` |
| Bố cục sidebar + topbar | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Trường biểu mẫu | `@omnitron-dev/prism` hoặc `@omnitron-dev/prism/components` |
| Biểu mẫu nhận biết schema | `@omnitron-dev/prism/forms` |
| Trạng thái UI được lưu bền vững (mở sidebar, chế độ tối) | `@omnitron-dev/prism/state` |
| React hooks thuần (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Gọi RPC an toàn kiểu bên trong component | `useService` từ `@omnitron-dev/netron-react` |
| Dữ liệu trực tiếp qua WebSocket | `useSubscription` từ `@omnitron-dev/netron-react` |
| Luồng đăng nhập + route guard | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Thiết lập đa backend | `MultiBackendProvider` từ `@omnitron-dev/netron-react` |
| RPC client thuần (không dùng React) | `createClient` từ `@omnitron-dev/netron-browser` |
| Đồng bộ xác thực giữa các tab | `AuthenticationClient` từ `@omnitron-dev/netron-browser` |
| Cache, retry, circuit breaker | `@omnitron-dev/netron-browser/middleware` |

## Chiến lược đóng gói bundle {#bundle-strategy}

| Giai đoạn | Mục tiêu bundle |
| --------- | --------------- |
| Lần vẽ đầu tiên (màn hình xác thực) | Tải màn hình xác thực và các provider của nó |
| Khung đã xác thực | Bổ sung bố cục dashboard và thanh điều hướng dùng chung sau khi xác thực |
| Trang theo từng route | Tải lười bằng `React.lazy()` và đo lường các route chunk được tạo ra |
| Biểu đồ / trình soạn thảo / bản đồ | Tải các engine và stylesheet cùng với các route sử dụng chúng |

Các import có tên từ root và `@omnitron-dev/prism/components` sẽ loại bỏ các
module không sử dụng. Các subpath công khai như `components/card`, `components/chart`,
`components/map`, `components/editor` và `components/emoji-picker` cũng
được cung cấp để kết hợp tường minh và tải lười. Chỉ các export được khai báo mới
là công khai; không có ánh xạ wildcard từ mọi thư mục mã nguồn.

Import CSS entry được tài liệu hóa của từng component khi cần thiết. CSS vẫn được giữ lại trong
đầu ra production. Kiểm tra package archive xác nhận rằng một component tiêu thụ `Card`
đơn giản không giữ lại các engine tùy chọn và các phụ thuộc calendar, map cùng
stylesheet được chọn vẫn được giữ nguyên. Điều này không đưa ra cam kết về kích thước trên toàn ứng dụng:
hãy đo lường các request ban đầu, route chunk và các peer dependency dùng chung trong bản
build production thực tế.

## Tham chiếu production {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) được xây dựng hoàn toàn
từ ba gói này. ~20 trang, đa backend, RBAC đầy đủ,
subscription thời gian thực, devtools — xem
[Console](../omnitron/console.md) để biết sơ đồ route.

## Đọc tiếp {#read-on}

- [Prism](./prism/index.md) — tìm hiểu sâu về hệ thống thiết kế
- [netron-browser](./netron/browser.md) — transport client
- [netron-react](./netron/react.md) — React hooks
