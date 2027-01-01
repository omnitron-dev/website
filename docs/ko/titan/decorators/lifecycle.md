---
sidebar_position: 2
id: "ko/titan/decorators/lifecycle"
slug: "/ko/docs/titan/decorators/lifecycle"
title: "생명주기 데코레이터"
description: "PostConstruct, PreDestroy — 인터페이스를 선호해야 하는 경우"
locale: "ko"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# 생명주기 데코레이터 {#lifecycle-decorators}

생명주기 작업은 두 가지 방식으로 선언할 수 있습니다. `@omnitron-dev/titan` 및 `@omnitron-dev/titan/application`에서 내보내는 `OnInit` / `OnDestroy`와 `@omnitron-dev/titan/application`에서 내보내는(루트 엔트리 제외) `OnStart` / `OnStop` 인터페이스를 구현하거나, 메서드에 `@PostConstruct` / `@PreDestroy` 데코레이터를 적용하는 것입니다.

프레임워크는 두 방식을 동일하게 처리합니다. 의도에 맞게 선택하세요.

## `@PostConstruct()` {#postconstruct}

컨테이너가 인스턴스를 생성한 후, 의존성 순서에 따른 `onInit` 단계에서 실행됩니다. `OnInit.onInit()`을 구현하는 것과 동일합니다.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

한 클래스에 여러 `@PostConstruct` 메서드가 있는 경우 선언 순서대로 실행됩니다.

## `@PreDestroy()` {#predestroy}

종료 중 `onDestroy` 단계에서 실행됩니다. `OnDestroy.onDestroy()`를 구현하는 것과 동일합니다.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

한 클래스에 여러 `@PreDestroy` 메서드가 있는 경우 선언 순서대로 실행됩니다. (단일 클래스 내의 여러 `@PreDestroy` 메서드가 아니라, *인스턴스/모듈 간*의 해제 순서가 역순으로 동작하여 의존 대상보다 의존하는 객체가 먼저 정리됩니다.)

## 인터페이스 형식을 선호해야 하는 경우 {#when-to-prefer-the-interface-form}

인터페이스 형식(`implements OnInit`)은 다음과 같은 경우에 권장됩니다.

- **단일 목적의 생명주기 작업** — 단계당 하나의 메서드를 사용하며, 타입 시스템이 시그니처를 강제합니다.
- **공개 API** — 클래스의 타입 시그니처에 생명주기 참여 여부가 선언되므로 코드를 읽는 사람에게 명확히 드러납니다.
- **도구 지원** — IDE와 프레임워크가 인터페이스를 감지하여 더 나은 자동 완성 및 빠른 수정 기능을 제공할 수 있습니다.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **프로바이더는 `onStart` / `onStop`을 실행하지 않습니다:** Nexus DI는 `@Service` 및 `@Injectable` 프로바이더에서만 `onInit()` / `initialize()` / `@PostConstruct`와 `dispose()` / `onDestroy()` / `@PreDestroy`를 호출합니다. `onStart` / `onStop`은 `@Module` 클래스(`IModule`)에 정의하거나 `app.onStart()` / `app.onStop()`을 통해 등록하세요.

## 데코레이터를 선호해야 하는 경우 {#when-to-prefer-decorators}

데코레이터 형식은 다음과 같은 경우에 유용합니다.

- **동일한 종류의 여러 생명주기 메서드** — `onInit` 시점에 두 가지 작업을 수행해야 할 때 가독성을 위해 분리하려는 경우입니다.

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **믹스인(Mixin) 패턴** — 기반 클래스가 하위 클래스에 인터페이스 구현을 강제하지 않으면서 생명주기 동작을 포함하려는 경우입니다.

## 생명주기 단계 매핑 {#mapping-to-lifecycle-phases}

| 데코레이터 | 대응하는 인터페이스 | 소유자 | 단계 |
| ----------------- | -------------------- | ----- | ----- |
| `@PostConstruct` | `OnInit.onInit()` | 프로바이더 (`@Injectable` / `@Service`) | `onInit` |
| — | `IModule.onStart(app)` / `app.onStart()` | `@Module` 클래스 및 `Application` | `onStart` |
| — | `IModule.onStop(app)` / `app.onStop()` | `@Module` 클래스 및 `Application` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` / `dispose()` | 프로바이더 (`@Injectable` / `@Service`) | `onDestroy` |

`onStart` / `onStop` 훅은 개별 DI 프로바이더가 아니라 `@Module` 클래스(`IModule`)와 `Application`(`app.onStart` / `app.onStop`)에 속하므로 대응하는 데코레이터가 없습니다. 모듈 클래스에 `IModule`을 구현하거나 `app.onStart()` / `app.onStop()` 훅을 등록하세요.

## 안티패턴 {#anti-patterns}

- **동일한 클래스에서 데코레이터와 인터페이스 혼용.** 초기화 단계에서 두 방식은 누적 적용되지 *않습니다*. 클래스에 `@PostConstruct` 메서드가 하나라도 있으면 컨테이너는 해당 메서드들을 실행하고 `onInit()`은 **건너뜁니다**. 둘 다 실행될 것이라고 기대하지 말고 클래스당 한 가지 스타일을 선택하세요.
- **비공개(private) 메서드에 생명주기 데코레이터 적용.** 동작은 하지만 의도가 불명확합니다. 생명주기 작업은 메서드가 private이더라도 클래스의 공개 계약 일부입니다.
- **일반 메서드에서 생명주기 작업 수행.** 생성자 내부나 지연된 `setImmediate`에서 `await this.warmCache()`를 호출하면 프레임워크의 순서 보장을 우회하게 됩니다. 올바른 훅을 사용하세요.
