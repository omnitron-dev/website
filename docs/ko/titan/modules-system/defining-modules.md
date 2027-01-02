---
sidebar_position: 1
id: "ko/titan/modules-system/defining-modules"
slug: "/ko/docs/titan/modules-system/defining-modules"
title: "모듈 정의하기"
description: "Titan의 구성 단위 — 모듈의 개념, 구성 방식, 그리고 올바른 설계 방법을 알아봅니다."
locale: "ko"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# 모듈 정의하기 {#defining-modules}

모듈은 Titan의 구성 단위입니다. `@Module` 데코레이터가 붙은 클래스로, 다음 세 가지 집합을 선언합니다.

- **`providers`** — 이 모듈이 컨테이너에 *제공*하는 항목입니다.
- **`imports`** — 이 모듈이 다른 모듈에 *의존*하는 항목입니다.
- **`exports`** — 이 모듈이 가져가는(import) 측에 *공개*하는 항목입니다.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

대부분의 모듈은 이 세 가지가 전체 인터페이스입니다.

## 가시성 규칙 {#the-visibility-rule}

프로바이더는 다음 대상에게 공개됩니다.

1. **같은 모듈 내의 다른 프로바이더** — 항상 접근할 수 있습니다.
2. **이 모듈을 가져온(import) 모듈의 프로바이더** — 프로바이더가 `exports`에 나열된 경우에만 접근할 수 있습니다.

`providers`에는 있지만 `exports`에는 없는 프로바이더는 **모듈 비공개(module-private)**입니다. 같은 모듈의 서비스에는 주입할 수 있지만, 이 모듈을 가져온 다른 모듈에서는 볼 수 없습니다.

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

이는 어떤 모듈 시스템에서나 제공하는 것과 동일한 캡슐화 규칙입니다. 이를 적극 활용하세요. 모든 것을 내보내는(export) 모듈은 공개 인터페이스만 내보내는 모듈보다 리팩터링하기가 더 어렵습니다.

## 구성 규칙 {#the-composition-rule}

`imports`는 한 방향으로만 전달됩니다. `A`가 `B`를 가져오면 `A`는 `B`의 내보내기(exports)를 사용할 수 있습니다. 하지만 여러 단계를 건너 **자동으로 전이되지는 않습니다** — 즉 `A`가 `B`를 가져오고 `B`가 `C`를 가져오더라도, `B`가 이를 다시 내보내지(re-export) 않는 한 `A`는 `C`의 내보내기를 볼 수 없습니다.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

의존성을 공개 계약에 *묶어서* 제공하고 싶을 때 다시 내보내기를 사용하세요. 그렇지 않다면 사용하는 측에서 필요한 모듈을 직접 가져와야 합니다.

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
    this.logger.info({ id }, 'findById');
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

구조를 위에서 아래로 읽어보면 다음과 같습니다.

- `UsersRepository`는 모듈 비공개입니다. (`ConfigModule`을 가져왔기 때문에 접근 가능한) `ConfigService`를 주입받아 사용합니다.
- `UsersService`는 내보내기(export)됩니다. `UsersRepository`(같은 모듈)와 `LoggerService`(가져온 모듈)에 의존합니다.
- `UsersModule`은 `UsersService`를 내보내므로 `UsersModule`을 가져오는 다른 모듈에서 이를 주입받을 수 있습니다.

## 루트 모듈 {#the-root-module}

한 가지 특별한 모듈이 있습니다. 바로 `Application.create`에 전달하는 모듈로, 이를 **루트(root)**라고 합니다. 루트 모듈의 전이적 `imports`가 전체 컨테이너를 형성합니다.

루트 모듈은 일반적으로 자체 프로바이더를 두지 않고 다른 모듈들을 조합하는 역할만 합니다.

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

이는 강력한 관례입니다. 루트 모듈이 애플리케이션의 "매니페스트" 역할을 한다는 뜻으로, `AppModule`을 열어보면 앱이 무엇으로 구성되어 있는지 한눈에 파악할 수 있습니다.

## 정적 모듈과 동적 모듈 {#static-vs-dynamic-modules}

위 예제는 클래스 정의 시점에 구조가 고정적으로 선언되는 **정적 모듈(static module)**입니다. 코드베이스에 있는 대부분의 모듈은 정적 모듈 형태가 됩니다.

**동적 모듈(dynamic module)**은 `DynamicModule`을 반환하는 정적 `forRoot()` / `forFeature()` 메서드로 생성됩니다. 동적 모듈은 설정을 인자로 받습니다.

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

자세한 내용은 [동적 모듈](./dynamic-modules.md)을 참고하세요.

## 모듈 식별 {#module-identity}

모듈은 이름이 아니라 **클래스 참조**로 식별됩니다. 동일한 모듈 클래스를 두 번 가져오더라도 중복이 제거되므로 아무런 문제 없이 한 번만 처리됩니다. 반면, 서로 *다른* 두 클래스가 동일한 프로바이더 클래스를 내보내는 경우를 함께 가져오면 충돌이 발생하며, 컨테이너가 등록 시점에 명확한 오류를 발생시킵니다.

즉, 같은 애플리케이션에 두 개의 `UsersModule`을 둘 수 없습니다. "사용자"를 관리하는 서로 무관한 두 서비스를 조합하려면 각 모듈에 서로 다른 이름을 지정하세요.

## 올바른 설계 방법 {#designing-well}

코드베이스가 커질수록 큰 도움이 되는 몇 가지 경험적 원칙입니다.

### 바운디드 컨텍스트당 하나의 모듈 {#one-module-per-bounded-context}

서비스는 기술적 계층이 아니라 해당 서비스가 담당하는 도메인 개념을 기준으로 묶어야 합니다. `UsersModule`에는 `UsersService`, `UsersRepository`, `UsersValidator`가 포함됩니다. 설령 사용자 모듈에서 가입 환영 이메일을 보낸다 하더라도 `EmailService`는 여기에 포함하지 **않습니다** — 이는 `NotificationsModule`에 두고 `UsersModule`이 이를 가져와 사용해야 합니다.

프로바이더가 5~10개를 넘어가는 모듈은 대개 두 개의 모듈이 하나로 합쳐져 있는 경우입니다. 모듈을 분리하세요.

### `exports`를 최소한으로 유지하기 {#keep-exports-minimal}

모듈 외부에 공개할 필요가 없는 프로바이더는 내보내지 마세요. 공개 범위가 작을수록 리팩터링하기 쉬워집니다.

### 순환 참조(circular imports) 피하기 {#avoid-circular-imports}

`A`가 `B`를 가져오고 `B`가 `A`를 가져오는 경우, 두 모듈 모두 구조를 재설계해야 합니다. 프레임워크는 부팅 시 이를 감지하고 명확한 순환 경로와 함께 오류를 발생시킵니다. 일반적인 해결 방법은 다음과 같습니다.

- `A`와 `B`가 모두 의존하는 제3의 모듈을 추출합니다.
- 별도의 모듈에 공유 인터페이스를 두고 두 모듈이 이를 구현하도록 합니다.

[순환 의존성](../di/circular-dependencies.md)을 참고하세요.

### 관련 인프라 모듈을 `forRoot`로 묶기 {#bundle-related-infra-modules-with-forroot}

모든 호출자에게 `JwtSigner`와 `JwtVerifier`를 직접 연결하도록 요구하는 것보다 `AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` 형태가 훨씬 낫습니다. 저수준 프로바이더들을 조합하는 고수준 진입점을 제공하세요.
