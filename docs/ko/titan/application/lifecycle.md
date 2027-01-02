---
sidebar_position: 2
id: "ko/titan/application/lifecycle"
slug: "/ko/docs/titan/application/lifecycle"
title: "라이프사이클"
description: "OnInit, OnStart, OnStop, OnDestroy — 각 훅의 실행 시점, 실행 순서, 그리고 각 단계에서 수행해야 할 작업을 설명합니다."
locale: "ko"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# 라이프사이클 {#lifecycle}

프로바이더와 모듈은 서로 구분되는 훅 계약을 통해 애플리케이션 라이프사이클에 참여합니다:

- **프로바이더(`@Injectable()` / `@Service()`)** — Nexus DI는 초기화 시
  `onInit()` / `initialize()` / `@PostConstruct`를, 종료(teardown) 시
  `onDestroy()` / `dispose()` / `@PreDestroy`를 호출합니다(프로바이더가
  `dispose()`와 `onDestroy()`를 모두 정의한 경우 **`dispose()`만 실행됩니다**).
  Nexus DI는 프로바이더의 `onStart()` 또는 `onStop()`을 호출하지 **않습니다**.
- **모듈(`@Module` / `IModule`) 및 `Application`** — Titan은 등록된 `@Module`
  클래스의 `onRegister(app)`, `onStart(app)`, `onStop(app)`뿐만 아니라
  `app.onStart()` 및 `app.onStop()`으로 등록된 콜백을 호출합니다.

## 네 가지 훅 {#the-four-hooks}

| 인터페이스 / 훅 | 메서드 | 소유자 | 실행 시점 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 프로바이더(`@Injectable` / `@Service`) | 컨테이너가 프로바이더를 해석한 후(즉시(eager) 싱글톤은 `Application.create()` 중에 실행); 모듈 `onStart` 이전 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 클래스 및 `app.onStart()` | `app.start()` 중 모듈 의존성 순서에 따라 순차적으로 실행(`onRegister(app)`은 `app.start()` 중 각 모듈의 `onStart(app)` 직전에 실행) |
| `OnDestroy` | `onDestroy()` / `dispose()` | 프로바이더(`@Injectable` / `@Service`) | `app.stop()` 중 모듈 `onStop` / `onDestroy` **이전**에 실행(모듈이 소유한 풀이 열려 있는 동안 프로바이더가 작업을 정리할 수 있도록 함) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 클래스 및 `app.onStop()` | `app.stop()` 중 프로바이더 정리(`destroyInstances()`) **이후** 모듈 의존성의 **역순**으로 순차 실행되며, 이어서 Netron 중지 및 정리(cleanup) 수행 |

아래 다이어그램은 공개 `ApplicationState` 축(`created → starting → started → stopping →
stopped` 및 `failed`)을 기준으로 각 훅 단계를 보여줍니다. 즉시(eager) 프로바이더의
`onInit`은 `Application.create()` 중에 실행되며(남아 있는 초기화는 `start()` 중에
일괄 처리됨), `stop()` 중에는 Titan이 `app.onStop` 훅 → 종료 태스크 → 프로바이더
`onDestroy` / `dispose` → 모듈 `onStop` / `onDestroy` → Netron 중지 → 정리(cleanup)
순서로 실행합니다:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

필요한 훅만 구현하면 됩니다. 훅이 없는 프로바이더도 문제없으며,
인스턴스가 생성되어 사용될 뿐 라이프사이클 코드는 실행되지 않습니다.

## 각 훅의 사용 시점 {#when-to-use-which}

- **`onInit`(프로바이더)** — *생성자를 통해 자신을 주입받는 소비자*가
  의존하는 상태를 생성하는 작업입니다. 캐시 워밍, 스키마 검증, 디코더
  사전 컴파일 등이 여기에 해당합니다. 이 프로바이더에 의존하는 다른 프로바이더가
  *자신의* `onInit`을 완료하기 전에 실행됩니다.
- **`onStart`(`@Module` / `app.onStart`)** — DI 연결이 완료된 후 외부
  리소스를 열거나 백그라운드 활동을 시작하는 작업입니다. 데이터베이스
  커넥션 풀, Redis 클라이언트, 스케줄된 작업 등록, 파일 감시자(watcher) 등이
  여기에 해당합니다.
- **`onStop`(`@Module` / `app.onStop`)** — `onStart`에서 연 리소스를 닫습니다.
  진행 중인 작업을 드레인(drain)하고 타이머를 취소합니다.
- **`onDestroy` / `dispose`(프로바이더)** — 컨테이너 폐기 시 최종 리소스
  정리 작업입니다. 버퍼를 플러시하고 핸들을 닫습니다. **여기에서 새로운 작업을 시작하지 마세요.**

## 훅 시그니처 {#hook-signatures}

프로바이더는 `onInit()` / `onDestroy()`(또는 `@PostConstruct` /
`@PreDestroy`)를 구현합니다:

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

모든 훅 메서드는 `async`일 수 있으며, 프레임워크는 각 메서드를 `await`합니다.
프로바이더 훅은 인자를 받지 않으며, 모듈의 `onRegister` / `onStart` / `onStop`
훅은 `IApplication` 인스턴스를 인자로 받습니다.

## 데코레이터 기반 훅 {#decorator-marked-hooks}

`OnInit`과 `OnDestroy`에 대응하는 데코레이터는
`@PostConstruct`와 `@PreDestroy`입니다:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct`는 `OnInit.onInit()`과 동일하며, `@PreDestroy`는
`OnDestroy.onDestroy()`와 동일합니다(단, 프로바이더가 `dispose()`를 정의한 경우
Nexus DI는 `onDestroy()` 대신 `dispose()`를 호출합니다). 모듈 시작/중지 단계의 경우
`@Module` 클래스에 `onStart(app)` / `onStop(app)`을 구현하거나(`app.onStart()` /
`app.onStop()`을 등록하세요) — 이에 대응하는 데코레이터는 없으며, `@Injectable()`
또는 `@Service()` 프로바이더의 `onStart` / `onStop`은 Nexus DI가 호출하지 않습니다.

## 의존성 순서 보장 {#dependency-order-guarantees}

다음과 같은 의존성 구조가 있다고 가정해 보겠습니다:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

라이프사이클 실행 순서는 다음과 같습니다:

| 단계 | 순서 |
| --------- | -------------------------------------------------------------- |
| `onInit` (프로바이더) | 위상 정렬(topological) 의존성 순서(`A`, 그다음 `A` 이후 `B`와 `D`, 그다음 `B` 이후 `C`) |
| `onStart` (모듈) | **순차적** 위상 정렬 모듈 순서(`A`, 그다음 `B`, `D`, `C`) |
| `onDestroy` / `dispose` (프로바이더) | 드레인 중인 프로바이더가 모듈 소유의 풀을 계속 사용할 수 있도록 모듈 `onStop` **이전**에 실행 |
| `onStop` / `onDestroy` (모듈) | **순차적** 역 위상 정렬 모듈 순서(`C`, `D`, `B`, 그다음 `A`) |

**보장 사항.** 생성자가 의존하는 모든 프로바이더가 `onInit`을 완료하기 전에는
해당 프로바이더의 `onInit`이 호출되지 않습니다. 종료 시에는 모듈이 의존성 역순으로
`onStop`을 실행하기 전에 DI 프로바이더가 먼저 폐기되며, 모듈 훅은 순차적으로
실행되어 형제 모듈 간 경쟁 상태가 발생하지 않습니다.

## 실패 시 동작 방식 {#failure-semantics}

- **`onInit` 또는 `onStart`에서의 실패** — `Application.create()`의
  `eagerlyInitialize()` 도중 즉시(eager) 싱글톤 프로바이더의 `onInit`이 예외를 던지면
  `Application.create()`는 즉시 거부(reject)됩니다(반면 `start()` 마지막에
  `container.initialize()`가 일괄 처리하는 나머지 훅들은 오류를 잡아 로그로 남기고
  시작을 중단하지 않습니다). 모듈 또는 앱 `onStart`에서의 실패는 시작을 중단시킵니다.
  이미 `onStart`를 완료한 모듈들은 역순으로 `onStop`을 호출해 롤백되고, 컨테이너는
  폐기되며, 앱은 `Failed` 상태로 전환되고, `start()`는 원인 오류와 함께 거부됩니다(모듈
  실패는 모듈 이름과 실패한 단계 정보로 감싸집니다).
- **`onStop`에서의 실패** — 정상 종료(graceful shutdown, 기본값) 중에는 모듈
  `onStop` 실패가 로그에 기록되고 종료는 계속 진행되므로, 한 모듈의 실패로 인해
  다른 모듈이 보유한 리소스가 고립되지 않습니다. (`force: true` 없이)
  `app.stop({ graceful: false })`를 호출하면 모듈 `onStop` 오류를 다시 던집니다.
- **`onDestroy`에서의 실패** — 정상(graceful) `onStop`과 동일합니다. 이와 무관하게
  단계적 종료에는 하드 타임아웃이 적용됩니다. 자세한 내용은
  [종료](./shutdown.md)를 참조하세요.

## 애플리케이션 수준 라이프사이클 훅 {#application-level-lifecycle-hooks}

`IApplication` 인터페이스는 프로바이더에 종속되지 않는 임시(ad-hoc) 훅을 위한
간단한 등록 메서드도 제공합니다:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

이 메서드들은 특정 단일 모듈에 속하지 않는 앱 수준의 설정(예: 서드파티 SDK 바인딩)에
유용합니다.

## 안티패턴 {#anti-patterns}

- **라이프사이클 훅 내부의 대기 루프(sleep loop).**
  `while (!this.ready) await sleep(100)`과 같은 코드를 작성하고 있다면
  의존성이 역전된 것입니다. 준비 상태를 생성하는 대상을 이 프로바이더의
  의존성으로 선언하세요. 그러면 프레임워크가 순서를 자동으로 맞춰 줍니다.
- **`onInit`에서 다른 프로바이더의 상태 참조.** `onInit` 중에 다른 프로바이더의
  상태를 읽는 것은 정의되지 않은 동작(undefined behaviour)입니다. 해당 프로바이더가
  아직 자체 `onInit`을 마치지 않았을 수 있습니다. 불가피하게 프로바이더 간 상태를
  다뤄야 한다면 `onStart`를 사용하세요.
- **재시도 가능한 상황에서 예외 던지기.** 예외를 던지면 시작이 중단됩니다.
  부팅 시 데이터베이스에 일시적으로 연결할 수 없다면 프로세스를 비정상 종료시키는 대신
  `onStart`에서 백오프(backoff)를 적용해 재시도하도록 해야 합니다(`@omnitron-dev/titan/utils`의
  `computeBackoff` 헬퍼를 사용하세요).
- **독립 실행형(standalone) 종료 조정.** `Application` 외부에서 워커를 실행할 때는
  `@omnitron-dev/titan/lifecycle`의 `LifecycleController`를 직접 사용하세요 —
  [정상 종료](./shutdown.md#standalone-lifecycle-controller)를 참조하세요.
- **`onStop` 누락.** `onStart`에서 연 모든 리소스는 반드시 `onStop`에서
  닫아야 합니다. 프레임워크는 파일 디스크립터, 소켓, 타이머 핸들을 대신
  해제해 줄 수 없습니다.
