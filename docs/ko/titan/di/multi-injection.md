---
sidebar_position: 5
id: "ko/titan/di/multi-injection"
slug: "/ko/docs/titan/di/multi-injection"
title: "다중 주입"
description: "하나의 토큰, 여러 프로바이더 — 플러그인, 검증기, 미들웨어 체인을 위한 표준 패턴입니다."
locale: "ko"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# 다중 주입 {#multi-injection}

다중 주입은 하나의 토큰에 여러 프로바이더를 연결하는 방식입니다. 해당 토큰을 해석(resolve)하면 등록된 모든 프로바이더의 배열이 반환됩니다. 이는 Titan의 모든 플러그인 및 레지스트리 패턴의 기반이 됩니다.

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

(`useExisting` 역시 `defineExisting` / `@Module`을 통해 런타임에서 허용되지만, `ProviderWithToken` 타입에서는 별칭 프로퍼티를 `useToken`으로 정의합니다.)

컨슈머(consumer)는 `@omnitron-dev/titan/decorators`에서 제공하는 `@InjectAll`(또는 `@InjectMany`)을 사용하여 배열을 주입받습니다. 첫 번째 프로바이더만 해석하는 `@Inject`를 **사용하지 마세요**:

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

이 배열에는 `VALIDATORS`에 등록된 모든 프로바이더가 등록된 순서대로 담깁니다. 새로운 모듈에 새 검증기를 추가하더라도 컨슈머 코드를 변경할 필요 없이 자연스럽게 결합됩니다.

> **`@Inject` / `resolve` 대신 `@InjectAll` / `resolveAll`을 사용하세요:**
> `@InjectAll(token)`과 `@InjectMany(token)`은 (`@omnitron-dev/titan` 루트가 아닌)
> `@omnitron-dev/titan/decorators`에서 내보냅니다.
> 프로그래밍 방식으로 해석할 때는 `container.resolveAll(VALIDATORS)`를 호출하세요.
> 일반 `container.resolve(VALIDATORS)`는 등록된 **첫 번째** 프로바이더만 해석합니다.
> 일반(non-multi) 토큰에 프로그래밍 방식으로 등록할 때는
> `container.register(token, provider, { multi: true })`의 세 번째 인수로
> `{ multi: true }`를 전달하거나 `createMultiToken<T>(name)`으로 토큰을 생성하세요.

## 다중 주입이 중요한 이유 {#why-this-matters}

대안인 '컨슈머가 직접 유지 관리하는 레지스트리' 방식은 컨슈머와 기여자(contributor)를
강하게 결합시킵니다. 새 검증기를 추가하려면 컨슈머를 수정해야 하기 때문입니다.
반면 다중 주입을 사용하면 컨슈머는 토큰에 의존하고, 기여자 역시 토큰에만 의존합니다.
둘은 서로 직접 만나지 않습니다.

이는 Titan의 모든 확장 포인트에서 핵심 역할을 합니다:

- **상태 지표(Health indicators)** — 모듈이 지표를 기여하고, 애그리게이터(aggregator)가
  이를 소비합니다.
- **DI 미들웨어** — 모듈이 미들웨어를 기여하고, 컨테이너가 이를 소비합니다.
- **Netron RPC 미들웨어** — 모듈이 미들웨어를 기여하고, Netron이 이를 소비합니다.
- **라이프사이클 단계 태스크(Lifecycle phase tasks)** — 모듈이 태스크를 기여하고,
  코디네이터(coordinator)가 이를 소비합니다.
- **커스텀 이벤트 핸들러** — 모듈이 핸들러를 기여하고, 이벤트 버스가 이를 소비합니다.

이 모든 기능은 내부적으로 다중 주입을 사용합니다.

## 모듈 간 멀티 토큰 {#cross-module-multi-tokens}

멀티 토큰은 모듈 경계를 넘어 합성됩니다. 모듈 A가 두 개의 프로바이더를 등록하고
모듈 B가 하나를 등록하면, 두 모듈을 모두 임포트하는 컨슈머는 세 개를 모두 받게 됩니다:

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

이러한 누적은 `imports`의 런타임 합성에 의해 이루어집니다. 루트 모듈에서
`ExtraValidatorsModule`을 제거하면 `SignupService`는 핵심 검증기만 보게 되며,
다른 코드는 전혀 수정할 필요가 없습니다.

## 순서 {#order}

프로바이더는 `imports` 그래프를 따라 모듈이 탐색되는 순서대로 등록됩니다.
하나의 모듈 내부에서는 `providers` 배열에 나열된 순서를 따릅니다.
결과는 결정적(deterministic)이지만 임포트 순서에 좌우되므로,
순서가 중요한 경우(예: 미들웨어 체인)에는 순서를 명시적으로 지정하는 것이 좋습니다:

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

## 선택적 빈 배열 {#optional-empty-arrays}

`VALIDATORS`에 등록된 프로바이더가 하나도 없을 때, `container.resolveAll(VALIDATORS)`는
빈 배열 `[]`을 반환합니다(반면 `container.resolve(VALIDATORS)`는
`DependencyNotFoundError`를 던집니다). 기여자가 없는 경우에도 깔끔하게 동작하도록
항상 `resolveAll` / `@InjectAll`을 사용하세요:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 다중 등록과 단일 등록 혼용 {#mixing-multi-and-single}

이미 단일 등록이 존재하는 토큰에 `multi: true`로 프로바이더를 등록하면,
예외를 던지지 않고 해당 토큰의 등록 정보가 기존 프로바이더와 새 프로바이더를 모두 포함하는
다중 프로바이더 목록으로 변환됩니다. 반면 `multi: true`(및 `{ override: true }`) 없이
*두 번째* 단일 프로바이더를 등록하면 `DuplicateRegistrationError`가 발생합니다.
모호함을 피하려면 각 토큰을 단일 토큰 또는 멀티 토큰(`createMultiToken<T>`) 중 하나로
일관되게 유지하세요.

## 실제 예제 — 상태 지표(Health Indicators) {#a-real-example--health-indicators}

`titan-health` 에코시스템 모듈은 컨슈머를 변경하지 않고도 어떤 모듈이든
상태 지표를 기여할 수 있도록 다중 주입을 사용합니다:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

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

루트 모듈에 `PaymentsModule`을 추가하면 해당 지표가 상태 애그리게이터에 추가되고,
모듈을 제거하면 지표도 함께 제거됩니다. 그 외의 코드는 변경할 필요가 없습니다.

정확한 토큰 이름과 형태는 `titan-health`가 소유하며, 위에 제시된 패턴은
일반적인 다중 주입 구현 방식입니다.

## 안티 패턴 {#anti-patterns}

- **`multi: true` 누락.** `multi: true`(또는 `container.register`에서 명시적인
  `{ multi: true }`를 함께 사용하는 `createMultiToken`)를 지정하지 않으면,
  `{ override: true }`를 전달하지 않는 한 두 번째 등록에서
  `DuplicateRegistrationError`가 발생합니다.
- **멀티 토큰에 `@Inject` / `container.resolve` 사용.** 두 방식 모두 첫 번째
  프로바이더만 반환하며(비어 있을 때는 `resolve`가 예외를 던짐), 항상
  (`@omnitron-dev/titan/decorators`의) `@InjectAll`과 `container.resolveAll`을
  사용해야 합니다.
- **명시적 정렬 없는 순서 의존 동작.** `resolveAll`은 호출할 때마다 등록 순서대로
  정렬된 새 배열을 반환합니다. 컨슈머가 특정 순서를 전제한다면 우연한 임포트 순서에
  의존하지 말고 프로바이더 자체에 순서를 명시하세요(`priority` 필드, 정렬 단계 등).
