---
sidebar_position: 2
id: "ko/titan/logging/transports"
slug: "/ko/docs/titan/logging/transports"
title: "로그 트랜스포트"
description: "로그 레코드가 전달되는 경로 — 비동기 stdout, 추가 대상 스트림 및 비동기 ITransport 싱크에 대해 설명합니다."
locale: "ko"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# 로그 트랜스포트 {#log-transports}

Titan의 로거는 Pino입니다. 모든 로그 라인은 stdout(비동기 방식, 또는 추가 싱크가 있는 경우 `multistream` 경유)으로 출력됩니다. 여기에 더해 레코드를 다른 곳으로 팬아웃(fan out)할 수 있는 **두 가지** 방법이 있습니다.

- **`destinations`** — 원시(raw) Pino 스트림입니다. 각 스트림은 직렬화된 JSON 라인을 `Buffer`/청크로 전달받으며 Pino의 `multistream`에 직접 연결됩니다.
- **`transports`** (`ITransport`) — `write(log)` 메서드가 **완전히 직렬화된 레코드를 다시 객체로 파싱한 값**을 전달받는 객체입니다. Pino의 핫 패스(hot path) **외부에서** 전달되며 try/catch로 **격리**됩니다. `flush()`는 `LoggerService.flush()`에 의해 `await`됩니다.

두 방식 모두 동작합니다. 이 페이지에서는 실제 쓰기 경로를 먼저 살펴본 뒤 `destinations`, `transports`, 그리고 마지막으로 어떤 상황에서 무엇을 사용해야 하는지 다룹니다.

## 실제 쓰기 경로: 비동기 Pino 스트림 {#the-real-write-path-async-pino-streams}

모듈이 시작되면(`LoggerModule.forRoot(...)`), `LoggerService`는 다음 형태 중 하나로 루트 Pino 로거를 구성합니다.

- **`destinations` 없음, `transports` 없음, JSON 출력** — Pino가 **비동기 stdout 대상**(`pino.destination({ dest: 1, sync: false })`)에 기록합니다. 로그 호출이 `write()` 시스템 콜에서 이벤트 루프를 블로킹하지 않습니다. 거의 모든 프로덕션 앱의 기본 설정입니다.
- **Pretty 출력, 추가 싱크 없음** — Pino가 `pino-pretty` 스트림을 통해 stdout에 직접 기록합니다([출력 형식](./overview.md) 참고).
- **`destinations` 및/또는 `transports` 구성됨** — Pino가 stdout 스트림 **및** 모든 `destinations` 스트림 **및**(트랜스포트가 하나 이상 등록된 경우) `ITransport` 싱크를 구동하는 단일 팬아웃 스트림을 묶은 `multistream`을 통해 기록합니다. 사용자가 제공한 각 `destinations` 스트림은 **`LogSinkGuard`**(`packages/titan/src/modules/logger/sink-guard.ts`)로 래핑되며, 이는 `delivery?: 'sync' | 'async'`를 지원하고 대기 중인 버퍼 데이터를 **1 MiB**(`MAX_PENDING_BYTES`)로 제한하며 **30초** 쓰기 확인(acknowledgement) 타임아웃을 적용하고 스트림 오류를 격리하여, 느리거나 실패하는 싱크가 래퍼를 `Writable`의 오류 상태로 만들거나 형제 스트림을 멈추게 하지 않도록 합니다.

소스 코드: `LoggerService.initialize`(`packages/titan/src/modules/logger/logger.service.ts`)의 스트림 선택 분기와 `LogSinkGuard`(`packages/titan/src/modules/logger/sink-guard.ts`).

### `destinations`로 추가 스트림에 팬아웃하기 {#fanning-out-to-extra-streams-with-destinations}

`destinations`는 stdout 이외의 대상(파일, 소켓, 보조 싱크 등)으로 동일한 JSON 로그 라인을 보내는 원시 스트림 방식입니다. 각 항목은 원시 `WritableStream` 또는 `{ stream, level?, delivery?: 'sync' | 'async' }` 형태이며 Pino 형식으로 포맷된 JSON을 청크로 전달받습니다.

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

런타임에 `loggerService.getSinkHealth(): LogSinkHealth[]`를 통해 싱크별 버퍼링, 드롭(drop) 및 오류 상태를 확인할 수 있습니다.

stdout 스트림은 항상 첫 번째 스트림으로 포함되며, 지정한 항목들이 그와 나란히 추가됩니다. 파일 대상으로는 `pino.destination()`이나 `fs.createWriteStream()`을 사용하세요. 이 옵션은 `ILoggerModuleOptions.destinations`(`logger.types.ts`의 `ILoggerModuleOptions.destinations`)에 타입이 정의되어 있습니다.

### 비동기 stdout과 종료 처리 {#async-stdout-and-shutdown}

stdout이 비동기 대상인 경우 프로세스가 강제 종료되면 버퍼에 남아 있던 라인이 유실될 수 있습니다. 정상 종료 시 가능한 한 데이터를 복구하기 위해, `LoggerService`는 `beforeExit`, `SIGTERM`, `SIGINT`에 프로세스 전역 flush 훅을 등록하여 등록된 모든 비동기 대상에 `flushSync()`를 호출합니다(`LoggerService.installFlushOnExit`). `SIGKILL`의 경우에는 flush되지 않은 데이터가 여전히 유실되며, 이를 사용자 공간에서 복구할 방법은 없습니다.

flush 훅은 **프로세스당 한 번만** 설치되며 공유 `Set`에 모든 `LoggerService` 인스턴스의 대상을 추적하므로, 반복 초기화(테스트, 핫 리로드 등) 시에도 flush를 건너뛰거나 중복 flush하지 않습니다.

## `ITransport` 인터페이스 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

`name`과 `write`만 필수이며 `flush`는 선택 사항입니다. `dispose()` 메서드, `filter` 훅, `bufferSize`/`flushEveryMs` 옵션은 존재하지 않습니다. (정의: `logger.types.ts`의 `ITransport` 인터페이스)

### `write()` 호출 방식 {#how-write-is-driven}

등록된 트랜스포트의 `write()`는 **모든 로그 라인마다 호출되며**, 다음과 같은 보장을 제공합니다(`LoggerService.createTransportFanout`).

- **완전히 직렬화된 레코드를 객체로 다시 파싱하여 전달받습니다.** 팬아웃 스트림은 Pino의 `multistream` 내부에 위치하므로 Pino가 출력하는 그대로인 JSON을 받으며, 서비스는 `write(record)`를 호출하기 전에 이를 `JSON.parse`로 파싱합니다. (만약 라인이 유효한 JSON이 아닌 경우 원시 문자열이 대신 전달됩니다.)
- **프로세서 이후, 레벨 필터 이후에 실행됩니다.** 레코드는 [프로세서 파이프라인](./processors.md)이 변환/드롭을 수행한 뒤, 그리고 레벨 필터를 통과한 로그에 대해서만 전달됩니다.
- **핫 패스 외부에서 실행됩니다.** 전달이 매크로태스크(`setImmediate`)로 지연되므로 느리거나 동기적인 `transport.write`가 Pino의 핫 패스를 절대 블로킹하지 않습니다(`createTransportFanout`의 `setImmediate`).
- **유한 큐 및 오류 격리가 적용됩니다.** 각 트랜스포트는 **5초** 확인 타임아웃과 함께 자체 try/catch 내부의 `deliverTransport()`를 통해 실행되며(무한정 커지는 큐를 만드는 대신 in-flight/backoff 구간 동안 쓰기를 드롭함), 거부된(rejected) 프로미스는 로깅을 중단시키거나 형제 트랜스포트에 영향을 주지 않고 싱크 상태(sink health)에 기록됩니다.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()`는 가드된 모든 `destinations`의 쓰기를 확인하고, `flush()`를 정의한 모든 등록된 트랜스포트에 대해 `flush()`를 `await`합니다(`LoggerService.flush`). 어떤 대상이나 트랜스포트에 확인되지 않은 바이트, 드롭된 바이트 또는 기록된 전달 오류가 있는 경우 **`flush()`는 조용히 성공하는 대신 `AggregateError`를 던집니다**. `loggerService.getSinkHealth(): LogSinkHealth[]`를 통해 언제든지 싱크 카운터를 확인할 수 있습니다.

### 주의사항: `forRoot`에서 트랜스포트 구성하기 {#caveat-configure-transports-at-forroot}

트랜스포트를 구동하는 팬아웃 스트림은 **초기화 시점(init)**에 생성되며, 그 시점에 하나 이상의 트랜스포트가 등록되어 있어야만 생성됩니다(`LoggerService.initialize`의 multistream 분기에서 연결함). 이에 따른 결과는 다음과 같습니다.

- 확실한 전달을 위해 **트랜스포트는 `forRoot`에서**(또는 생성자를 통해) **구성하세요**. 매 쓰기마다 라이브 `this.transports` 목록을 읽으므로 초기화 시 추가된 트랜스포트는 모두 레코드를 전달받습니다.
- **초기화 이후의 `addTransport()` 호출**은 **로거가 하나 이상의 트랜스포트로 초기화된 경우에만** 정상 동작합니다(그래야 팬아웃 스트림이 생성되며, 이후 읽는 라이브 목록에 새 트랜스포트가 포함됩니다). 로거가 **0개**의 트랜스포트로 시작되었다면 팬아웃 스트림이 존재하지 않으므로, 나중에 `addTransport()`를 호출해도 트랜스포트가 수집은 되지만(`flush()`도 실행됨) `write()`는 레코드를 전달받지 못합니다. 확실하지 않다면 트랜스포트를 처음부터 등록하세요.

## 내장 트랜스포트 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

함께 제공되는 유일한 예제 트랜스포트입니다. 생성자는 **선택적** `ILogger`를 위치 인자로 받으며(옵션 객체나 `pretty`/`stderr`/`filter` 옵션은 없음), `write(log)`는 `logger?.info({ log }, 'Console transport log')`로 전달합니다. 로거가 없으면 아무 동작도 하지 않는 no-op입니다. (소스: `logger.module.ts`의 `ConsoleTransport`)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

이는 프로덕션 싱크라기보다는 레퍼런스 구현에 가깝습니다. 일반적인 출력에는 트랜스포트가 전혀 필요하지 않습니다(stdout이 기본값이며, 추가 원시 스트림은 `destinations`로 처리합니다). **내장 `FileTransport`나 로그 로테이션 기능은 없습니다**. 로테이션 쓰기 스트림과 함께 `destinations`를 사용하거나, (프로덕션에서 흔히 선택하는 방식대로) stdout에 JSON을 기록하고 OS 수준의 로그 수집기(shipper)가 파일과 로테이션을 처리하도록 하세요.

## `destinations` vs `transports`: 무엇을 사용할까 {#destinations-vs-transports-which-to-use}

두 방식 모두 레코드를 외부로 팬아웃하지만, 전달받는 형태와 실행 방식에 차이가 있습니다.

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 전달받는 데이터 | 직렬화된 원시 JSON 청크 (`Buffer`) | 파싱된 레코드 **객체** |
| 연결 방식 | Pino `multistream` 분기 | 팬아웃 스트림 → `write(record)` |
| 스케줄링 | `LogSinkGuard`로 래핑된 Pino multistream (`delivery?: 'sync' \| 'async'`, 1 MiB 상한, 30초 확인 타임아웃) | 5초 확인 타임아웃 및 in-flight/backoff 드롭을 적용한 지연 매크로태스크 |
| 오류 처리 | `LogSinkGuard`에 의한 격리 (`Writable` 오류 상태로 진입하지 않음; `getSinkHealth()`에 추적됨) | 트랜스포트별 try/catch 격리 (`getSinkHealth()`에 추적됨) |
| 생명주기 | 종료 시 `flushSync()` (비동기 stdout) + `LoggerService.flush()`로 확인 (드롭/오류 시 `AggregateError` 발생) | `LoggerService.flush()`가 `flush()`를 `await` (드롭/오류 시 `AggregateError` 발생) |
| 동적 추가 | 불가 (`forRoot`에서 설정) | 초기화 시 트랜스포트가 1개 이상일 **경우에만** `addTransport()` 동작 |
| 적합한 용도 | 고처리량 원시 바이트 싱크 (파일, 소켓) | 파싱된 객체와 오류 격리가 필요한 구조화된 싱크 |

경험 법칙: 스트림에 원시 JSON 바이트를 기록하고 싶다면(파일 로테이션, 소켓, OS 로그 수집기) **`destinations`**를 사용하고, 파싱된 레코드 객체가 필요하거나 핫 패스 및 형제 싱크로부터 전달을 격리하고 싶거나 `flush()` 생명주기 훅이 필요하다면 **`transports`**를 사용하세요.

## 안티패턴 {#anti-patterns}

- **초기화 이후에 첫 번째 트랜스포트 추가하기.** `forRoot` 시점에 트랜스포트가 0개이면 팬아웃 스트림이 존재하지 않으므로 이후 `addTransport()`를 호출해도 `write()`가 전달되지 않습니다. 최소 하나의 트랜스포트를 처음부터 등록하세요.
- **`write()` 내부에서 무거운 동기 작업 수행하기.** 전달 자체는 핫 패스 밖에서 이루어지지만, 블로킹되는 트랜스포트는 여전히 해당 매크로태스크에서 이벤트 루프를 점유합니다. 배치 처리하여 비동기적으로 전송하세요(`flush()` 참고).
- **`destinations` 스트림에서 동기식 파일 쓰기 사용하기.** 이벤트 루프를 블로킹합니다. 비동기 스트림과 OS 수준의 로그 수집기 조합을 권장합니다.
- **구조화된 레코드를 일반 텍스트로 기록하기.** `String(log)`처럼 처리하는 싱크는 구조화된 로깅의 이점을 무효화합니다. JSON/객체 형태를 그대로 유지하세요.
- **내장 `FileTransport`/로테이션에 의존하기.** 그러한 내장 기능은 없습니다. 로테이션 스트림과 함께 `destinations`를 사용하거나 stdout으로 출력해 수집하세요.
