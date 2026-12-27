---
sidebar_position: 2
id: "ko/titan/decorators/lifecycle"
slug: "/ko/docs/titan/decorators/lifecycle"
title: "라이프사이클 데코레이터"
description: "PostConstruct, PreDestroy — 그리고 인터페이스를 우선 사용해야 하는 경우."
locale: "ko"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# 라이프사이클 데코레이터 {#lifecycle-decorators}

라이프사이클 작업은 두 가지 방식으로 선언할 수 있습니다. `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 인터페이스를 구현하거나, 메서드에 `@PostConstruct` / `@PreDestroy` 데코레이터를 지정하는 것입니다.

프레임워크는 두 방식을 동일하게 처리합니다. 의도에 따라 선택하십시오.

## `@PostConstruct()` {#postconstruct}

컨테이너가 인스턴스를 생성한 후, 의존성 순서대로 진행되는 `onInit` 단계에서 실행됩니다. `OnInit.onInit()`을 구현하는 것과 동일합니다.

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

하나의 클래스에 여러 개의 `@PostConstruct` 메서드가 있는 경우 선언 순서대로 실행됩니다.

## `@PreDestroy()` {#predestroy}

종료 시 `onDestroy` 단계에서 실행됩니다. `OnDestroy.onDestroy()`를 구현하는 것과 동일합니다.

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

하나의 클래스에 여러 개의 `@PreDestroy` 메서드가 있는 경우 선언 순서대로 실행됩니다. (역순으로 처리되는 것은 단일 클래스 내의 여러 `@PreDestroy` 메서드가 아니라 *인스턴스 및 모듈 간*의 해제 순서이며, 의존하는 대상이 의존되는 대상보다 먼저 정리됩니다.)

## 인터페이스 형식을 우선 사용해야 하는 경우 {#when-to-prefer-the-interface-form}

인터페이스 형식(`implements OnInit`)은 다음과 같은 경우에 권장됩니다.

- **단일 목적의 라이프사이클 작업** — 단계별로 하나의 메서드를 사용하며, 타입 시스템이 시그니처를 강제합니다.
- **공개 API** — 클래스가 타입 시그니처에 라이프사이클 참여를 명시적으로 선언하므로 코드를 읽는 사람이 쉽게 파악할 수 있습니다.
- **도구 지원** — IDE와 프레임워크가 인터페이스를 감지하여 더 나은 자동 완성 및 빠른 수정을 제공할 수 있습니다.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## 데코레이터를 우선 사용해야 하는 경우 {#when-to-prefer-decorators}

데코레이터 형식은 다음과 같은 경우에 유용합니다.

- **동일한 종류의 여러 라이프사이클 메서드** — 가독성을 위해 `onInit` 시점에 실행할 두 가지 작업을 분리하고 싶을 때 사용합니다.

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **믹스인 패턴** — 서브클래스에 인터페이스 구현을 강제하지 않으면서 베이스 클래스에 라이프사이클 동작을 부여하고 싶을 때 사용합니다.

## 라이프사이클 단계 매핑 {#mapping-to-lifecycle-phases}

| 데코레이터 | 동등한 인터페이스 | 단계 |
| ----------------- | -------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop`에 해당하는 데코레이터가 없는 이유는 `onInit`/`onStart`와 `onStop`/`onDestroy`의 구분이 의미상 중요하기 때문입니다. 프레임워크는 개발자가 단계별로 명확히 선택하기를 원하며, 인터페이스가 이러한 선택을 강제합니다.

`onStart` / `onStop` 작업에는 인터페이스를 구현하십시오.

## 안티패턴 {#anti-patterns}

- **동일한 클래스에서 데코레이터와 인터페이스를 혼용하는 경우.** 초기화 단계에서 두 방식은 누적 적용되지 *않습니다*. 클래스에 `@PostConstruct` 메서드가 하나라도 있으면 컨테이너는 해당 메서드만 실행하고 `onInit()`은 **건너뜁니다**. 두 방식이 모두 실행될 것이라 기대하지 말고, 클래스당 하나의 스타일만 선택하십시오.
- **private 메서드에 라이프사이클 데코레이터를 사용하는 경우.** 동작은 하지만 의도가 불분명합니다. 메서드가 private이더라도 라이프사이클 작업은 클래스의 공개 계약에 속합니다.
- **일반 메서드에서 라이프사이클 작업을 수행하는 경우.** 생성자나 지연된 `setImmediate`에서 `await this.warmCache()`를 호출하면 프레임워크의 순서 보장을 우회하게 됩니다. 적절한 훅을 사용하십시오.
