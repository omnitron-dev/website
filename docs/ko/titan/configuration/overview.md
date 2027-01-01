---
sidebar_position: 1
id: "ko/titan/configuration/overview"
slug: "/ko/docs/titan/configuration/overview"
title: "설정"
description: "Titan 앱을 위한 계층형, 스키마 검증 및 핫 리로드 지원 설정 시스템입니다."
locale: "ko"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c6d85656dab426b0"
---

# 설정 {#configuration}

`ConfigModule`은 모든 Titan 앱에서(`LoggerModule` 및 `NETRON_TOKEN` `Netron` 싱글턴과 함께) 자동으로 로드되는 핵심 서비스 중 하나입니다. 직접 구성을 제공해야 하는 경우 `disableCoreModules: true`로 비활성화할 수 있습니다.

이 문서는 시작 안내서입니다. 자세한 내용은 다음 문서를 참고하세요:

- [소스](./sources.md) — 파일, 환경 변수(`env`), 명령줄 인수(`argv`), 객체, 원격 소스.
- [검증](./validation.md) — 부팅 시 스키마 기반 설정 검증.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와 `onChange` 콜백.

## 핵심 개념 {#the-mental-model}

설정은 **계층형(layered)**으로 동작합니다. 여러 소스가 하나의 타입 지정 객체로 병합되며, 나중에 지정된 소스가 이전 소스를 덮어씁니다. 선택적으로 Zod 스키마를 기준으로 검증할 수 있습니다.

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

`ConfigModule.forRoot`는 `defaults`(인라인 기본값 축약 옵션), `cache: { enabled, ttl }`, `global`, `environment` 옵션도 받을 수 있습니다. 비동기 설정에는 `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`를 사용하고, 타입이 지정된 기능별 하위 트리에는 `ConfigModule.forFeature(name, schema)`를 사용하세요.

> **`v0.4.46`에서 `ConfigModule` 사용 시 세 가지 주의사항:**
> - **`sources`가 함께 전달되면 `defaults`는 무시됩니다.** `sources`를 전달하는 경우, 대신 `sources`의 첫 번째 항목으로 `{ type: 'object', data: defaults }`를 배치하세요.
> - `ConfigModule.forRootAsync({ imports })`는 반환되는 `DynamicModule`에 `imports`를 연결하지 **않습니다**. `inject`에 필요한 모듈은 루트 모듈이나 기능 모듈에서 직접 임포트하세요.
> - `ConfigModule.forFeature(name, schema)`는 검증된 비동기 팩토리 프로바이더를 (`@omnitron-dev/titan/nexus`의) `createToken(\`Config:${name}\`)` 아래에 등록하므로, 타입이 지정된 슬라이스를 받으려면 해당 토큰을 주입하세요.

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

`get<T>(path, default?)`는 호출자가 전달한 제네릭 `<T>`를 사용하여 점으로 구분된 경로(`path`)의 값을 반환합니다(모듈 수준의 Zod 스키마로부터 타입이 자동으로 추론되지는 **않습니다**). Zod 검증, 추론된 반환 타입, 그리고 Zod `.default()` / `.prefault()` 값 적용을 원한다면 `getTyped<T>(schema, path?)`(또는 `ConfigModule.forFeature(name, schema)`)를 사용하세요.

### 데코레이터를 통한 읽기 {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@omnitron-dev/titan/module/config`의 `@InjectConfig()`는 `@Inject(CONFIG_SERVICE_TOKEN)`의 매개변수 데코레이터 축약형으로, 원시 설정 객체가 아니라 **`ConfigService` 인스턴스**를 주입합니다. (참고: `@omnitron-dev/titan/decorators`는 Nexus 내부 설정 스토어를 기반으로 하는 별도의 `@InjectConfig(path)` 데코레이터를 내보냅니다.)

:::warning{title="`v0.4.46`의 메타데이터 전용 설정 데코레이터"}
`@omnitron-dev/titan/module/config`에서 제공하는 `@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`, `@ConfigDefaults`, `@ConfigProvider`(메서드 데코레이터)는 `v0.4.46`에서 메타데이터 전용 스텁이며 `ConfigModule`, `ConfigService` 또는 Nexus DI에 연결되어 있지 **않습니다**(`@Config`는 아무것도 설정하지 않는 `this.__configService`를 읽으므로 항상 `undefined`로 평가됩니다). 항상 `@Inject(CONFIG_SERVICE_TOKEN)`(또는 `@InjectConfig()`)을 통해 `ConfigService`를 주입하고, 변경 사항은 `config.onChange(...)`로 구독하세요.
:::

## 부팅 시 검증하는 이유 {#why-validate-at-boot}

설정에 타입이 지정된 스키마를 사용하면 다음과 같은 이점이 있습니다:

- **잘못된 설정이 시작 시점에 즉시 실패**하므로, 잘못된 값이 필요한 첫 번째 호출 시점까지 오류가 숨어 있지 않습니다.
- **타입이 지정된 하위 트리 읽기** — `config.getTyped(CacheConfigSchema, 'cache')`와 `ConfigModule.forFeature('cache', CacheConfigSchema)`는 기본값이 적용된 추론된 Zod 타입을 반환합니다.
- **스키마 자체가 문서 역할** — 코드를 읽는 사람이 Zod 스키마를 확인하는 것만으로 앱이 허용하는 설정을 파악할 수 있습니다.

## 상황별 선택 기준 {#when-to-use-what}

| 접근 방식 | 적합한 상황 |
| -------- | ---- |
| `ConfigService.get(path, default?)` | 개별 키 또는 동적 키 경로 읽기 |
| `ConfigService.getTyped(schema, path?)` | Zod 기본값이 적용된 검증 및 타입 지정 하위 트리 읽기 |
| `ConfigModule.forFeature(name, schema)` | 모듈에 검증된 기능 설정 슬라이스 제공 |
| 컴파일 타임 상수 | 환경별로 달라지지 않는 컴파일 타임 값 |

환경별로 달라지는 값에는 **항상** 설정을 사용하세요. 코드에 `localhost:5432`를 하드코딩하면 단일 배포 환경에 종속됩니다.

## 다음 문서 {#read-on}

- [소스](./sources.md) — 모든 소스 유형과 각 소스가 허용하는 옵션.
- [검증](./validation.md) — 스키마 패턴과 오류 처리.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와 `ConfigService.onChange()` 콜백.
