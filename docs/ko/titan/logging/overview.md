---
sidebar_position: 1
id: "ko/titan/logging/overview"
slug: "/ko/docs/titan/logging/overview"
title: "로깅"
description: "자식 로거, 트랜스포트, 프로세서를 지원하는 구조화된 pino 기반 로깅입니다."
locale: "ko"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# 로깅 {#logging}

`LoggerModule`은 모든 Titan 앱과 함께 자동으로 로드되는 핵심 서비스 중 하나입니다(`ConfigModule` 및 `NETRON_TOKEN` `Netron` 싱글턴과 함께 로드됩니다).
직접 구현을 제공해야 한다면 `disableCoreModules: true`로 비활성화할 수 있습니다.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## `ILogger` 인터페이스 {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **여섯 가지 레벨.** `ILogger`는 Pino의 전체 레벨 세트인
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`을 노출합니다. `LogLevel`은
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`입니다.

> **객체 우선 시그니처.** Pino v9 규칙에 따라 구조화된 데이터를
> **먼저** 전달한 다음 메시지를 전달합니다: `logger.info({ userId }, 'login')`.
> 문자열만 전달하는 호출도 동작합니다: `logger.info('login')`.

## 최소 사용법 {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

출력(pino 포맷이 적용된 JSON):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 구조화된 로거를 사용하는 이유 {#why-a-structured-logger}

세 가지 이유가 있습니다:

1. **검색 가능성.** 로그 한 줄이 이름이 지정된 필드를 가진 JSON 객체입니다.
   `level=error service=users method=findById userId=u_42`는
   쿼리할 수 있지만, 자유 형식 문자열은 그렇지 않습니다.
2. **컨텍스트 전파.** 자식 로거는 부모의 컨텍스트를 상속합니다.
   요청 스코프 로거는 모든 로그에 추적 ID, 사용자 ID, 호출 ID를
   자동으로 태그합니다.
3. **성능.** Pino는 비동기로 동작하며 핫 패스에서 JSON 직렬화를
   피합니다.

## 레벨 설정 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

자식 로거를 통한 컨텍스트별 레벨 재정의 — `ILogger.child(bindings)`는
단일 bindings 객체를 받은 뒤, 반환된 자식 로거에서 `child.setLevel('debug')`를
호출합니다.

## 출력 형식 (JSON 또는 개발 환경의 프리티 출력) {#output-format-json-or-pretty-in-dev}

기본적으로 로거는 한 줄에 하나의 레코드로 **구조화된 JSON**을 기록합니다 —
로그 수집기(Loki, ELK, Datadog)가 기대하는 형식입니다. 프로덕션에서는 이 설정을 유지하세요.

로컬에서 사람이 읽기 쉬운 출력을 원한다면 `LoggerModule.forRoot(...)`에서
`prettyPrint: true`를 설정하세요(또는 `ConfigService` 키 `logger.prettyPrint` / `logger.pretty` 사용).
그러면 로거는 선언된 의존성인 [`pino-pretty`](https://github.com/pinojs/pino-pretty)를
stdout 출력 대상으로 사용하여 색상이 적용되고 읽기 쉬운 줄을 생성합니다.
pino-pretty는 fd 1에 직접 기록합니다:

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService`는 `prettyPrint === true`, `pretty === true`, 또는 `environment === 'development'`(두 플래그 모두 `false`로 설정되지 않은 경우) 중 하나를 만족하면서 **stdout이 TTY(`process.stdout.isTTY === true`)일 때만** 프리티 출력(`prettyDecision()`)을 선택합니다.
stdout이 TTY가 **아닌** 경우(파이프, 데몬, TTY가 없는 Docker 컨테이너), `LoggerService`는 항상 프리티 출력을 거부하고 구조화된 JSON을 유지합니다(프리티 출력이 명시적으로 요청된 경우 일회성 안내 로그를 기록합니다). 프리티 타임스탬프는 UTC를 사용합니다(`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
로그 수집기가 각 줄을 파싱할 수 있도록 프로덕션에서는 프리티 출력을 꺼 두세요.

원한다면 로거의 JSON 출력이 `pino-pretty`와 호환되므로
외부에서 `pino-pretty`로 파이프할 수도 있습니다(`node dist/main.js | npx pino-pretty`).

## 데코레이터 {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)`은 첫 번째 프로퍼티 접근 시 컨테이너 역참조를 통해 `LOGGER_SERVICE_TOKEN`을 **지연(lazily)** 해결하고 `name || this.constructor.name`을 바인딩합니다.
컨테이너가 인스턴스에 연결되기 *전에* 생성자 내부에서 해당 프로퍼티를 읽으면 캐시되지 않은 null 로거를 반환합니다(생성 이후의 후속 읽기에서는 실제 자식 로거를 해결하고 캐시합니다).

## 트레이싱과의 통합 {#integration-with-tracing}

트레이스 컨텍스트가 활성 상태라면 동일한 비동기 스코프 내의 모든 로그 줄에
`traceId`와 `spanId`를 포함할 수 있습니다. `currentTrace()`를 읽는
`ILogProcessor`를 통해 이를 연결하세요:

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

로그 집계기에서 `traceId`를 기준으로 서비스 전반의 로그를 상호 연관시키세요.

## 헬퍼 {#helpers}

- `createNullLogger()` — 모든 로그를 폐기하는 `ILogger`를 반환합니다.
  테스트에서 유용합니다.
- `isLogger(value)` — 타입 가드입니다.

## 토큰 {#tokens}

| 토큰                           | 용도                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | 기본 `ILogger`                       |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` 래퍼                 |
| `LOGGER_OPTIONS_TOKEN`         | 해결된 옵션 번들                     |
| `LOGGER_TRANSPORTS_TOKEN`      | 등록된 트랜스포트                    |
| `LOGGER_PROCESSORS_TOKEN`      | 등록된 프로세서                      |

## 더 알아보기 {#read-on}

- [트랜스포트](./transports.md) — 플러그형 출력 대상.
- [프로세서](./processors.md) — 변환 / 필터 파이프라인.
- [자식 로거](./child-loggers.md) — 바인딩된 컨텍스트.
