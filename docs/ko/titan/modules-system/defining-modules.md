---
sidebar_position: 1
id: "ko/titan/modules-system/defining-modules"
slug: "/ko/docs/titan/modules-system/defining-modules"
title: "모듈 정의"
description: "Titan의 조합 단위 — 모듈의 개념, 조합 방식, 그리고 올바른 설계 방법을 알아봅니다."
locale: "ko"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# 모듈 정의 {#defining-modules}

모듈(module)은 Titan의 조합 단위입니다. 모듈은 다음 세 가지 집합을 선언하는 `@Module` 데코레이터가 붙은 클래스입니다:

- **`providers`** — 이 모듈이 컨테이너에 *제공하는(contribute)* 항목입니다.
- **`imports`** — 이 모듈이 다른 모듈로부터 *의존하는(depend on)* 항목입니다.
- **`exports`** — 이 모듈이 임포트하는 모듈에 *공개하는(expose)* 항목입니다.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

대부분의 모듈에서 전체 구성 요소는 이것이 전부입니다.

## 가시성 규칙 {#the-visibility-rule}

프로바이더는 다음 대상에게 노출됩니다:

1. **같은 모듈 내의 다른 프로바이더** — 항상 노출됩니다.
2. **이 모듈을 임포트하는 모듈의 프로바이더** — 해당 프로바이더가 `exports`에 포함된 경우에만 노출됩니다.

`providers`에는 포함되어 있지만 `exports`에는 없는 프로바이더는 **모듈 비공개(module-private)**입니다. 같은 모듈의 서비스에서는 주입받을 수 있지만, 이 모듈을 임포트한 다른 모듈에서는 접근할 수 없습니다.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

이는 모든 모듈 시스템에서 제공하는 캡슐화 규칙과 동일합니다. 이 규칙을 적극 활용하세요. 모든 것을 export하는 모듈보다 공개 인터페이스만 export하는 모듈이 리팩토링하기 훨씬 쉽습니다.

## 조합 규칙 {#the-composition-rule}

`imports`는 단방향으로 전이됩니다. 즉, `A`가 `B`를 임포트하면 `A`는 `B`의 export를 사용할 수 있습니다. 하지만 여러 단계에 걸쳐 자동으로 전이되지는 **않습니다**. `A`가 `B`를 임포트하고 `B`가 `C`를 임포트하더라도, `B`가 `C`의 export를 다시 export(re-export)하지 않는 한 `A`는 `C`의 export에 자동으로 접근할 수 없습니다.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

의존성을 공개 계약의 일부로 *묶어서(bundle)* 제공하고 싶을 때만 다시 export하세요. 그 외의 경우에는 임포트하는 쪽에서 필요한 모듈을 직접 임포트해야 합니다.

## 전체 예제 {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

구조를 위에서 아래로 살펴보면 다음과 같습니다:

- `UsersRepository`는 모듈 비공개입니다. (`ConfigModule`을 임포트했으므로 접근 가능한) `ConfigService`를 주입받아 보관합니다.
- `UsersService`는 export됩니다. 같은 모듈의 `UsersRepository`와 임포트된 `LoggerService`에 의존합니다.
- `UsersModule`은 `UsersService`를 export하여, `UsersModule`을 임포트하는 다른 모듈에서 이를 주입받을 수 있도록 합니다.

## 루트 모듈 {#the-root-module}

하나의 특별한 모듈이 있는데, 바로 `Application.create`에 전달하는 모듈입니다. 이것이 **루트(root)** 모듈입니다. 루트 모듈의 전이적 `imports`가 전체 컨테이너를 구성합니다.

루트 모듈은 일반적으로 자체 프로바이더를 가지지 않고, 다른 모듈들을 조합하는 역할만 합니다:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

이는 강력한 관례입니다. 루트 모듈이 애플리케이션의 "매니페스트(manifest)" 역할을 하므로, `AppModule`을 열어보는 것만으로 애플리케이션이 무엇으로 구성되어 있는지 한눈에 파악할 수 있습니다.

## 정적 모듈 vs 동적 모듈 {#static-vs-dynamic-modules}

앞선 예제는 **정적 모듈(static module)**로, 클래스 정의 시점에 고정된 구조가 선언됩니다. 코드베이스에 있는 대부분의 모듈은 정적 모듈일 것입니다.

**동적 모듈(dynamic module)**은 `DynamicModule`을 반환하는 정적 `forRoot()` / `forFeature()` 메서드로 생성됩니다. 동적 모듈은 설정을 인자로 받습니다:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

자세한 내용은 [동적 모듈](./dynamic-modules.md)을 참고하세요.

## 모듈 식별 {#module-identity}

모듈은 이름이 아니라 **클래스 참조**로 식별됩니다. 같은 모듈 클래스를 두 번 임포트하면 프레임워크가 중복을 제거하므로 아무런 동작도 일어나지 않습니다(no-op). 반면, 동일한 프로바이더 클래스를 export하는 서로 *다른* 두 클래스를 임포트하면 충돌이 발생하며, 등록 시점에 컨테이너가 명확한 오류를 발생시킵니다.

즉, 같은 애플리케이션 안에 두 개의 `UsersModule`을 둘 수는 없습니다. 모두 "사용자"를 관리하지만 서로 무관한 두 서비스를 조합하려면 모듈에 서로 다른 이름을 부여하세요.

## 올바른 설계 방법 {#designing-well}

코드베이스가 커질수록 효과가 커지는 몇 가지 경험 법칙입니다:

### 바운디드 컨텍스트당 하나의 모듈 {#one-module-per-bounded-context}

서비스를 기술적 계층이 아니라 도메인 개념에 따라 그룹화하세요. 예를 들어 `UsersModule`에는 `UsersService`, `UsersRepository`, `UsersValidator`가 포함됩니다. 사용자 모듈이 환영 이메일을 발송하더라도 `EmailService`는 `UsersModule`에 포함하지 **않습니다**. 이메일 기능은 `NotificationsModule`에 두고 `UsersModule`이 이를 임포트하도록 구성합니다.

프로바이더가 5~10개를 넘어가는 모듈은 대개 하나의 모듈로 위장한 두 개의 모듈입니다. 분리하세요.

### `exports`를 최소한으로 유지 {#keep-exports-minimal}

모듈 외부에 노출할 필요가 없는 프로바이더는 export하지 마세요. export 범위가 작을수록 리팩토링이 쉬워집니다.

### 순환 임포트 방지 {#avoid-circular-imports}

`A`가 `B`를 임포트하고 `B`가 `A`를 임포트한다면, 두 모듈 모두 구조를 재구성해야 합니다. 프레임워크는 부팅 시점에 이를 감지하고 명확한 순환 경로와 함께 오류를 발생시킵니다. 일반적인 해결 방법은 다음과 같습니다:

- `A`와 `B`가 모두 의존하는 제3의 모듈을 추출합니다.
- 별도의 모듈에 공유 인터페이스를 두고 두 모듈이 이를 구현하도록 합니다.

[순환 의존성](../di/circular-dependencies.md)을 참고하세요.

### `forRoot`로 관련 인프라 모듈 묶기 {#bundle-related-infra-modules-with-forroot}

호출하는 쪽마다 `JwtSigner`와 `JwtVerifier`를 직접 연결하도록 요구하는 것보다 `AuthModule.forRoot({ jwt: { … } })`를 제공하는 편이 훨씬 낫습니다. 저수준 프로바이더들을 조합하는 고수준 진입점을 제공하세요.
