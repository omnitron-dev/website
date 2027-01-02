---
sidebar_position: 3
id: "ko/titan/logging/processors"
slug: "/ko/docs/titan/logging/processors"
title: "로그 프로세서"
description: "ILogProcessor 파이프라인(변환/드롭, 자식 로거 상속)과 Pino 네이티브 redact 옵션과의 관계를 설명합니다."
locale: "ko"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# 로그 프로세서 {#log-processors}

먼저 알아둘 점: **프로세서는 핫 패스(hot-path)에서 동작하는 함수형 파이프라인입니다.**
등록된 모든 `ILogProcessor`는 루트 로거**와** 모든 자식 로거에 상속되는
Pino의 `logMethod` 훅을 통해 모든 로그 라인마다 실행됩니다.
각 프로세서는 레코드를 **변환**하거나(수정된 객체 반환)
로그를 완전히 **드롭**합니다(`null`/`undefined` 반환).
민감 정보 마스킹(redaction)에는 두 가지 동작 경로가 있습니다.
Pino의 네이티브 `redact` 옵션(단순 경로 마스킹에 권장)과
`RedactionProcessor`(임의의 변환/드롭 로직용)입니다.

## 파이프라인 실행 방식 {#how-the-pipeline-runs}

`LoggerService`는 루트 로거를 빌드할 때 이 파이프라인을 Pino의 `logMethod` 훅으로
설치합니다(`packages/titan/src/modules/logger/logger.service.ts`의
`LoggerService.initialize` 내 `logMethod` 훅). 훅이 루트 로거에 위치하므로
**모든 자식 로거가 이를 상속받으며**, 루트뿐만 아니라 어디서든 프로세서가 적용됩니다.

각 로그 호출마다 서비스는 프로세서가 보게 될 레코드를 생성하고,
각 프로세서를 순서대로 실행한 뒤, 로그를 드롭하거나(또는 변환되었을 수 있는)
필드를 다시 Pino로 전달합니다(`LoggerService.runProcessors`). 레코드 구조는 다음과 같습니다.

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

파이프라인 실행 후 `level`/`time`/`msg`는 Pino 호출 전에 제거됩니다.
이 필드들은 **Pino가 관리**하므로 Pino가 자체 값을 다시 출력하기 때문입니다
(`runProcessors` 내부). 최상위 `Error`는 Pino의 네이티브 오류 직렬화기가
계속 적용될 수 있도록 원본 객체 그대로 보존됩니다(역시 `runProcessors` 내부).

**빠른 경로(Fast path).** 등록된 프로세서가 없으면 훅은 단 한 번의
길이 확인 후 그대로 통과합니다(훅 내부의 `processors.length === 0` 조기 반환).
따라서 일반적인 경우에는 추가 비용 없이 Pino의 기본 오버헤드만 유지됩니다.

**동적 등록.** 프로세서 목록은 **매 로그마다 참조로** 읽히므로,
초기화 이후 `LoggerService.addProcessor()`를 호출하면 다음 로그 라인부터
즉시 적용됩니다(`LoggerService.addProcessor` 및 `runProcessors` 내부에서 목록 참조).
시작 시점에 `LoggerModule.forRoot({ processors })`를 통해 등록할 수도 있습니다.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## `ILogProcessor` 인터페이스 {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

프로세서는 변환된 로그 객체를 반환하거나, 레코드를 드롭하기 위해
`null`/`undefined`를 반환하는 단일 `process(log)` 메서드로 구성됩니다
(`logger.types.ts`의 `ILogProcessor` 인터페이스). 프로세서는 등록된 순서대로 실행되며,
가장 먼저 `null`/`undefined`를 반환하는 프로세서가 나머지 실행을 중단하고
아무것도 출력하지 않습니다(`runProcessors`).

## 민감 정보 마스킹(Redaction) {#redaction}

민감 정보 마스킹에는 두 가지 동작 방식이 있으므로 필요에 따라 선택하세요.

- **`redact` 옵션 (단순 경로 마스킹에 권장).** 모듈 옵션에 설정하는
  Pino 자체 마스킹 기능으로, 핫 패스 상의 Pino 직렬화 내부에서 실행됩니다.
  Pino에 최적화되어 있으며 `*` 와일드카드와 대괄호 표기법을 지원합니다.
  자세한 내용은 아래를 참고하세요.
- **프로세서 (임의의 변환/드롭 로직용).** 조건부 마스킹, 필드 간 연동 로직,
  계산된 값 추가 또는 로그 드롭이 필요할 때 `ILogProcessor` 파이프라인을
  사용합니다. 기본 제공되는 `RedactionProcessor`(아래 참고)는 그중 단순한 사례에 해당합니다.

### `redact` (Pino 네이티브) {#redact-pino-native}

`redact` 모듈 옵션을 설정합니다. `LoggerService`는 루트 로거를 빌드할 때
이 값을 Pino에 그대로 전달합니다(`LoggerService.initialize`의 `redact`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

이는 Pino 자체 마스킹 기능이므로 다음과 같은 특징을 가집니다.

- `*` 와일드카드와 대괄호 표기법(`headers["x-api-key"]`)을 포함한
  **Pino 경로 문법**을 사용합니다.
- 일치하는 값은 기본적으로 `[Redacted]`로 대체됩니다.
  `ILoggerModuleOptions`에서 `redact`는 `string[]` 타입으로 지정되어 있으므로,
  사용자 지정 마스킹 문자열이나 키 제거가 필요하다면 커스텀 `ILogProcessor`를
  사용하세요(Pino의 `{ paths, censor, remove }` 객체 형식을 전달하려면 명시적 타입 캐스팅이 필요합니다).
- 자식 로거를 포함한 모든 로그 라인에 대해 실제 핫 패스 상의
  Pino 직렬화 내부에서 실행됩니다.

`ConfigService`의 `logger.redact` 키를 통해 목록을 제공할 수도 있으며,
`LoggerService`는 시작 시 이 값을 읽습니다(`LoggerService.getConfiguration`).
**애플리케이션별로 목록을 설정하세요.** 무엇이 민감한 정보인지는 프로젝트마다 다르기 때문에
Titan은 기본적으로 아무것도 마스킹하지 않습니다(`LoggerService.initialize`의 `redact: config.redact || []`).

> **마스킹은 기본 통제 수단이 아닌 심층 방어(defence-in-depth) 수단입니다.**
> 실수로 누락된 필드를 걸러내는 역할을 할 뿐, 비밀 정보를 로그에 남겨도 된다는
> 면죄부가 아닙니다. 애초에 로그 호출에 자격 증명을 포함하지 마세요.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor`는 내보내진(exported) 클래스이며 `ILogProcessor`를 구현합니다.
생성자는 옵션 객체가 아닌 점으로 구분된 경로들의 **위치 인자** `string[]`를 받으며,
`process()`는 각 경로를 순회하여 일치하는 리프(leaf) 값을 리터럴 문자열 `'[REDACTED]'`로
대체합니다. 경로는 리터럴 점 구분 세그먼트만 지원하며, 이 클래스에서는
**`*` 와일드카드를 지원하지 않습니다**(소스: `logger.module.ts`의 `RedactionProcessor`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

`forRoot({ processors })`로 등록하면 로그를 **실제로** 마스킹하며,
다른 모든 프로세서와 마찬가지로 핫 패스에서 실행됩니다. 단순한 경로 마스킹에는
Pino의 `redact` 옵션을 우선적으로 사용하세요(Pino에 최적화되어 있으며 와일드카드 및
커스텀 마스킹 문자를 지원합니다). 조건부 로직이나 드롭 등 프로세서 파이프라인의
추가 기능이 필요할 때만 프로세서를 선택하세요.

## 그 외 로그 가공 메커니즘 {#other-shaping-mechanisms}

- 모든 로그 라인에 정적 필드를 **추가(enrich)**하려면 `base`
  (`forRoot({ base: { region, version } })`)나 `setContext(...)`를
  사용할 수도 있습니다. 두 방법 모두 Pino의 바인딩으로 흘러 들어가므로
  필드가 고정된 경우 프로세서보다 설정이 간편합니다.
- **요청별 컨텍스트**(추적 ID, 사용자 ID)를 추가하려면 **자식 로거**를
  바인딩하세요. 자세한 내용은 [자식 로거](./child-loggers.md)를 참고하세요.
  이것이 스코프별 필드를 첨부하는 관용적인 방법입니다.
- **레벨별로 필터링**하려면 레벨을 설정하세요(`forRoot({ level })` 또는
  `setLevel`). Pino가 직렬화 전에 임계값 미만 레코드를 드롭하므로,
  단순 레벨 필터링에서는 드롭 프로세서보다 비용이 적게 듭니다.

## 프리티 출력(Pretty output) {#pretty-output}

사람이 읽기 쉬운 개발용 출력은 프로세서가 아닌 Pino의 영역입니다.
모듈의 프리티 프린트 처리(pino-pretty 기반) 및 JSON과 프리티 출력 간 선택 방식은
[로깅 개요](./overview.md)를 참고하세요.

## 안티패턴 {#anti-patterns}

- **레벨 설정으로 충분한 곳에 드롭 프로세서를 사용하는 경우.** 특정 레벨 전체를
  억제하려면 `level`을 설정하세요. Pino가 직렬화 전에 임계값 미만 레코드를
  드롭하므로 `null`을 반환하는 프로세서를 실행하는 것보다 비용이 저렴합니다.
- **`process()` 내부에서 무거운 작업을 수행하는 경우.** `process()`는
  (레벨 필터 통과 후) 모든 로그 라인마다 실행됩니다. 가볍게 유지하고,
  비용이 큰 전송 작업은 핫 패스 밖에서 실행되는 [트랜스포트](./transports.md)로 넘기세요.
- **마스킹을 유일한 개인정보 보호 수단으로 삼는 경우.** 마스킹은 심층 방어 수단일 뿐입니다.
  애초에 비밀 정보를 로그에 남기지 마세요.
- **고정 필드를 위해 프로세서를 사용하는 경우.** 정적 값은 `base` 또는
  `setContext`에 두고, 스코프별 값은 전역 변환이 아니라 자식 로거에 두어야 합니다.
