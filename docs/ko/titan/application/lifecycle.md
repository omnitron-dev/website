---
sidebar_position: 2
id: "ko/titan/application/lifecycle"
slug: "/ko/docs/titan/application/lifecycle"
title: "생명주기"
description: "OnInit, OnStart, OnStop, OnDestroy — 각각 언제 어떤 순서로 실행되며 무엇을 작성해야 하는지 안내합니다."
locale: "ko"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# 생명주기 {#lifecycle}

프로바이더와 모듈은 서로 다른 훅 계약을 통해 애플리케이션 생명주기에 참여합니다.

- **프로바이더(`@Injectable()` / `@Service()`)** — Nexus DI는 초기화 시 `onInit()` / `initialize()` / `@PostConstruct`를 호출하고, 정리 시 `onDestroy()` / `dispose()` / `@PreDestroy`를 호출합니다(프로바이더가 `dispose()`와 `onDestroy()`를 모두 정의한 경우 **`dispose()`만 실행됩니다**). Nexus DI는 프로바이더의 `onStart()` 또는 `onStop()`을 호출하지 **않습니다**.
- **모듈(`@Module` / `IModule`)과 `Application`** — Titan은 등록된 `@Module` 클래스의 `onRegister(app)`, `onStart(app)`, `onStop(app)`뿐만 아니라 `app.onStart()` 및 `app.onStop()`으로 등록된 콜백도 호출합니다.

## 네 가지 훅 {#the-four-hooks}

| 인터페이스 / 훅 | 메서드 | 소유자 | 실행 시점 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 프로바이더(`@Injectable` / `@Service`) | 컨테이너가 프로바이더를 해결한 후(즉시 생성 싱글톤은 `Application.create()` 중에 실행); 모듈 `onStart` 이전 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 클래스 및 `app.onStart()` | `app.start()` 중에 모듈 의존성 순서대로 순차 실행(`onRegister(app)`은 그보다 앞선 등록 단계에서 실행) |
| `OnDestroy` | `onDestroy()` / `dispose()` | 프로바이더(`@Injectable` / `@Service`) | `app.stop()` 중 모듈 `onStop` / `onDestroy` **이전**에 실행(모듈 소유의 풀이 열려 있는 동안 프로바이더가 작업을 비울 수 있도록 함) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 클래스 및 `app.onStop()` | `app.stop()` 중 프로바이더 정리(`destroyInstances()`) **이후**, 모듈 의존성의 **역순**으로 순차 실행되며, 이후 Netron 중지 및 정리 진행 |

아래 다이어그램은 공개 `ApplicationState` 축(`created → starting → started → stopping → stopped`, 그리고 `failed`)에 따른 훅 단계를 보여줍니다. 즉시 생성(eager) 프로바이더의 `onInit`은 `Application.create()` 중에 실행되며(나머지 초기화는 `start()` 중에 일괄 처리됨), `stop()` 중에는 Titan이 `app.onStop` 훅 → 종료 작업 → 프로바이더 `onDestroy` / `dispose` → 모듈 `onStop` / `onDestroy` → Netron 중지 → 정리 순서로 실행합니다.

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

필요한 훅만 구현하면 됩니다. 훅이 없는 프로바이더도 문제없으며, 생성되어 사용될 뿐 생명주기 코드는 실행되지 않습니다.

## 각 훅의 사용 시점 {#when-to-use-which}

- **`onInit` (프로바이더)** — *생성자의 소비자*가 의존하는 상태를 생성하는 작업입니다. 캐시 워밍, 스키마 검증, 디코더 사전 컴파일 등이 해당합니다. 자신에게 의존하는 다른 프로바이더가 *자신의* `onInit`을 완료하기 전에 실행됩니다.
- **`onStart` (`@Module` / `app.onStart`)** — DI 연결이 완료된 후 외부 리소스를 열거나 백그라운드 활동을 시작하는 작업입니다. 데이터베이스 커넥션 풀, Redis 클라이언트, 예약 작업 등록, 파일 감시자(file watcher) 등이 해당합니다.
- **`onStop` (`@Module` / `app.onStop`)** — `onStart`에서 연 리소스를 닫습니다. 처리 중인 작업을 마무리(drain)하고 타이머를 취소합니다.
- **`onDestroy` / `dispose` (프로바이더)** — 컨테이너 폐기 중 수행하는 최종 리소스 정리입니다. 버퍼를 플러시하고 핸들을 닫습니다. **여기서는 새로운 작업을 시작하지 마세요.**

## 훅 시그니처 {#hook-signatures}

프로바이더는 `onInit()` / `onDestroy()`(또는 `@PostConstruct` / `@PreDestroy`)를 구현합니다.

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

모든 훅 메서드는 `async`로 작성할 수 있으며 프레임워크가 각각을 await합니다. 프로바이더 훅은 인수를 받지 않으며, 모듈의 `onRegister` / `onStart` / `onStop` 훅은 `IApplication` 인스턴스를 인수로 받습니다.

## 데코레이터 기반 훅 {#decorator-marked-hooks}

`OnInit` 및 `OnDestroy`에 대응하는 데코레이터는 `@PostConstruct`와 `@PreDestroy`입니다.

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

`@PostConstruct`는 `OnInit.onInit()`과 동일하며, `@PreDestroy`는 `OnDestroy.onDestroy()`와 동일합니다(단, 프로바이더가 `dispose()`를 정의한 경우 Nexus DI는 `onDestroy()` 대신 `dispose()`를 호출한다는 점을 기억하세요). 모듈의 시작/중지 단계에서는 `@Module` 클래스에 `onStart(app)` / `onStop(app)`을 구현하거나(`app.onStart()` / `app.onStop()`을 등록하거나) 해야 합니다. 이에 대응하는 데코레이터는 없으며, `@Injectable()` 또는 `@Service()` 프로바이더의 `onStart` / `onStop`은 Nexus DI에 의해 호출되지 않습니다.

## 의존성 순서 보장 {#dependency-order-guarantees}

다음과 같은 구조가 주어졌다고 가정해 봅시다.

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

생명주기 실행 순서는 다음과 같습니다.

| 단계 | 순서 |
| --------- | -------------------------------------------------------------- |
| `onInit` (프로바이더) | 위상 정렬된 의존성 순서(`A`, 그다음 `A` 이후 `B`와 `D`, 그다음 `B` 이후 `C`) |
| `onStart` (모듈) | **순차적** 위상 정렬 모듈 순서(`A`, 그다음 `B`, `D`, `C`) |
| `onDestroy` / `dispose` (프로바이더) | 작업을 비우는 프로바이더가 모듈 소유의 풀을 계속 사용할 수 있도록 모듈 `onStop` **이전**에 실행 |
| `onStop` / `onDestroy` (모듈) | **순차적** 역방향 위상 정렬 모듈 순서(`C`, `D`, `B`, 그다음 `A`) |

**보장 사항.** 생성자가 의존하는 모든 프로바이더가 `onInit`을 마칠 때까지 해당 프로바이더의 `onInit`은 호출되지 않습니다. 종료 중에는 DI 프로바이더가 먼저 정리된 뒤 모듈이 의존성의 역순으로 `onStop`을 실행하며, 모듈 훅은 순차적으로 실행됩니다(형제 모듈 간 경합 상태가 발생하지 않음).

## 실패 처리 방식 {#failure-semantics}

- **`onInit` 또는 `onStart`에서 실패한 경우** — 시작이 중단됩니다. 이미 `onStart`를 완료한 모듈들은 역순으로 `onStop`을 통해 롤백되고, 컨테이너가 폐기되며, 애플리케이션은 `Failed` 상태로 전환되고, `start()`는 최초 발생한 오류와 함께 거부(reject)됩니다(모듈 실패의 경우 모듈 이름과 실패한 단계 정보가 오류에 래핑됩니다).
- **`onStop`에서 실패한 경우** — 종료가 계속 진행됩니다. 실패한 프로바이더의 이름과 함께 오류가 기록되며, 다음 프로바이더의 `onStop`이 실행됩니다. 하나의 `onStop` 실패로 인해 다른 프로바이더가 보유한 리소스가 정리되지 못한 채 남지 않아야 합니다.
- **`onDestroy`에서 실패한 경우** — `onStop`과 동일합니다. 이와 별개로 단계적 종료에는 엄격한 타임아웃이 적용됩니다. 자세한 내용은 [종료](./shutdown.md)를 참조하세요.

## 애플리케이션 수준 생명주기 훅 {#application-level-lifecycle-hooks}

`IApplication` 인터페이스는 특정 프로바이더에 종속되지 않는 임시(ad-hoc) 훅을 간편하게 등록할 수 있는 메서드도 제공합니다.

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

이 메서드들은 단일 모듈에 속하지 않는 애플리케이션 수준의 설정(예: 서드파티 SDK 바인딩)에 유용합니다.

## 안티패턴 {#anti-patterns}

- **생명주기 훅 내의 대기 루프.** `while (!this.ready) await sleep(100)`과 같은 코드를 작성하고 있다면 의존성 방향이 잘못된 것입니다. 준비 상태를 만드는 주체를 이 프로바이더의 의존성으로 지정하면 프레임워크가 실행 순서를 자동으로 맞춰줍니다.
- **`onInit`에서 다른 프로바이더의 상태 참조.** `onInit` 도중에 다른 프로바이더의 상태를 읽는 것은 정의되지 않은 동작입니다. 상대 프로바이더가 아직 자신의 `onInit`을 마치지 않았을 수 있기 때문입니다. 반드시 다른 프로바이더의 상태를 읽어야 한다면 `onStart`를 사용하세요.
- **재시도 가능한 조건에서 예외 던지기.** 예외를 던지면 시작이 중단됩니다. 부팅 시점에 데이터베이스를 일시적으로 사용할 수 없는 상황이라면 프로세스를 중단시키는 대신 `onStart`에서 백오프를 적용해 재시도해야 합니다(`@omnitron-dev/titan/utils`의 `computeBackoff` 헬퍼를 사용하세요).
- **독립 실행형 종료 조정.** `Application` 외부에서 워커를 실행할 때는 `@omnitron-dev/titan/lifecycle`의 `LifecycleController`를 직접 사용하세요. 자세한 내용은 [우아한 종료](./shutdown.md#standalone-lifecycle-controller)를 참조하세요.
- **`onStop` 누락.** `onStart`에서 연 모든 리소스는 반드시 `onStop`에서 닫아야 합니다. 프레임워크는 파일 디스크립터, 소켓, 타이머 핸들을 대신 해제해 줄 수 없습니다.
