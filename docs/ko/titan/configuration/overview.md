---
sidebar_position: 1
id: "ko/titan/configuration/overview"
slug: "/ko/docs/titan/configuration/overview"
title: "설정"
description: "Titan 앱을 위한 계층화되고 검증 가능하며 핫 리로드가 지원되는 설정입니다."
locale: "ko"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# 설정 {#configuration}

`ConfigModule`은 모든 Titan 앱과 함께 자동으로 로드되는 두 가지 코어 모듈 중
하나입니다(다른 하나는 `LoggerModule`입니다). 직접 구현하여 제공해야 하는
경우 `disableCoreModules: true`로 비활성화하세요.

이 문서는 설정의 시작점입니다. 자세한 내용은 다음 문서를 참고하세요:

- [소스](./sources.md) — 파일, 환경 변수(env), 인자(argv), 객체, 원격 소스.
- [검증](./validation.md) — 부팅 시 스키마로 검증되는 설정.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와 `onChange` 콜백.

## 핵심 개념 {#the-mental-model}

설정은 **계층화(layered)**되어 있습니다. 여러 소스가 하나의 타입이 지정된
객체로 병합되며, 나중 소스가 이전 소스를 덮어씁니다. 선택적으로 Zod 스키마를
통해 검증할 수 있습니다.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot`는 `defaults`(인라인 기본값 축약형),
`cache: { enabled, ttl }`, `global`, `environment`도 지원합니다. 비동기 설정에는
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`를
사용하고, 타입이 지정된 기능별 하위 트리에는
`ConfigModule.forFeature(name, schema)`를 사용하세요.

## 설정 읽기 {#reading-config}

### `ConfigService`를 통한 읽기 {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)`는 호출자가 전달한 제네릭 `<T>`를 사용하여 점으로
구분된 경로의 값을 반환합니다(모듈 수준의 Zod 스키마에서 자동으로 타입이
추론되지 **않습니다**). Zod 검증, 추론된 반환 타입, 그리고 Zod의
`.default()` / `.prefault()` 값을 적용하려면
`getTyped<T>(schema, path?)`(또는 `ConfigModule.forFeature(name, schema)`)를
사용하세요.

### 데코레이터를 통한 읽기 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config`에서 제공하는 `@InjectConfig()`는
`@Inject(CONFIG_SERVICE_TOKEN)`의 매개변수 데코레이터 축약형으로, 원시 설정
객체가 아니라 **`ConfigService` 인스턴스**를 주입합니다. (참고:
`@omnitron-dev/titan/decorators`는 Nexus의 내부 설정 저장소를 기반으로 하는
별도의 `@InjectConfig(path)` 데코레이터를 내보냅니다.)

:::warning{title="`v0.4.43`의 메타데이터 전용 설정 데코레이터"}
`@omnitron-dev/titan/module/config`의 `@Config`, `@ConfigSchema`,
`@Configuration`, `@ConfigWatch`, `@ConfigDefaults`, 그리고 (메서드
데코레이터인) `@ConfigProvider`는 `v0.4.43`에서 메타데이터 전용 스텁이며
`ConfigModule`, `ConfigService` 또는 Nexus DI에 연결되어 있지 **않습니다**
(`@Config`는 아무것도 설정하지 않는 `this.__configService`를 읽으므로 항상
`undefined`로 평가됩니다). 항상 `@Inject(CONFIG_SERVICE_TOKEN)`(또는
`@InjectConfig()`)를 통해 `ConfigService`를 주입하고 `config.onChange(...)`로
변경 사항을 구독하세요.
:::

## 부팅 시 검증이 필요한 이유 {#why-validate-at-boot}

설정에 타입이 지정된 스키마를 사용하면 다음과 같은 이점이 있습니다:

- **잘못된 설정이 시작 시점에 실패합니다** — 잘못된 값이 필요한 첫 번째
  호출 시점이 아니라 앱 시작 시점에 오류를 발견할 수 있습니다.
- **타입이 지정된 하위 트리 읽기** —
  `config.getTyped(CacheConfigSchema, 'cache')`와
  `ConfigModule.forFeature('cache', CacheConfigSchema)`는 기본값이 적용된
  추론된 Zod 타입을 반환합니다.
- **스키마 자체가 문서 역할을 합니다** — 코드를 읽는 사람이 Zod 스키마만
  보아도 앱이 어떤 설정을 허용하는지 알 수 있습니다.

## 상황별 사용 가이드 {#when-to-use-what}

| 방식 | 사용 시점 |
| ---- | --------- |
| `ConfigService.get(path, default?)` | 개별 키 또는 동적 키 경로를 읽을 때 |
| `ConfigService.getTyped(schema, path?)` | Zod 기본값이 적용된 검증된 타입 하위 트리를 읽을 때 |
| `ConfigModule.forFeature(name, schema)` | 모듈에 검증된 기능별 설정 슬라이스를 제공할 때 |
| 컴파일 타임 상수 | 환경에 따라 변하지 않는 컴파일 타임 값일 때 |

환경에 따라 달라지는 값에는 **항상** 설정을 사용하세요 — 코드에
`localhost:5432`를 하드코딩하면 특정 배포 환경에 종속됩니다.

## 다음 문서 {#read-on}

- [소스](./sources.md) — 모든 소스 유형과 각 소스가 허용하는 옵션.
- [검증](./validation.md) — 스키마 패턴과 오류 처리.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와
  `ConfigService.onChange()` 콜백.
