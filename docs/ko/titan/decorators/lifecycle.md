---
sidebar_position: 2
id: "ko/titan/decorators/lifecycle"
slug: "/ko/docs/titan/decorators/lifecycle"
title: "생명주기 데코레이터"
description: "PostConstruct, PreDestroy — 그리고 인터페이스를 우선 고려해야 할 때"
locale: "ko"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# 생명주기 데코레이터 {#lifecycle-decorators}

생명주기 작업은 두 가지 방식으로 선언할 수 있습니다. `OnInit` / `OnDestroy`(`@omnitron-dev/titan` 및 `@omnitron-dev/titan/application`에서 내보냄)와 `OnStart` / `OnStop`(루트 엔트리가 아닌 `@omnitron-dev/titan/application`에서 내보냄) 인터페이스를 구현하거나, 메서드에 `@PostConstruct` / `@PreDestroy` 데코레이터를 적용하는 방식입니다.

프레임워크는 두 방식을 동일하게 취급합니다. 의도에 따라 선택하세요.

## `@PostConstruct()` {#postconstruct}

컨테이너가 인스턴스를 생성한 후, 의존성 순서에 따라 실행되는 `onInit` 단계에서 동작합니다. `OnInit.onInit()`을 구현하는 것과 동일합니다.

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

한 클래스에 여러 `@PostConstruct` 메서드가 있으면 선언 순서대로 실행됩니다.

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

한 클래스에 여러 `@PreDestroy` 메서드가 있으면 선언 순서대로 실행됩니다. (역순으로 처리되는 것은 단일 클래스 내의 여러 `@PreDestroy` 메서드가 아니라, *인스턴스/모듈 간* 정리 순서—즉 의존하는 쪽이 의존 대상보다 먼저 정리되는 것—입니다.)

## 인터페이스 형식을 선호해야 하는 경우 {#when-to-prefer-the-interface-form}

인터페이스 형식(`implements OnInit`)은 다음 경우에 권장됩니다.

- **단일 목적의 생명주기 작업** — 단계당 하나의 메서드를 두며, 타입 시스템이 시그니처를 강제합니다.
- **공개 API** — 클래스가 타입 시그니처에 생명주기 참여 여부를 명시적으로 드러내어 코드를 읽는 사람이 바로 파악할 수 있습니다.
- **도구 지원** — IDE와 프레임워크가 인터페이스를 감지해 더 나은 자동 완성 및 빠른 수정(quick fix)을 제공할 수 있습니다.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## 데코레이터를 선호해야 하는 경우 {#when-to-prefer-decorators}

데코레이터 형식은 다음 경우에 유용합니다.

- **동일한 종류의 생명주기 메서드가 여러 개인 경우** — `onInit` 시점에 두 가지 작업을 수행하되, 가독성을 위해 메서드를 분리하고 싶을 때 사용합니다.

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **믹스인 패턴** — 기반 클래스가 서브클래스에 인터페이스 구현을 강제하지 않으면서 생명주기 동작을 정의하고자 할 때 사용합니다.

## 생명주기 단계 매핑 {#mapping-to-lifecycle-phases}

| 데코레이터 | 대응 인터페이스 | 단계 |
| ----------------- | -------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop`에 대응하는 데코레이터는 없습니다. `onInit`/`onStart`와 `onStop`/`onDestroy` 간의 구분은 의미론적으로 중요하므로, 프레임워크가 단계별로 명확히 선택하도록 의도하며 인터페이스가 그 선택을 강제하기 때문입니다.

`onStart` / `onStop` 작업에는 인터페이스를 구현하세요.

## 안티패턴 {#anti-patterns}

- **같은 클래스에 데코레이터와 인터페이스를 혼용하는 경우.** 초기화 단계에서 두 방식은 *누적 실행되지 않습니다*. 클래스에 `@PostConstruct` 메서드가 하나라도 있으면 컨테이너는 해당 메서드들만 실행하고 `onInit()`은 **건너뜁니다**. 둘 다 실행될 것이라 기대하지 말고, 클래스당 하나의 스타일만 선택하세요.
- **비공개(private) 메서드에 생명주기 데코레이터를 적용하는 경우.** 동작은 하지만 의도가 불분명해집니다. 메서드가 private이더라도 생명주기 작업은 클래스의 공개 계약(public contract)의 일부입니다.
- **일반 메서드에서 생명주기 작업을 수행하는 경우.** 생성자나 지연된 `setImmediate` 내부에서 `await this.warmCache()`를 호출하면 프레임워크의 실행 순서 보장을 우회하게 됩니다. 적절한 훅을 사용하세요.
