---
sidebar_position: 1
id: "vi/getting-started/installation"
slug: "/vi/docs/getting-started/installation"
title: "Cài đặt"
description: "Chỉ cài đặt những gì bạn cần. Netron phía máy chủ được tích hợp sẵn trong Titan; client trình duyệt là một gói riêng biệt."
locale: "vi"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# Cài đặt {#installation}

[Thiết lập registry cho dự án](./package-registry.md#project) thành `https://registry.omnitron.dev/`. Registry này cung cấp các gói của Omnitron và proxy các dependency bên thứ ba. Bạn có thể cài đặt mà không cần đăng nhập.

Chọn một gói bên dưới hoặc chạy [hướng dẫn nhanh](./quickstart.md).

| Tác vụ | Gói | Bạn nhận được gì |
| --- | --- | --- |
| Chạy một dịch vụ | `@omnitron-dev/titan` | Netron phía máy chủ qua HTTP, WebSocket, TCP và Unix socket |
| Gọi từ trình duyệt | `@omnitron-dev/netron-browser` | Client sử dụng được với mọi framework giao diện |
| Thêm React hooks | `@omnitron-dev/netron-react` | Các provider, hook và tích hợp cache cho client trình duyệt |
| Quản lý tiến trình và stack | `@omnitron-dev/omnitron` | CLI và daemon |

## Yêu cầu tiên quyết {#prerequisites}

| Công cụ | Phiên bản | Lý do |
| ---- | ------- | --- |
| **Node.js cho Titan** | 22+ | Chạy dịch vụ trong hướng dẫn nhanh. |
| **Node.js cho Omnitron** | 22.14+ trên 22.x, 23.6+ trên 23.x, hoặc 24+ | Daemon và CLI sử dụng SQLite thông qua native Node-API 10 binding. |
| **pnpm** | 12.16.1 | Sử dụng phiên bản được ghim trong `packageManager` của bản checkout nền tảng. Trang tài liệu có phiên bản ghim riêng. Hướng dẫn nhanh sử dụng npm. |
| **TypeScript** | Trình biên dịch native 7.x | Quá trình build mã nguồn sử dụng `tsc` native. Các thư viện dùng Compiler API sử dụng gói tương thích TypeScript 6 đã được ghim. |
| **Bun** (tùy chọn) | 1.x | Ứng dụng Titan có thể chạy trên Bun; daemon Omnitron cần Node |
| **Deno** (tùy chọn) | 2.x | Ứng dụng Titan có thể chạy trên Deno; daemon Omnitron cần Node |
| **Docker** (tùy chọn) | mới nhất | Bắt buộc để cấp phát với `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backend. **Đây là gói duy nhất cần thiết để xây dựng một dịch vụ Titan.** Netron phía máy chủ — bao gồm mọi transport — đã được tích hợp sẵn bên trong.

```bash
pnpm add @omnitron-dev/titan
```

Các subpath import (bạn có thể dùng bất kỳ đường dẫn nào dưới đây — tất cả đều nằm trong cùng một gói `@omnitron-dev/titan`):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Đối với descriptor dùng chung với client trình duyệt hoặc React, hãy thêm `@omnitron-dev/netron-protocol` vào gói contract và import `ServiceDescriptor` từ đó. Descriptor ghép nối tên giao thức (wire name) và phiên bản với interface của dịch vụ. [Service contracts](../titan/netron/services.md)

Các entry point công khai của Titan bao gồm:

| Subpath | Thành phần |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, và chính xác chín decorator được re-export từ `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Không phải** root import cho tất cả — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` và các decorator còn lại chỉ có trong `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, và các interface `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Cơ chế* vòng đời: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Các interface bạn triển khai nằm trong `/application` |
| `@omnitron-dev/titan/decorators` | Toàn bộ các decorator cốt lõi (`@Service`, `@Public`, `@Validate`, `@Memoize`, v.v.) |
| `@omnitron-dev/titan/netron` | **API Netron phía máy chủ** — peer, dịch vụ, descriptor |
| `@omnitron-dev/titan/netron/transport/http` | Transport máy chủ HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport máy chủ WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport máy chủ TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transport máy chủ Unix-socket |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware cho HTTP transport (xác thực, giới hạn tần suất, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, xác minh JWT, ánh xạ ngữ cảnh RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Định tuyến đa backend phía máy chủ |
| `@omnitron-dev/titan/nexus` | Các thành phần cơ bản của DI container |
| `@omnitron-dev/titan/validation` | Re-export của zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` nằm trong `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/rls` | Các decorator RLS |
| `@omnitron-dev/titan/errors` | Các factory `Errors` + `TitanError` |
| `@omnitron-dev/titan/types` | Các export chỉ chứa kiểu công khai |
| `@omnitron-dev/titan/utils` | Các tiện ích nội bộ |
| `@omnitron-dev/titan/tracing` | Các thành phần cơ bản cho tracing theo phong cách OpenTelemetry |

Tree-shaking hoạt động trên mọi subpath. Các bundle production chỉ import phạm vi nhỏ nhất mà chúng cần.

## Các module backend tùy chọn {#backend-modules-optional-14-packages}

Cài đặt các module mà ứng dụng của bạn sử dụng và giữ chúng ở cùng phiên bản phát hành đã chọn cho Titan. Ví dụ, một ứng dụng cung cấp readiness probe và ghi nhận dữ liệu chuỗi thời gian có thể cài đặt cùng lúc cả module health và metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Danh mục module Titan](../titan/modules) liệt kê các gói đã phát hành, điểm tích hợp của chúng và mọi driver bổ sung mà chúng yêu cầu.

## Client trình duyệt — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**RPC client độc lập với framework dành cho trình duyệt.** Hoạt động với mọi frontend — vanilla JS, React, Vue, Svelte, Solid, Angular, Lit, JS thuần trong Web Worker, Electron renderer, v.v.

```bash
pnpm add @omnitron-dev/netron-browser
```

Sử dụng trực tiếp (không cần framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Bao gồm:

- Các transport HTTP + WebSocket có tự động kết nối lại.
- Pipeline middleware (xác thực, thử lại, cache, circuit breaker, tracing).
- `AuthenticationClient` hỗ trợ làm mới token và đồng bộ giữa các tab.
- `BackendPool` cho định tuyến đa backend.
- LRU cache hỗ trợ stale-while-revalidate.
- Các lỗi định kiểu được truyền khứ hồi nguyên vẹn từ máy chủ.

Các subpath:

| Subpath | Thành phần |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Root — `createClient`, cùng `AuthenticationClient`, lưu trữ token và các transport |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | Toàn bộ middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/errors` | Hệ thống phân cấp lỗi định kiểu |

→ Tài liệu tham khảo đầy đủ: [netron-browser](../frontend/netron/browser.md).

### Khi nào bạn có thể bỏ qua gói này {#when-youd-skip-this}

- Client của bạn không phải là trình duyệt. Bên trong một ứng dụng Titan khác (Node / Bun / Deno), hãy sử dụng trực tiếp `@omnitron-dev/titan/netron` — API máy chủ và Node-client dùng chung một cấu trúc.

## React bindings — `@omnitron-dev/netron-react` (chỉ dành cho ứng dụng React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Các React hook, provider và tích hợp cache được xây dựng trên `netron-browser`.** **Chỉ** cài đặt nếu frontend của bạn sử dụng React.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

Gói `netron-react` phụ thuộc vào `netron-browser` dưới dạng peer dependency — hãy cài đặt cả hai.

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Cung cấp:

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (bảng điều khiển kiểu React DevTools)
- `TestNetronProvider` để kiểm thử

→ Tài liệu tham khảo đầy đủ: [netron-react](../frontend/netron/react.md).

### Đối với Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Hãy sử dụng trực tiếp `@omnitron-dev/netron-browser`. Đối tượng client có các phương thức giống hệt nhau bất kể framework nào — bạn chỉ cần bọc chúng trong các cơ chế phản ứng (reactivity primitives) của framework đang dùng (ví dụ: `reactive` của Vue, Svelte stores, Solid signals).

Các gói cộng đồng `netron-vue` / `netron-svelte` có thể mô phỏng chính xác API của `netron-react`. Cho đến khi các gói đó ra mắt, API trực tiếp từ `netron-browser` hoạt động tốt với mọi framework.

## Hệ thống thiết kế — `@omnitron-dev/prism` (tùy chọn, React) {#design-system--omnitron-devprism-optional-react}

Hơn 50 component MUI v9, form nhận biết schema, theme. **Chỉ dành cho React** vì MUI v9 là thư viện React.

```bash
pnpm add @omnitron-dev/prism
```

→ Tài liệu tham khảo đầy đủ: [Prism](../frontend/prism).

## Tiện ích (tùy chọn) {#utilities-optional}

Năm gói độc lập với framework được sử dụng nội bộ và có thể tái sử dụng:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Tài liệu tham khảo đầy đủ: [Tiện ích](../utilities).

## Tiện ích kiểm thử (chỉ dành cho dev) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Các thành phần kiểm thử đa runtime — Node + Bun + Deno từ cùng một mã nguồn. → [Kiểm thử](../testing).

## Trình giám sát (tùy chọn kích hoạt) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Trình giám sát ứng dụng + CLI + web console + máy chủ MCP. **Tùy chọn.** Chỉ cài đặt khi quy mô của bạn vượt ra ngoài một ứng dụng Titan đơn lẻ — xem [Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Để dùng CLI cục bộ trong dự án, hãy cài đặt gói này vào workspace đã cấu hình. Kiểm tra phiên bản trước khi khởi động bất kỳ dịch vụ nào.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Để cài đặt lệnh toàn cục, hãy chỉ định rõ registry.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tài liệu tham khảo đầy đủ: [Omnitron](../omnitron/overview.md).

## Ma trận cài đặt — các cấu hình phổ biến {#install-matrices--common-setups}

### Dịch vụ chỉ có backend (máy chủ RPC, không có frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron phía máy chủ với các transport HTTP + WS + TCP + Unix đã được tích hợp sẵn trong `titan` — không cần cài đặt thêm.

### Backend + client trình duyệt (mọi framework frontend) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Toàn bộ nền tảng có trình giám sát vận hành {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Giao tiếp giữa các dịch vụ (một ứng dụng Titan gọi ứng dụng khác) {#service-to-service-one-titan-app-calling-another}

Không cần gói client. Sử dụng trực tiếp `@omnitron-dev/titan/netron` ở phía gọi — cùng một API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Kiểm tra cài đặt {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Đối với Omnitron:

```bash
omnitron --version
omnitron ping
```
