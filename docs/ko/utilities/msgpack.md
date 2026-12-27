---
sidebar_position: 5
id: "ko/utilities/msgpack"
slug: "/ko/docs/utilities/msgpack"
title: "msgpack 유틸리티"
description: "바이너리 RPC 값을 인코딩하고, JavaScript 타입을 등록하며, MessagePack 프레임을 읽습니다."
locale: "ko"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron은 RPC 인자와 결과를 인코딩할 때 이 패키지를 사용합니다. 기본 직렬화기(serializer)는 일반 데이터를 처리하며 `Date`, `Map`, `Set`, `BigInt` 같은 JavaScript 값을 위한 확장 코덱을 제공합니다.

## 전송 포맷 선택 {#why-messagepack-not-json}

피어(peer)가 바이너리 페이로드를 기대하거나 양쪽 피어가 확장 코덱을 공유하는 경우 MessagePack을 사용하세요. 사람이 읽을 수 있는 설정 파일, 로그, HTTP 클라이언트에는 JSON이 편리합니다. 서로 다른 언어 간의 경계에서는 날짜, 정수, 확장 값의 표현 방식에 대해 상대 엔드포인트와 사전에 합의해야 합니다.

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

기본 직렬화기는 이 예제에서 사용된 확장 타입들을 기본적으로 등록합니다.

## 내장 네이티브 타입 {#built-in-native-types}

| 타입 | 확장 ID | 비고 |
| ---- | ------ | ----- |
| `Error` (하위 클래스 포함) | 126 | name + stack + message + 사용자 정의 자체(own) 필드 |
| `Date` | 125 | uint64 밀리초(ms) 에포크 |
| `Map<K, V>` | 124 | 키로 인코딩 가능한 모든 타입 사용 가능 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 소스(source) + 플래그(flags) |
| `BigInt` | 120 | 임의 정밀도(문자열로 인코딩됨) |
| `Long` | 119 | `long` 라이브러리를 통한 64비트 정수 |
| `Buffer` | bin 포맷 | 인코더에 전달되는 바이너리 입력입니다. 디코더는 `Uint8Array` 뷰에서도 인코딩된 바이트를 읽습니다. |

모듈을 임포트할 때 `registerCommonTypesFor()`가 기본 `serializer`에 이 타입들을 등록하므로, `encode`/`decode`에서 별도 설정 없이 바로 처리할 수 있습니다.

## 사용자 정의 확장 {#custom-extensions}

고유 ID를 사용하여 `Serializer`에 사용자 정의 타입을 등록할 수 있습니다. 사용자 타입은 **1–99**를 사용합니다(100–109는 Netron용, 110–118은 내부 타입용, 119–126은 위의 내장 타입용으로 예약되어 있으며 유효 범위는 0–127입니다). `encode` 콜백은 **제공된 버퍼에 데이터를 쓰고**, `decode` 콜백은 버퍼에서 데이터를 읽습니다:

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

빈 `new Serializer()`는 아무 타입도 등록되지 않은 상태로 시작하므로, 네이티브 타입도 함께 필요하다면 `registerCommonTypesFor`를 호출하세요. 수신 측에서도 해당 타입을 올바르게 디코딩하려면 동일한 등록이 필요합니다.

## 메시지 읽기 {#safe-decoding--trydecode}

`tryDecode`는 첫 번째 값을 읽습니다. 입력이 불완전하거나 디코딩 오류가 발생하면 `null`을 반환합니다. 완전한 프레임에 대한 오류 정보가 필요하다면 `decode`를 사용하세요. 호출 간 입력 버퍼의 소유권은 호출자에게 있습니다.

`main` 브랜치에서 `bytesConsumed`는 인코딩된 첫 번째 값의 길이입니다. 호출자는 남은 바이트를 보관해 두었다가 다음 읽기 작업에 사용할 수 있습니다. 다음 예제는 경계가 명확히 드러나도록 두 개의 완전한 메시지를 사용합니다.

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

npm `0.4.12` 버전에서는 `tryDecode`에 한 번에 하나의 완전한 프레임만 전달하세요. 해당 릴리스는 전달된 버퍼 전체의 길이를 보고합니다. `main`에서는 최상위 헬퍼 함수들이 `SmartBuffer`의 현재 읽기 오프셋도 반영합니다. 읽으면서 커서를 전진시키려면 `serializer.decode(cursor)`를 사용하세요.

## 성능 측정 {#performance}

실제 배포하는 페이로드와 런타임 환경에서 벤치마크를 수행하세요. 짧은 RPC 요청, 대규모 컬렉션, 등록된 확장 타입은 각각 다른 코드 경로를 실행합니다. 이 패키지는 인코딩과 디코딩을 별도로 비교합니다. 빌드된 Omni 체크아웃 환경에서 다음 명령어를 실행하세요.

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

`main`에서의 디코딩 측정은 사전 인코딩된 입력을 사용합니다. 두 리비전을 비교할 때는 Node 버전, 워크로드, 출력 크기를 함께 기록하세요.

## 에러 왕복 직렬화 {#error-round-trips}

`Error`(및 표준 하위 클래스)는 내장 확장 타입 126 핸들러로 인코딩되며, `name`, `message`, `stack`은 물론 사용자 정의 **자체(own)** 필드까지 모두 보존됩니다:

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

서버 측 스택 문자열이 그대로 보존되므로 분산 환경 디버깅에 유용합니다. 참고로 생성자는 **내장** 에러 클래스 테이블(`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`)과만 매칭됩니다. 따라서 사용자 정의 `class FooError extends Error`는 데이터와 `.name` 속성이 왕복 보존되지만, `FooError`가 아닌 일반 `Error` 인스턴스로 디코딩됩니다. `Serializer`에는 `registerError` 메서드가 없습니다.

## SmartBuffer {#smartbuffer}

`./smart-buffer` 하위 경로에서 내보내는 내부 자동 확장 버퍼 빌더입니다:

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

타입이 지정된 `writeXxx` / `readXxx` 메서드(`UInt8`/`Int8`, 16/32비트 BE, `long`을 통한 64비트 BE, `float`/`double`)와 함께 `toBuffer()`, `getRemainingBuffer()`, 그리고 정적 생성자 `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`를 제공합니다. 버퍼가 자동으로 확장되므로 사전에 크기를 지정할 필요가 없습니다.

## API 구성 {#api-surface}

| 내보내기(Export) | 용도 |
| --- | --- |
| `encode(value)` | 공유 기본 직렬화기로 하나의 값을 인코딩합니다. |
| `decode(bytes)` | 값을 읽거나 디코딩 오류를 throw합니다. |
| `tryDecode(bytes)` | 값과 소비된 길이를 읽거나 `null`을 반환합니다. 릴리스별 프레이밍 동작은 [메시지 읽기](#safe-decoding--trydecode)를 참고하세요. |
| `serializer` | 공유 직렬화기와 등록된 확장 타입에 접근합니다. |
| `Serializer` | 독립적인 코덱 레지스트리를 생성할 때 사용하는 이름 있는 내보내기(named export)입니다. |
| `registerCommonTypesFor(instance)` | 패키지의 공통 JavaScript 확장 타입들을 해당 인스턴스에 등록합니다. |
| `SmartBuffer` | 바이트 시퀀스를 생성하거나 읽습니다. `@omnitron-dev/msgpack/smart-buffer`에서 임포트하세요. |

## 스택 내 사용 위치 {#where-its-used-in-the-stack}

Titan의 Netron 패킷 직렬화기와 Netron 브라우저 클라이언트는 각각 피어 간에 공유하는 코덱으로 `Serializer`를 구성합니다. 패킷 계층에서는 서비스 참조와 타입이 지정된 에러도 함께 정의합니다. [Netron 직렬화](../titan/netron/serialization.md)

## 유선 호환성 {#spec-compliance}

일반 객체는 열거 가능한 자체(own) 문자열 키를 인코딩합니다. `main`에서는 최대 15쌍까지 `fixmap`, 16~65,535쌍은 `map16`, 그보다 큰 객체는 `map32`를 사용합니다. `@msgpack/msgpack`과의 양방향 테스트에서는 65,535쌍, 65,536쌍, 70,000쌍의 경우를 검증합니다. 65,535쌍을 초과하는 맵을 송수신하는 모든 Omnitron 피어에는 `main`의 수정 사항이 필요합니다. [MessagePack 맵 포맷](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map`은 확장 ID 124를 사용하며 키의 타입을 보존합니다. 다른 구현체를 사용하는 피어는 Omnitron의 확장 값에 맞는 코덱을 갖추어야 합니다.

## JSON과의 비교 및 사용 시점 {#when-to-use-vs-json}

| MessagePack 사용 | JSON 사용 |
| --------------- | -------- |
| 타입의 왕복 보존이 필요한 RPC | 브라우저에서 디버깅 가능한 HTTP API |
| 크기가 중요한 스토리지 | 설정 파일 |
| 바이너리 비중이 높은 페이로드 | 사람이 읽을 수 있는 로그 |
| 구조를 보존하는 언어 간 통신 | 웹 표준 (REST, GraphQL) |

Omnitron 자체 기준으로는 전송 계층에 MessagePack을, 설정 및 사람의 직접 확인 계층에는 JSON을 사용합니다.

## 관련 문서 {#see-also}

- [Netron 전송 계층](../frontend/netron/transports.md) — 기본 전송 포맷으로 이 패키지를 사용합니다
- [common](./common.md) — 형제 유틸리티
- [eventemitter](./eventemitter.md) — titan-events에서 함께 사용됩니다
