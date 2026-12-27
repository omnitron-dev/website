---
sidebar_position: 1
id: "ko/titan/configuration/overview"
slug: "/ko/docs/titan/configuration/overview"
title: "구성(Configuration)"
description: "Titan 앱을 위한 계층형, 스키마 검증 및 핫 리로드 가능한 구성 시스템입니다."
locale: "ko"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# 구성 {#configuration}

`ConfigModule`은 모든 Titan 앱에서 자동으로 로드되는 두 가지 핵심 모듈 중
하나입니다(다른 하나는 `LoggerModule`입니다). 직접 구현한 모듈을 제공해야
한다면 `disableCoreModules: true`로 비활성화할 수 있습니다.

이 문서는 시작 지점입니다. 자세한 내용은 다음 문서를 참고하세요:

- [소스](./sources.md) — 파일, 환경 변수(env), 명령줄 인수(argv), 객체, 원격 소스.
- [유효성 검사](./validation.md) — 부팅 시 스키마 기반 구성 검증.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와 `onChange` 콜백.

## 멘탈 모델 {#the-mental-model}

구성은 **계층형(layered)** 구조입니다. 여러 소스가 하나의 타입이 지정된
객체로 병합되며, 나중 소스가 이전 소스를 덮어씁니다. 선택적으로 Zod 스키마를
기준으로 유효성을 검사할 수 있습니다.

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

## 구성 읽기 {#reading-config}

### `ConfigService`로 읽기 {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // …
  }
}
```

`get<T>(path, default?)`는 점(`.`)으로 구분된 경로에 있는 타입이 지정된 값을
반환합니다. 키가 없으면 기본값을 반환합니다.

### 데코레이터로 읽기 {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)`는 특정 값을 주입합니다. `@InjectConfig()`는
전체 구성 객체를 주입합니다.

추가 구성 데코레이터:

| 데코레이터 | 효과 |
| --- | --- |
| `@ConfigSchema(schema)` | 이 클래스의 구성 하위 트리에 대한 클래스 수준 Zod 스키마 |
| `@Configuration(prefix?)` | 클래스를 구성 접두사에 바인딩(필드 자동 채우기) |
| `@ConfigWatch(path)` | 감시 중인 경로가 변경될 때 메서드 실행 |
| `@ConfigDefaults({...})` | 클래스 수준에서 기본값 제공 |
| `@ConfigProvider(name)` | 클래스를 사용자 지정 구성 프로바이더로 표시 |

## 부팅 시 유효성 검사를 하는 이유 {#why-validate-at-boot}

구성에 타입이 지정된 스키마를 사용하면 다음과 같은 이점이 있습니다:

- **잘못된 구성은 시작 시점에 실패합니다.** 잘못된 값이 필요한 첫 번째
  호출 시점이 아니라 애플리케이션 시작 시점에 즉시 감지됩니다.
- **코드에서의 타입 안전성** — `config.get('database.url')`이 `string | undefined`가
  아니라 스키마에 정의된 정확한 타입을 반환합니다.
- **스키마 자체가 문서가 됩니다** — 읽는 사람이 Zod 스키마만 보고도 앱이
  어떤 구성을 받는지 파악할 수 있습니다.

## 상황에 맞는 사용 방법 {#when-to-use-what}

| 접근 방식 | 사용하는 경우 |
| --- | --- |
| `ConfigService.get(path)` | 서로 관련 없는 여러 키를 읽거나 동적 키 경로가 필요한 경우 |
| `@Config(path, default?)` | 클래스가 한두 개의 특정 값만 필요한 경우 |
| `@Configuration(prefix)` | 클래스가 구성 하위 트리의 *타입이 지정된 뷰* 역할을 하는 경우 |
| 컴파일 타임 상수 | 환경별로 바뀌지 않는 컴파일 타임 값인 경우 |

환경에 따라 달라지는 값에는 **항상** 구성을 사용하세요. 코드에 `localhost:5432`를
하드코딩하면 특정 배포 환경에 종속됩니다.

## 더 읽어보기 {#read-on}

- [소스](./sources.md) — 모든 소스 유형과 각 소스가 허용하는 값.
- [유효성 검사](./validation.md) — 스키마 패턴과 오류 처리.
- [핫 리로드](./hot-reload.md) — `ConfigWatcherService`와 `ConfigService.onChange()` 콜백.
