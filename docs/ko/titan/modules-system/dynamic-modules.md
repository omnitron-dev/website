---
sidebar_position: 2
id: "ko/titan/modules-system/dynamic-modules"
slug: "/ko/docs/titan/modules-system/dynamic-modules"
title: "동적 모듈"
description: "설정을 전달받는 모듈 — forRoot, forFeature, 비동기 팩토리."
locale: "ko"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# 동적 모듈 {#dynamic-modules}

동적 모듈은 함수에 의해 생성되는 모듈입니다. 모듈의 프로바이더가 호출자가 제공하는 설정에 의존할 때 사용합니다.

## 구조 {#the-shape}

동적 모듈은 `DynamicModule` 디스크립터를 반환합니다.

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

`DynamicModule`은 런타임 값입니다. 클래스에 붙은 정적 `@Module({})` 데코레이터는 해당 클래스가 모듈로 인식되도록 하기 위해서만 존재합니다.

## `forRoot`와 `forFeature` 비교 {#forroot-vs-forfeature}

널리 따르는 관례는 다음과 같습니다.

- **`forRoot(options)`** — 애플리케이션당 한 번, 루트 모듈에서 호출합니다. 모듈을 전역으로 설정합니다.
- **`forFeature(options)`** — 여러 번 호출합니다. 가져오는(import) 모듈의 범위로 한정된 기능별 슬라이스를 반환합니다.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

모든 동적 모듈에 두 메서드가 모두 필요한 것은 아닙니다. 대부분의 경우 `forRoot`만으로도 충분합니다.

## 비동기 동적 모듈 — `forRootAsync` {#async-dynamic-modules--forrootasync}

설정 자체가 원격 설정 서비스, 시크릿 매니저, 환경별 파일 등 비동기 소스에서 오는 경우에 사용합니다.

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

호출 측 코드는 다음과 같습니다.

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory`는 부트스트랩 과정에서 해석된 `inject` 의존성과 함께 한 번 호출됩니다. 이 함수가 반환하는 값이 `CACHE_OPTIONS`에 바인딩되는 값이 됩니다.

## 전역 모듈 {#global-modules}

`DynamicModule`에 `global: true`를 설정하면 별도의 `imports` 없이도 해당 모듈의 export가 애플리케이션의 모든 모듈에서 보이게 됩니다.

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

전역 모듈은 신중하게 사용해야 합니다. 전역 모듈은 `ConfigModule`, `LoggerModule` 같은 프레임워크 인프라에 적합하며, 도메인 모듈은 명시적인 import를 요구해야 합니다.

## `forRoot` 호출 간 옵션 구성하기 {#composing-options-across-forroot-calls}

일부 모듈은 `forRoot`에서 이름 있는 리소스를 한꺼번에 선언하고, `forFeature`에서 기능 슬라이스를 바인딩합니다. `DatabaseModule`의 경우 `forRoot({ connections })`에서 여러 개의 이름 있는 연결을 선언하고(지원되는 방언은 `'postgres'`, `'mysql'`, `'sqlite'`입니다), `forFeature([...])`에서 해당 연결에 `@Repository` 클래스를 등록합니다.

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

구현은 보통 다음과 같이 동작합니다.

- `forRoot`는 연결 레지스트리에 *기본* 연결(및 이름 있는 모든 연결)을 등록합니다.
- `forFeature`는 레지스트리에 *추가* 연결을 등록하고, 이를 사용하는 기능 범위(feature-scoped) 서비스를 노출합니다.

## 동적 모듈 작성하기 {#authoring-a-dynamic-module}

표준 템플릿은 다음과 같습니다.

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

이 템플릿은 확장성이 뛰어납니다. `@omnitron-dev/titan-*`의 모든 생태계 모듈은 이와 동일한 골격을 바탕으로 구축되어 있습니다.

> **타입 안전한 프로바이더 및 모듈 헬퍼:** `@omnitron-dev/titan/nexus`는 수동 보일러플레이트 없이 강타입 프로바이더 배열과 동적 모듈을 구축할 수 있도록 `defineFactory`, `defineClass`, `defineValue`, `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`, `createAliasProvider` 및 `ModuleBuilder` / `moduleBuilder`도 함께 내보냅니다.

## 안티패턴 {#anti-patterns}

- **모듈 수준 상수에 설정을 두는 경우.** 파일 로드 시점에 모듈이 `process.env.X`를 읽으면 동적 모듈이 제공하는 설정 가능성을 잃게 됩니다. 설정은 호출자가 재정의할 수 있도록 `forRoot` 내부에서 읽거나 `ConfigService`를 통해 읽어야 합니다.
- **`forRoot` 이후에 옵션을 변경하는 경우.** 옵션은 `useValue` 프로바이더가 되며 등록 시점에 동결됩니다. 설정을 변경하려면 [설정](../configuration/overview.md) 모듈의 핫 리로드를 사용해야 합니다.
- **`forRoot`와 `forFeature`의 의미를 혼용하는 경우.** 모듈에 기능 범위 설정이 필요하지 않다면 굳이 `forFeature`를 만들지 말아야 합니다. 아무런 이점 없이 API 표면만 늘어나게 됩니다.
