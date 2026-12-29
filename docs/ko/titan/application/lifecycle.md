---
sidebar_position: 2
id: "ko/titan/application/lifecycle"
slug: "/ko/docs/titan/application/lifecycle"
title: "생명주기"
description: "OnInit, OnStart, OnStop, OnDestroy — 각각 언제 어떤 순서로 실행되며 무엇을 배치해야 하는지 알아봅니다."
locale: "ko"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# 생명주기 {#lifecycle}

프로바이더와 모듈은 서로 다른 훅 계약을 통해 애플리케이션 생명주기에 참여합니다.

- **프로바이더 (`@Injectable()` / `@Service()`)** — Nexus DI는 초기화 시
  `onInit()` / `initialize()` / `@PostConstruct`를 호출하고, 종료 시
  `onDestroy()` / `dispose()` / `@PreDestroy`를 호출합니다(프로바이더가
  `dispose()`와 `onDestroy()`를 모두 정의한 경우 **`dispose()`만 실행됩니다**).
  Nexus DI는 프로바이더에서 `onStart()`나 `onStop()`을 **호출하지 않습니다**.
- **모듈 (`@Module` / `IModule`) 및 `Application`** — Titan은 등록된 `@Module`
  클래스의 `onRegister(app)`, `onStart(app)`, `onStop(app)`뿐만 아니라
  `app.onStart()` 및 `app.onStop()`을 통해 등록된 콜백도 호출합니다.

## 네 가지 훅 {#the-four-hooks}

| 인터페이스 / 훅 | 메서드 | 소유자 | 실행 시점 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 프로바이더 (`@Injectable` / `@Service`) | 컨테이너가 프로바이더를 해석한 후, 모듈 `onStart` 이전 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 클래스 및 `app.onStart()` | 즉시 초기화 프로바이더의 `onInit` 이후, 앱이 실행 상태에 진입할 때(`onRegister(app)`는 등록 단계에서 더 먼저 실행됨) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 클래스 및 `app.onStop()` | `app.stop()`이 실행될 때, 모듈 의존성의 **역순**으로 실행 |
| `OnDestroy` | `onDestroy()` / `dispose()` | 프로바이더 (`@Injectable` / `@Service`) | 최종 DI 컨테이너 폐기 단계, `onStop` 이후 |

아래 다이어그램은 공개 `ApplicationState` 축(`created → starting → started → stopping →
stopped`, 그리고 `failed`)에 따른 훅 단계를 보여줍니다. `onInit`은 `starting`
전환 중에 실행됩니다(주로 즉시 초기화(eager init) 중에 실행 — [부트스트랩](./bootstrap.md) 참조).

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

필요한 훅만 구현하세요. 훅이 없는 프로바이더도 문제없습니다.
인스턴스가 생성되어 사용되며, 해당 프로바이더에 대해 실행되는 생명주기 코드는 없습니다.

## 각 훅의 사용 시점 {#when-to-use-which}

- **`onInit` (프로바이더)** — *생성자의 소비자*가 의존하는 상태를 생성하는
  작업입니다. 캐시 워밍, 스키마 검증, 디코더 사전 컴파일 등이 여기에 해당합니다.
  자신에게 의존하는 다른 프로바이더가 *자신의* `onInit`을 완료하기 전에 실행됩니다.
- **`onStart` (`@Module` / `app.onStart`)** — DI 연결이 완료된 후 외부 리소스를
  열거나 백그라운드 활동을 시작하는 작업입니다. 데이터베이스 연결 풀, Redis 클라이언트,
  예약 작업 등록, 파일 감시자(watcher) 등이 여기에 해당합니다.
- **`onStop` (`@Module` / `app.onStop`)** — `onStart`에서 연 리소스를 닫습니다.
  진행 중인 작업을 드레인(drain)하고 타이머를 취소합니다.
- **`onDestroy` / `dispose` (프로바이더)** — 컨테이너 폐기 중 최종 리소스를
  정리합니다. 버퍼를 플러시하고 핸들을 닫습니다. **여기서는 새 작업을 시작하지 마세요.**

## 훅 시그니처 {#hook-signatures}

프로바이더는 `onInit()` / `onDestroy()` (또는 `@PostConstruct` /
`@PreDestroy`)를 구현합니다.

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

모든 훅 메서드는 `async`일 수 있으며, 프레임워크가 각 메서드를 `await`합니다.
프로바이더 훅은 인자를 받지 않으며, 모듈의 `onRegister` / `onStart` / `onStop`
훅은 `IApplication` 인스턴스를 인자로 받습니다.

## 데코레이터 기반 훅 {#decorator-marked-hooks}

`OnInit`과 `OnDestroy`에 대응하는 데코레이터는
`@PostConstruct`와 `@PreDestroy`입니다.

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
`OnDestroy.onDestroy()`와 동일합니다(프로바이더가 `dispose()`를 정의한 경우
Nexus DI는 `onDestroy()` 대신 `dispose()`를 호출한다는 점을 기억하세요). 모듈의
시작/중지 단계는 `@Module` 클래스에 `onStart(app)` / `onStop(app)`을 구현하거나
`app.onStart()` / `app.onStop()`을 등록해야 합니다. 이에 대응하는 데코레이터는
없으며, `@Injectable()` 또는 `@Service()` 프로바이더에 정의된 `onStart` /
`onStop`은 Nexus DI에서 호출하지 않습니다.

## 의존성 순서 보장 {#dependency-order-guarantees}

다음과 같은 구성이 있다고 가정해 보겠습니다.

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

생명주기 실행 순서는 다음과 같습니다.

| 단계      | 순서                                                           |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A` 다음, `B`와 `D`가 병렬로 실행되고, 마지막으로 `C`          |
| `onStart` | `onInit`과 동일                                                |
| `onStop`  | `C` 다음, `B`와 `D`가 병렬로 실행되고, 마지막으로 `A`          |
| `onDestroy` | 역순, 단계별 조정 — [종료](./shutdown.md) 참조                 |

**보장 사항.** 생성자가 의존하는 모든 프로바이더가 `onInit`을 완료하기 전에는
해당 프로바이더의 `onInit`이 호출되지 않습니다. 또한 생성자가 의존하는 어떤
프로바이더의 `onStop`이 호출되기 전에 해당 프로바이더의 `onStop`이 먼저 호출됩니다.

## 실패 처리 방식 {#failure-semantics}

- **`onInit` 또는 `onStart`에서 실패** — 시작이 중단됩니다. 이미 `onStart`를
  완료한 모듈은 역순으로 `onStop`을 통해 롤백되고, 컨테이너가 폐기되며, 앱은
  `Failed` 상태로 전환되고 `start()`는 원인 오류와 함께 거부(reject)됩니다(모듈
  실패는 모듈 이름과 실패한 단계 정보로 래핑됩니다).
- **`onStop`에서 실패** — 종료는 계속 진행됩니다. 실패한 프로바이더의 이름과 함께
  실패 내역이 기록되며, 다음 프로바이더의 `onStop`이 실행됩니다. 하나의 `onStop`
  실패가 다른 프로바이더가 보유한 리소스의 해제를 막아서는 안 됩니다.
- **`onDestroy`에서 실패** — `onStop`과 동일합니다. 이와 무관하게 단계별 종료에는
  고정 제한 시간(hard timeout)이 적용됩니다. [종료](./shutdown.md)를 참조하세요.

## 애플리케이션 수준 생명주기 훅 {#application-level-lifecycle-hooks}

`IApplication` 인터페이스는 프로바이더에 종속되지 않은 임시(ad-hoc) 훅을 위한
간단한 등록 메서드도 제공합니다.

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

이는 단일 모듈에 속하지 않는 앱 수준 설정(예: 서드파티 SDK 바인딩)에 유용합니다.

## 안티패턴 {#anti-patterns}

- **생명주기 훅 내 대기 루프(sleep loop).** `while (!this.ready) await sleep(100)`과
  같은 코드를 작성하고 있다면 의존성이 역전된 것입니다. 준비 상태를 생성하는 주체를
  이 프로바이더의 의존성으로 두면 프레임워크가 순서를 자동으로 맞춰줍니다.
- **`onInit`에서의 프로바이더 간 상태 접근.** `onInit` 중에 다른 프로바이더의
  상태를 읽는 것은 정의되지 않은 동작(undefined behaviour)입니다. 해당 프로바이더가
  아직 자체 `onInit`을 완료하지 않았을 수 있습니다. 꼭 필요하다면 프로바이더 간
  상태 접근에는 `onStart`를 사용하세요.
- **재시도 가능한 조건에서 예외 던지기.** 오류를 던지면 시작이 중단됩니다.
  부팅 시 데이터베이스를 일시적으로 사용할 수 없는 경우, 프로세스를 비정상 종료하기보다
  `onStart`에서 백오프(backoff)를 적용해 재시도해야 합니다(`@omnitron-dev/titan/utils`의
  `computeBackoff` 헬퍼를 사용하세요).
- **독립 실행형 종료 조정.** `Application` 외부에서 워커를 실행할 때는
  `@omnitron-dev/titan/lifecycle`의 `LifecycleController`를 직접 사용하세요.
  [우아한 종료(Graceful Shutdown)](./shutdown.md#standalone-lifecycle-controller)를 참조하세요.
- **`onStop` 누락.** `onStart`에서 연 모든 리소스는 반드시 `onStop`에서 닫아야
  합니다. 프레임워크가 파일 디스크립터, 소켓, 타이머 핸들을 대신 해제해 줄 수
  없습니다.
