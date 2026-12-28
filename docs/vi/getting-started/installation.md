---
sidebar_position: 1
id: "vi/getting-started/installation"
slug: "/vi/docs/getting-started/installation"
title: "Cài đặt"
description: "Chỉ cài đặt những gì bạn cần. Netron phía máy chủ được tích hợp sẵn trong Titan; client cho trình duyệt là một gói riêng biệt."
locale: "vi"
canonicalId: "getting-started/installation"
canonicalSha256: "9ab10df9e6546e83"
---

# Cài đặt {#installation}

[Thiết lập registry của dự án](./package-registry.md#project) thành `https://registry.omnitron.dev/`. Registry này cung cấp các gói Omnitron và làm proxy cho các thư viện phụ thuộc bên thứ ba. Bạn có thể cài đặt chúng mà không cần đăng nhập.

Chọn một gói bên dưới hoặc chạy [hướng dẫn bắt đầu nhanh](./quickstart.md).

| Tác vụ | Gói | Những gì bạn nhận được |
| --- | --- | --- |
| Chạy một dịch vụ | `@omnitron-dev/titan` | Netron phía máy chủ qua HTTP, WebSocket, TCP và Unix socket |
| Gọi dịch vụ từ trình duyệt | `@omnitron-dev/netron-browser` | Client có thể dùng với mọi UI framework |
| Thêm các React hook | `@omnitron-dev/netron-react` | Provider, hook và tích hợp bộ nhớ đệm cho client trên trình duyệt |
| Quản lý tiến trình và stack | `@omnitron-dev/omnitron` | CLI và daemon |

## Yêu cầu tiên quyết {#prerequisites}

| Công cụ | Phiên bản | Lý do |
| ---- | ------- | --- |
| **Node.js cho Titan** | 22+ | Chạy dịch vụ trong hướng dẫn bắt đầu nhanh. |
| **Node.js cho Omnitron** | 22.14+ trên 22.x, 23.6+ trên 23.x, hoặc 24+ | Daemon và CLI sử dụng SQLite thông qua native binding Node-API 10. |
| **pnpm** | 12.16.1 | Sử dụng phiên bản ghim `packageManager` trong bản checkout của nền tảng. Trang tài liệu có phiên bản ghim riêng. Hướng dẫn bắt đầu nhanh sử dụng npm. |
| **TypeScript** | Trình biên dịch native 7.x | Quá trình build mã nguồn sử dụng `tsc` native. Các thư viện dùng Compiler API sử dụng gói tương thích TypeScript 6 được ghim phiên bản. |
| **Bun** (tùy chọn) | 1.x | Ứng dụng Titan có thể chạy trên Bun; daemon của Omnitron cần Node |
| **Deno** (tùy chọn) | 2.x | Ứng dụng Titan có thể chạy trên Deno; daemon của Omnitron cần Node |
| **Docker** (tùy chọn) | mới nhất | Bắt buộc cho việc cấp phát `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backend. **Đây là gói duy nhất bắt buộc để xây dựng một dịch vụ Titan.** Netron phía máy chủ — bao gồm mọi tầng truyền tải — đã được tích hợp sẵn bên trong.

```bash
pnpm add @omnitron-dev/titan
```

Import theo đường dẫn con (bạn có thể dùng bất kỳ đường dẫn nào dưới đây — tất cả đều thuộc cùng một gói `@omnitron-dev/titan` duy nhất):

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

Đối với descriptor dùng chung với client trên trình duyệt hoặc React, hãy thêm `@omnitron-dev/netron-protocol` vào gói hợp đồng (contract package) và import `ServiceDescriptor` từ đó. Descriptor ghép nối tên giao thức truyền tải và phiên bản với interface của dịch vụ. [Hợp đồng dịch vụ](../titan/netron/services.md)

Các điểm nhập công khai (public entry point) của Titan bao gồm:

| Đường dẫn con | Bao gồm |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, và đúng chín decorator được re-export từ `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Không** phải là điểm import gốc cho mọi thứ — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` và các decorator còn lại chỉ nằm trong `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, và các interface `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Cơ chế* vòng đời: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Các interface bạn triển khai nằm trong `/application` |
| `@omnitron-dev/titan/decorators` | Tất cả các decorator cốt lõi (`@Service`, `@Public`, `@Validate`, `@Memoize`, v.v.) |
| `@omnitron-dev/titan/netron` | **API Netron phía máy chủ** — peer, dịch vụ, descriptor |
| `@omnitron-dev/titan/netron/transport/http` | Tầng truyền tải máy chủ HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Tầng truyền tải máy chủ WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Tầng truyền tải máy chủ TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Tầng truyền tải máy chủ Unix-socket |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware cho tầng truyền tải HTTP (xác thực, giới hạn tốc độ, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, xác minh JWT, ánh xạ ngữ cảnh RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Định tuyến đa backend phía máy chủ |
| `@omnitron-dev/titan/nexus` | Các thành phần nguyên thủy của DI container |
| `@omnitron-dev/titan/validation` | Re-export zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` nằm trong `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/rls` | Các decorator RLS |
| `@omnitron-dev/titan/errors` | Các hàm factory `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Ảnh chụp chẩn đoán runtime và các helper kiểm tra |
| `@omnitron-dev/titan/types` | Các export chỉ dành cho kiểu (type-only) |
| `@omnitron-dev/titan/utils` | Các tiện ích nội bộ |
| `@omnitron-dev/titan/tracing` | Các thành phần nguyên thủy truy vết theo chuẩn OpenTelemetry |

Tree-shaking hoạt động trên mọi đường dẫn con. Các gói build production chỉ import phạm vi nhỏ nhất mà chúng cần.

## Các module backend tùy chọn {#backend-modules-optional-14-packages}

Cài đặt các module mà ứng dụng của bạn sử dụng và giữ chúng đồng bộ với phiên bản phát hành đã chọn cho Titan. Ví dụ: một ứng dụng cung cấp endpoint kiểm tra mức độ sẵn sàng (readiness probe) và ghi dữ liệu chuỗi thời gian có thể cài đặt cùng lúc các module health và metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Danh mục module Titan](../titan/modules) liệt kê các gói đã phát hành, điểm tích hợp của chúng và mọi driver bổ sung mà chúng yêu cầu.

## Client cho trình duyệt — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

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

- Các tầng truyền tải HTTP + WebSocket với cơ chế tự động kết nối lại.
- Pipeline middleware (xác thực, thử lại, bộ nhớ đệm, ngắt mạch, truy vết).
- `AuthenticationClient` hỗ trợ làm mới token, đồng bộ giữa các tab.
- `BackendPool` cho định tuyến đa backend.
- Bộ nhớ đệm LRU hỗ trợ cơ chế stale-while-revalidate.
- Các lỗi định kiểu được truyền khứ hồi nguyên vẹn từ máy chủ.

Các đường dẫn con:

| Đường dẫn con | Bao gồm |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Gốc — `createClient`, `watchAuthScope`, `AuthenticationClient`, lưu trữ token và các tầng truyền tải |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Client truyền tải HTTP độc lập `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Client truyền tải WebSocket độc lập `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tất cả các middleware tích hợp sẵn và `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hệ thống phân cấp lỗi định kiểu (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Bộ mã hóa/giải mã gói tin truyền tải và các kiểu dữ liệu |
| `@omnitron-dev/netron-browser/types` | Các kiểu TypeScript cho client, xác thực, truyền tải và đa backend |
| `@omnitron-dev/netron-browser/utils` | Các helper cho client trên trình duyệt |

→ Tài liệu tham chiếu đầy đủ: [netron-browser](../frontend/netron/browser.md).

### Khi nào bạn có thể bỏ qua gói này {#when-youd-skip-this}

- Client của bạn không phải là trình duyệt. Bên trong một ứng dụng Titan khác (Node / Bun / Deno), hãy dùng trực tiếp `@omnitron-dev/titan/netron` — API của máy chủ và Node-client dùng chung một cấu trúc.

## Tích hợp React — `@omnitron-dev/netron-react` (chỉ dành cho ứng dụng React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Các React hook, provider và tích hợp bộ nhớ đệm được xây dựng trên `netron-browser`.** **Chỉ** cài đặt nếu frontend của bạn sử dụng React.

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
- `TestNetronProvider` dành cho kiểm thử

→ Tài liệu tham chiếu đầy đủ: [netron-react](../frontend/netron/react.md).

### Dành cho Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Hãy sử dụng trực tiếp `@omnitron-dev/netron-browser`. Đối tượng client có các phương thức giống hệt nhau bất kể framework nào — bạn chỉ cần bọc chúng trong các cơ chế phản ứng (reactivity primitive) của framework đang dùng (ví dụ: `reactive` của Vue, Svelte store, Solid signal).

Các gói cộng đồng `netron-vue` / `netron-svelte` có thể mô phỏng chính xác API của `netron-react`. Trước khi chúng được phát hành, API trực tiếp từ `netron-browser` hoạt động tốt trên mọi framework.

## Hệ thống thiết kế — `@omnitron-dev/prism` (tùy chọn, React) {#design-system--omnitron-devprism-optional-react}

Hơn 50 thành phần MUI v9, biểu mẫu nhận biết schema, theme. **Chỉ dành cho React** vì MUI v9 là thư viện React.

```bash
pnpm add @omnitron-dev/prism
```

→ Tài liệu tham chiếu đầy đủ: [Prism](../frontend/prism).

## Tiện ích (tùy chọn) {#utilities-optional}

Năm gói độc lập với framework được sử dụng nội bộ và có thể tái sử dụng:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Tài liệu tham chiếu đầy đủ: [Tiện ích](../utilities).

## Tiện ích kiểm thử (chỉ dành cho môi trường phát triển) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Các thành phần nguyên thủy kiểm thử đa runtime — Node + Bun + Deno từ một nguồn duy nhất. → [Kiểm thử](../testing).

## Trình giám sát (tùy chọn cài đặt) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Trình giám sát ứng dụng + CLI + web console + máy chủ MCP. **Tùy chọn.** Chỉ cài đặt khi quy mô của bạn vượt quá một ứng dụng Titan đơn lẻ — xem [Titan và Omnitron](../foundations/titan-vs-omnitron.md).

Đối với CLI cục bộ trong dự án, hãy cài đặt gói vào workspace đã cấu hình. Kiểm tra phiên bản trước khi khởi động bất kỳ dịch vụ nào.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Đối với lệnh toàn cục (global), hãy chỉ định rõ registry.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tài liệu tham chiếu đầy đủ: [Omnitron](../omnitron/overview.md).

## Ma trận cài đặt — các cấu hình phổ biến {#install-matrices--common-setups}

### Dịch vụ chỉ có backend (máy chủ RPC, không có frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron phía máy chủ với các tầng truyền tải HTTP + WS + TCP + Unix đã có sẵn trong `titan` — không cần cài thêm gói nào.

### Backend + client trình duyệt (mọi frontend framework) {#backend--browser-client-any-frontend-framework}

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

### Nền tảng đầy đủ có trình giám sát vận hành {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Giao tiếp giữa các dịch vụ (một ứng dụng Titan gọi ứng dụng Titan khác) {#service-to-service-one-titan-app-calling-another}

Không cần gói client. Sử dụng trực tiếp `@omnitron-dev/titan/netron` ở phía gọi — cùng một API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Kiểm tra xác minh {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Đối với Omnitron:

```bash
omnitron --version
omnitron ping
```
