---
sidebar_position: 1
id: "vi/getting-started/installation"
slug: "/vi/docs/getting-started/installation"
title: "Cài đặt"
description: "Chỉ cài đặt những gì bạn cần. Netron phía server được đóng gói sẵn bên trong Titan; client cho trình duyệt là một gói riêng biệt."
locale: "vi"
canonicalId: "getting-started/installation"
canonicalSha256: "d57af4935e37889f"
---

# Cài đặt {#installation}

[Thiết lập registry của dự án](./package-registry.md#project) thành `https://registry.omnitron.dev/`. Registry này phân phối các gói Omnitron và proxy các dependency bên thứ ba. Bạn có thể cài đặt chúng mà không cần đăng nhập.

Hãy chọn một gói bên dưới hoặc chạy theo hướng dẫn [bắt đầu nhanh](./quickstart.md).

| Tác vụ | Gói | Những gì bạn nhận được |
| --- | --- | --- |
| Chạy một service | `@omnitron-dev/titan` | Netron phía server qua HTTP, WebSocket, TCP và Unix socket |
| Gọi từ trình duyệt | `@omnitron-dev/netron-browser` | Client có thể dùng với mọi UI framework |
| Thêm React hooks | `@omnitron-dev/netron-react` | Các provider, hook và tích hợp cache cho browser client |
| Quản lý tiến trình và stack | `@omnitron-dev/omnitron` | CLI và daemon |

## Yêu cầu hệ thống {#prerequisites}

| Công cụ | Phiên bản | Lý do |
| ---- | ------- | --- |
| **Node.js cho Titan** | 22+ | Chạy các service Titan cốt lõi trong phần bắt đầu nhanh. |
| **Node.js cho Lumen, `netron-react` & `testing`** | 22.12+ | Khai báo `engines.node: ">=22.12.0"` trên các gói Lumen, `titan-lumen`, `netron-react` và `@omnitron-dev/testing`. |
| **Node.js cho Omnitron** | 22.14+ trên 22.x, 23.6+ trên 23.x, hoặc 24+ | Daemon và CLI sử dụng SQLite thông qua binding Node-API 10 native. |
| **pnpm** | 12.16.1 | Sử dụng phiên bản `packageManager` được ghim của bản checkout nền tảng. Trang tài liệu có phiên bản ghim riêng. Phần bắt đầu nhanh sử dụng npm. |
| **TypeScript** | Trình biên dịch native 7.x | Quá trình build mã nguồn sử dụng `tsc` native. Các thư viện dùng Compiler API sử dụng gói tương thích TypeScript 6 được ghim. |
| **Bun** (tùy chọn) | 1.2+ | Các ứng dụng Titan (`engines.bun: ">=1.2.0"`) có thể chạy trên Bun; daemon của Omnitron cần Node |
| **Deno** (tùy chọn) | 2.x | Các ứng dụng Titan có thể chạy trên Deno; daemon của Omnitron cần Node |
| **Docker** (tùy chọn) | mới nhất | Cần thiết cho việc cấp phát bằng `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Framework backend. **Đây là gói duy nhất bắt buộc để
xây dựng một service Titan.** Netron phía server — bao gồm mọi
transport — đã được tích hợp sẵn bên trong.

```bash
pnpm add @omnitron-dev/titan
```

Import theo subpath (dùng bất kỳ đường dẫn nào sau đây — tất cả đều thuộc
cùng một gói `@omnitron-dev/titan` duy nhất):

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

Đối với descriptor dùng chung với client trình duyệt hoặc React, hãy thêm `@omnitron-dev/netron-protocol` vào gói contract và import `ServiceDescriptor` từ đó. Descriptor gắn kết tên trên đường truyền và phiên bản với interface của service. [Hợp đồng service](../titan/netron/services.md)

Các entry point công khai của Titan bao gồm những mục sau.

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, và chính xác chín decorator được re-export từ `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Không** phải là import gốc cho mọi thứ — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` và các decorator còn lại chỉ nằm trong `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, và các interface `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | *Cơ chế* vòng đời: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Các interface mà bạn triển khai nằm trong `/application` |
| `@omnitron-dev/titan/decorators` | Tất cả các decorator cốt lõi (`@Service`, `@Public`, `@Validate`, `@Memoize`, v.v.) |
| `@omnitron-dev/titan/netron` | **API Netron phía server** — các peer, service, descriptor |
| `@omnitron-dev/titan/netron/transport/http` | Transport HTTP phía server |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport WebSocket phía server |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport TCP phía server |
| `@omnitron-dev/titan/netron/transport/unix` | Transport Unix-socket phía server |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware cho HTTP transport (xác thực, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, xác minh JWT, ánh xạ ngữ cảnh RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Định tuyến đa backend phía server |
| `@omnitron-dev/titan/nexus` | Các thành phần cơ bản của DI container |
| `@omnitron-dev/titan/validation` | Re-export zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` nằm trong `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (tích hợp sẵn) |
| `@omnitron-dev/titan/module/rls` | Các decorator RLS |
| `@omnitron-dev/titan/errors` | Các factory `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Snapshot chẩn đoán runtime và các hàm hỗ trợ kiểm tra |
| `@omnitron-dev/titan/types` | Các export chỉ chứa kiểu công khai |
| `@omnitron-dev/titan/utils` | Các tiện ích nội bộ |
| `@omnitron-dev/titan/tracing` | Các thành phần tracing theo chuẩn OpenTelemetry |

Tree-shaking hoạt động trên mọi subpath. Các bản bundle production chỉ import
phạm vi nhỏ nhất mà chúng cần.

## Các module backend tùy chọn {#backend-modules-optional-14-packages}

Hãy cài đặt các module mà ứng dụng của bạn sử dụng và giữ chúng ở cùng bản phát hành được chọn cho Titan. Ví dụ, một ứng dụng cung cấp readiness probe và ghi nhận chuỗi thời gian có thể cài đặt cùng lúc các module health và metrics.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Danh mục module Titan](../titan/modules) liệt kê các gói đã xuất bản, điểm tích hợp của chúng và mọi driver bổ sung mà chúng yêu cầu.

## Client trình duyệt — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**RPC client không phụ thuộc framework dành cho trình duyệt.** Hoạt động với
mọi frontend — vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, JS thuần trong Web Worker, Electron renderer, v.v.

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

- Transport HTTP + WebSocket có tự động kết nối lại.
- Pipeline middleware (xác thực, thử lại, cache, ngắt mạch, tracing).
- `AuthenticationClient` hỗ trợ làm mới token, đồng bộ giữa các tab.
- `BackendPool` cho định tuyến đa backend.
- Bộ nhớ đệm LRU với cơ chế stale-while-revalidate.
- Các lỗi định kiểu được truyền trọn vẹn qua lại từ server.

Các subpath:

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Gốc — `createClient`, `watchAuthScope`, `AuthenticationClient`, lưu trữ token và các transport |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` hỗ trợ tải lười theo từng transport |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` và `createMultiBackendClient` hỗ trợ tải lười theo từng transport |
| `@omnitron-dev/netron-browser/client/http` | Client HTTP transport độc lập `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Client WebSocket transport độc lập `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tất cả middleware tích hợp sẵn và `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hệ thống phân cấp lỗi định kiểu (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Các bộ mã hóa/giải mã gói tin đường truyền và kiểu dữ liệu |
| `@omnitron-dev/netron-browser/types` | Các kiểu TypeScript cho client, xác thực, transport và đa backend |
| `@omnitron-dev/netron-browser/utils` | Các hàm hỗ trợ browser client |

→ Tài liệu tham khảo đầy đủ: [netron-browser](../frontend/netron/browser.md).

### Khi nào bạn không cần gói này {#when-youd-skip-this}

- Client của bạn không phải là trình duyệt. Bên trong một ứng dụng Titan khác (Node /
  Bun / Deno), hãy dùng trực tiếp `@omnitron-dev/titan/netron` —
  các API server và Node-client có cùng cấu trúc.

## Binding cho React — `@omnitron-dev/netron-react` (chỉ dành cho ứng dụng React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Các React hook, provider và tích hợp cache trên nền
`netron-browser`.** **Chỉ** cài đặt nếu frontend của bạn sử dụng
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` khai báo `@omnitron-dev/netron-browser` là một dependency
trực tiếp (và `react` / `react-dom` `>=18.0.0 || >=19.0.0` là peer
dependency). Hãy thêm `@omnitron-dev/netron-browser` vào `package.json` của riêng bạn
bất cứ khi nào ứng dụng import trực tiếp từ gói đó (ví dụ
`AuthenticationClient` hoặc các subpath transport).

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

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (bảng điều khiển kiểu React DevTools)
- `TestNetronProvider` cho kiểm thử

→ Tài liệu tham khảo đầy đủ: [netron-react](../frontend/netron/react.md).

### Dành cho Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Hãy sử dụng trực tiếp `@omnitron-dev/netron-browser`. Đối tượng client
có các phương thức giống hệt nhau bất kể framework — hãy bọc chúng trong
các thành phần reactive của framework bạn dùng (ví dụ `reactive` của Vue,
store của Svelte, signal của Solid).

Các gói cộng đồng `netron-vue` / `netron-svelte` có thể mô phỏng chính xác
API của `netron-react`. Cho đến khi chúng ra mắt, API trực tiếp từ
`netron-browser` hoạt động tốt trong mọi framework.

## Hệ thống thiết kế — `@omnitron-dev/prism` (tùy chọn, React) {#design-system--omnitron-devprism-optional-react}

Hơn 50 component MUI v9, biểu mẫu nhận biết schema, theme. **Chỉ dành cho React**
vì MUI v9 chạy trên React.

```bash
pnpm add @omnitron-dev/prism
```

→ Tài liệu tham khảo đầy đủ: [Prism](../frontend/prism).

## Xuất bản tài liệu — Lumen (tùy chọn) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Tài liệu tham khảo đầy đủ: [Tổng quan về Lumen](../lumen/overview.md).

## Tiện ích (tùy chọn) {#utilities-optional}

Sáu gói không phụ thuộc framework được dùng nội bộ và có thể tái sử dụng:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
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

Các thành phần kiểm thử đa runtime — Node + Bun + Deno từ một
mã nguồn duy nhất. → [Kiểm thử](../testing).

## Trình giám sát (tùy chọn bật) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Trình giám sát ứng dụng + CLI + web console + MCP server.
**Tùy chọn.** Chỉ cài đặt khi quy mô của bạn vượt quá một ứng dụng Titan
đơn lẻ — xem
[Titan và Omnitron](../foundations/titan-vs-omnitron.md).

Đối với CLI cục bộ theo dự án, hãy cài đặt gói này vào workspace đã cấu hình. Kiểm tra phiên bản trước khi khởi động bất kỳ service nào.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Đối với lệnh toàn cục, hãy chỉ định rõ tên registry.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tài liệu tham khảo đầy đủ: [Omnitron](../omnitron/overview.md).

## Ma trận cài đặt — các cấu hình phổ biến {#install-matrices--common-setups}

### Service chỉ có backend (RPC server, không có frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron phía server với các transport HTTP + WS + TCP + Unix đã có
sẵn bên trong `titan` — không cần cài đặt thêm.

### Backend + client trình duyệt (bất kỳ framework frontend nào) {#backend--browser-client-any-frontend-framework}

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

### Giao tiếp giữa các service (một ứng dụng Titan gọi ứng dụng khác) {#service-to-service-one-titan-app-calling-another}

Không cần gói client. Sử dụng trực tiếp `@omnitron-dev/titan/netron`
ở phía bên gọi — cùng một API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Kiểm tra xác nhận {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Đối với Omnitron:

```bash
omnitron --version
omnitron ping
```
