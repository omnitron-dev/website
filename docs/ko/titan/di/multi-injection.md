---
sidebar_position: 5
id: "ko/titan/di/multi-injection"
slug: "/ko/docs/titan/di/multi-injection"
title: "다중 주입"
description: "하나의 토큰, 여러 프로바이더 — 플러그인, 검증기, 미들웨어 체인을 위한 표준 패턴입니다."
locale: "ko"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# 다중 주입 {#multi-injection}

다중 주입(multi-injection)은 하나의 토큰에 여러 프로바이더를 연결하는 방식입니다. 해당 토큰을 해석(resolve)하면 등록된 모든 프로바이더의 배열이 반환됩니다. 이는 Titan의 모든 플러그인 및 레지스트리 패턴의 기반이 됩니다.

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

(`useExisting`도 런타임에서는 `defineExisting` / `@Module`을 통해 허용되며, `ProviderWithToken`에서는 별칭 속성의 타입을 `useToken`으로 정의합니다.)

컨슈머는 `@omnitron-dev/titan/decorators`에서 제공하는 `@InjectAll`(또는 `@InjectMany`)로 배열을 주입받습니다. 첫 번째 프로바이더만 해석하는 `@Inject`를 사용해서는 **안 됩니다**:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

이 배열에는 `VALIDATORS`에 등록된 모든 프로바이더가 등록된 순서대로 담깁니다. Transient가 아닌 다중 프로바이더 등록에는 비공개 `Symbol` 캐시 키가 부여되므로, 동일한 토큰에 연결된 여러 프로바이더(또는 상위 컨테이너에 걸친 프로바이더)가 `instances`나 `scopedInstances`에서 충돌하지 않습니다. 또한 `resolveAll`과 `resolveMany`는 싱글톤을 등록한 컨테이너에 유지하면서도, 상속된 스코프/요청 리소스에 대한 소유권을 자식 컨테이너에 부여합니다. 새로운 모듈에 새 검증기를 추가하더라도 컨슈머 코드를 변경할 필요 없이 그대로 결합됩니다.

> **`@Inject` / `resolve`가 아닌 `@InjectAll` / `resolveAll`을 사용하세요:**
> `@InjectAll(token)`과 `@InjectMany(token)`은 (`@omnitron-dev/titan` 루트가 아니라)
> `@omnitron-dev/titan/decorators`에서 내보냅니다.
> 프로그래밍 방식으로 해석할 때는 `container.resolveAll(VALIDATORS)`를 호출하세요. 일반
> `container.resolve(VALIDATORS)`는 등록된 **첫 번째 프로바이더만**
> 해석합니다. 다중 토큰이 아닌 일반 토큰에 프로그래밍 방식으로 등록할 때는
> `container.register(token, provider, { multi: true })`처럼 세 번째 인자로 `{ multi: true }`를 전달하세요
> (또는 `createMultiToken<T>(name)`으로 토큰을 생성하세요).

## 왜 중요한가요 {#why-this-matters}

대안으로 컨슈머가 직접 레지스트리를 유지하는 방식은 컨슈머와 기여자(contributor)를
강하게 결합시킵니다. 새 검증기를 추가할 때마다 컨슈머를 수정해야 하기 때문입니다.
반면 다중 주입을 사용하면 컨슈머는 토큰에 의존하고, 기여자 역시 토큰에 의존합니다.
둘은 서로 직접 맞닿지 않습니다.

이 패턴은 소비 서비스를 수정하지 않고도 여러 기능 모듈이 구현체를 기여해야 하는
애플리케이션 소유의 확장 지점에 적합합니다:

- **입력/도메인 검증기** — 기능 모듈이 규칙을 등록하고, 애플리케이션 서비스는
  등록된 모든 규칙을 실행합니다.
- **플러그인 훅 또는 감사 싱크(audit sink)** — 모듈이 옵저버를 기여하고,
  디스패처가 등록된 모든 핸들러로 이벤트를 팬아웃(fan-out)합니다.
- **리포트/내보내기 포매터** — 모듈이 출력 형식별 포매터를 기여하고,
  익스포터(exporter)가 `@InjectAll`을 통해 이를 수집합니다.

(`titan-health`, Netron RPC 미들웨어, 이벤트 핸들러 같은 내장 Titan 하위 시스템은
DI 다중 주입 토큰 대신 명시적인 모듈 옵션이나 데코레이터/레지스트리 API를 사용합니다.)

## 모듈 간 멀티 토큰 {#cross-module-multi-tokens}

멀티 토큰은 모듈을 넘나들며 조합됩니다. 모듈 A가 프로바이더 두 개를 등록하고
모듈 B가 하나를 등록하면, 두 모듈을 모두 임포트하는 컨슈머는 세 프로바이더를 모두 받게 됩니다:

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

이러한 누적은 `imports`의 런타임 구성 결과입니다. 루트에서
`ExtraValidatorsModule`을 제거하면 `SignupService`에는 핵심 검증기만 보이게 되며,
다른 코드는 전혀 수정할 필요가 없습니다.

## 순서 {#order}

프로바이더는 `imports` 그래프를 따라 모듈이 탐색되는 순서대로 등록됩니다.
모듈 내부에서는 `providers` 배열에 나열된 순서를 따릅니다.
결과는 결정적(deterministic)이지만 임포트 순서에 종속되므로,
(예컨대 미들웨어 체인처럼) 순서가 중요하다면 순서를 명시적으로 지정하세요:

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

`VALIDATORS`에 등록된 프로바이더가 하나도 없을 때 `container.resolveAll(VALIDATORS)`는
빈 배열 `[]`을 반환합니다(반면 `container.resolve(VALIDATORS)`는
`DependencyNotFoundError`를 발생시킵니다). 기여자가 없는 경우도 깔끔하게 동작하도록
항상 `resolveAll` / `@InjectAll`을 사용하세요:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## 다중 등록과 단일 등록의 혼용 {#mixing-multi-and-single}

이미 단일 등록이 존재하는 토큰에 `multi: true` 프로바이더를 등록하면,
오류를 던지지 않고 기존 프로바이더와 새 프로바이더를 모두 포함하는 다중 프로바이더 목록으로
전환됩니다. 반대로 `multi: true`(및 `{ override: true }`) 없이 *두 번째* 단일 프로바이더를
등록하면 `DuplicateRegistrationError`가 발생합니다. 모호함을 피하려면 각 토큰을
일관되게 단일 토큰으로 유지하거나 멀티 토큰(`createMultiToken<T>`)으로 유지하세요.

## 실전 예제 — 애플리케이션 플러그인 및 감사 레지스트리 {#a-real-example--health-indicators}

독립적인 도메인 모듈이 중앙 서비스를 수정하지 않고 감사 싱크(audit-sink)나
내보내기 플러그인을 기여할 수 있도록 애플리케이션을 구성한다고 가정해 보겠습니다
(참고로 `titan-health`는 DI 멀티 토큰 대신 `HealthModule.forRoot({ indicators })`,
`HealthModule.forFeature([...])`, 또는 `healthService.registerIndicator(...)`를 통해
지표를 명시적으로 등록합니다):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

루트 모듈에 `BillingAuditModule`을 추가하면 `@InjectAll(AUDIT_SINKS)`를 주입받는
모든 서비스에 `BillingAuditSink`가 기여됩니다. 반대로 해당 모듈을 제거하면
컨슈머 변경 없이 해당 싱크도 함께 제거됩니다.

## 안티패턴 {#anti-patterns}

- **`multi: true`를 누락하는 경우.** `multi: true`가 없거나(`createMultiToken`을
  사용했더라도 `container.register`에 명시적으로 `{ multi: true }`를 넘기지 않은 경우),
  `{ override: true }`를 전달하지 않은 두 번째 등록은 `DuplicateRegistrationError`를
  발생시킵니다.
- **멀티 토큰에 `@Inject` / `container.resolve`를 사용하는 경우.** 두 방법 모두
  첫 번째 프로바이더만 반환하며(`resolve`는 비어 있을 때 오류를 발생시킴), 항상
  `@omnitron-dev/titan/decorators`의 `@InjectAll`과 `container.resolveAll`을 사용해야 합니다.
- **명시적 정렬 없이 순서에 의존하는 동작.** `resolveAll`은 호출할 때마다
  등록 순서대로 정렬된 새 배열을 반환합니다. 컨슈머가 특정 순서를 가정한다면
  임포트 순서의 우연에 기대지 말고 프로바이더 자체에 순서를 명시하세요(`priority` 필드,
  정렬 단계 등).
