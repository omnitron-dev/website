---
sidebar_position: 4
id: "ko/titan/logging/child-loggers"
slug: "/ko/docs/titan/logging/child-loggers"
title: "자식 로거"
description: "로거 인스턴스에 서비스, 요청, 트레이스 컨텍스트를 바인딩합니다."
locale: "ko"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# 자식 로거 {#child-loggers}

자식 로거(child logger)는 추가 컨텍스트가 바인딩된 로거입니다. 자식 로거를 통해 기록되는 모든 로그 라인에는 바인딩된 필드가 자동으로 포함됩니다.

이는 모든 호출 지점에서 필드를 반복하지 않고 호출별 또는 요청별 필드를 추가하는 올바른 방법입니다.

## 자식 로거 생성하기 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

자식 로거는 바인딩된 필드를 영구적으로 유지합니다. 헬퍼, 다른 서비스, 큐 핸들러 등으로 전달하면 이를 통해 기록되는 모든 로그 라인에 동일한 컨텍스트가 담깁니다.

## 서비스별 바인딩 {#per-service-binding-automatic}

`LOGGER_TOKEN`을 통해 `ILogger`를 주입받고(`create`, `child`, `setLevel`, `logger`를 노출하는 `ILoggerModule` 팩토리인 `LoggerService`가 아님), 생성자에서 서비스 자식 로거를 한 번만 바인딩하세요. 클래스 이름의 자동 바인딩은 제공되지 않습니다:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## 호출 및 트레이스 컨텍스트를 통한 호출별 바인딩 {#per-call-binding-via-context}

모든 Netron `@Public()` 핸들러 내부에서 `getCurrentInvocationContext()`(`@omnitron-dev/titan/netron`)로 활성 호출 컨텍스트를 읽고, `currentTrace()`(`@omnitron-dev/titan/tracing`)로 활성 스팬을 읽어 요청별 자식 로거를 생성합니다:

| 필드 | 출처 |
| --- | --- |
| `serviceName` | `invocation?.serviceName` |
| `methodName` | `invocation?.methodName` |
| `requestId` | `invocation?.requestId` |
| `peerId` | `invocation?.peerId` |
| `userId` | `invocation?.auth?.userId` |
| `traceId` | `currentTrace()?.traceId` |
| `spanId` | `currentTrace()?.spanId` |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## 비동기 경계 넘나들기 {#across-async-boundaries}

자식 로거는 *참조를 전달*함으로써 백그라운드 비동기 경계를 넘어갑니다. 요청 수명 주기 외부에서 백그라운드 작업을 실행할 때는 바인딩된 자식 로거를 캡처하여 전달하세요:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

단일 요청 내의 동기식처럼 보이는 호출 체인에서는 `currentTrace()`와 `getCurrentInvocationContext()`가 `AsyncLocalStorage`를 통해 자동으로 전파됩니다.

## 바인딩되지 않은 루트 로거로 로깅하지 않기 {#dont-pass-the-parent-logger}

흔히 저지르는 실수는 서비스나 요청 필드를 바인딩하지 않고 루트 `ILogger`에 직접 로깅하는 것입니다. 이 경우 생성된 로그 항목에 `service`, `requestId` 또는 `userId`가 포함되지 않아 장애 분류 및 대응이 느려집니다. 생성자에서 서비스 자식 로거를 바인딩하고, 진입점에서 `getCurrentInvocationContext()` 및 `currentTrace()`를 통해 요청 자식 로거를 파생시켜 사용하세요.

## 성능 {#performance}

자식 로거를 생성하는 비용은 매우 저렴합니다(부모에 바인딩된 필드의 얕은 복제). 자식 로거를 통해 로깅하는 비용도 부모 로거를 통해 로깅하는 것과 동일합니다.

밀집 루프(tight loop)에서 자주 쓰이는 패턴은 다음과 같습니다:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

자식 로거는 한 번만 생성되며, 각 로그는 일반 비용으로 처리됩니다.

## 안티패턴 {#anti-patterns}

- **매 호출마다 동일한 정적 자식 로거 재생성.** 메서드 호출마다 새로 만드는 대신 생성자에서 `this.log = logger.child({ service: 'X' })`를 한 번만 바인딩하세요.
- **바인딩 후 바인딩된 필드 변경.** 자식 로거의 필드는 생성 시점에 동결(frozen)됩니다. 컨텍스트를 변경하려면 새 자식 로거를 생성하세요.
- **`console.log`를 통한 로깅.** 프레임워크를 우회하므로 컨텍스트, 로그 레벨, 전송 라우팅이 적용되지 않습니다. 항상 주입된 로거를 사용하세요.

→ [로깅 개요](./overview.md)로 돌아가기.
