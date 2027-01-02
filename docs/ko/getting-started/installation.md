---
sidebar_position: 1
id: "ko/getting-started/installation"
slug: "/ko/docs/getting-started/installation"
title: "설치"
description: "필요한 패키지만 설치하세요. 서버 측 Netron은 Titan에 내장되어 있으며, 브라우저 클라이언트는 별도 패키지입니다."
locale: "ko"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# 설치 {#installation}

[프로젝트 레지스트리](./package-registry.md#project)를 `https://registry.omnitron.dev/`로 설정하세요. 이 레지스트리는 Omnitron 패키지를 제공하며 서드파티 종속성을 프록시합니다. 로그인하지 않고도 패키지를 설치할 수 있습니다.

아래에서 패키지를 선택하거나 [빠른 시작](./quickstart.md)을 실행하세요.

| 작업 | 패키지 | 제공 기능 |
| --- | --- | --- |
| 서비스 실행 | `@omnitron-dev/titan` | HTTP, WebSocket, TCP 및 Unix 소켓 기반 서버 측 Netron |
| 브라우저에서 호출 | `@omnitron-dev/netron-browser` | 모든 UI 프레임워크와 함께 사용할 수 있는 클라이언트 |
| React 훅 추가 | `@omnitron-dev/netron-react` | 브라우저 클라이언트용 프로바이더, 훅 및 캐시 통합 |
| 프로세스 및 스택 관리 | `@omnitron-dev/omnitron` | CLI 및 데몬 |

## 사전 요구 사항 {#prerequisites}

| 도구 | 버전 | 용도 |
| ---- | ------- | --- |
| **Titan용 Node.js** | 22+ | 빠른 시작에서 핵심 Titan 서비스를 실행합니다. |
| **Lumen, `netron-react` 및 `testing`용 Node.js** | 22.12+ | Lumen 패키지, `titan-lumen`, `netron-react` 및 `@omnitron-dev/testing`에 `engines.node: ">=22.12.0"`이 선언되어 있습니다. |
| **Omnitron용 Node.js** | 22.x에서는 22.14+, 23.x에서는 23.6+ 또는 24+ | 데몬과 CLI는 네이티브 Node-API 10 바인딩을 통해 SQLite를 사용합니다. |
| **pnpm** | 12.31.0 | 플랫폼 체크아웃에 고정된 `packageManager` 버전을 사용합니다. 문서 사이트는 자체 고정 버전을 사용합니다. 빠른 시작은 npm을 사용합니다. |
| **TypeScript** | 7.x 네이티브 컴파일러 | 소스 빌드는 네이티브 `tsc`를 사용합니다. Compiler API를 사용하는 라이브러리는 고정된 TypeScript 6 호환 패키지를 사용합니다. |
| **Bun** (선택 사항) | 1.2+ | Titan 앱(`engines.bun: ">=1.2.0"`)은 Bun에서 실행할 수 있습니다. Omnitron 데몬은 Node가 필요합니다. |
| **Deno** (선택 사항) | 2.x | Titan 앱은 Deno에서 실행할 수 있습니다. Omnitron 데몬은 Node가 필요합니다. |
| **Docker** (선택 사항) | 최신 버전 | `omnitron infra` 프로비저닝에 필요합니다. |

## 백엔드 — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

백엔드 프레임워크입니다. **Titan 서비스를 빌드하는 데 필요한 유일한 패키지입니다.** 모든 트랜스포트를 포함한 서버 측 Netron이 이미 내장되어 있습니다.

```bash
pnpm add @omnitron-dev/titan
```

서브패스 임포트(원하는 항목을 사용하세요 — 모두 단일 `@omnitron-dev/titan` 패키지의 일부입니다):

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

브라우저 또는 React 클라이언트와 공유되는 디스크립터의 경우, 계약 패키지에 `@omnitron-dev/netron-protocol`을 추가하고 여기에서 `ServiceDescriptor`를 임포트하세요. 디스크립터는 와이어 이름 및 버전을 서비스 인터페이스와 연결합니다. [서비스 계약](../titan/netron/services.md)

공개 Titan 진입점은 다음과 같습니다.

| 서브패스 | 포함 내용 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, 그리고 `/decorators`에서 다시 내보내는 정확히 9개의 데코레이터(`Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`). 모든 항목에 대한 루트 임포트가 **아닙니다** — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` 및 나머지는 `/decorators`에만 있습니다 |
| `@omnitron-dev/titan/application` | `Application.create` 및 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 인터페이스 |
| `@omnitron-dev/titan/lifecycle` | 라이프사이클 *내부 메커니즘*: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. 구현할 인터페이스는 `/application`에 있습니다 |
| `@omnitron-dev/titan/decorators` | 모든 핵심 데코레이터(`@Service`, `@Public`, `@Validate`, `@Memoize` 등) |
| `@omnitron-dev/titan/netron` | **서버 Netron API** — 피어, 서비스, 디스크립터 |
| `@omnitron-dev/titan/netron/transport/http` | HTTP 서버 트랜스포트 |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket 서버 트랜스포트 |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP 서버 트랜스포트 |
| `@omnitron-dev/titan/netron/transport/unix` | Unix 소켓 서버 트랜스포트 |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP 트랜스포트 미들웨어(인증, 속도 제한 등) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT 검증, RLS 컨텍스트 매핑 |
| `@omnitron-dev/titan/netron/multi-backend` | 멀티 백엔드 서버 측 라우팅 |
| `@omnitron-dev/titan/nexus` | DI 컨테이너 기본 요소 |
| `@omnitron-dev/titan/validation` | zod 재내보내기(`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate`는 `/decorators`에 있습니다 |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (내장) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (내장) |
| `@omnitron-dev/titan/module/rls` | RLS 데코레이터 |
| `@omnitron-dev/titan/errors` | `Errors` 팩토리 + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | 런타임 진단 스냅샷 및 검사 헬퍼 |
| `@omnitron-dev/titan/types` | 공개 타입 전용 내보내기 |
| `@omnitron-dev/titan/utils` | 내부 유틸리티 |
| `@omnitron-dev/titan/tracing` | OpenTelemetry 스타일 트레이싱 기본 요소 |

모든 서브패스에서 트리 셰이킹이 작동합니다. 프로덕션 번들은 필요한 최소 범위만 임포트합니다.

## 선택적 백엔드 모듈 {#backend-modules-optional-14-packages}

애플리케이션에서 사용하는 모듈만 설치하고 Titan에 선택된 릴리스와 버전을 맞추세요. 예를 들어, 준비 상태(readiness) 프로브를 노출하고 시계열 데이터를 기록하는 애플리케이션은 헬스 모듈과 메트릭 모듈을 함께 설치할 수 있습니다.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan 모듈 카탈로그](../titan/modules)에는 게시된 패키지, 통합 지점 및 필요한 추가 드라이버가 나열되어 있습니다.

## 브라우저 클라이언트 — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**브라우저용 프레임워크 비종속 RPC 클라이언트입니다.** 바닐라 JS, React, Vue, Svelte, Solid, Angular, Lit, Web Worker의 순수 JS, Electron 렌더러 등 모든 프론트엔드에서 작동합니다.

```bash
pnpm add @omnitron-dev/netron-browser
```

프레임워크 없이 직접 사용:

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

포함 기능:

- 자동 재연결을 지원하는 HTTP + WebSocket 트랜스포트.
- 미들웨어 파이프라인(auth, auth-error, CSRF, logging, timing, error-transform).
- 토큰 갱신 및 탭 간 동기화를 지원하는 `AuthenticationClient`.
- 멀티 백엔드 라우팅을 위한 `BackendPool`.
- stale-while-revalidate를 지원하는 LRU 캐시.
- 서버에서 손실 없이 왕복 전달되는 타입 지정 오류.

서브패스:

| 서브패스 | 포함 내용 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 루트 — `createClient`, `watchAuthScope`, `AuthenticationClient`, 토큰 저장소 및 트랜스포트 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | 트랜스포트별 지연 로딩을 지원하는 `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | 트랜스포트별 지연 로딩을 지원하는 `MultiBackendClient` 및 `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` 독립 실행형 HTTP 트랜스포트 클라이언트 |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` 독립 실행형 WebSocket 트랜스포트 클라이언트 |
| `@omnitron-dev/netron-browser/middleware` | 모든 내장 미들웨어 및 `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 타입이 지정된 오류 계층(`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError`는 루트와 `/client`에서 타입으로 내보내짐) |
| `@omnitron-dev/netron-browser/packet` | 와이어 패킷 인코더/디코더 및 타입 |
| `@omnitron-dev/netron-browser/types` | 클라이언트, 인증, 트랜스포트 및 멀티 백엔드 TypeScript 타입 |
| `@omnitron-dev/netron-browser/utils` | 브라우저 클라이언트 헬퍼 |

→ 전체 레퍼런스: [netron-browser](../frontend/netron/browser.md).

### 이 패키지를 건너뛰는 경우 {#when-youd-skip-this}

- 클라이언트가 브라우저가 아닌 경우. 다른 Titan 앱(Node / Bun / Deno) 내부에서는 `@omnitron-dev/titan/netron`을 직접 사용하세요 — 서버 API와 Node 클라이언트 API는 동일한 형태를 공유합니다.

## React 바인딩 — `@omnitron-dev/netron-react` (React 앱 전용) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 기반의 React 훅, 프로바이더 및 캐시 통합 패키지입니다.** 프론트엔드가 React를 사용하는 경우**에만** 설치하세요.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react`는 `@omnitron-dev/netron-browser`를 직접 종속성으로 선언합니다(그리고 `react` / `react-dom` `>=18.0.0 || >=19.0.0`을 피어 종속성으로 선언합니다). 애플리케이션에서 직접(예: `AuthenticationClient` 또는 트랜스포트 서브패스) 임포트하는 경우 본인의 `package.json`에도 `@omnitron-dev/netron-browser`를 추가하세요.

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

제공 기능:

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (`@omnitron-dev/netron-react/auth`에서 내보냄)
- `<NetronDevtools>` (현재 `@omnitron-dev/netron-react/devtools`에서 내보내는 `null` 반환 플레이스홀더)
- 테스트용 `TestNetronProvider` (`@omnitron-dev/netron-react/test`에서 내보냄)

→ 전체 레퍼런스: [netron-react](../frontend/netron/react.md).

### Vue / Svelte / Solid / Angular / Lit의 경우 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser`를 직접 사용하세요. 클라이언트 객체는 프레임워크와 관계없이 동일한 메서드를 가지므로, 사용하는 프레임워크의 반응형 기본 요소(예: Vue의 `reactive`, Svelte 스토어, Solid 시그널)로 감싸서 사용할 수 있습니다.

커뮤니티 `netron-vue` / `netron-svelte` 패키지는 `netron-react`의 API를 그대로 미러링할 수 있습니다. 해당 패키지가 출시되기 전까지는 `netron-browser`의 직접 API가 모든 프레임워크에서 동작합니다.

## 디자인 시스템 — `@omnitron-dev/prism` (선택 사항, React) {#design-system--omnitron-devprism-optional-react}

50개 이상의 MUI v9 컴포넌트, 스키마 인식 폼, 테마를 제공합니다. MUI v9이 React 기반이므로 **React 전용**입니다.

```bash
pnpm add @omnitron-dev/prism
```

→ 전체 레퍼런스: [Prism](../frontend/prism).

## 문서 게시 — Lumen (선택 사항) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 전체 레퍼런스: [Lumen 개요](../lumen/overview.md).

## 유틸리티 (선택 사항) {#utilities-optional}

내부적으로 사용되며 재사용 가능한 6개의 프레임워크 비종속 패키지입니다:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 전체 레퍼런스: [유틸리티](../utilities).

## 테스트 유틸리티 (개발 전용) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

크로스 런타임 테스트 기본 요소 — 단일 소스에서 Node + Bun + Deno를 지원합니다. → [테스팅](../testing).

## 슈퍼바이저 (선택적 도입) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

애플리케이션 슈퍼바이저 + CLI + 웹 콘솔 + MCP 서버입니다. **선택 사항입니다.** 단일 Titan 앱 규모를 넘어설 때만 설치하세요 — [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)을 참조하세요.

프로젝트 로컬 CLI의 경우 구성된 워크스페이스에 패키지를 설치하세요. 서비스를 시작하기 전에 버전을 확인하세요.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

전역 명령으로 사용하려면 레지스트리를 명시적으로 지정하세요.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 전체 레퍼런스: [Omnitron](../omnitron/overview.md).

## 설치 매트릭스 — 일반 구성 {#install-matrices--common-setups}

### 백엔드 전용 서비스 (RPC 서버, 프론트엔드 없음) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix 트랜스포트를 지원하는 서버 측 Netron은 이미 `titan`에 내장되어 있으므로 추가 설치가 필요하지 않습니다.

### 백엔드 + 브라우저 클라이언트 (모든 프론트엔드 프레임워크) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### 백엔드 + React 프론트엔드 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 전체 운영자 감독 플랫폼 {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### 서비스 간 통신 (한 Titan 앱이 다른 앱을 호출하는 경우) {#service-to-service-one-titan-app-calling-another}

클라이언트 패키지가 필요하지 않습니다. 호출 측에서 `@omnitron-dev/titan/netron`을 직접 사용하세요 — 동일한 API를 제공합니다:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## 설치 확인 {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Omnitron의 경우:

```bash
omnitron --version
omnitron ping
```
