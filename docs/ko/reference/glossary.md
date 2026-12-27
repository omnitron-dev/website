---
sidebar_position: 2
id: "ko/reference/glossary"
slug: "/ko/docs/reference/glossary"
title: "용어 사전"
description: "스택 전반에서 사용되는 모든 용어와 상호 참조를 정리한 문서입니다."
locale: "ko"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# 용어 사전 {#glossary}

스택 전반에서 사용되는 용어입니다. 상호 참조가 연결되어 있으므로 링크를 클릭해 더 자세한 페이지로 이동할 수 있습니다.

## A {#a}

**Application** — `Application.create(module, options)`로 생성되는 루트 Titan 객체입니다. DI 컨테이너, Netron 트랜스포트, 라이프사이클 훅을 소유합니다.
→ [Application](../titan/application)

**`@Auth(opts)`** — 역할에 따라 RPC 호출을 제한하는 `titan-auth`의 메서드 데코레이터입니다. `@Auth({roles: ['admin']})` 형태로 사용합니다.
→ [Auth 데코레이터](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — 브라우저 측 인증 상태 관리자(`@omnitron-dev/netron-browser/auth` 제공)로, 토큰을 저장하고 자동 갱신하며 탭 간 상태를 동기화합니다.
→ [netron-browser 인증](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm`의 내장 워커 풀 스케일러입니다. CPU, 큐 깊이(queue depth), 메모리를 기준으로 `instances`를 조정합니다.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 재시도 간격에 적용되는 지수 지연 시간입니다. `computeBackoff()`가 공유 기본 함수로 제공됩니다.

**`BackendPool`** — 멀티 백엔드 RPC 클라이언트로, 서비스 이름 패턴에 따라 호출을 서로 다른 Netron 서버로 라우팅합니다.
→ [멀티 백엔드](../frontend/netron/multi-backend.md)

**Block** — 고수준 Prism 복합 컴포넌트입니다(`<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`).
→ [Prism 블록](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})`를 export하는 앱별 진입점입니다. 오케스트레이터가 이를 임포트해 앱의 프로세스 토폴로지를 파악합니다.
→ [구성](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery`에서 사용하는 `[service, method, args]` 키입니다. 인자(`args`)는 깊은 동등성(deep-equal) 비교를 수행합니다.

**`@Cacheable`** — `titan-cache`에서 메서드의 반환값을 메모이제이션(memoise)하는 데코레이터입니다.

**`cuid`** — 충돌 저항성이 있고 URL에 안전한 ID 생성기입니다.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N회 연속 실패 시 트립(trip)되어 쿨다운 기간 동안 즉시 실패(fail-fast) 처리합니다. 이후 1회의 프로브 요청으로 반개방(half-open) 상태를 거칩니다.
→ [브라우저 클라이언트 / 플루언트 HTTP 인터페이스](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 하나의 포크(fork)가 전체 부트스트랩을 처음부터 끝까지 실행하는 앱별 실행 모드입니다. **module-worker mode**와 비교됩니다.

**Cluster** — 리더 선출(leader election)과 상태 복제를 수행하는 Omnitron 데몬 집합입니다. **fleet**(리더 선출 없음)과 구별됩니다.
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — HMAC을 통해 단기 액세스 토큰을 장기 리프레시 토큰 ID에 바인딩하는 JWT 클레임입니다. 리프레시 체인이 순환(rotate)되면 액세스 토큰을 즉시 무효화합니다.

**Codegen** — 서버와 클라이언트 간의 변환 단계입니다(예: OpenAPI → TS, protobuf → TS). 이 스택은 코드젠을 **전혀** 사용하지 않습니다.

**Container** — 프로바이더를 해결(resolve)하고 캐싱하는 DI 레지스트리입니다. Nexus 기본 모듈 위에 구축되었습니다.

**Container identity check** — 앱의 모듈이 임포트한 `Container` 클래스가 데몬의 클래스와 물리적으로 동일한지 확인하는 부팅 시점 가드입니다. 버전이 다르면 알 수 없는 오류 대신 명시적인 오류를 발생시킵니다.

**Contextual injection** — 동일한 DI 토큰에 대해 요청 컨텍스트(멀티 테넌트, 멀티 환경 등)별로 다른 프로바이더를 선택하는 주입 방식입니다.

**Contract** — TypeScript 서비스 인터페이스입니다. 서버와 클라이언트 간의 계약 역할을 합니다.

## D {#d}

**Daemon** — 상시 실행되는 Omnitron 슈퍼바이저 프로세스입니다. 항상 켜져 있으며, 그 외 모든 구성 요소(CLI, 웹 앱)는 일시적으로 동작합니다.
→ [데몬](../omnitron/daemon.md)

**Decorator** — TypeScript 메타데이터 문법입니다(`@Service`, `@Public`, `@Inject` 등). DI와 Netron 문법을 구동합니다.
→ [데코레이터 카탈로그](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts`에서 에코시스템(앱, 스택, 인프라, 슈퍼비전)을 선언하는 함수입니다.

**`defineSystem(definition)`** — 앱별 `bootstrap.ts`에서 프로세스 토폴로지(`IProcessEntry[]`)를 선언하는 함수입니다.

**DI** — 의존성 주입(Dependency Injection)입니다. 컨테이너가 생성자 또는 `@Inject(token)`으로 선언된 의존성을 해결합니다.

**Discovery** — 서비스 디스커버리 기본 모듈(`titan-discovery`)입니다. 하트비트(heartbeat)를 사용하는 Redis 기반 레지스트리이며 멀티 파드(multi-pod) 환경을 지원합니다.

**DLQ** — 데드 레터 큐(Dead-letter queue)입니다. 실패한 알림이 수동 점검을 위해 이곳으로 전달됩니다.

**DTO** — 데이터 전송 객체(Data Transfer Object)입니다. RPC 메서드가 반환하는 타입이 지정된 데이터 형태입니다.

## E {#e}

**Ecosystem** — 최상위 프로젝트 구성(`omnitron.config.ts`)입니다. 앱, 스택, 슈퍼비전, 인프라를 나열합니다.

**Edge** — 사용자와 가까운 위치에서 단기 요청을 처리하도록 설계된 런타임입니다(Cloudflare Workers, Deno Deploy 등). Omnitron 데몬에서는 지원하지 않습니다(Node 전용).

**Event-bus** — 서비스 간 이벤트 배포 메커니즘입니다. `titan-events`는 프로세스 내 버스를 제공하며, `titan-notifications`는 프로세스 간 내구성 있는 전달(durable delivery)을 추가합니다.

## F {#f}

**Fan-out architecture** — 프로덕션 구성 형태 중 하나로, 하나의 신원(identity) 앱과 N개의 전문 앱이 JWT 및 Redis 세션 레지스트리를 공유하는 구조입니다.

**`@Field`** — Prism의 스키마 인식 폼 필드입니다. `<SchemaProvider>`에서 zod 스키마를 읽어 타입, 필수 여부, 제약 조건을 파악합니다.

**Fleet** — 별칭(alias)으로 지정되는 원격 데몬 목록입니다. (리더 선출을 추가하는) **cluster**와는 별개입니다.

**`forFeature(...)`** — `forRoot` 이후에 기능별 추가 구성(리포지토리, 인디케이터, 명명된 클라이언트 등)을 덧붙이는 모듈 팩토리입니다.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 최상위 모듈 팩토리입니다. 각각 동기 구성과 비동기 구성을 담당합니다.

**`forWorker(...)`** — (프로듀서 파드가 아닌) 워커 파드를 위한 `titan-notifications` 전용 팩토리입니다.

## G {#g}

**Gateway** — Omnitron에 번들로 포함된 OpenResty/Lua 리버스 프록시입니다. 스택별로 프로비저닝되며 Lua 유지보수 모드를 지원합니다.

**Glossary** — 현재 보고 있는 이 문서입니다.

## H {#h}

**Health probe** — 서비스 상태를 반환하는 라이브(Live)/레디(Ready) 검사입니다. `titan-health` 인디케이터로 동작합니다.

**Hook** — `IAppDefinition` / `IProcessEntry`에 선언되는 라이프사이클 콜백(`beforeStart`, `afterStart`, `onHealthCheck` 등)입니다.

## I {#i}

**Infrastructure subsystem** — Postgres, Redis, S3, 커스텀 컨테이너를 위한 Omnitron의 선언적 프로비저너입니다.
→ [인프라](../omnitron/infrastructure.md)

**`@Inject(token)`** — 토큰 기반 해결을 위해 매개변수나 프로퍼티를 표시하는 DI 데코레이터입니다.

**`@Injectable()`** — 클래스를 DI로 인스턴스화할 수 있음을 표시하는 클래스 데코레이터입니다.

**`IProcessEntry`** — `defineSystem` 내의 프로세스별 명세입니다. 정확히 하나의 포크(또는 `instances > 1`인 경우 N개의 포크)가 됩니다.

## J {#j}

**JWKS** — JSON Web Key Set입니다. RS256 JWT를 검증하는 데 사용되는 공개 키 목록이며 URL을 통해 순환(rotate)됩니다.

**JWT** — JSON Web Token입니다. 기본 인증 자격 증명입니다.

## K {#k}

**Kb** — `omnitron kb mcp`를 구동하는 지식 베이스 프레임워크입니다.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database`에 포함된 Kysely와 플러그인 모음으로, RLS, 소프트 삭제(soft-delete), 타임스탬프, 감사(audit) 기능을 제공합니다.

## L {#l}

**L1 / L2 cache** — 2계층 캐시입니다. L1은 프로세스 내 캐시(LRU/LFU)이며, L2는 Redis(지속성)입니다.

**Leader election** — 클러스터 모드를 위한 간소화된 Raft 변형 알고리즘입니다. 선출 타임아웃은 5~15초, 하트비트는 2초입니다.

**Lifecycle** — 의존성 순서대로 실행되는 `onInit` → `onStart` → `onStop` → `onDestroy` 수명 주기입니다.

**Logger** — pino 기반 구조화 로거이자 내장 모듈입니다.

**Lua maintenance flag** — Redis에 저장되는 게이트웨이 수준의 토글입니다. 값을 전환하면 재시작 없이 유지보수 페이지와 함께 503 응답을 반환합니다.

## M {#m}

**MCP** — Model Context Protocol입니다. AI 에이전트가 도구를 검색하고 호출하기 위한 표준으로, Omnitron의 MCP 서버는 약 40개의 도구를 노출합니다.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 바이너리 직렬화 형식입니다. Netron의 기본 전송 형식(wire format)이며 Date, Map, Set, BigInt, Error를 보존합니다.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 플러그 가능한 호출별 훅입니다. 요청 전(pre-request), 응답 후(post-response), 오류(error)의 세 단계로 동작합니다.
→ [미들웨어](../frontend/netron/middleware.md)

**Module** — 합성의 기본 단위입니다. `@Module({...})`가 적용된 클래스로, 프로바이더, 임포트, 익스포트를 선언합니다.

**Module-worker mode** — 각 `IProcessEntry`가 해당 프로세스의 모듈 파일만 임포트하는 별도 포크로 실행되는 앱별 실행 모드입니다. **classic mode**와 비교됩니다.

## N {#n}

**Nexus** — Titan이 사용하는 커스텀 DI 컨테이너입니다. 클래스 토큰 기반이며 컨텍스트 기반 주입(contextual injection)을 지원합니다.

**Netron** — Titan의 RPC 계층입니다. 동일한 `@Service`를 네 가지 트랜스포트에서 사용할 수 있습니다. → [Netron](../titan/netron)

**Node** — Node.js 프로세스 또는 플릿 노드(머신)를 의미합니다. 문맥에 따라 구분됩니다.

**`NodeInfo`** — 디스커버리의 노드별 메타데이터(ID, 주소, 서비스, 타임스탬프)입니다.

## O {#o}

**`OmnitronDaemon`** — 데몬의 기본 RPC 서비스입니다. 시작/중지/재시작/스케일/검사 등 26개의 메서드를 제공합니다.

**Operator** — CLI, 콘솔 또는 MCP를 통해 플랫폼을 운영하는 사람 또는 에이전트입니다. 또한 중간 단계의 RBAC 역할(`viewer < operator < admin`)을 뜻하기도 합니다.

**Orchestrator** — 앱별 실행을 처리하는 데몬 내부 서브시스템입니다(부트스트랩 로더, ts-컴파일러, 파일 워처, 의존성 리졸버 등).
→ [오케스트레이터](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices 로드 밸런싱입니다. 무작위로 2개의 워커를 고른 뒤 부하가 더 적은 쪽으로 요청을 전달해 거의 최적에 가까운 부하 분산을 달성합니다.

**PaaS** — Platform-as-a-Service입니다(Fly.io, Railway, Render 등).

**`@PostConstruct`** / **`@PreDestroy`** — 메서드에 적용하는 라이프사이클 데코레이터입니다.

**`@Process()`** — 클래스를 `titan-pm` 워커 프로세스로 표시하는 데코레이터입니다.

**`@Public()`** — Netron(코어)에서는 메서드를 외부에 노출하고, titan-auth에서는 인증 우회 마커로 동작하며, titan-pm에서는 워커 IPC 마커 역할을 합니다. 임포트 경로에 따라 구별되는 서로 다른 세 가지 데코레이터입니다.

**Pillar** — 스택의 최상위 계층인 Titan, Netron, Prism, Omnitron을 가리킵니다.

**`<PrismProvider>`** — Prism 컴포넌트의 루트 프로바이더입니다. MUI 테마, 스낵바(snackbar) 등을 설정합니다.

## Q {#q}

**Query cache** — QueryCache 위에 구축된 netron-react의 React 인식 캐시입니다. `useQuery` / `useMutation`을 구동합니다.

## R {#r}

**RBAC** — 역할 기반 접근 제어(Role-Based Access Control)입니다. 내장된 세 가지 역할(viewer, operator, admin)이 있습니다.

**Reconciler** — 인프라 서브시스템의 조정 루프입니다. 선언된 서비스와 실제 컨테이너를 비교해 생성, 재생성, 재시작, 제거 작업을 수행합니다.

**RLS** — 행 수준 보안(Row-Level Security)입니다. Postgres 기능으로, `titan-database`의 Kysera 플러그인이 SQL 계층에서 테넌트 격리를 강제합니다.

**Route** — RPC에서는 존재하지 않으며(서비스는 URL이 아니라 메서드를 소유합니다), 웹 앱에서는 react-router-dom 경로를 의미합니다.

## S {#s}

**Sandbox** — 컨텍스트별로 격리된 DI 스코프입니다. 멀티 테넌트 요청 처리에 사용됩니다.

**Schema-aware form** — Prism의 `<SchemaProvider>` + `<Field>` 패턴입니다. 스키마가 입력 타입, 필수 여부, 제약 조건을 결정합니다.

**Service** — `@Service('name@version')`이 적용된 클래스입니다. Netron을 통해 `@Public()` 메서드를 노출합니다.

**Service descriptor** — 서비스에 대한 런타임 메타데이터(이름, 버전, 메서드, 스키마)입니다. `getServiceDescriptor`가 반환합니다.

**Session** — 사용자 인증 세션입니다. ID가 Redis의 `omni:session:{sid}` 키 아래에 저장되며, 삭제를 통해 즉시 폐기할 수 있습니다.

**Stack** — 프로젝트 내의 명명된 환경(dev / staging / prod)입니다. 각 스택은 자체 인프라 오버라이드를 가질 수 있습니다.

**Stale-while-revalidate** — 오래된(stale) 데이터를 먼저 제공하고 백그라운드에서 갱신하는 캐시 전략입니다. 현재 `titan-cache`에는 이 이름의 옵션이 선언되어 있지만 실제 구현에서는 사용되지 않습니다.

## T {#t}

**TTL** — Time-to-live입니다. 캐시 항목, 세션 레코드, 디스커버리 하트비트에 사용됩니다.

**`titan-X`** — 별도로 설치할 수 있는 공식 워크스페이스 패키지입니다(예: `titan-auth`, `titan-cache`).

**Topology** — 프로세스 간 서비스 메시(service mesh)를 제어하기 위해 프로세스별로 선언하는 `expose` / `access` 구성입니다.

**Transport** — 전송 프로토콜(wire format)입니다. Netron은 HTTP, WS, TCP, Unix 네 가지를 지원합니다.

**Tutorial** — 6단계로 구성된 안내 튜토리얼입니다.
→ [튜토리얼](../tutorial)

## U {#u}

**Unix socket** — 로컬 IPC 메커니즘입니다. Omnitron 데몬의 기본 관리 플레인(`~/.omnitron/daemon.sock`)으로 사용됩니다.

**Uptime bar** — 웹 앱에서 노드별로 표시되는 90일간의 초록/노랑/빨강 가동 시간 시각화 바입니다.

## V {#v}

**`@Validate({ input: schema })`** — 메서드 본문 실행 전에 zod 스키마 검증을 수행하는 데코레이터입니다. 잘못된 입력이 들어오면 `Errors.validation`을 발생시킵니다.

**Viewer** — 가장 낮은 등급의 RBAC 역할입니다. 목록 조회(list), 검사(inspect), 상태(status), 메트릭(metrics), 헬스(health), 로그(logs) 등 읽기 전용 권한만 가집니다.

## W {#w}

**WAL** — Write-Ahead Log입니다. `titan-telemetry-relay`에서 내구성 있는 버퍼링을 위해 사용합니다.

**Worker pool** — P2C 로드 밸런싱을 사용하는 다중 인스턴스 프로세스 그룹입니다. `titan-pm`이 관리합니다.

## Z {#z}

**Zod** — 스키마 라이브러리입니다. 유효성 검사, 구성, 계약(contract) 타입 전반에 사용되며 `@omnitron-dev/titan/validation`에서 다시 export됩니다.

**Zero codegen** — 서버와 클라이언트 사이에 생성된 코드 없이 TypeScript 컴파일러만을 단일 진실 공급원(single source of truth)으로 삼는 이 스택의 핵심 특징입니다.

## 참고 문서 {#see-also}

- [패키지 레퍼런스](./packages.md) — 모든 npm 패키지
- [아키텍처](../foundations/architecture.md) — 각 구성 요소의 역할과 위치
- [비교](../comparison.md) — 대안 기술과 비교해 살펴보는 용어
