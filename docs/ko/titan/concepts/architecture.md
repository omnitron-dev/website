---
sidebar_position: 2
id: "ko/titan/concepts/architecture"
slug: "/ko/docs/titan/concepts/architecture"
title: "아키텍처"
description: "하위 시스템, 경계, 그리고 런타임에서 각 요소가 소유하는 역할입니다."
locale: "ko"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# 아키텍처 {#architecture}

Titan은 아홉 개의 집중된 하위 시스템 위에서 동작하는 오케스트레이터입니다. 각 하위 시스템은 하나의 책임, 하나의 진입점, 그리고 다른 하위 시스템과의 타입이 지정된 계약을 가집니다. 이 경계를 이해하면 프레임워크의 동작을 훨씬 쉽게 파악할 수 있습니다.

## 아홉 개의 하위 시스템 {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

다이어그램의 각 블록은 문서화된 공개 인터페이스를 가진 실제 타입입니다. 각 블록은 `src/types/`에 선언된 계약을 통해서만 서로를 인식합니다.

## 하위 시스템별 역할 {#subsystem-responsibilities}

### 부트스트랩 (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

부트스트랩 레이어는 단일 진입점입니다. 여기서는 오직 다음 세 가지 작업만 수행합니다:

1. **Container**를 구성합니다(아래 DI 참고).
2. **Module Registry**를 해석하고 인스턴스화합니다(아래 모듈 참고).
3. 제어권을 **Lifecycle** 상태 머신에 넘깁니다.

부트스트랩이 완료된 후 `Application` 객체는 파사드(façade) 역할을 합니다. 즉, 다른 하위 시스템에 대한 참조를 유지하며 작은 공개 API(`use`, `resolve`, `on`, `emit`, `config`)를 통해 해당 기능들을 노출합니다.

→ 참고: [애플리케이션 부트스트랩](../application/bootstrap.md)

### 생명주기 상태 머신 {#lifecycle-state-machine}

상태 간 전이(`created → starting → started → stopping → stopped`)를 주도하고 각 전이 시점마다 **의존성 순서**에 따라 훅을 실행합니다. 타임아웃, 병렬 실행 규칙, 그리고 강제 종료(hard-exit) 보장을 담당합니다.

상태(States). 공개 속성 `app.state`는 커널이 전이하는 거친 축인 6개 값으로 구성된 **`ApplicationState`** 열거형을 반환합니다:

| `ApplicationState` | 의미                                                     |
| ------------------ | -------------------------------------------------------- |
| `created`          | 컨테이너가 구성되었으며 아직 훅이 실행되지 않음          |
| `starting`         | 시작 시퀀스 실행 중 (`onStart` 훅 + 모듈 시작)           |
| `started`          | 시작 완료, 서비스 인터페이스가 활성화된 상태             |
| `stopping`         | 종료 시퀀스 실행 중 (의존성 역순)                        |
| `stopped`          | 종료 완료                                                |
| `failed`           | 특정 단계에서 예외가 발생하여 애플리케이션이 손상된 상태 |

진단 목적으로는 더 세분화된 **`LifecycleState`** 열거형(`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`)이 `getProcessMetrics().state`를 통해 제공됩니다. 두 가지를 혼동하지 마세요. `app.state`는 `ApplicationState`입니다.

→ 참고: [생명주기](../application/lifecycle.md), [종료](../application/shutdown.md)

### 이벤트 버스 {#event-bus}

`app.on(event, handler)`로 등록된 구독자에게 프레임워크 이벤트(`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` 등)를 브로드캐스트합니다. 이벤트 이름은 `ApplicationEvent` 열거형에서 제공되며, 전체 목록과 각 이벤트가 전달하는 페이로드는 [애플리케이션 이벤트](../application/events.md)를 참고하세요.

→ 참고: [애플리케이션 이벤트](../application/events.md)

### 모듈 레지스트리 {#module-registry}

애플리케이션에 로드된 모든 모듈을 파악하고 있습니다. 모듈 간의 의존성 그래프를 계산하고 순환 임포트를 감지하며, 순서가 보장된 초기화를 주도합니다.

모듈은 정적 또는 동적 디스크립터입니다:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ 참고: [모듈](../modules-system/defining-modules.md), [동적 모듈](../modules-system/dynamic-modules.md)

### 설정 스토어 {#config-store}

타입이 지정되고 계층화되어 있으며 핫 리로드가 가능한 설정 소스입니다. 여러 소스는 딥 머지(deep-merge) 방식으로 병합되며, 키별로 마지막 소스가 우선 적용됩니다. 유효성 검사기는 소스별 또는 전역으로 적용됩니다.

→ 참고: [설정](../configuration/overview.md)

### 헬스 애그리게이터 {#health-aggregator}

등록된 인디케이터(데이터베이스, Redis, 디스크 공간, 커스텀)의 헬스 프로브를 집계합니다. 단일 `IHealthStatus`(`healthy | degraded | unhealthy`)와 인디케이터별 세부 정보를 제공합니다. `/healthz`, 로드 밸런서, 그리고 Omnitron 오케스트레이터에서 사용됩니다.

→ 참고: [헬스 체크](../application/health.md)

### 종료 코디네이터 {#shutdown-coordinator}

단계별 우아한 종료(graceful shutdown)를 수행합니다. 각 태스크는 우선순위, 타임아웃, 그리고 중요(critical) 플래그를 선언하며, 우선순위에 따라 세 단계(`pre-stop → stop-runtime → dispose`) 중 하나로 분류됩니다. 어느 단계나 태스크의 제한 시간이 만료되면 `LifecycleController`는 다음 단계로 진행하지 않고 즉시 `LifecycleTimeoutError`와 함께 종료를 중단하며, 전역 워치독이 강제 종료를 집행합니다.

→ 참고: [종료](../application/shutdown.md)

### 프로세스 호스트 {#process-host}

OS 시그널(`SIGTERM`, `SIGINT`, `SIGHUP`)을 바인딩하고, 처리되지 않은 예외 및 거부된 프로미스(uncaught exception / unhandled rejection) 핸들러를 설정하며, 런타임 메트릭(`uptime`, `memoryUsage`, `cpuUsage`, `pid`)을 노출합니다. 더 큰 프로세스나 테스트 하네스 내부에 Titan을 임베드하는 경우 `processHandlers: false`를 지정해 OS 시그널 및 치명적 오류 바인딩을 비활성화하세요(`disableGracefulShutdown: true`는 별도 옵션이며 기본 종료 태스크 등록만 건너뜁니다).

### 서비스 익스포저 {#service-exposer}

DI 컨테이너와 Netron 사이의 다리 역할을 합니다. `@Service`가 지정된 프로바이더가 해석되면, Service Exposer가 이를 실행 중인 Netron `LocalPeer`에 등록하여 `@Public` 메서드를 네트워크를 통해 호출할 수 있게 만듭니다.

→ 참고: [Netron 서비스](../netron/services.md)

## 두 가지 RPC 레이어 {#the-two-rpc-layers}

Netron에는 혼동하기 쉬운 두 가지 미들웨어 레이어가 있습니다:

- **DI 미들웨어** — **컨테이너 해석(resolution)**을 감쌉니다. 인스턴스 생성 시점에 실행됩니다. 객체 그래프 전반에 걸친 횡단 관심사(인스턴스화 로깅, 생성 실패 시 재시도, 해석된 인스턴스 캐싱)에 사용됩니다.
- **RPC 미들웨어** — **Netron 호출**을 감쌉니다. 호출마다 실행됩니다. 네트워크 전송 계층의 횡단 관심사(인증, 속도 제한, 트레이싱, 직렬화 조정)에 사용됩니다.

두 레이어는 서로 독립적입니다. 일반적인 애플리케이션은 필요에 따라 둘 다 사용하지 않거나, 하나만 사용하거나, 둘 다 함께 사용합니다.

→ 참고: [DI 미들웨어](../di/middleware.md), [RPC 미들웨어](../netron/middleware.md)

## 구성 요소별 위치 {#what-lives-where}

| 관심사                               | 서브패스                                  |
| ------------------------------------ | ----------------------------------------- |
| 애플리케이션 + 생명주기 훅 (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| 단계별 종료 및 준비 작업 게이팅 (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| 공유 코어 인터페이스 (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| DI 컨테이너 (Nexus)                  | `@omnitron-dev/titan/nexus`               |
| 데코레이터                           | `@omnitron-dev/titan/decorators`          |
| 유효성 검사                          | `@omnitron-dev/titan/validation`          |
| 오류                                 | `@omnitron-dev/titan/errors`              |
| Netron RPC                           | `@omnitron-dev/titan/netron`              |
| 트랜스포트 (netron 하위 서브패스)    | `…/netron/transport/{http,websocket,tcp,unix}` |
| 인증 (netron 하위 서브패스)          | `…/netron/auth`                           |
| 멀티 백엔드                          | `…/netron/multi-backend`                  |
| 설정 모듈                            | `@omnitron-dev/titan/module/config`       |
| 로거 모듈                            | `@omnitron-dev/titan/module/logger`       |
| RLS 모듈 및 가드                     | `@omnitron-dev/titan/module/rls`          |
| 진단                                 | `@omnitron-dev/titan/diagnostics`         |
| 트레이싱                             | `@omnitron-dev/titan/tracing`             |
| 복원력 및 런타임 유틸리티            | `@omnitron-dev/titan/utils`               |

이 서브패스들은 안정적으로 유지됩니다. 루트(서브패스 없음)는 DI 데코레이터, `Application`, `startApp`/`createApp`, 토큰 등 의도적으로 최소한의 인터페이스만 다시 내보내며, 나머지는 내보내지 **않습니다**. `@Public`, `@Validate`, `@Timeout`, `@RateLimit`, `@Cache`는 `@omnitron-dev/titan/decorators`에서만 제공되는 18개 데코레이터 중 일부이며, `OnStart`/`OnStop`은 `@omnitron-dev/titan/application`에서 제공됩니다. 심볼이 실제로 정의된 서브패스를 먼저 사용하세요. 번들 크기도 더 작게 유지할 수 있습니다.

## 하위 시스템 간의 경계 {#boundaries-between-subsystems}

이 경계들은 단순한 아키텍처 다이어그램이 아니라 프레임워크가 강제하는 구체적인 규칙입니다:

- **Application 커널은 비즈니스 상태를 소유하지 않습니다.** 커널은 모듈, 프로바이더, 생명주기에 관한 메타데이터만 소유합니다. 비즈니스 상태는 컨테이너가 소유하는 서비스 내부에 존재합니다.
- **컨테이너는 Netron에 대해 알지 못합니다.** `@Service`가 지정된 서비스도 Netron에 등록되지만, 컨테이너는 이를 일반 프로바이더로 취급합니다.
- **Netron은 비즈니스 로직에 대해 알지 못합니다.** Netron은 메서드로 요청을 디스패치할 뿐입니다. 메서드는 일반 TypeScript로 작성되며, 자신이 네트워크를 통해 호출되고 있다는 사실을 알지 못합니다.
- **모듈은 서로를 직접 호출하지 않습니다.** 모듈은 *프로바이더*를 임포트하고 익스포트합니다. 주입되는 대상은 프로바이더입니다. 모듈 인스턴스는 주소를 지정해 호출할 수 있는 객체가 아니라 수동적인 디스크립터입니다.

이러한 경계 덕분에 Titan은 깔끔하게 테스트할 수 있습니다. 어떤 하위 시스템이든 독립적으로 교체할 수 있으며, 컨테이너를 모킹하거나 Netron 없이 부팅하거나 소켓 없이 엔드투엔드 테스트용 가짜 트랜스포트를 바인딩할 수도 있습니다.
