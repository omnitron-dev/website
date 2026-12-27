---
sidebar_position: 2
id: "ko/titan/application/lifecycle"
slug: "/ko/docs/titan/application/lifecycle"
title: "생명주기"
description: "OnInit, OnStart, OnStop, OnDestroy — 각 훅이 언제, 어떤 순서로 호출되며 무엇을 작성해야 하는지 설명합니다."
locale: "ko"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# 생명주기 {#lifecycle}

컨테이너의 모든 프로바이더는 선택적으로 애플리케이션 생명주기에 참여할 수 있습니다. 타입이 지정된 계약과 함께 의존성 순서대로 호출되는 네 가지 훅 인터페이스가 제공됩니다.

## 네 가지 훅 {#the-four-hooks}

| 인터페이스 | 메서드 | 호출 시점 |
| ---------- | ------ | --------- |
| `OnInit` | `onInit()` | 컨테이너가 프로바이더를 해결(resolve)한 후, `onStart` 이전 |
| `OnStart` | `onStart()` | 모든 `onInit`이 완료된 후, 앱이 실행 상태에 진입할 때 |
| `OnStop` | `onStop()` | `app.stop()`이 실행될 때, 의존성의 **역순**으로 호출 |
| `OnDestroy` | `onDestroy()` | 최종 정리 단계, `onStop` 이후 |

아래 다이어그램은 공개된 `ApplicationState` 축(`created → starting → started → stopping → stopped`, 그리고 `failed`)을 기준으로 훅 단계를 보여줍니다. `onInit`은 `starting` 전환 과정 내에서 실행됩니다(대부분 eager 초기화 중에 실행되며, 자세한 내용은 [부트스트랩](./bootstrap.md)을 참조하세요):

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

필요한 훅만 구현하면 됩니다. 훅을 하나도 구현하지 않은 프로바이더도 문제없이 동작합니다. 해당 프로바이더는 인스턴스가 생성되어 사용되며, 생명주기 코드는 실행되지 않습니다.

## 각 훅의 사용 시점 {#when-to-use-which}

- **`onInit`** — *생성자에서 이 프로바이더를 주입받는 소비자(consumer)*가 의존하는 상태를 준비하는 작업입니다. 캐시 워밍, 스키마 검증, 디코더 사전 컴파일 등이 여기에 해당합니다. 이 프로바이더에 의존하는 다른 서비스가 *자신의* `onInit`을 마치기 전에 먼저 실행됩니다.
- **`onStart`** — 외부 리소스를 열거나 백그라운드 활동을 시작하는 작업입니다. 데이터베이스 커넥션 풀, Redis 클라이언트, 스케줄링된 작업 등록, 파일 워처 등이 여기에 해당합니다.
- **`onStop`** — `onStart`에서 연 리소스를 닫습니다. 처리 중인(in-flight) 작업을 드레인(drain)하고 타이머를 취소합니다.
- **`onDestroy`** — 최종 정리 작업입니다. 버퍼를 플러시하고 마지막 상태를 디스크에 기록합니다. **여기서는 새로운 작업을 시작하지 마세요.**

## 훅 시그니처 {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

네 가지 메서드 모두 `async`일 수 있으며, 프레임워크가 각 메서드를 `await`합니다. 시그니처는 `() => void | Promise<void>`입니다.

## 데코레이터 기반 훅 {#decorator-marked-hooks}

`OnInit`과 `OnDestroy`에 대응하는 데코레이터는 `@PostConstruct`와 `@PreDestroy`입니다:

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

`@PostConstruct`는 `OnInit.onInit()`과 동일하고, `@PreDestroy`는 `OnDestroy.onDestroy()`와 동일합니다. `OnStart`와 `OnStop`의 경우에는 인터페이스 형식으로 구현해야 합니다. 이 둘에 대한 데코레이터가 없는 것은 의도된 설계입니다(시작/중지 경계는 의미상 뚜렷하게 구분되므로 인터페이스를 통해 명시적으로 선택하도록 강제합니다).

## 의존성 순서 보장 {#dependency-order-guarantees}

다음과 같은 의존성이 주어졌을 때:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

생명주기 실행 순서는 다음과 같습니다:

| 단계 | 순서 |
| ---- | ---- |
| `onInit` | `A` 실행 후 `B`와 `D` 병렬 실행, 그다음 `C` 실행 |
| `onStart` | `onInit`과 동일 |
| `onStop` | `C` 실행 후 `B`와 `D` 병렬 실행, 그다음 `A` 실행 |
| `onDestroy` | 역순 실행; 단계적 조정 — [종료](./shutdown.md) 참조 |

**보장 사항.** 생성자에서 의존하는 모든 프로바이더의 `onInit`이 완료되기 전까지는 해당 프로바이더의 `onInit`이 호출되지 않습니다. 또한 생성자에서 의존하는 어떤 프로바이더의 `onStop`이 호출되기 전에 해당 프로바이더의 `onStop`이 먼저 호출됩니다.

## 실패 처리 방식 {#failure-semantics}

- **`onInit` 또는 `onStart`에서의 실패** — 시작(startup)이 중단됩니다. 이미 `onStart`를 완료한 모듈들은 역순으로 `onStop`이 호출되어 롤백되고, 컨테이너는 폐기(dispose)되며, 앱은 `Failed` 상태로 전환되고, `start()`는 최초 발생한 에러와 함께 reject됩니다(모듈 실패는 모듈 이름과 실패한 단계 정보로 감싸집니다).
- **`onStop`에서의 실패** — 종료(shutdown)는 계속 진행됩니다. 실패한 프로바이더의 이름과 함께 로그가 기록되며, 다음 프로바이더의 `onStop`이 실행됩니다. 하나의 `onStop` 실패가 다른 프로바이더가 보유한 리소스 해제를 막아서는 안 됩니다.
- **`onDestroy`에서의 실패** — `onStop`과 동일합니다. 단계적 종료에는 이와 무관하게 하드 타임아웃이 적용됩니다. 자세한 내용은 [종료](./shutdown.md)를 참조하세요.

## 애플리케이션 수준 생명주기 훅 {#application-level-lifecycle-hooks}

`IApplication` 인터페이스에는 특정 프로바이더에 묶이지 않은 임시(ad-hoc) 훅을 등록할 수 있는 간단한 메서드도 제공됩니다:

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

이는 단일 모듈에 속하지 않는 앱 수준 설정(예: 서드파티 SDK 바인딩)에 유용합니다.

## 안티패턴 {#anti-patterns}

- **생명주기 훅 내에서의 대기(sleep) 루프.** `while (!this.ready) await sleep(100)`과 같은 코드를 작성하고 있다면 의존성 방향을 거꾸로 설계한 것입니다. 준비 상태를 만드는 주체를 이 프로바이더의 의존성으로 선언하세요. 그러면 프레임워크가 순서를 자동으로 조율해 줍니다.
- **`onInit`에서의 교차 프로바이더 상태 접근.** `onInit` 중에 다른 프로바이더의 상태를 읽는 것은 정의되지 않은 동작(undefined behaviour)입니다. 해당 프로바이더가 아직 자신의 `onInit`을 마치지 않았을 수 있습니다. 교차 프로바이더 상태를 읽어야 한다면 `onStart`를 사용하세요.
- **재시도 가능한 조건에서 예외 던지기.** 에러를 던지면 애플리케이션 시작이 중단됩니다. 부팅 시 데이터베이스에 일시적으로 연결할 수 없는 경우라면, 프로세스를 중단시키지 말고 `onStart`에서 백오프(backoff)를 적용해 재시도하도록 작성해야 합니다(`utils/backoff`의 `computeBackoff` 헬퍼를 사용하세요).
- **`onStop` 누락.** `onStart`에서 연 모든 리소스는 반드시 `onStop`에서 닫아야 합니다. 프레임워크는 파일 디스크립터, 소켓, 타이머 핸들을 대신 해제해 줄 수 없습니다.
