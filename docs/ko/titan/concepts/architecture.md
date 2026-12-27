---
sidebar_position: 2
id: "ko/titan/concepts/architecture"
slug: "/ko/docs/titan/concepts/architecture"
title: "아키텍처"
description: "하위 시스템, 경계, 그리고 런타임에서의 소유권 구조입니다."
locale: "ko"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# 아키텍처 {#architecture}

Titan은 아홉 개의 전문화된 하위 시스템을 조율하는 오케스트레이터입니다. 각 하위 시스템은 하나의 책임, 하나의 진입점, 그리고 다른 하위 시스템과의 타입 지정된 계약(contract)을 가집니다. 이러한 경계를 이해하면 프레임워크의 동작을 훨씬 더 쉽게 파악할 수 있습니다.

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

다이어그램의 각 블록은 문서화된 공개 인터페이스를 갖춘 실제 타입입니다. 이들은 `src/types/`에 선언된 계약을 통해서만 서로를 알며, 그 외의 직접적인 의존성은 없습니다.

## 하위 시스템별 책임 {#subsystem-responsibilities}

### 부트스트랩 (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

부트스트랩 계층은 단일 진입점 역할을 합니다. 이 계층은 오직 다음 세 가지 작업만 수행합니다.

1. **컨테이너(Container)**를 빌드합니다(아래 DI 참고).
2. **모듈 레지스트리(Module Registry)**를 해석(resolve)하고 인스턴스화합니다(아래 모듈 참고).
3. **생명주기(Lifecycle)** 상태 머신에 제어권을 넘깁니다.

부트스트랩이 완료되면 `Application` 객체는 퍼사드(façade) 역할을 합니다. 다른 하위 시스템에 대한 참조를 유지하며, 간결한 공개 인터페이스(`use`, `resolve`, `on`, `emit`, `config`)를 통해 해당 기능을 제공합니다.

→ 참고: [애플리케이션 부트스트랩](../application/bootstrap.md)

### 생명주기 상태 머신 {#lifecycle-state-machine}

상태 간 전이(`created → starting → started → stopping → stopped`)를 주도하며, 각 전이 시 **의존성 순서**에 따라 훅을 실행합니다. 타임아웃, 병렬 실행 규칙, 그리고 강제 종료(hard-exit) 보장을 담당합니다.

상태. 공개 속성인 `app.state`는 커널이 거치는 큰 단위의 전이 축을 나타내는 여섯 가지 값의 **`ApplicationState`** 열거형(enum)을 보고합니다.

| `ApplicationState` | 의미                                                         |
| ------------------ | ------------------------------------------------------------ |
| `created`          | 컨테이너는 빌드되었으나 아직 훅이 실행되지 않음              |
| `starting`         | 시작 시퀀스 실행 중 (`onStart` 훅 + 모듈 시작)               |
| `started`          | 시작 완료. 서비스 인터페이스가 활성 상태임                   |
| `stopping`         | 중지 시퀀스 실행 중 (의존성 역순)                            |
| `stopped`          | 중지 완료                                                    |
| `failed`           | 단계 실행 중 예외 발생. 애플리케이션이 손상(poisoned) 상태임 |

진단을 위해 별도의 더 세분화된 **`LifecycleState`** 열거형(`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`)이 `getProcessMetrics().state`를 통해 제공됩니다. 두 가지를 혼동하지 마세요. `app.state`는 `ApplicationState`입니다.

→ 참고: [생명주기](../application/lifecycle.md), [종료](../application/shutdown.md)

### 이벤트 버스 {#event-bus}

프레임워크 이벤트(`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` 등)를 `app.on(event, handler)`로 등록된 구독자에게 브로드캐스트합니다. 이벤트 이름은 `ApplicationEvent` 열거형에서 가져오며, 전체 목록과 각 이벤트가 전달하는 페이로드는 [애플리케이션 이벤트](../application/events.md)를 참고하세요.

→ 참고: [애플리케이션 이벤트](../application/events.md)

### 모듈 레지스트리 {#module-registry}

애플리케이션에 로드된 모든 모듈 정보를 관리합니다. 모듈 간의 의존성 그래프를 계산하고, 순환 임포트(circular imports)를 감지하며, 순서에 따른 초기화를 수행합니다.

모듈은 정적 또는 동적 디스크립터(descriptor)입니다.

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

타입이 지정되고 계층화되었으며 핫 리로드(hot-reload)가 가능한 설정 소스입니다. 여러 소스가 깊은 병합(deep-merge) 방식으로 합쳐지며, 동일한 키에 대해서는 마지막 소스가 우선합니다. 유효성 검사기(validator)는 소스별 또는 전역으로 적용됩니다.

→ 참고: [설정](../configuration/overview.md)

### 헬스 애그리게이터 {#health-aggregator}

등록된 지표(데이터베이스, Redis, 디스크 공간, 사용자 정의 지표 등)의 상태 프로브를 집계합니다. 단일 `IHealthStatus`(`healthy | degraded | unhealthy`)와 지표별 세부 정보를 제공합니다. `/healthz`, 로드 밸런서, 그리고 Omnitron 오케스트레이터에서 사용됩니다.

→ 참고: [헬스 체크](../application/health.md)

### 종료 코디네이터 {#shutdown-coordinator}

단계별 정상 종료(graceful shutdown)를 담당합니다. 작업은 우선순위, 타임아웃, 그리고 중요(critical) 플래그를 선언하며, 우선순위는 세 가지 단계(`pre-stop → stop-runtime → dispose`) 중 하나로 분류됩니다. 코디네이터는 각 단계를 완료(또는 타임아웃)될 때까지 실행한 후 다음 단계로 넘어갑니다. 마지막 단계 이후에는 강제 종료됩니다.

→ 참고: [종료](../application/shutdown.md)

### 프로세스 호스트 {#process-host}

OS 시그널(`SIGTERM`, `SIGINT`, `SIGHUP`)을 바인딩하고, 처리되지 않은 예외(uncaught exception) 및 거부(unhandled rejection) 핸들러를 설정하며, 런타임 지표(`uptime`, `memoryUsage`, `cpuUsage`, `pid`)를 노출합니다. 더 큰 프로세스에 Titan을 임베드하는 경우 `disableGracefulShutdown: true`로 비활성화할 수 있습니다.

### 서비스 익스포저 {#service-exposer}

DI 컨테이너와 Netron 사이의 가교 역할을 합니다. `@Service`로 표시된 프로바이더가 해석되면, 서비스 익스포저가 이를 실행 중인 Netron `LocalPeer`에 등록하여 `@Public` 메서드를 네트워크를 통해 호출할 수 있도록 합니다.

→ 참고: [Netron 서비스](../netron/services.md)

## 두 가지 RPC 계층 {#the-two-rpc-layers}

Netron에는 혼동하기 쉬운 두 가지 미들웨어 계층이 있습니다.

- **DI 미들웨어** — **컨테이너 해석(resolution)**을 감쌉니다. 객체 생성 시점에 실행되며, 객체 그래프 전반의 횡단 관심사(인스턴스화 로깅, 생성 실패 시 재시도, 해석된 인스턴스 캐싱)에 사용됩니다.
- **RPC 미들웨어** — **Netron 호출**을 감쌉니다. 호출마다 실행되며, 네트워크 통신 전반의 횡단 관심사(인증, 속도 제한, 추적, 직렬화 조정)에 사용됩니다.

두 계층은 서로 독립적입니다. 일반적인 앱에서는 필요에 따라 둘 다 사용하지 않거나, 하나만 사용하거나, 둘 다 함께 사용합니다.

→ 참고: [DI 미들웨어](../di/middleware.md), [RPC 미들웨어](../netron/middleware.md)

## 기능별 위치 {#what-lives-where}

| 관심사                        | 하위 경로                                      |
| ----------------------------- | ---------------------------------------------- |
| 애플리케이션 + 생명주기       | `@omnitron-dev/titan/application`              |
| 생명주기 인터페이스           | `@omnitron-dev/titan/lifecycle`                |
| DI 컨테이너 (Nexus)           | `@omnitron-dev/titan/nexus`                    |
| 데코레이터                    | `@omnitron-dev/titan/decorators`               |
| 유효성 검사                   | `@omnitron-dev/titan/validation`               |
| 오류                          | `@omnitron-dev/titan/errors`                   |
| Netron RPC                    | `@omnitron-dev/titan/netron`                   |
| 트랜스포트 (netron 하위 경로) | `…/netron/transport/{http,websocket,tcp,unix}` |
| 인증 (netron 하위 경로)       | `…/netron/auth`                                |
| 다중 백엔드                   | `…/netron/multi-backend`                       |
| 설정 모듈                     | `@omnitron-dev/titan/module/config`            |
| 로거 모듈                     | `@omnitron-dev/titan/module/logger`            |
| 트레이싱                      | `@omnitron-dev/titan/tracing`                  |
| 복원력(Resilience) 헬퍼       | `@omnitron-dev/titan/utils`                    |

이러한 하위 경로들은 안정적인 API입니다. 루트 경로(하위 경로 없음)는 의도적으로 DI 데코레이터, `Application`, `startApp`/`createApp`, 토큰 등 최소한의 인터페이스만 다시 내보내며(re-export), 나머지는 포함하지 **않습니다**. `@Public`, `@Validate`, `@Timeout`, `@RateLimit`, `@Cache` 등은 `@omnitron-dev/titan/decorators`에서만 사용할 수 있는 18개 데코레이터에 속하며, `OnStart`/`OnStop`은 `@omnitron-dev/titan/application`에서 제공됩니다. 하위 경로를 먼저 사용하세요. 심볼이 실제로 정의된 위치일 뿐만 아니라 번들 크기도 더 작게 유지할 수 있습니다.

## 하위 시스템 간의 경계 {#boundaries-between-subsystems}

이 경계들은 단순한 아키텍처 다이어그램이 아니라, 프레임워크가 강제하는 구체적인 규칙입니다.

- **Application 커널은 비즈니스 상태를 절대 소유하지 않습니다.** 커널은 모듈, 프로바이더, 생명주기에 관한 메타데이터만 소유합니다. 비즈니스 상태는 컨테이너가 소유한 서비스 내부에 위치합니다.
- **컨테이너는 Netron에 대해 알지 못합니다.** `@Service`로 표시된 서비스는 Netron에도 등록되지만, 컨테이너는 이를 일반 프로바이더와 동일하게 취급합니다.
- **Netron은 비즈니스 로직에 대해 알지 못합니다.** Netron은 메서드로 요청을 전달(dispatch)할 뿐입니다. 메서드는 순수 TypeScript로 작성되며, 자신이 네트워크를 통해 호출된다는 사실을 인지하지 못합니다.
- **모듈은 서로를 직접 호출하지 않습니다.** 모듈은 *프로바이더(provider)*를 가져오고(import) 내보냅니다(export). 실제로 주입되는 대상은 프로바이더이며, 모듈 인스턴스는 주소 지정이 가능한 객체가 아닌 수동적인 디스크립터입니다.

이러한 경계 덕분에 Titan은 깔끔하게 테스트할 수 있습니다. 어떤 하위 시스템이든 독립적으로 교체할 수 있으며, 컨테이너를 모킹(mock)하거나, Netron 없이 부팅하거나, 소켓 없이 종단 간(end-to-end) 테스트를 위해 가짜 트랜스포트를 바인딩할 수 있습니다.
