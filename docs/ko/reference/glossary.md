---
sidebar_position: 2
id: "ko/reference/glossary"
slug: "/ko/docs/reference/glossary"
title: "용어집"
description: "스택 전반에서 사용되는 모든 용어와 상호 참조 안내입니다."
locale: "ko"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# 용어집 {#glossary}

스택 전반에서 사용되는 용어들입니다. 상호 참조가 연결되어 있으므로 클릭하여
자세한 페이지로 이동할 수 있습니다.

## A {#a}

**Application** — `Application.create(module, options)`로 생성되는
루트 Titan 객체입니다. DI 컨테이너, Netron 트랜스포트 및
라이프사이클 훅을 소유합니다.
→ [Application](../titan/application)

**`@Auth(opts)`** — `@omnitron-dev/titan/decorators`에서 제공하는
메서드 데코레이터로, 역할(role)/권한(permission)/정책(policy)을 기준으로 Netron RPC 호출을 제어합니다.
`@Auth({ roles: ['admin'] })` 형태로 사용합니다. (`@omnitron-dev/titan-auth`는 별도의
`@RequireAuth` / `@RequireRole` 데코레이터를 제공합니다.)
→ [Netron 인증](../titan/netron/authentication.md)

**`AuthenticationClient`** — (`@omnitron-dev/netron-browser`에서 제공하는)
브라우저 측 인증 상태 관리자입니다. 토큰을 저장하고
자동으로 갱신하며 탭 간 상태를 동기화합니다.
→ [netron-browser 인증](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm`에 내장된 워커 풀 스케일러입니다.
CPU, 큐 깊이(queue depth), 메모리에 따라 `instances`를 조정합니다.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 재시도 간 지수적 지연(exponential delay)입니다.
`computeBackoff()`가 공유 기본 함수입니다.

**`BackendPool`** — 다중 백엔드 RPC 클라이언트입니다. 서비스 이름 패턴에 따라
서로 다른 Netron 서버로 호출을 라우팅합니다.
→ [다중 백엔드](../frontend/netron/multi-backend.md)

**Block** — 고수준 Prism 복합 컴포넌트입니다 — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism 블록](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})`를 내보내는 앱별 진입점입니다.
오케스트레이터가 이를 임포트하여 앱의 프로세스 토폴로지를
파악합니다.
→ [구성](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery`에 사용되는 `[service, method, args]` 키입니다.
인자(`args`)는 깊은 동등성(deep-equal) 비교를 수행합니다.

**`@Cacheable`** — `titan-cache`에서 메서드의 반환값을 메모이제이션합니다.

**`cuid`** — 충돌 방지 기능이 있는 URL 안전(URL-safe) ID 생성기입니다.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N회 연속 실패 시 차단(trip)되며,
쿨다운 기간 동안 즉시 실패(fail-fast) 처리합니다. 이후 하나의 프로브(probe) 요청으로 반개방(half-open) 상태가 됩니다.
→ [브라우저 클라이언트 / 유창한 HTTP 인터페이스](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 하나의 포크(fork)가 전체 부트스트랩을 처음부터 끝까지
실행하는 앱별 실행 모드입니다. **module-worker mode**와 비교됩니다.

**Cluster** — 리더 선출(leader election)과 상태 복제를 갖춘
Omnitron 데몬 집합입니다. **fleet**(리더 선출 없음)과는 다릅니다.
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — 단기 액세스 토큰을 HMAC을 통해 장기 리프레시 토큰 ID에
바인딩하는 JWT 클레임입니다. 리프레시 체인이 순환(rotate)되면
액세스 토큰을 즉시 무효화합니다.

**Codegen** — 서버와 클라이언트 간의 변환 단계입니다(예:
OpenAPI → TS, protobuf → TS). 이 스택에서는 코드 생성을 **전혀** 사용하지 않습니다.

**Container** — DI 레지스트리로, 프로바이더를 해석하고 캐시합니다.
Nexus 기본 모듈(primitive) 위에 구축되어 있습니다.

**Container identity check** — 앱의 모듈이 임포트한 `Container` 클래스가
데몬의 클래스와 물리적으로 동일한지 확인하는 부트 타임 가드입니다.
버전이 다르면 원인 불명의 장애 대신 명시적인 오류를 발생시킵니다.

**Contextual injection** — 동일한 DI 토큰에 대해 요청 컨텍스트
(멀티테넌트, 다중 환경)별로 서로 다른 프로바이더를 선택하는 방식입니다.

**Contract** — TypeScript 서비스 인터페이스입니다. 서버와 클라이언트 간의
계약(contract) 역할을 합니다.

## D {#d}

**Daemon** — 장기 실행되는 Omnitron 슈퍼바이저 프로세스입니다.
항상 실행 중이며, 그 외 모든 것(CLI, 웹 앱)은 일시적입니다.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript 메타데이터 문법입니다. `@Service`,
`@Public`, `@Inject` 등이 있으며 DI와 Netron 문법을 구동합니다.
→ [데코레이터 카탈로그](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts`에서
에코시스템(앱, 스택, 인프라, 슈퍼비전)을 선언하는 함수입니다.

**`defineSystem(definition)`** — 앱별 `bootstrap.ts`에서
프로세스 토폴로지(`IProcessEntry[]`)를 선언하는 함수입니다.

**DI** — 의존성 주입(Dependency Injection)입니다. 컨테이너가 생성자 또는
`@Inject(token)`으로 선언된 의존성을 해석합니다.

**Discovery** — 서비스 디스커버리 기본 모듈(`titan-discovery`)입니다.
하트비트를 사용하는 Redis 기반 레지스트리이며 멀티 파드(multi-pod)를 인식합니다.

**DLQ** — 데드 레터 큐(Dead-letter queue)입니다. 전송에 실패한 알림이
수동 점검을 위해 이곳에 적재됩니다.

**DTO** — 데이터 전송 객체(Data Transfer Object)입니다. RPC 메서드가
반환하는 타입이 지정된 데이터 구조입니다.

## E {#e}

**Ecosystem** — 최상위 프로젝트 구성(`omnitron.config.ts`)입니다.
앱, 스택, 슈퍼비전, 인프라를 나열합니다.

**Edge** — 사용자와 가까운 위치에서 단기 요청을 처리하도록 설계된 런타임
(Cloudflare Workers, Deno Deploy)입니다. Omnitron 데몬에서는 지원되지 않습니다(Node 전용).

**Event-bus** — 서비스 간 이벤트 배포 메커니즘입니다. `titan-events`는
인프로세스 버스를 제공하며, `titan-notifications`는 프로세스 간
내구성 있는(durable) 전달을 추가합니다.

## F {#f}

**Fan-out architecture** — 프로덕션 구성 형태입니다. 하나의 인증(identity) 앱과
N개의 전문(specialist) 앱이 JWT 및 Redis 세션 레지스트리를 공유합니다.

**`<Field>`** — Prism의 RHF 바인딩 폼 필드 네임스페이스(`Field.Text`,
`Field.Select`, …)로, `zodResolver` 및 선택적 `<SchemaProvider>`
지역화 유효성 검사 빌더와 함께 사용됩니다.

**Fleet** — 별칭(alias)으로 주소를 지정하는 원격 데몬 인벤토리입니다.
**cluster**(리더 선출 기능 포함)와 구분됩니다.

**`forFeature(...)`** — `forRoot` 이후에 추가적인 기능별 구성
(리포지토리, 인디케이터, 명명된 클라이언트)을 추가하는 모듈 팩토리입니다.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
최상위 모듈 팩토리입니다. 동기식 구성과 비동기식 구성을 각각 담당합니다.

**`forWorker(...)`** — 워커 파드(프로듀서 파드 대비)를 위한
`titan-notifications` 전용 팩토리입니다.

## G {#g}

**Gateway** — Omnitron에 번들된 OpenResty/Lua 리버스 프록시입니다.
스택별로 프로비저닝되며 Lua 유지보수 모드를 지원합니다.

**Glossary** — 현재 보고 계신 이 페이지입니다.

## H {#h}

**Health probe** — 서비스 상태를 반환하는 Live/Ready 체크입니다.
`titan-health` 인디케이터로 구동됩니다.

**Hook** — `IAppDefinition` / `IProcessEntry`에 선언되는 라이프사이클 콜백
(`beforeStart`, `afterStart`, `onHealthCheck` 등)입니다.

## I {#i}

**Infrastructure subsystem** — Postgres / Redis / S3 / 커스텀 컨테이너를 위한
Omnitron의 선언적 프로비저너입니다.
→ [인프라](../omnitron/infrastructure.md)

**`@Inject(token)`** — 토큰 기반 해석을 위해 파라미터나
프로퍼티를 표시하는 DI 데코레이터입니다.

**`@Injectable()`** — 클래스를 DI로 인스턴스화할 수 있음을
표시하는 클래스 데코레이터입니다.

**`IProcessEntry`** — `defineSystem` 내의 프로세스별 사양입니다.
정확히 하나의 포크(또는 `instances > 1`인 경우 N개)가 됩니다.

## J {#j}

**JWKS** — JSON Web Key Set입니다. RS256 JWT를 검증하는 데 사용되는
공개 키 목록이며 URL을 통해 순환(rotate)됩니다.

**JWT** — JSON Web Token입니다. 기본 인증 자격 증명입니다.

## K {#k}

**Kb** — `omnitron kb mcp`를 구동하는 지식 베이스(Knowledge-base) 프레임워크입니다.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database`에 포함된 Kysely + 플러그인 세트입니다 —
RLS, 소프트 삭제(soft-delete), 타임스탬프, 감사(audit) 기능을 제공합니다.

## L {#l}

**L1 / L2 cache** — 2계층 캐시입니다. L1은 인프로세스(LRU/LFU),
L2는 Redis(내구성 있음)를 사용합니다.

**Leader election** — 클러스터 모드를 위한 PostgreSQL 리스(lease) 기반 조정 메커니즘입니다
(`discovery: 'postgres'`, `leaseTtlMs` 기본값 15초, `heartbeatInterval`
기본값 2초).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` 순서로 동작합니다(`onInit`/`onDestroy`는 프로바이더에, `onStart`/`onStop`은 `@Module` 클래스 및 `Application` 훅에 적용됩니다).

**Logger** — pino 기반 구조화 로거입니다. 내장 모듈로 제공됩니다.

**Lua maintenance flag** — Redis에 저장되는 게이트웨이 수준 토글입니다.
재시작 없이 이 값을 전환하여 유지보수 페이지와 함께 503 응답을 반환할 수 있습니다.

**Lumen** — 문서 컴파일러 및 퍼블리싱 시스템(`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`)입니다.
→ [Lumen 개요](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol입니다. AI 에이전트가 도구를 탐색하고
호출하기 위한 표준입니다. Omnitron의 MCP 서버는 62개의 타입이 지정된 도구
(데몬 도구 51개 + KB 도구 11개)를 노출합니다.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 바이너리 직렬화 형식입니다. Netron의 기본 전송(wire) 형식이며
Date / Map / Set / BigInt / Error를 보존합니다.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 호출별로 연결 가능한(pluggable) 훅입니다.
pre-request / post-response / error의 세 단계로 구성됩니다.
→ [미들웨어](../frontend/netron/middleware.md)

**Module** — 구성의 기본 단위입니다. `@Module({...})`가 붙은 클래스로,
providers, imports, exports를 선언합니다.

**Module-worker mode** — 각 `IProcessEntry`가 해당 프로세스의 모듈 파일만
임포트하는 별도의 포크로 실행되는 앱별 실행 모드입니다.
**classic mode**와 비교됩니다.

## N {#n}

**Nexus** — Titan이 사용하는 커스텀 DI 컨테이너입니다. 클래스 토큰 기반이며
컨텍스트 주입(contextual injection)을 지원합니다.

**Netron** — Titan의 RPC 평면(plane)입니다. 네 가지 트랜스포트에서
동일한 `@Service`를 제공합니다. → [Netron](../titan/netron)

**Node** — Node.js 프로세스 또는 플릿(fleet) 노드(머신)를 의미합니다.
문맥에 따라 구분됩니다.

**`NodeInfo`** — 디스커버리의 노드별 메타데이터입니다. ID, 주소,
서비스 목록, 타임스탬프를 포함합니다.

## O {#o}

**`OmnitronDaemon`** — 데몬의 기본 RPC 서비스입니다.
start/stop/restart/scale/inspect/watch 등 32개의 메서드를 제공합니다.
→ [서비스 레퍼런스](../omnitron/services-reference.md)

**Operator** — CLI / 콘솔 / MCP를 통해 플랫폼을 운영하는 사용자 또는 에이전트입니다.
또한 중간 RBAC 역할(`viewer < operator < admin`)을 의미하기도 합니다.

**Orchestrator** — 앱별 실행을 처리하는 데몬 내부 서브시스템입니다
(bootstrap loader, ts-compiler, file-watcher, dependency-resolver 등).
→ [오케스트레이터](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices 로드 밸런싱입니다. 무작위로 2개의 워커를 고른 뒤
부하가 더 적은 워커로 요청을 전달하여 최적에 가까운 분산을 달성합니다.

**PaaS** — Platform-as-a-Service입니다. Fly.io / Railway / Render 등이 해당합니다.

**`@PostConstruct`** / **`@PreDestroy`** — 메서드에 적용하는
라이프사이클 데코레이터입니다.

**`@Process()`** — 클래스를 `titan-pm` 워커 프로세스로
표시합니다.

**`@Public()`** — Netron(core)에서는 메서드를 노출하고,
titan-auth에서는 인증 우회 마커로, titan-pm에서는 워커 IPC 마커로 동작합니다.
서로 다른 효과를 가진 세 가지 데코레이터로, 임포트 경로로 구분됩니다.

**Pillar** — 스택의 최상위 계층입니다. Titan, Netron,
Prism, Lumen, Omnitron이 있습니다.

**`<PrismProvider>`** — Prism 컴포넌트의 루트 프로바이더입니다.
MUI 테마, 스낵바 등을 설정합니다.

## Q {#q}

**Query cache** — `QueryCache` 위에 구축된 netron-react의 React 인식 캐시입니다.
`useQuery` / `useMutation`을 구동합니다.

## R {#r}

**RBAC** — 역할 기반 접근 제어(Role-Based Access Control)입니다.
세 가지 내장 역할(viewer, operator, admin)이 있습니다.

**Reconciler** — 인프라 서브시스템의 조정 루프입니다. 선언된 서비스와
실제 컨테이너를 비교하여 생성 / 재생성 / 재시작 / 제거를 수행합니다.

**RLS** — 행 수준 보안(Row-Level Security)입니다. Postgres 기능으로,
`titan-database`의 Kysera 플러그인이 SQL 계층에서 테넌트 격리를 강제합니다.

**Route** — RPC에서는 해당 개념이 없습니다(서비스는 URL이 아니라 메서드를 소유합니다).
웹 앱에서는 `react-router-dom` 경로를 의미합니다.

## S {#s}

**Sandbox** — 컨텍스트별 격리된 DI 스코프입니다.
멀티테넌트 요청 처리에 사용됩니다.

**Schema-aware form** — Prism의 `<SchemaProvider>` + `<Field>` 패턴입니다.
스키마가 입력 타입, 필수 여부, 제약 조건을 결정합니다.

**Service** — `@Service('name@version')`가 붙은 클래스입니다.
Netron을 통해 `@Public()` 메서드를 노출합니다.

**Service descriptor** — 서비스에 대한 런타임 메타데이터(이름, 버전, 메서드, 스키마)입니다.
`getServiceDescriptor`로 반환됩니다.

**Session** — 사용자 인증 세션입니다. ID가 Redis의
`omni:session:{sid}` 아래에 저장되며, 삭제를 통해 즉시 폐기할 수 있습니다.

**Stack** — 프로젝트 내 명명된 환경(dev / staging / prod)입니다.
각 스택은 고유한 인프라 오버라이드를 가질 수 있습니다.

**Stale-while-revalidate** — 캐시 전략으로, 오래된(stale) 데이터를 먼저 반환하고
백그라운드에서 갱신합니다. 이 이름의 `titan-cache` 옵션은 선언되어 있으나
현재 구현에서는 사용되지 않습니다.

## T {#t}

**TTL** — Time-to-live(유효 기간)입니다. 캐시 항목, 세션 레코드,
디스커버리 하트비트에 사용됩니다.

**`titan-X`** — 별도로 설치 가능한 공식 워크스페이스 패키지입니다(예:
`titan-auth`, `titan-cache`).

**Topology** — 프로세스 간 서비스 메시를 제어하는 `expose` /
`access`의 프로세스별 선언입니다.

**Transport** — 전송(wire) 형식입니다. Netron은 HTTP, WS, TCP,
Unix의 네 가지를 지원합니다.

**Tutorial** — 6단계 가이드(walkthrough)입니다.
→ [튜토리얼](../tutorial)

## U {#u}

**Unix socket** — 로컬 IPC 메커니즘입니다. Omnitron 데몬의
기본 관리 평면(`~/.omnitron/daemon.sock`)입니다.

**Uptime bar** — 웹 앱에서 노드별로 표시되는 90일간의 녹색/노란색/빨간색
가동 시간 시각화 막대입니다.

## V {#v}

**`@Validate({ input: schema })`** — 메서드 본문 실행 전에 zod 스키마를
검증하는 데코레이터입니다. 잘못된 입력 시 `Errors.validation`을 발생시킵니다.

**Viewer** — 가장 낮은 RBAC 역할입니다. 읽기 전용 권한(list / inspect /
status / metrics / health / logs)을 가집니다.

## W {#w}

**WAL** — Write-Ahead Log(쓰기 전 로깅)입니다. `titan-telemetry-relay`에서 내구성 있는 버퍼링을 위해 사용합니다.

**Worker pool (워커 풀)** — P2C 로드 밸런싱을 사용하는 다중 인스턴스 프로세스 그룹으로, `titan-pm`이 관리합니다.

## Z {#z}

**Zod** — 스키마 라이브러리입니다. 유효성 검사, 설정, 컨트랙트 타입 전반에 걸쳐 사용되며, `@omnitron-dev/titan/validation`에서 재내보내기(re-export)됩니다.

**Zero codegen (제로 코드젠)** — 이 스택의 핵심 특징으로, 서버와 클라이언트 사이에 별도의 코드 생성이 없으며 TypeScript 컴파일러가 유일한 단일 진실 공급원(source of truth)입니다.

## 관련 문서 {#see-also}

- [패키지 레퍼런스](./packages.md) — 모든 npm 패키지 목록
- [아키텍처](../foundations/architecture.md) — 각 구성 요소의 위치와 역할
- [비교](../comparison.md) — 대안 기술과의 맥락에서 살펴본 용어
