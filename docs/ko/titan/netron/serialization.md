---
sidebar_position: 7
id: "ko/titan/netron/serialization"
slug: "/ko/docs/titan/netron/serialization"
title: "직렬화"
description: "유선 형식으로서의 msgpack — 타입, 커스텀 코덱, 재정의 시점."
locale: "ko"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# 직렬화 {#serialization}

Netron은 RPC 인자, 결과 및 오류를 `@omnitron-dev/msgpack`으로 인코딩합니다.
일반 값은 MessagePack 유선 형식을 사용합니다. JavaScript 타입과 Netron 서비스
참조는 양쪽 피어가 합의한 확장 코드를 사용합니다. Titan과 Netron
브라우저 클라이언트는 이러한 값에 대해 동일한 유선 계약을 구성합니다.
[MessagePack 및 유선 호환성](../../utilities/msgpack.md#spec-compliance)

## 직렬화기가 기본적으로 처리하는 타입 {#what-the-serializer-handles-natively}

| 타입 | 유선 형식 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 0 값의 1바이트를 포함하는 확장 0 |
| `boolean` | true / false |
| `number` | int (8/16/32/64) 또는 float (32/64) |
| `string` | 길이 접두사가 붙은 utf-8 |
| `Buffer` | bin (원시 바이트) |
| 일반 객체 | map |
| 배열 | array |

그 외의 모든 것(`Date`, `BigInt`, `Map`, `Set`, 커스텀 클래스)은
*등록된 타입*(아래 참고)을 통해 처리됩니다.

## Titan이 기본 제공하는 등록 타입 {#registered-types-titan-ships}

등록된("확장") 타입은 `encode`/`decode` 콜백과 짝지어진 단일 바이트 코드입니다.
코드는 `0..127` 범위의 단일 바이트이며, 등록 맵(`packages/msgpack/src/index.ts`의 `registerCommonTypesFor`)은
이 범위를 다음과 같이 분할합니다.

- **`119..126`** — 표준 라이브러리 / 런타임 타입(공통 타입 등록).
- **`110..118`** — 예약됨(`TitanError`는 Titan 유선 계층에 의해 이 범위의 `110`에 등록됩니다).
- **`100..109`** — Netron 자체 프록시/스트림 배선.
- **`1..99`** — 사용자 커스텀 타입을 위해 자유롭게 사용할 수 있는 범위.

`registerCommonTypesFor`(`packages/msgpack/src/index.ts`)가 등록하는 공통 타입은 다음과 같습니다.

| 타입 | 코드 | 유선 형식 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | 부호 없음 플래그 + 64비트 정수(`long` 패키지) |
| `BigInt` | `120` | 10진수 문자열로 인코딩됨 |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | 크기 접두사 + 각 값 |
| `Map` | `124` | 크기 접두사 + 각 `key`, `value` |
| `Date` | `125` | `UInt64` 형식의 에포크 밀리초(ISO 아님) |
| `Error` | `126` | 표준 오류 ID + `name` / `stack` / `message` + 고유 커스텀 필드 |

(`122`는 예약되어 있으며 사용되지 않습니다.)

Titan 유선 계층(`packages/titan/src/netron/packet/serializer.ts`)은 나머지를 등록합니다.

| 타입 | 코드 | 비고 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 클래스 + 코드를 보존하는 전체 구조화 오류 |
| `Definition` | `109` | 서비스 정의 메타데이터(내부용) |
| `Reference` | `108` | 서비스 참조(내부 프록시 배선) |
| `StreamReference` | `107` | 스트림 핸들(내부용; [스트리밍](./streaming.md) 참고) |

`TitanError`(코드 `110`)는 타입이 지정된 오류가 유선상으로 온전하게 전달되도록 합니다.
이는 일반 `Error` 핸들러(`126`)보다 먼저 핸들러가 확인되도록 하기 위해 공통 타입보다
**먼저** 등록됩니다(`packages/titan/src/netron/packet/serializer.ts`) — `TitanError`는
`Error`를 확장하므로 더 구체적인 코덱이 우선해야 합니다. 디코딩 시에는 `code`, `message`,
추적 필드, `cause` 체인 및 하위 클래스별 필드(`serviceId`, `requiredPermission`,
`retryAfter` 등)를 포함하여 일치하는 오류를 재구성합니다. 스택 트레이스는
서버 내부 경로 유출을 방지하기 위해 **기본적으로 유선에서 생략됩니다**(`packages/titan/src/netron/packet/serializer.ts`의
`includeStackTraces`, 보안 정책 T#38). 개발 도구는 `getSerializerErrorOptions()` 및
`setSerializerErrorOptions({ includeStackTraces: true })`를 통해 이를 검사하거나 선택적으로 활성화할 수 있습니다.

## 커스텀 타입 {#custom-types}

수신 측에서 클래스 정체성을 보존하여 도메인 타입을 그 자체로 전송하려면 공유 `serializer`에
타입을 등록하십시오. 시그니처는 **위치 기반(positional)**입니다.

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode`는 반드시
`0..127` 범위여야 하며 그렇지 않으면 `register`가 `RangeError`를 발생시킵니다. `100..126`은
예약되어 있으므로(위 표 참고) **`1..99`** 사용자 대역에서 선택하십시오. `encode` 콜백은
`(value, buf) => void`이며 `decode` 콜백은 재구성된 값을 반환합니다. `buf`는
`SmartBuffer`입니다. `serializer.encode(field, buf)`로 필드를 쓰고 **동일한 순서**로
`serializer.decode(buf)`로 다시 읽으십시오(또는 내장 `Date` 코덱이
`writeUInt64BE`/`readUInt64BE`로 처리하는 것처럼 버퍼의 타입별 프리미티브를 직접 사용하십시오).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

양쪽 피어는 확장 코드와 필드의 순서 및 인코딩 방식에 대해 합의해야 합니다.
각 피어는 해당 코드를 자체 생성자에 바인딩할 수 있습니다. 한쪽만 등록하거나 코드가 다르면
수신 측은 값을 재구성할 수 없습니다.

## 커스텀 코덱을 사용하지 말아야 하는 경우 {#when-not-to-use-a-custom-codec}

- **JSON 형태 데이터의 경우.** 일반 객체와 배열은 기본적으로 직렬화됩니다.
  `User` 또는 `Order`에 커스텀 코덱을 사용하면 의미는 달라지지 않으면서 오버헤드만 추가됩니다.
- **일회성 타입의 경우.** 커스텀 코덱은 인프라입니다. 단 하나의 메서드만 특정 타입을
  사용한다면 일반 객체를 전송하고 반대쪽에서 재구성하십시오.
- **피어가 독립적으로 업데이트되는 경우.** 수신 측은 알 수 없는 확장 코드를 만나면
  오류를 발생시킵니다. 새로운 확장을 보내기 전에 먼저 리더(reader)를 도입하십시오.

## 페이로드 제한 {#payload-limits}

기본 패킷 상한은 **16 MiB**(`netron/packet/index.ts`의 `DEFAULT_MAX_PACKET_SIZE`)이며,
`maxPacketSize` 옵션(`netron/transport/types.ts`의 `maxPacketSize`)을 통해 트랜스포트별로
재정의할 수 있습니다. 이는 msgpack 디코더가 실행되기 **전에** `decodePacket` 내부에서
확인되므로(같은 파일의 `decodePacket`), 너무 큰 프레임이 그에 상응하는 스크래치 할당을
강제하여 호스트에 OOM을 일으킬 수 없습니다. 제한을 초과하면 디코딩 시
`PAYLOAD_TOO_LARGE`(HTTP 413) 코드를 가진 `TitanError`가 발생합니다. 또한 TCP는
본문을 읽기 전에 *선언된* 길이를 기준으로 거부합니다(`TcpTransport`).

각 트랜스포트에는 그 위에 자체 본문/프레임 상한도 계층화되어 있습니다.
HTTP 트랜스포트는 요청 본문을 제한하며(기본값 **10 MB**; 공개 옵션 `maxRequestSize`는
바이트 `number` 또는 `'10mb'`와 같은 사람이 읽을 수 있는 문자열을 허용함 — `transport/types.ts`),
WebSocket은 자체 숫자형 `maxPayload`를 가집니다(`websocket/types.ts`). `maxPayloadBytes`
옵션은 없습니다.

더 큰 전송(파일 업로드, 대량 데이터)에는 다음을 사용하십시오.

- **스트리밍 메서드** — 하나의 큰 배열 대신 청크를 yield합니다.
- **대역 외(Out-of-band) 전송** — Netron을 통해 URL이나 스토리지 키를 전달하고,
  별도의 HTTP 경로를 통해 바이트를 가져오거나 업로드합니다.

## 왕복 타입 충실도 {#round-trip-type-fidelity}

공통 코덱은 `Date`를 에포크 밀리초로, `BigInt`를 10진수 숫자로, `Map`을 쌍 개수 다음에
인코딩된 키와 값이 오는 형식으로 인코딩합니다. `undefined`에는 자체 확장이 있습니다.
`undefined`로 설정된 필드는 디코딩 후에도 그대로 유지되며 누락된 필드나 `null`과 구별됩니다.

애플리케이션 데이터에는 일반 레코드를 사용하십시오. 커스텀 클래스의 인스턴스를 다시
생성하려면 등록된 코덱이 필요합니다. 함수 값과 순환 그래프는 일반 레코드로 전송할 수 없습니다.

## 성능 {#performance}

대표적인 요청 및 응답에 대해 인코딩과 디코딩 비용을 측정하십시오.
응답에 사용되지 않는 필드가 포함되어 있다면 인코딩하기 전에 결과를 프로젝션하십시오.
트랜스포트의 패킷 제한을 초과하는 컬렉션의 경우 스트림을 반환하십시오.
[패키지 벤치마크](../../utilities/msgpack.md#performance)

## 안티패턴 {#anti-patterns}

- **전체 DB 행 전송.** 리포지토리 조회가 모든 컬럼이 포함된 행을 반환하지만
  클라이언트는 그중 세 개만 필요한 경우입니다. 서버에서 더 작은 형태로 프로젝션하십시오.
- **문자열 ID를 `BigInt`로 처리.** msgpack `BigInt` 인코딩은 양방향 모두 문자열
  변환입니다. 값이 `Number`에 맞다면(`Number.isSafeInteger` 이내) `number`를 사용하고,
  64비트 DB ID라면 `string`을 사용하십시오.
- **오류를 일반 객체로 인코딩.** 클래스 정체성이 제거됩니다. `TitanError` 하위 클래스를
  사용하십시오. 프레임워크의 코덱이 이를 보존합니다.
