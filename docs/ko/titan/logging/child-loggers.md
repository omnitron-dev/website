---
sidebar_position: 4
id: "ko/titan/logging/child-loggers"
slug: "/ko/docs/titan/logging/child-loggers"
title: "자식 로거"
description: "로거 인스턴스에 서비스, 요청, 트레이스 등의 컨텍스트를 바인딩합니다."
locale: "ko"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# 자식 로거 {#child-loggers}

자식 로거(child logger)는 추가 컨텍스트가 바인딩된 로거입니다. 자식 로거를 통해 기록되는 모든 로그 라인에는 바인딩된 필드가 자동으로 포함됩니다.

모든 호출 지점마다 필드를 반복해서 작성하지 않고도 호출별 또는 요청별 필드를 추가할 수 있는 가장 올바른 방법입니다.

## 자식 로거 생성 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

자식 로거는 바인딩된 필드를 영구적으로 유지합니다. 헬퍼 함수나 다른 서비스, 큐 핸들러로 전달하면 해당 로거를 통해 기록되는 모든 로그 라인에 동일한 컨텍스트가 포함됩니다.

## 서비스별 바인딩(자동) {#per-service-binding-automatic}

`@Service` 클래스에 주입되는 모든 `LoggerService`는 자동으로 `service: <ClassName>`이 바인딩된 자식 로거입니다:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

이를 별도로 설정할 필요는 없으며 프레임워크가 자동으로 연결합니다.

## 컨텍스트를 통한 호출별 바인딩 {#per-call-binding-via-context}

Netron 호출의 경우 `NetronContext`에서 요청 범위(request-scoped) 로거를 사용할 수 있습니다. 여기에는 이미 다음 필드가 바인딩되어 있습니다:

| 필드            | 출처                                    |
| --------------- | --------------------------------------- |
| `service`       | 서비스 식별자                           |
| `method`        | 호출 중인 메서드                        |
| `traceId`       | 트레이스 컨텍스트                       |
| `spanId`        | 트레이스 컨텍스트                       |
| `requestId`     | 호출마다 생성됨                         |
| `userId`        | 인증 컨텍스트(인증된 경우)              |

`@Context()`를 통해 사용하세요:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

이 메서드에서 기록되는 모든 로그 라인에는 별도의 수동 전달 없이도 요청 컨텍스트가 포함됩니다.

## 비동기 경계 간 전달 {#across-async-boundaries}

자식 로거는 *참조를 전달*하는 방식으로 비동기 경계를 넘나듭니다. (트레이스 컨텍스트와 달리) `AsyncLocalStorage`를 통해 자동으로 전파되지 않습니다. 백그라운드 작업을 생성하는 경우 로거를 직접 전달하세요:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

직접 전달하기 번거로운 깊은 호출 체인 전반에 걸쳐 전파해야 하는 경우에는 트레이스 통합을 사용하세요. 로그 라인에 활성 트레이스 컨텍스트의 `traceId`와 `spanId`가 자동으로 포함됩니다.

## 부모 로거를 전달하지 마세요 {#dont-pass-the-parent-logger}

자주 발생하는 실수는 다음과 같습니다:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

대신 `@Context()`를 주입하고 `ctx.logger`를 사용하세요. 부모인 `this.logger`에는 호출별 컨텍스트가 없습니다.

## 성능 {#performance}

자식 로거 생성은 비용이 매우 낮습니다(부모의 바인딩된 필드를 얕게 복사합니다). 자식 로거를 통해 로깅하는 비용은 부모를 통해 로깅하는 비용과 동일합니다.

타이트 루프(tight loop)에서 자주 사용하는 패턴은 다음과 같습니다:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

자식 로거는 한 번만 생성되며 각 로그 기록은 일반 비용과 동일합니다.

## 안티패턴 {#anti-patterns}

- **호출마다 동일한 자식 로거를 다시 생성하는 것.** 곳곳에서 `this.logger.child({ service: 'X' })`를 작성하고 있다면, 이는 이미 `@Context()`가 제공하는 기능입니다.
- **바인딩 후 바인딩된 필드를 변경하는 것.** 자식 로거의 필드는 생성 시점에 동결됩니다. 컨텍스트를 변경하려면 새 자식 로거를 생성하세요.
- **`console.log`를 통해 로깅하는 것.** 프레임워크를 우회하게 되어 컨텍스트, 로그 레벨, 트랜스포트 라우팅이 모두 누락됩니다. 항상 주입된 로거를 사용하세요.

→ [로깅 개요](./overview.md)로 돌아가기.
