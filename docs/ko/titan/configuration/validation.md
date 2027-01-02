---
sidebar_position: 3
id: "ko/titan/configuration/validation"
slug: "/ko/docs/titan/configuration/validation"
title: "설정 검증"
description: "스키마로 검증된 설정 — 새벽 3시가 아닌 부팅 시점에 오류를 감지합니다."
locale: "ko"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# 설정 검증 {#configuration-validation}

설정에 타입이 지정된 스키마를 적용하는 것은 가장 적은 비용으로 안정성을 높일 수 있는 방법입니다. 잘못된 설정이 몇 시간 뒤 런타임 장애로 이어지는 대신 시작 시점에 즉시 실패로 드러납니다.

## 스키마 정의 {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title="중첩 객체에 .default({})를 사용하면 내부 기본값이 사라집니다"}

Zod 4에서 `.default(v)`는 **출력** 기본값입니다. 키가 존재하지 않으면 파싱을 거치지 않고 `v`를 그대로 반환합니다. 따라서 `z.object({ tier: …default('memory') }).default({})`는 `{}`를 반환하며, 내부 기본값은 전혀 적용되지 않고 스키마상으로는 불가능해 보이는 `undefined`가 `config.cache.tier`에 들어가게 됩니다. TypeScript는 이를 거부하므로(기본값이 출력 타입을 충족해야 함) 타입 단언으로 억지 우회하지 않는 것이 좋습니다.

`.prefault({})`는 **입력** 기본값입니다. 값이 파싱 과정을 거치므로 내부 기본값이 적용되어 `{ tier: 'memory', ttlMs: 60000 }`을 얻게 됩니다. `.default({ tier: 'memory', ttlMs: 60_000 })`처럼 객체 전체를 명시적으로 작성하는 방법도 동작하지만, 모든 기본값을 두 번씩 적어야 하는 비용이 따릅니다.
:::

이제 스키마를 연결합니다. **`validateOnStartup`은 필수입니다** — 기본값이 없으므로 스키마만 단독으로 지정하면 아무것도 파싱되지 않아 잘못된 설정이 조용히 로드됩니다.

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 부팅 시 동작 방식 {#what-happens-at-boot}

1. 소스들을 로드하고 병합하여 후보 설정 객체를 만듭니다.
2. `validateOnStartup: true`와 `schema`가 모두 설정되어 있으면 `ConfigService.onInit()`이 병합된 설정을 스키마에 대해 검증합니다(참고: `ConfigValidatorService`는 유효성을 확인하기 위해 `schema.parse(config)`를 실행하고 파싱된 복사본은 버립니다 — 즉, `this.config`를 동결하지 **않으며**, Zod의 `.default()` / `.prefault({})` 값을 원시 `ConfigService` 저장소에 다시 기록하지도 **않습니다**).
3. 성공 시: 로드된 설정이 `ConfigService`를 통해 노출됩니다(스키마 기본값이 적용된 Zod 파싱 객체를 얻으려면 `config.getTyped(AppConfigSchema)` 또는 `ConfigModule.forFeature(name, schema)`를 사용하십시오).
4. 실패 시: `ConfigService.onInit()`은 `Errors.badRequest('Configuration validation failed', { errors })`를 던지며, 이는 `BAD_REQUEST` 코드를 가진 `TitanError`로 나타납니다. `ConfigValidationError` 클래스는 별도로 존재하지 않습니다.

유효하지 않은 모든 필드는 Zod 이슈당 하나의 항목으로 `details.errors`에 담깁니다.

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path`는 Zod 이슈 경로를 `.`으로 이어 붙인 문자열이므로 중첩 필드는 `database.url`처럼 표시됩니다. 이를 활용해 CI에서 빠르게 실패하도록 구성하십시오. 로컬에서 검증을 통과하지 못한 설정은 프로덕션에서도 통과하지 못하기 때문입니다.

이 검증은 위와 같이 `validateOnStartup`과 `schema`가 모두 설정된 경우에만 실행됩니다.

## 기본값 {#defaults}

스키마 수준의 기본값(`z.number().default(60_000)`)은 `config.getTyped(schema, path?)` 또는 `ConfigModule.forFeature(name, schema)`를 통해 읽을 때 적용됩니다(시작 시점 검증만으로는 Zod 기본값이 원시 `config.get(...)` 조회 결과에 반영되지 않습니다 — `config.get(path, fallback)`에 폴백 인자를 전달하거나, `sources`를 생략한 경우 `ConfigModule.forRoot({ defaults })`를 사용하거나, 명시적인 `sources`를 지정할 때 첫 번째 항목으로 `{ type: 'object', data: { ... } }`를 넣으십시오). 이 위치가 "개발 환경에 적합한 합리적인 기본값"을 두기에 알맞은 곳입니다.

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

프로덕션 기본값은 여기에 두지 마십시오 — 명시적으로 드러날 수 있도록 `production.yaml`에서 가져와야 합니다.

## 타입 변환 {#coercion}

`@omnitron-dev/titan/validation`은 별도의 커스텀 강제 변환 래퍼 없이 표준 Zod(`export { z } from 'zod'`)를 그대로 다시 내보냅니다. 대신 `ConfigLoaderService.parseEnvValue()`가 환경 변수 문자열을 불리언(`true` / `false`), 정수/부동소수점 숫자, `null`, JSON 배열/객체로 사전 파싱하므로, `z.number()`나 `z.boolean()` 필드는 `env` 소스로부터 이미 파싱된 원시 값을 전달받습니다. 날짜는 `parseEnvValue()`에 의해 자동 파싱되지 **않으므로**, 스키마에서 `z.coerce.date()`를 사용하지 않는 한 문자열 그대로 유지됩니다.

## 섹션별 검증 {#per-section-validation}

전체 스키마를 로드하지 않고도 설정의 일부만 검증할 수 있습니다.

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)`는 `path` 위치의 값(또는 `path`가 생략된 경우 전체 설정)을 파싱하며, 일치하지 않으면 예외를 던집니다.

전역 설정의 하위 트리를 옵션으로 사용하는 동적 모듈에서 유용합니다.

## 안전성을 위한 브랜디드 타입 {#branded-types-for-safety}

실수로 서로 변환되어서는 안 되는 값(예: URL과 일반 문자열)에는 Zod의 `.brand`를 사용하십시오.

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

이제 `DatabaseUrl`과 `string`은 서로 다른 타입이 되므로, `DatabaseUrl`이 필요한 자리에 일반 문자열을 전달할 수 없습니다. "올바른 설정 키를 읽는 것을 깜빡한" 버그를 타입 수준에서 잡아낼 수 있습니다.

## 안티패턴 {#anti-patterns}

- **어디에나 `z.unknown()`을 사용하는 경우.** 스키마를 쓰는 목적에 어긋납니다. 구체적인 타입을 사용하고, 값이 여러 형태 중 하나일 수 있다면 유니온을 사용하십시오.
- **스키마 대신 코드에서 검증하는 경우.** `onInit`에서의 런타임 검사는 상태에 기반한 불변 조건(데이터베이스 스키마가 코드와 일치하는지 등)에는 적합하지만, 설정 형태를 검사하는 용도로는 적합하지 않습니다 — 그 역할은 스키마가 담당합니다.
- **프로덕션 값에 대한 선택적(optional) 설정 vs 기본값.** 기본값은 개발 편의를 위해서만 사용하십시오. 프로덕션 값은 누락 시 부팅이 실패하도록 필수로 지정해야 합니다.
