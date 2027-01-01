---
sidebar_position: 1
id: "ko/titan/logging/overview"
slug: "/ko/docs/titan/logging/overview"
title: "로깅"
description: "자식 로거, 트랜스포트, 프로세서를 지원하는 Pino 기반 구조화 로깅"
locale: "ko"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# 로깅 {#logging}

`LoggerModule`은 모든 Titan 앱과 함께 자동으로 로드되는 핵심 서비스 중 하나입니다(`ConfigModule` 및 `NETRON_TOKEN` `Netron` 싱글톤과 함께 로드됩니다).
직접 로거를 제공해야 하는 경우 `disableCoreModules: true`로 비활성화할 수 있습니다.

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

> **6가지 로그 레벨.** `ILogger`는 Pino의 전체 레벨 세트인
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`을 제공합니다. `LogLevel`은
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`입니다.

> **객체 우선 시그니처.** Pino v9 규칙에 따라 구조화된 데이터를 **먼저** 전달하고
> 메시지를 뒤에 전달합니다: `logger.info({ userId }, 'login')`.
> 문자열만 전달하는 호출도 지원됩니다: `logger.info('login')`.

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

출력 결과(JSON, pino 포맷):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 구조화된 로거를 사용하는 이유 {#why-a-structured-logger}

세 가지 이유가 있습니다:

1. **검색 가능성.** 각 로그 라인은 명명된 필드를 가진 JSON 객체입니다.
   `level=error service=users method=findById userId=u_42`는 쿼리할 수 있지만,
   자유 형식의 일반 텍스트 문자열은 그렇지 않습니다.
2. **컨텍스트 전파.** 자식 로거는 부모의 컨텍스트를 상속합니다.
   요청 범위(request-scoped) 로거는 모든 로그에 추적 ID(trace ID),
   사용자 ID, 호출 ID를 자동으로 태깅합니다.
3. **성능.** Pino는 비동기로 동작하며 핫 패스(hot path)에서의 JSON 직렬화를 피합니다.

## 로그 레벨 설정 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

자식 로거를 통해 컨텍스트별로 레벨을 재정의할 수 있습니다(`child`는
pino에서 `level`을 포함하는 옵션 객체를 받습니다).

## 출력 형식(JSON 또는 개발 환경에서의 pretty 출력) {#output-format-json-or-pretty-in-dev}

기본적으로 로거는 로그 수집기(Loki, ELK, Datadog)가 기대하는 형식인
한 줄당 하나의 레코드로 **구조화된 JSON**을 기록합니다. 프로덕션 환경에서는 이 설정을 유지하세요.

로컬 환경에서 사람이 읽기 쉬운 출력을 원한다면 `prettyPrint`(또는 `pretty`
별칭, 혹은 `logger.prettyPrint` ConfigService 키)를 설정하세요. 그러면 로거는
선언된 의존성 패키지인 [`pino-pretty`](https://github.com/pinojs/pino-pretty)를
stdout 대상으로 사용하여 색상이 적용된 읽기 쉬운 로그 라인을 출력합니다. pino-pretty는 fd 1에 직접 기록합니다:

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

`LoggerService`는 **stdout이 TTY(`process.stdout.isTTY === true`)이고**
`prettyPrint === true`, `pretty === true`, 또는 `environment === 'development'` 중 하나를 충족할 때만(단, 어느 플래그도
`false`로 설정되지 않은 경우) pretty 출력(`prettyDecision()`)을 선택합니다. stdout이 TTY가 **아닌** 경우(파이프, 데몬, TTY 없는 Docker 컨테이너 등)
`LoggerService`는 항상 pretty 출력을 거부하고 구조화된 JSON을 유지합니다(pretty 출력이 명시적으로 요청된 경우에는 안내 메시지를 한 번 기록합니다).
pretty 타임스탬프는 UTC(`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`)를 사용합니다.
로그 수집기가 각 줄을 파싱할 수 있도록 프로덕션에서는 pretty 출력을 꺼두세요.

원한다면 로거의 JSON 출력이 `pino-pretty`와 호환되므로 외부에서 파이프로
연결해 사용할 수도 있습니다(`node dist/main.js | npx pino-pretty`).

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

`@Logger(name?)`는 첫 번째 프로퍼티 접근 시 컨테이너 역참조(back-reference)를 통해
`LOGGER_SERVICE_TOKEN`을 **지연(lazy) 해석**하고 `name || this.constructor.name`을 바인딩합니다.
컨테이너가 인스턴스에 연결되기 *전에* 생성자 내부에서 해당 프로퍼티를 읽으면
캐시되지 않는 null 로거를 반환합니다(생성 이후의 후속 읽기에서는 실제 자식 로거를 해석하고 캐시합니다).

## 트레이싱 연동 {#integration-with-tracing}

트레이스 컨텍스트가 활성화되어 있으면 동일한 비동기 스코프 내의
모든 로그 라인에 `traceId`와 `spanId`를 포함할 수 있습니다.
`currentTrace()`를 읽는 `ILogProcessor`를 통해 이를 연결하세요:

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

로그 집계기(aggregator)에서 `traceId`를 기준으로 여러 서비스에 걸친 로그를 상호 연관시켜 조회할 수 있습니다.

## 헬퍼 {#helpers}

- `createNullLogger()` — 모든 로그를 버리는 `ILogger`를 반환합니다.
  테스트에서 유용합니다.
- `isLogger(value)` — 타입 가드입니다.

## 토큰 {#tokens}

| 토큰 | 용도 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN` | 기본 `ILogger` |
| `LOGGER_SERVICE_TOKEN` | `LoggerService` 래퍼 |
| `LOGGER_OPTIONS_TOKEN` | 해석된 옵션 번들 |
| `LOGGER_TRANSPORTS_TOKEN` | 등록된 트랜스포트 |
| `LOGGER_PROCESSORS_TOKEN` | 등록된 프로세서 |

## 더 알아보기 {#read-on}

- [트랜스포트](./transports.md) — 플러그인 방식의 출력 대상.
- [프로세서](./processors.md) — 변환 및 필터 파이프라인.
- [자식 로거](./child-loggers.md) — 컨텍스트 바인딩.
