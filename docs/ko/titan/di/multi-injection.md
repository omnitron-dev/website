---
sidebar_position: 5
id: "ko/titan/di/multi-injection"
slug: "/ko/docs/titan/di/multi-injection"
title: "다중 주입"
description: "하나의 토큰에 여러 프로바이더를 연결하는 플러그인, 검증기, 미들웨어 체인의 표준 패턴입니다."
locale: "ko"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# 다중 주입 {#multi-injection}

다중 주입은 하나의 토큰에 여러 프로바이더를 등록하는 방식입니다. 해당 토큰을
리졸브하면 등록된 모든 프로바이더의 배열이 반환됩니다. 이는 Titan의 모든
플러그인 및 레지스트리 패턴의 기반이 됩니다.

## 기본 패턴 {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

컨슈머는 다음과 같이 배열을 주입받습니다:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

이 배열에는 `VALIDATORS`에 등록된 모든 프로바이더가 등록된 순서대로
포함됩니다. 새 모듈에 새 검증기를 추가하더라도 컨슈머 코드를 수정할 필요 없이
그대로 반영됩니다.

> Titan은 토큰에 바인딩된 *모든* 프로바이더를 배열로 명시적으로 리졸브하는
> 전용 `@InjectAll(token)` 데코레이터(`@omnitron-dev/titan`)도 함께 제공합니다.
> 주입 지점에서 의도를 명확히 드러내고 싶을 때 사용하면 됩니다.

## 이 패턴이 중요한 이유 {#why-this-matters}

컨슈머가 직접 레지스트리를 관리하는 대안적 방식은 컨슈머와 기여자(contributor)를
강하게 결합시킵니다. 새 검증기를 추가하려면 컨슈머를 수정해야 하기 때문입니다.
다중 주입을 사용하면 컨슈머는 토큰에 의존하고, 기여자 역시 토큰에 의존합니다.
두 주체는 서로 직접 맞닿지 않습니다.

이는 Titan의 모든 확장 지점을 이루는 핵심 원리입니다:

- **헬스 인디케이터** — 각 모듈이 기여하고, 애그리게이터가 소비합니다.
- **DI 미들웨어** — 각 모듈이 기여하고, 컨테이너가 소비합니다.
- **Netron RPC 미들웨어** — 각 모듈이 기여하고, Netron이 소비합니다.
- **라이프사이클 단계 작업** — 각 모듈이 기여하고, 코디네이터가 소비합니다.
- **커스텀 이벤트 핸들러** — 각 모듈이 기여하고, 이벤트 버스가 소비합니다.

이 모든 기능의 내부에는 다중 주입이 사용됩니다.

## 모듈 간 다중 토큰 조합 {#cross-module-multi-tokens}

다중 토큰은 여러 모듈에 걸쳐 조합됩니다. 모듈 A가 프로바이더 두 개를 등록하고
모듈 B가 하나를 등록하면, 두 모듈을 모두 임포트하는 컨슈머는 세 개를 전부
받게 됩니다:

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

이러한 누적은 `imports`의 런타임 조합에 의해 이루어집니다. 루트에서
`ExtraValidatorsModule`을 제거하면 `SignupService`에는 핵심 검증기만
전달되며, 다른 코드는 전혀 수정할 필요가 없습니다.

## 순서 {#order}

프로바이더는 `imports` 그래프를 따라 모듈이 탐색되는 순서대로 등록됩니다.
한 모듈 내부에서는 `providers` 배열에 나열된 순서를 따릅니다. 결과는 결정적이지만
임포트 순서에 의존하므로, 미들웨어 체인처럼 순서가 중요한 경우에는 이를 명시적으로
지정하는 것이 좋습니다:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## 빈 배열 기본 반환 {#optional-empty-arrays}

등록된 프로바이더가 하나도 없더라도 다중 토큰을 리졸브하면 `undefined`가
반환되거나 예외가 발생하지 않고 빈 배열이 반환됩니다. 따라서 컨슈머는
기여자가 없는 상황도 자연스럽게 처리하는 코드를 작성할 수 있습니다:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## 다중 토큰과 단일 토큰 혼용 금지 {#mixing-multi-and-single}

토큰은 다중 토큰이거나 단일 토큰이어야 합니다. 동일한 토큰에 대해 하나는
`multi: true` 없이, 다른 하나는 `multi: true`로 등록할 수 없으며, 이 경우
프레임워크가 등록 시점에 예외를 발생시킵니다.

"먼저 등록된 항목이 우선 적용되는" 패턴이 필요하다면 일반 단일 토큰과
`useExisting`을 함께 사용해 선택한 구현체를 별칭(alias)으로 지정합니다.
"모두 수집하는" 패턴이 필요하다면 다중 토큰을 사용합니다.

## 실제 사례 — 헬스 인디케이터 {#a-real-example--health-indicators}

`titan-health` 생태계 모듈은 다중 주입을 활용하여 어떤 모듈이든 컨슈머를
수정하지 않고 인디케이터를 추가할 수 있도록 합니다:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

루트 모듈에 `PaymentsModule`을 추가하면 해당 인디케이터가 헬스
애그리게이터에 등록되고, 모듈을 제거하면 인디케이터도 함께 제거됩니다.
그 외 다른 코드 변경은 필요하지 않습니다.

정확한 토큰 이름과 형태는 `titan-health`에서 정의하며, 위에 나온 패턴은
일반적인 다중 주입 활용 방식입니다.

## 안티패턴 {#anti-patterns}

- **`multi: true` 누락.** 이 옵션이 없으면 두 번째 등록이 첫 번째 등록을
  덮어쓰게 됩니다. 이 경우 배열에 프로바이더가 하나만 나타나는 증상이
  발생합니다.
- **리졸브된 배열 변경.** 컨테이너는 방어적 복사(defensive copy)를 수행하지
  않습니다. 배열을 직접 수정하면 캐시된 리졸브 결과 자체가 변형되므로,
  리졸브된 배열은 읽기 전용으로 취급해야 합니다.
- **명시적 정렬 없는 순서 의존 동작.** 컨슈머가 특정 순서를 전제한다면
  임포트 순서의 우연에 의존하지 말고 프로바이더 자체에 순서를 명시해야 합니다
  (`priority` 필드, 정렬 단계 등).
