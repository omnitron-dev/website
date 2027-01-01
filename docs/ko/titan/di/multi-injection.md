---
sidebar_position: 5
id: "ko/titan/di/multi-injection"
slug: "/ko/docs/titan/di/multi-injection"
title: "다중 주입"
description: "하나의 토큰에 여러 프로바이더를 연결하는 패턴으로, 플러그인, 검증기, 미들웨어 체인을 구현하는 표준 방식입니다."
locale: "ko"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# 다중 주입 {#multi-injection}

다중 주입은 하나의 토큰에 여러 프로바이더를 등록하는 패턴입니다. 해당 토큰을 resolve하면 등록된 모든 프로바이더의 배열이 반환됩니다. 이는 Titan의 모든 플러그인 및 레지스트리 패턴의 기반이 됩니다.

## 기본 패턴 {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(런타임에서는 `defineExisting` / `@Module`을 통해 `useExisting`도 허용되며, `ProviderWithToken`은 별칭 프로퍼티를 `useToken`으로 타이핑합니다.)

컨슈머는 `@omnitron-dev/titan/decorators`에서 제공하는 `@InjectAll`(또는 `@InjectMany`)을 사용하여 배열을 주입받습니다. 첫 번째 프로바이더만 resolve하는 `@Inject`를 사용하면 **안 됩니다**:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

이 배열에는 `VALIDATORS` 토큰에 등록된 모든 프로바이더가 등록된 순서대로 담깁니다. Transient가 아닌 다중 프로바이더 등록에는 비공개 `Symbol` 캐시 키가 부여되므로, 동일한 토큰에 여러 프로바이더가 등록되거나 상위 컨테이너 간에 공유되더라도 `instances` 또는 `scopedInstances`에서 충돌이 발생하지 않습니다. 또한 `resolveAll`과 `resolveMany`는 싱글톤을 등록한 컨테이너에 유지하면서도, 상속된 scoped/request 리소스의 소유권을 자식 컨테이너에 부여합니다. 새로운 모듈의 새 검증기도 컨슈머를 수정하지 않고 그대로 추가할 수 있습니다.

> **`@Inject` / `resolve` 대신 `@InjectAll` / `resolveAll`을 사용하세요:**
> `@InjectAll(token)`과 `@InjectMany(token)`은 `@omnitron-dev/titan` 루트가 아니라
> `@omnitron-dev/titan/decorators`에서 export됩니다.
> 코드에서 직접 호출할 때는 `container.resolveAll(VALIDATORS)`를 사용하세요. 일반
> `container.resolve(VALIDATORS)`는 등록된 **첫 번째 프로바이더만** resolve합니다.
> 다중 토큰이 아닌 토큰에 프로그래밍 방식으로 등록할 때는
> `container.register(token, provider, { multi: true })`의 세 번째 인자로 `{ multi: true }`를 전달하세요
> (또는 `createMultiToken<T>(name)`으로 토큰을 생성하세요).

## 왜 중요한가요 {#why-this-matters}

대안으로 컨슈머가 직접 레지스트리를 관리하는 방식을 쓰면 컨슈머와 기여자(contributor)가 강하게 결합됩니다. 새 검증기를 추가할 때마다 컨슈머를 수정해야 하기 때문입니다. 반면 다중 주입을 사용하면 컨슈머는 토큰에 의존하고, 기여자 역시 토큰에만 의존합니다. 둘은 서로 직접 연결되지 않습니다.

이는 Titan의 모든 확장 지점이 동작하는 핵심 원리입니다:

- **헬스 인디케이터(Health indicators)** — 모듈이 제공하고, 애그리게이터가 소비합니다.
- **DI 미들웨어** — 모듈이 제공하고, 컨테이너가 소비합니다.
- **Netron RPC 미들웨어** — 모듈이 제공하고, Netron이 소비합니다.
- **라이프사이클 단계 작업(Lifecycle phase tasks)** — 모듈이 제공하고, 코디네이터가 소비합니다.
- **커스텀 이벤트 핸들러** — 모듈이 제공하고, 이벤트 버스가 소비합니다.

이 모든 기능이 내부적으로 다중 주입을 사용합니다.

## 모듈 간 다중 토큰 조합 {#cross-module-multi-tokens}

다중 토큰은 여러 모듈에 걸쳐 조합됩니다. 모듈 A가 두 개의 프로바이더를 등록하고 모듈 B가 하나를 등록하면, 두 모듈을 모두 import하는 컨슈머는 세 개를 모두 주입받습니다:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

프로바이더의 누적은 `imports`의 런타임 조합에 의해 결정됩니다. 루트 모듈에서 `ExtraValidatorsModule`을 제거하면 `SignupService`는 핵심 검증기만 보게 되며, 다른 코드는 전혀 수정할 필요가 없습니다.

## 등록 순서 {#order}

프로바이더는 `imports` 그래프를 따라 모듈이 탐색되는 순서대로 등록됩니다. 하나의 모듈 내부에서는 `providers` 배열에 나열된 순서를 따릅니다. 결과는 결정적(deterministic)이지만 import 순서에 종속되므로, 미들웨어 체인처럼 순서가 중요한 경우에는 순서를 명시적으로 지정하세요:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 빈 배열 허용(선택적 의존성) {#optional-empty-arrays}

`VALIDATORS`에 등록된 프로바이더가 하나도 없을 때 `container.resolveAll(VALIDATORS)`는 빈 배열 `[]`을 반환합니다(반면 `container.resolve(VALIDATORS)`는 `DependencyNotFoundError`를 발생시킵니다). 기여자가 없는 경우에도 깔끔하게 동작하도록 항상 `resolveAll` / `@InjectAll`을 사용하세요:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 다중 등록과 단일 등록 혼용 {#mixing-multi-and-single}

이미 단일 등록이 존재하는 토큰에 `multi: true` 프로바이더를 등록하면, 예외를 던지는 대신 해당 토큰의 등록이 기존 프로바이더와 새 프로바이더를 모두 포함하는 다중 프로바이더 목록으로 변환됩니다. 반면 `multi: true`(및 `{ override: true }`) 없이 *두 번째* 단일 프로바이더를 등록하면 `DuplicateRegistrationError`가 발생합니다. 모호함을 피하려면 각 토큰을 단일 토큰 또는 다중 토큰(`createMultiToken<T>`) 중 하나로 일관되게 유지하세요.

## 실제 사례 — 헬스 인디케이터 {#a-real-example--health-indicators}

`titan-health` 생태계 모듈은 어떤 모듈이든 컨슈머를 수정하지 않고 인디케이터를 추가할 수 있도록 다중 주입을 사용합니다:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

루트 모듈에 `PaymentsModule`을 추가하면 해당 인디케이터가 헬스 애그리게이터에 자동으로 포함되고, 모듈을 제거하면 인디케이터도 함께 제거됩니다. 다른 코드는 변경할 필요가 없습니다.

정확한 토큰 이름과 구조는 `titan-health`에서 정의하며, 위에 나온 패턴은 일반적인 다중 주입 구성 방식을 보여 줍니다.

## 안티패턴 {#anti-patterns}

- **`multi: true` 누락.** `multi: true`를 지정하지 않거나(또는 `container.register`에서 `createMultiToken`과 함께 명시적인 `{ multi: true }`를 전달하지 않으면), `{ override: true }`가 전달되지 않는 한 두 번째 등록 시 `DuplicateRegistrationError`가 발생합니다.
- **다중 토큰에 `@Inject` / `container.resolve` 사용.** 둘 다 첫 번째 프로바이더만 반환하며(비어 있을 때는 `resolve`가 예외를 던집니다), 항상 `@omnitron-dev/titan/decorators`의 `@InjectAll`과 `container.resolveAll`을 사용해야 합니다.
- **명시적 정렬 없이 순서에 의존하는 동작.** `resolveAll`은 호출할 때마다 등록 순서대로 정렬된 새 배열을 반환합니다. 컨슈머가 특정 순서를 전제한다면 우연한 import 순서에 기대지 말고 프로바이더 자체에 순서를 명시하세요(`priority` 필드 및 정렬 단계 등).
