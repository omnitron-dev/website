---
sidebar_position: 5
id: "ko/utilities/msgpack"
slug: "/ko/docs/utilities/msgpack"
title: "메시지팩 (msgpack)"
description: "바이너리 RPC 값을 인코딩하고, JavaScript 타입을 등록하며, MessagePack 프레임을 읽습니다."
locale: "ko"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron은 RPC 인자와 결과를 인코딩하기 위해 이 패키지를 사용합니다. 기본
직렬화 도구(serializer)는 일반 데이터를 처리하며 `Date`, `Map`, `Set`,
`BigInt`와 같은 JavaScript 값을 위한 확장 코덱을 제공합니다.

## 전송 형식 선택하기 {#why-messagepack-not-json}

피어가 바이너리 페이로드를 기대하거나 양쪽 피어가 확장 코덱을 공유하는 경우
MessagePack을 사용하세요. JSON은 사람이 읽을 수 있는 설정, 로그 및 HTTP
클라이언트에 편리합니다. 서로 다른 언어 간 경계에서는 날짜, 정수 및 확장 값의
표현 방식을 상대방 엔드포인트와 합의해야 합니다.

## 빠른 시작 {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

기본 직렬화 도구에는 이 예제에서 사용하는 확장 타입이 등록되어 있습니다.

## 내장 네이티브 타입 {#built-in-native-types}

| 타입 | Ext ID | 비고 |
| ---- | ------ | ----- |
| `Error` (하위 클래스 포함) | 126 | name + stack + message + 사용자 정의 고유 필드 |
| `Date` | 125 | uint64 밀리초(ms) 에포크 |
| `Map<K, V>` | 124 | 키는 인코딩 가능한 모든 타입 가능 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 소스 + 플래그 |
| `BigInt` | 120 | 임의 정밀도(문자열로 인코딩) |
| `Long` | 119 | `long` 라이브러리를 통한 64비트 정수 |
| `Buffer` | bin 형식 | 인코더에 전달되는 바이너리 입력입니다. 디코더는 `Uint8Array` 뷰에서도 인코딩된 바이트를 읽습니다. |

모듈을 임포트할 때 `registerCommonTypesFor()`가 기본 `serializer`에
등록하므로 `encode`/`decode`가 별도 설정 없이 이 타입들을 바로 처리합니다.

## 사용자 정의 확장 {#custom-extensions}

고유한 ID를 사용하여 `Serializer`에 자체 타입을 등록할 수 있습니다. 사용자
타입은 **1–99**를 사용합니다(100–109는 Netron용, 110–118은 내부 타입용,
119–126은 위 내장 타입용으로 예약되어 있으며 유효한 전체 범위는
0–127입니다). `encode` 콜백은 **전달된 버퍼에 기록하며**, `decode`는 해당
버퍼에서 읽어옵니다.

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

빈 `new Serializer()`는 비어 있는 상태로 시작하므로 네이티브 타입도 함께
필요하다면 `registerCommonTypesFor`를 호출하세요. 클래스 생성자 대신 사용자
정의 조건자(predicate) 검사가 필요한 값에는 `serializer.registerEncoder(id, check, encode)`와
`serializer.registerDecoder(id, decode)`를 함께 사용합니다. 이때 `SmartBuffer`에
기록하고 `void`를 반환하는 `register()`의 `encode(obj, buf)`와 달리,
`registerEncoder`의 `encode(obj)` 콜백은 인코딩된 페이로드 바이트가 담긴
**`Buffer`를 반환**해야 한다는 점에 유의하세요. 수신 측에서도 타입을 올바르게
디코딩하려면 동일한 등록이 필요합니다.

## 메시지 읽기 {#safe-decoding--trydecode}

`tryDecode`는 첫 번째 값을 읽고 `{ value, bytesConsumed }`를 반환하며,
여기서 `bytesConsumed`는 해당 인코딩된 값의 정확한 바이트 길이입니다. 입력이
불완전하거나 디코딩 오류가 발생하면 `null`을 반환합니다. 완전한 프레임에
대해 발생한 예외 오류가 필요할 때는 `decode`를 사용하세요. 호출자는 호출
사이에 입력 버퍼를 소유하며 `subarray(message.bytesConsumed)`로 남은
바이트를 슬라이스할 수 있습니다. 이 예제에서는 메시지 경계가 잘 보이도록
완전한 메시지 두 개를 사용합니다.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

최상위 `decode` 및 `tryDecode` 헬퍼는 `SmartBuffer`의 현재 읽기 오프셋도
반영합니다. 읽으면서 `SmartBuffer` 커서를 제자리에서 전진시키려면
`serializer.decode(cursor)`를 사용하세요.

## 성능 측정 {#performance}

배포하는 페이로드와 런타임을 기준으로 벤치마크를 수행하세요. 짧은 RPC 요청,
대용량 컬렉션, 등록된 확장은 서로 다른 실행 경로를 거칩니다. 이 패키지는
인코딩과 디코딩을 별도로 비교합니다. 빌드된 Omni 체크아웃 디렉터리에서
다음 명령을 실행하세요.

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

디코딩 측정은 미리 인코딩된 입력을 사용합니다. 두 리비전을 비교할 때는 Node
버전, 워크로드 및 출력 크기를 함께 기록하세요.

## 오류 왕복 처리 {#error-round-trips}

`Error`(및 표준 하위 클래스)는 내장 ext-type 126 핸들러에 의해 인코딩되며,
`name`, `message`, `stack` 및 모든 사용자 정의 **고유(own)** 필드가 그대로
유지됩니다.

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

서버 측 스택 문자열이 보존되므로 분산 디버깅에 유용합니다. 생성자는
**내장** 오류 클래스의 작은 테이블(`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`)과 대조된다는 점에
유의하세요. 사용자 정의 `class FooError extends Error`는 데이터와 `.name`을
왕복 보존하지만 다시 디코딩될 때는 `FooError`가 아닌 일반 `Error`로
복원됩니다. `Serializer`에는 `registerError` 메서드가 없습니다.

## SmartBuffer {#smartbuffer}

`./smart-buffer` 서브패스에서 내보내는 내부 자동 확장 버퍼 빌더입니다.

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

타입이 지정된 `writeXxx` / `readXxx` 메서드(UInt8/Int8, 16/32비트 BE,
`long`을 통한 64비트 BE, float/double), 커서/버퍼 헬퍼(`roffset`,
`woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()`, 그리고 정적 `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()` 생성자를 제공합니다. 자동으로 크기가 늘어나므로
사전에 크기를 지정할 필요가 없습니다.

## API 구성 {#api-surface}

| 내보내기 | 용도 |
| --- | --- |
| `encode(value)` | 공유 기본 직렬화 도구로 값 하나를 인코딩합니다. |
| `decode(bytes)` | 값을 읽거나 디코딩 오류를 발생시킵니다. |
| `tryDecode(bytes)` | 값과 정확한 `bytesConsumed`를 읽거나 `null`을 반환합니다. [메시지 읽기](#safe-decoding--trydecode)를 참고하세요. |
| `serializer` | 공유 직렬화 도구와 등록된 확장에 접근합니다. |
| `Serializer` | 이 명명된 내보내기로 독립적인 코덱 레지스트리를 생성합니다. |
| `registerCommonTypesFor(instance)` | 패키지의 공통 JavaScript 확장을 인스턴스에 등록합니다. |
| `SmartBuffer` | 바이트 시퀀스를 생성하거나 읽습니다. `@omnitron-dev/msgpack/smart-buffer`에서 임포트하세요. |

## 스택 내 사용 위치 {#where-its-used-in-the-stack}

Titan의 Netron 패킷 직렬화 도구와 Netron 브라우저 클라이언트는 각각 피어와
공유하는 코덱으로 `Serializer`를 구성합니다. 패킷 계층은 서비스 참조와
타입이 지정된 오류도 정의합니다. [Netron 직렬화](../titan/netron/serialization.md)

## 전송 규격 호환성 {#spec-compliance}

일반 객체는 열거 가능한 고유 문자열 키를 인코딩합니다. 15쌍 이하에는
`fixmap`, 16쌍부터 65,535쌍까지는 `map16`, 그보다 큰 객체에는 `map32`를
사용합니다. 양방향 테스트에서는 `@msgpack/msgpack`과 함께 65,535쌍,
65,536쌍, 70,000쌍을 검증합니다. [MessagePack 맵 형식](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map`은 확장 타입 124를 사용하며 키의 타입을 보존합니다. 다른
구현체를 사용하는 피어는 Omnitron의 확장 값에 맞는 일치하는 코덱이 필요합니다.

## JSON과의 비교 및 선택 기준 {#when-to-use-vs-json}

| MessagePack을 사용할 때 | JSON을 사용할 때 |
| --------------- | -------- |
| 타입 왕복 보존이 필요한 RPC | 브라우저에서 디버깅 가능한 HTTP API |
| 크기가 중요한 스토리지 | 설정 파일 |
| 바이너리 비중이 높은 페이로드 | 사람이 읽을 수 있는 로그 |
| 구조를 보존하는 크로스 랭귀지 통신 | 웹 표준(REST, GraphQL) |

Omnitron 자체에서는 전송 계층에 MessagePack을, 설정 및 사람이 확인하는
계층에는 JSON을 사용합니다.

## 관련 문서 {#see-also}

- [Netron 전송 계층](../frontend/netron/transports.md) — 기본 전송 형식으로 사용합니다
- [common](./common.md) — 관련 유틸리티
- [eventemitter](./eventemitter.md) — titan-events에서 함께 사용됩니다
