---
sidebar_position: 2
id: "ko/titan/modules-system/dynamic-modules"
slug: "/ko/docs/titan/modules-system/dynamic-modules"
title: "동적 모듈"
description: "설정을 전달받는 모듈 — forRoot, forFeature, 비동기 팩토리."
locale: "ko"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# 동적 모듈 {#dynamic-modules}

동적 모듈은 함수에 의해 생성되는 모듈입니다. 모듈의 프로바이더가 호출자가 제공하는 설정에 의존할 때 사용합니다.

## 구조 {#the-shape}

동적 모듈은 `DynamicModule` 디스크립터를 반환합니다:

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

`DynamicModule`은 런타임 값이며, 클래스에 붙은 정적 `@Module({})` 데코레이터는 해당 클래스가 모듈로 인식되도록 하기 위해서만 존재합니다.

## `forRoot`와 `forFeature` 비교 {#forroot-vs-forfeature}

널리 따르는 관례는 다음과 같습니다:

- **`forRoot(options)`** — 애플리케이션당 루트 모듈에서 한 번 호출됩니다.
  모듈을 전역적으로 설정합니다.
- **`forFeature(options)`** — 여러 번 호출됩니다. 임포트하는 모듈의 범위에
  맞춘 기능별 슬라이스를 반환합니다.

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

모든 동적 모듈에 두 메서드가 모두 필요한 것은 아닙니다. 대부분의 경우에는
`forRoot`만으로도 충분합니다.

## 비동기 동적 모듈 — `forRootAsync` {#async-dynamic-modules--forrootasync}

설정 자체가 비동기 소스(원격 설정 서비스, 시크릿 매니저, 환경별 파일 등)에서
오는 경우에 사용합니다:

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

호출자 측:

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory`는 부트스트랩 중에 해석된 `inject` 의존성과 함께 한 번 호출됩니다.
반환하는 값이 무엇이든 `CACHE_OPTIONS`에 바인딩되는 값이 됩니다.

## 전역 모듈 {#global-modules}

`DynamicModule`에 `global: true`를 설정하면 별도의 `imports` 없이도
애플리케이션의 모든 모듈에서 해당 모듈의 export를 사용할 수 있습니다:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

전역 모듈은 프레임워크 인프라(`ConfigModule`, `LoggerModule`)에 해당하므로
꼭 필요한 경우에만 사용하세요. 도메인 모듈은 명시적인 임포트가 필요하도록
설계해야 합니다.

## `forRoot` 호출 간 옵션 구성 {#composing-options-across-forroot-calls}

일부 모듈은 `forRoot`에서 이름 있는 리소스를 한꺼번에 선언하고
`forFeature`에서 기능별 슬라이스를 바인딩합니다. `DatabaseModule`의 경우,
`forRoot({ connections })`에서 여러 개의 이름 있는 연결을 선언하고(지원되는
방언은 `'postgres'`, `'mysql'`, `'sqlite'`입니다), `forFeature([...])`는
해당 연결에 대해 `@Repository` 클래스를 등록합니다:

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

구현 방식은 보통 다음과 같습니다:

- `forRoot`는 연결 레지스트리에 *기본* 연결(및 이름 있는 연결들)을
  등록합니다.
- `forFeature`는 레지스트리에 *추가* 연결을 등록하고, 이를 사용하는
  기능 범위(feature-scoped) 서비스를 노출합니다.

## 동적 모듈 작성하기 {#authoring-a-dynamic-module}

표준 템플릿은 다음과 같습니다:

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

이 템플릿은 확장성이 뛰어납니다. `@omnitron-dev/titan-*`의 모든 에코시스템 모듈이
동일한 뼈대로 구축되어 있습니다.

> **타입 안전한 프로바이더 및 모듈 헬퍼:** `@omnitron-dev/titan/nexus`는
> 수동 보일러플레이트 없이도 강한 타입의 프로바이더 배열과 동적 모듈을 구축할 수 있도록
> `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider`, 그리고 `ModuleBuilder` / `moduleBuilder`도 export합니다.

## 안티패턴 {#anti-patterns}

- **모듈 레벨 상수에서 설정 읽기.** 모듈이 파일 로드 시점에 `process.env.X`를
  읽으면 동적 모듈이 제공하는 설정 가능성을 잃게 됩니다. 호출자가 재정의할 수 있도록
  `forRoot` 내부에서 설정을 읽거나 `ConfigService`를 통해 읽으세요.
- **`forRoot` 이후 옵션 변경하기.** 옵션은 `useValue` 프로바이더가 되며
  등록 시점에 고정됩니다. 설정을 변경하려면 [설정](../configuration/overview.md)
  모듈의 핫 리로드를 사용하세요.
- **`forRoot`와 `forFeature` 의미론 혼합하기.** 모듈에 기능 범위 설정이
  필요하지 않다면 굳이 `forFeature`를 만들지 마세요. 아무런 이점 없이
  API 표면만 넓어집니다.
