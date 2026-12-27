---
sidebar_position: 2
id: "ko/titan/logging/transports"
slug: "/ko/docs/titan/logging/transports"
title: "로그 트랜스포트"
description: "로그 레코드의 전달 경로 — 비동기 stdout, 추가 대상 스트림, 그리고 비동기 ITransport 싱크에 대해 알아봅니다."
locale: "ko"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# 로그 트랜스포트 {#log-transports}

Titan의 로거는 Pino를 사용합니다. 모든 로그 라인은 stdout(비동기 방식, 또는 추가 싱크가 있는 경우 `multistream`을 통해)으로 출력됩니다. 여기에 더해 로그 레코드를 다른 곳으로 팬아웃(fan-out)할 수 있는 **두 가지** 방법이 있습니다:

- **`destinations`** — 원시(raw) Pino 스트림입니다. 각 스트림은 직렬화된 JSON 라인을 `Buffer`/청크 형태로 전달받으며 Pino의 `multistream`에 직접 연결됩니다.
- **`transports`** (`ITransport`) — `write(log)` 메서드가 **완전히 직렬화된 레코드를 다시 객체로 파싱한 값**을 전달받는 객체입니다. Pino의 핫 패스(hot path) **밖에서** 전달되며 `try/catch`로 **격리**되어 실행됩니다. `flush()`는 `LoggerService.flush()`에 의해 `await`됩니다.

두 방식 모두 정상적으로 동작합니다. 이 페이지에서는 쓰기 경로(write path)를 먼저 살펴본 뒤 `destinations`, `transports`, 그리고 마지막으로 어떤 상황에서 무엇을 선택해야 하는지 다룹니다.

## 실제 쓰기 경로: 비동기 Pino 스트림 {#the-real-write-path-async-pino-streams}

모듈이 시작되면(`LoggerModule.forRoot(...)`), `LoggerService`는 루트 Pino 로거를 다음 형태 중 하나로 구성합니다:

- **`destinations`와 `transports`가 모두 없고 JSON 출력인 경우** — Pino가 **비동기 stdout 대상**(`pino.destination({ dest: 1, sync: false })`)에 기록합니다. 로그 호출이 `write()` 시스템 콜에서 이벤트 루프를 블로킹하지 않습니다. 이는 거의 모든 프로덕션 애플리케이션의 기본 동작입니다.
- **Pretty 출력이고 추가 싱크가 없는 경우** — Pino가 `pino-pretty` 스트림을 통해 stdout으로 직접 기록합니다([출력 형식](./overview.md) 참조).
- **`destinations` 및/또는 `transports`가 설정된 경우** — Pino가 stdout 스트림과 **함께** 모든 `destinations` 스트림, 그리고(트랜스포트가 하나라도 등록된 경우) `ITransport` 싱크를 구동하는 단일 팬아웃 스트림을 묶어 `multistream`을 통해 기록합니다. 사용자가 제공한 각 `destinations` 스트림은 비동기 포워더로 래핑되므로, 느리거나 완전히 동기식으로 동작하는 컨슈머가 Pino의 핫 패스나 다른 형제 스트림을 멈추게 하지 않습니다.

소스 코드: `LoggerService.initialize`(`packages/titan/src/modules/logger/logger.service.ts`)의 스트림 선택 분기 및 같은 파일에 있는 `wrapAsyncStream` 포워더를 참고하십시오.

### `destinations`를 통한 추가 스트림 팬아웃 {#fanning-out-to-extra-streams-with-destinations}

`destinations`는 stdout 이외의 대상(파일, 소켓, 보조 싱크 등)으로 동일한 JSON 로그 라인을 전송하기 위한 원시 스트림 방식입니다. 각 항목은 원시 `WritableStream`이거나 `{ stream, level }` 형태이며, Pino 형식으로 포맷된 JSON을 청크로 전달받습니다:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

stdout 스트림은 항상 첫 번째 스트림으로 포함되며, 사용자가 지정한 항목들은 그 옆에 함께 추가됩니다. 파일 대상에는 `pino.destination()` 또는 `fs.createWriteStream()`을 사용하십시오. 이 옵션의 타입은 `ILoggerModuleOptions.destinations`(`logger.types.ts`의 `ILoggerModuleOptions.destinations`)에 정의되어 있습니다.

### 비동기 stdout과 종료 처리 {#async-stdout-and-shutdown}

stdout이 비동기 대상일 때 프로세스가 강제 종료되면 버퍼에 남아 있던 로그 라인이 유실될 수 있습니다. 정상 종료 시 최대한 많은 로그를 보존하기 위해 `LoggerService`는 `beforeExit`, `SIGTERM`, `SIGINT`에 프로세스 전역 플러시 훅을 등록하여, 등록된 모든 비동기 대상에 대해 `flushSync()`를 호출합니다(`LoggerService.installFlushOnExit`). 다만 `SIGKILL`의 경우 플러시되지 않은 데이터는 여전히 유실되며, 이에 대한 사용자 공간(user-space) 수준의 복구 방법은 없습니다.

이 플러시 훅은 **프로세스당 한 번만** 설치되며 모든 `LoggerService` 인스턴스의 대상을 공유 `Set`으로 추적합니다. 따라서 반복적인 초기화(테스트, 핫 리로드 등)가 발생하더라도 플러시가 누락되거나 중복 실행되지 않습니다.

## `ITransport` 인터페이스 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

`name`과 `write`만 필수이며 `flush`는 선택 사항입니다. `dispose()` 메서드나 `filter` 훅, 그리고 `bufferSize`/`flushEveryMs` 옵션은 제공되지 않습니다. (정의: `logger.types.ts`의 `ITransport` 인터페이스)

### `write()` 호출 방식 {#how-write-is-driven}

등록된 트랜스포트의 `write()`는 **모든 로그 라인마다 호출되며**, 다음과 같은 보장이 적용됩니다(`LoggerService.createTransportFanout`):

- **완전히 직렬화된 레코드를 다시 객체로 파싱하여 전달받습니다.**
  팬아웃 스트림은 Pino의 `multistream` 내부에 위치하므로 Pino가 내보내는 출력(JSON)을 그대로 받으며, 서비스는 `write(record)`를 호출하기 전에 이를 `JSON.parse`로 파싱합니다. (만약 로그 라인이 유효한 JSON이 아닌 경우에는 원시 문자열이 대신 전달됩니다.)
- **프로세서 및 레벨 필터 적용 후 전달됩니다.** 레코드는 [프로세서 파이프라인](./processors.md)이 변환하거나 드롭한 이후에 도달하며, 레벨 필터를 통과한 로그만 전달됩니다.
- **핫 패스 밖에서 실행됩니다.** 전달이 매크로태스크(`setImmediate`)로 지연되므로, 느리거나 동기식으로 동작하는 `transport.write`가 Pino의 핫 패스를 블로킹하지 않습니다(`createTransportFanout`의 `setImmediate`).
- **오류가 격리됩니다.** 각 트랜스포트는 자체 try/catch 블록에서 실행되며 거부(reject)된 프로미스는 내부적으로 처리되므로, 예외를 던지거나 프로미스를 거부하는 트랜스포트가 전체 로깅을 중단시키거나 다른 형제 트랜스포트에 영향을 미치지 않습니다(`createTransportFanout`의 트랜스포트별 try/catch).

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

`LoggerService.flush()`는 `flush()`를 정의한 모든 등록된 트랜스포트의 `flush()`를 await합니다(`LoggerService.flush`). 트랜스포트가 버퍼링한 데이터를 모두 비우려면 종료 시 이 메서드를 호출하십시오.

### 주의 사항: `forRoot`에서 트랜스포트 설정하기 {#caveat-configure-transports-at-forroot}

트랜스포트를 구동하는 팬아웃 스트림은 **초기화 시점에** 생성되며, 해당 시점에 트랜스포트가 하나 이상 등록되어 있을 때만 생성됩니다(`LoggerService.initialize`의 multistream 분기에서 이를 연결합니다). 이로 인해 다음과 같은 동작이 발생합니다:

- 전달을 보장하려면 **`forRoot`에서**(또는 생성자를 통해) **트랜스포트를 설정하십시오**. 매 쓰기 작업마다 실시간 `this.transports` 목록을 참조하므로 초기화 시점에 추가된 모든 트랜스포트가 레코드를 전달받습니다.
- **초기화 이후의 `addTransport()` 호출**은 **로거가 하나 이상의 트랜스포트와 함께 초기화된 경우에만** 동작합니다(초기화 시 팬아웃 스트림이 생성되어 있어야 이후 실시간 목록에 새 트랜스포트가 포함되기 때문입니다). 로거가 **0개**의 트랜스포트로 시작된 경우 팬아웃 스트림 자체가 존재하지 않으므로, 나중에 `addTransport()`를 호출해도 트랜스포트가 목록에 등록되고 `flush()`는 실행되지만 `write()`는 레코드를 전달받지 못합니다. 확실하지 않다면 트랜스포트를 처음부터 등록해 두십시오.

## 내장 트랜스포트 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

기본으로 포함된 유일한 예제 트랜스포트입니다. 생성자는 **선택적** `ILogger` 인자를 위치 기반(positional)으로 받으며(옵션 객체나 `pretty`/`stderr`/`filter` 옵션은 없습니다), `write(log)`는 `logger?.info({ log }, 'Console transport log')`로 전달합니다. 로거가 전달되지 않으면 아무 동작도 하지 않습니다(no-op). (소스 코드: `logger.module.ts`의 `ConsoleTransport`)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

이는 프로덕션용 싱크라기보다는 레퍼런스 구현에 가깝습니다. 일반적인 출력에는 트랜스포트가 전혀 필요하지 않습니다(stdout이 기본값이며, 추가 원시 스트림은 `destinations`로 처리할 수 있습니다). **`FileTransport`** 나 내장 로그 로테이션 기능은 제공되지 않으므로, 로테이션 쓰기 스트림과 함께 `destinations`를 사용하거나(프로덕션에서 흔히 선택하는 방식처럼) stdout에 JSON을 기록하고 OS 수준의 로그 수집기(shipper)가 파일 저장과 로테이션을 처리하도록 구성하십시오.

## `destinations` vs `transports`: 무엇을 사용할까 {#destinations-vs-transports-which-to-use}

두 방식 모두 레코드를 팬아웃하지만, 전달받는 데이터 형태와 실행 방식에 차이가 있습니다:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 전달받는 데이터 | 직렬화된 원시 JSON 청크 (`Buffer`) | 파싱된 레코드 **객체** |
| 연결 방식 | Pino `multistream` 분기 | 팬아웃 스트림 → `write(record)` |
| 스케줄링 | Pino의 multistream(사용자 스트림은 비동기 래핑) | 항상 매크로태스크로 지연 실행 |
| 오류 처리 | 예외를 던지는 `_write`가 스트림 오류로 전파됨 | 트랜스포트별 격리된 try/catch |
| 수명 주기 | 종료 시 `flushSync()` 호출(비동기 stdout 전용) | `LoggerService.flush()`에서 `flush()`를 await |
| 동적 추가 | 해당 없음 (`forRoot`에서 설정) | 초기화 시 1개 이상의 트랜스포트가 등록된 경우에만 `addTransport()` 동작 |
| 적합한 용도 | 고성능 원시 바이트 싱크(파일, 소켓) | 파싱된 객체와 오류 격리가 필요한 구조화된 싱크 |

선택 기준은 간단합니다. 스트림에서 원시 JSON 바이트가 필요한 경우(파일 로테이션, 소켓, OS 로그 수집기)에는 **`destinations`** 를 선택하십시오. 파싱된 레코드 객체가 필요하거나, 핫 패스 및 형제 싱크로부터 전달을 격리하고 싶거나, `flush()` 수명 주기 훅이 필요한 경우에는 **`transports`** 를 선택하십시오.

## 안티패턴 {#anti-patterns}

- **초기화 이후에 첫 번째 트랜스포트 추가하기.** `forRoot` 시점에 트랜스포트가 0개이면 팬아웃 스트림이 생성되지 않으므로, 이후 `addTransport()`를 호출해도 `write()`가 전달되지 않습니다. 처음부터 최소 하나 이상의 트랜스포트를 등록하십시오.
- **`write()` 내부에서 무거운 동기 작업 수행하기.** 전달 자체가 핫 패스 밖에서 이루어지더라도 블로킹 동작을 하는 트랜스포트는 해당 매크로태스크에서 이벤트 루프를 점유하게 됩니다. 데이터를 배치(batch)로 묶어 비동기적으로 전송하십시오(`flush()` 참조).
- **`destinations` 스트림에서 동기 파일 쓰기 사용하기.** 동기 쓰기는 이벤트 루프를 블로킹합니다. 비동기 스트림과 OS 수준의 로그 수집기를 함께 사용하는 것이 좋습니다.
- **구조화된 레코드를 일반 텍스트로 기록하기.** `String(log)`와 같이 변환하는 싱크는 구조화된 로깅의 이점을 무력화합니다. JSON이나 객체 구조를 그대로 유지하십시오.
- **내장 `FileTransport`나 로테이션 기능에 의존하기.** 그러한 기능은 내장되어 있지 않습니다. 로테이션 스트림과 함께 `destinations`를 사용하거나 stdout 로그를 수집기로 전송하십시오.
