---
sidebar_position: 3
id: "ko/titan/configuration/validation"
slug: "/ko/docs/titan/configuration/validation"
title: "설정 검증"
description: "스키마 기반 설정 검증 — 새벽 3시가 아니라 부팅 시점에 실패하도록 만듭니다."
locale: "ko"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# 설정 검증 {#configuration-validation}

설정에 타입이 지정된 스키마를 적용하는 것은 가장 적은 비용으로 안정성을 확보할 수 있는 방법입니다. 잘못된 설정이 몇 시간 뒤에 런타임 크래시로 이어지는 대신, 시작 시점의 실패로 즉시 드러나게 됩니다.

## 스키마 정의하기 {#defining-a-schema}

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

:::warning{title="중첩 객체에 .default({})를 사용하면 내부 기본값이 무시됩니다"}

zod 4에서 `.default(v)`는 **출력(output)** 기본값입니다. 즉, 해당 키가 없을 때 파싱을 거치지 않고 `v`를 그대로 반환합니다. 따라서 `z.object({ tier: …default('memory') }).default({})`는 `{}`를 반환하며, 내부 기본값은 전혀 적용되지 않고 스키마상으로는 불가능해 보이지만 실제로는 `config.cache.tier`가 `undefined`가 됩니다. TypeScript는 이를 허용하지 않으며(기본값은 출력 타입을 만족해야 함), 타입 캐스팅으로 우회하지 않는 것이 좋습니다.

반면 `.prefault({})`는 **입력(input)** 기본값입니다. 이 경우 값이 파싱되므로 내부 기본값이 적용되어 `{ tier: 'memory', ttlMs: 60000 }`을 얻게 됩니다. `.default({ tier: 'memory', ttlMs: 60_000 })`처럼 객체 전체를 명시적으로 작성하는 것도 동작하지만, 모든 기본값을 두 번씩 적어야 하는 부담이 있습니다.
:::

이제 스키마를 연결합니다. **`validateOnStartup`은 필수입니다** — 기본값이 없기 때문에 스키마만 정의해서는 아무것도 파싱되지 않으며, 잘못된 설정이 조용히 로드됩니다.

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 부팅 시 동작 방식 {#what-happens-at-boot}

1. 설정 소스를 로드하여 후보 설정 객체로 병합합니다.
2. 후보 객체를 스키마에 따라 파싱합니다.
3. 성공 시: 타입이 지정된 결과는 동결(freeze)되어 `ConfigService`를 통해 노출됩니다.
4. 실패 시: `ConfigService.initialize()`가 `Errors.badRequest('Configuration validation failed', { errors })`를 던지며, 이는 코드가 `BAD_REQUEST`인 `TitanError`로 표면화됩니다. 별도의 `ConfigValidationError` 클래스는 없습니다.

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

`path`는 Zod 이슈 경로를 `.`으로 결합한 문자열이므로, 중첩된 필드는 `database.url`처럼 표시됩니다. 이를 활용해 CI에서 빠른 실패(fail fast)를 구현하세요. 로컬에서 검증을 통과하지 못한 설정은 프로덕션에서도 검증을 통과할 수 없습니다.

이 동작은 위와 같이 `validateOnStartup`과 `schema`가 모두 설정된 경우에만 실행됩니다.

## 기본값 {#defaults}

스키마 수준의 기본값(`z.number().default(60_000)`)은 어떤 소스에서도 값을 제공하지 않을 때 적용됩니다. 이곳은 "개발 환경에 적합한 합리적인 기본값"을 두기에 알맞은 위치입니다.

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

프로덕션 기본값은 여기에 두지 마세요. 프로덕션 값은 명시적일 수 있도록 `production.yaml`에서 제공해야 합니다.

## 강제 변환 {#coercion}

`@omnitron-dev/titan/validation`은 환경 변수 소스를 위해 강제 변환(coercion)이 활성화된 Zod를 노출합니다. `z.number()` 필드는 문자열 `"3000"`에서 값을 읽어 숫자로 변환할 수 있습니다. 불리언(boolean)과 날짜(date)도 마찬가지입니다.

소스가 반드시 올바른 타입을 제공해야 하는 더 엄격한 파싱을 원한다면 `z.number().strict()` 등을 사용하세요.

## 섹션별 검증 {#per-section-validation}

전체 스키마를 로드하지 않고도 설정의 일부만 검증할 수 있습니다.

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)`는 `path` 위치의 값(또는 `path`가 생략된 경우 전체 설정)을 파싱하며, 스키마와 일치하지 않으면 예외를 던집니다.

옵션이 전역 설정의 하위 트리로 구성된 동적 모듈에서 유용합니다.

## 안전성을 위한 브랜디드 타입 {#branded-types-for-safety}

서로 실수로 혼용되어서는 안 되는 값(예: URL과 일반 문자열)에는 Zod의 `.brand`를 사용하세요.

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

이제 `DatabaseUrl`과 `string`은 서로 다른 타입으로 취급되므로, `DatabaseUrl`이 필요한 곳에 일반 문자열을 전달할 수 없습니다. 이를 통해 "올바른 설정 키를 읽는 것을 깜빡한" 버그를 타입 수준에서 잡아낼 수 있습니다.

## 안티패턴 {#anti-patterns}

- **어디에나 `z.unknown()` 사용하기.** 스키마 검증의 의미를 무색하게 만듭니다. 구체적인 타입을 사용하세요. 값이 여러 형태 중 하나일 수 있다면 유니온(union)을 사용하세요.
- **스키마 대신 코드에서 검증하기.** 상태로부터 파생되는 불변 조건(예: 데이터베이스 스키마가 코드와 일치하는지)을 `onInit`에서 런타임으로 검사하는 것은 괜찮지만, 설정의 형태를 코드에서 검증해서는 안 됩니다 — 그것은 스키마가 할 일입니다.
- **프로덕션 값에 대한 선택적(optional) 설정과 기본값 혼동.** 기본값은 개발 편의성을 위해 사용하세요. 프로덕션 값은 누락 시 부팅이 실패하도록 필수 항목으로 지정해야 합니다.
