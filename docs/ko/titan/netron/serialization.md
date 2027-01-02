---
sidebar_position: 7
id: "ko/titan/netron/serialization"
slug: "/ko/docs/titan/netron/serialization"
title: "직렬화"
description: "유선 포맷으로서의 msgpack — 타입, 커스텀 코덱, 오버라이드 시점."
locale: "ko"
canonicalId: "titan/netron/serialization"
canonicalSha256: "44c3763e2c3348c1"
---

# 직렬화 {#serialization}

Netron은 RPC 인자, 결과 및 오류를 `@omnitron-dev/msgpack`으로 인코딩합니다.
일반 값은 MessagePack 유선 포맷을 사용합니다. JavaScript 타입과 Netron 서비스
참조는 양쪽 피어가 합의한 확장 코드를 사용합니다. Titan과 Netron
브라우저 클라이언트는 이러한 값에 대해 동일한 유선 계약을 구성합니다.
[MessagePack 및 유선 호환성](../../utilities/msgpack.md#spec-compliance)

## 직렬화기가 기본적으로 처리하는 항목 {#what-the-serializer-handles-natively}

| 타입                | 유선 형식                              |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 0바이트 1개를 포함하는 확장 0 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) 또는 float (32/64)      |
| `string`            | 길이 접두사가 붙은 utf-8               |
| `Buffer` | bin (원시 바이트) |
| 일반 객체           | map                                    |
| 배열                | array                                  |

그 외의 모든 것(`Date`, `BigInt`, `Map`, `Set`, 커스텀 클래스 등)은
아래의 *등록된 타입*을 통해 처리됩니다.

## Titan이 제공하는 등록된 타입 {#registered-types-titan-ships}

등록된("확장") 타입은 `encode`/`decode` 콜백과 쌍을 이루는 단일 바이트 코드입니다.
코드는 `0..127` 범위의 단일 바이트이며, 등록 맵(`packages/msgpack/src/index.ts`의
`registerCommonTypesFor`)은 이 범위를 다음과 같이 분할합니다:

- **`119..126`** — 표준 라이브러리 / 런타임 타입(공통 타입 등록).
- **`110..118`** — 예약됨(`TitanError`가 Titan 유선 계층에 의해 `110`에 등록됩니다).
- **`100..109`** — Netron 자체 프록시/스트림 연결용.
- **`1..99`** — 사용자 커스텀 타입용으로 자유롭게 사용 가능.

`registerCommonTypesFor`(`packages/msgpack/src/index.ts`)가 등록하는 공통 타입:

| 타입    | 코드  | 유선 형식                                                       |
| ------- | ----- | --------------------------------------------------------------- |
| `Long`  | `119` | 부호 없음 플래그 + 64비트 int(`long` 패키지)                 |
| `BigInt`| `120` | 10진수 문자열로 인코딩됨                                     |
| `RegExp`| `121` | `source` + `flags`                                              |
| `Set`   | `123` | 크기 접두사 + 각 값                                        |
| `Map`   | `124` | 크기 접두사 + 각 `key`, `value`                               |
| `Date`  | `125` | `UInt64` 형식의 에포크 밀리초(ISO 아님)                              |
| `Error` | `126` | 표준 오류 ID + `name` / `stack` / `message` + 자체 커스텀 필드 |

(`122`는 예약되어 있으며 사용되지 않습니다.)

Titan 유선 계층(`packages/titan/src/netron/packet/serializer.ts`)은 나머지를 등록합니다:

| 타입              | 코드  | 비고                                              |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError`      | `110` | 클래스와 코드를 보존하는 전체 구조화 오류     |
| `Definition`      | `109` | 서비스 정의 메타데이터(내부용)             |
| `Reference`       | `108` | 서비스 참조(내부 프록시 연결)           |
| `StreamReference` | `107` | 스트림 핸들(내부용; [스트리밍](./streaming.md) 참조) |

`TitanError`(코드 `110`)는 타입이 지정된 오류가 유선을 통해 손실 없이 전달되도록 합니다.
`TitanError`는 `Error`를 확장하므로 더 구체적인 코덱이 우선 적용되어야 하며,
이를 위해 일반 `Error` 핸들러(`126`)보다 **먼저** 핸들러가 확인되도록
공통 타입보다 앞서 등록됩니다(`packages/titan/src/netron/packet/serializer.ts`).
디코딩 시 `code`, `message`, 추적 필드, `cause` 체인 및 하위 클래스별 필드(`serviceId`,
`requiredPermission`, `retryAfter`, …)를 포함하여 일치하는 오류를 재구성합니다.
서버 내부 경로가 유출되는 것을 방지하기 위해 스택 트레이스는 **기본적으로 유선상에서 생략됩니다**
(`packages/titan/src/netron/packet/serializer.ts`의 `includeStackTraces`, 보안 정책 T#38).
내부 진단용 `getSerializerErrorOptions()` 및 `setSerializerErrorOptions({ includeStackTraces: true })`
헬퍼는 `netron/packet/serializer.ts`에 존재하며, `v0.4.47` 기준 `@omnitron-dev/titan/netron`에서
다시 내보내지 않습니다.

## 커스텀 타입 {#custom-types}

수신 측에서도 클래스 정체성을 유지한 채 그대로 전송하려는 도메인 타입이 있다면,
공유 `serializer`에 타입을 등록하세요. 시그니처는 **위치 기반(positional)**입니다:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode`는 반드시
`0..127` 범위여야 하며, 그렇지 않으면 `register`가 `RangeError`를 발생시킵니다.
`100..126`은 예약되어 있으므로(위 표 참조) **`1..99`** 사용자 대역에서 선택하세요.
`encode` 콜백은 `(value, buf) => void` 형태이며, `decode` 콜백은 재구성된 값을 반환합니다.
`buf`는 `SmartBuffer`입니다. `serializer.encode(field, buf)`로 필드를 쓰고,
**동일한 순서**로 `serializer.decode(buf)`를 사용해 필드를 다시 읽으세요(또는 내장
`Date` 코덱이 `writeUInt64BE`/`readUInt64BE`를 사용하는 것처럼 버퍼의 타입이 지정된 기본 메서드를 직접 사용하세요).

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

양쪽 피어는 확장 코드와 필드의 순서 및 인코딩 방식에 대해 합의해야 합니다. 각 피어는 해당 코드를 자체 생성자에 바인딩할 수 있습니다. 한쪽만 등록했거나 코드가 다르면 수신 측에서 값을 재구성할 수 없습니다.

## 커스텀 코덱을 사용하지 말아야 할 때 {#when-not-to-use-a-custom-codec}

- **JSON 형태 데이터의 경우.** 일반 객체와 배열은 기본적으로 직렬화됩니다. `User`나 `Order`에 커스텀 코덱을 사용하면 의미상 변화 없이 오버헤드만 추가됩니다.
- **일회성 타입의 경우.** 커스텀 코덱은 인프라입니다. 단 하나의 메서드에서만 사용하는 타입이라면 일반 객체를 전송하고 반대편에서 재구성하세요.
- **피어가 독립적으로 업데이트되는 경우.** 수신 측은 알 수 없는 확장 코드를 만나면 오류를 발생시킵니다. 새로운 확장을 전송하기 전에 먼저 리더(reader)를 도입하세요.

## 페이로드 제한 {#payload-limits}

기본 패킷 상한은 **16 MiB**(`netron/packet/index.ts`의 `DEFAULT_MAX_PACKET_SIZE`)이며,
트랜스포트별로 `maxPacketSize` 옵션(`netron/transport/types.ts`의 `maxPacketSize`)을 통해
오버라이드할 수 있습니다. 이 제한은 msgpack 디코더가 실행되기 **전에** `decodePacket`
내부에서 확인되므로(같은 파일의 `decodePacket`), 허용 크기를 초과한 프레임으로 인해
동일한 크기의 임시 할당이 발생하여 호스트가 OOM 상태에 빠지는 것을 방지합니다.
제한을 초과하면 디코딩 시 `PAYLOAD_TOO_LARGE` 코드(HTTP 413)의 `TitanError`가 발생합니다.
TCP는 본문을 읽기 전에 *선언된* 길이를 기준으로 추가 거부를 수행합니다(`TcpTransport`).

각 트랜스포트는 그 위에 자체 본문/프레임 상한을 겹쳐 적용합니다. HTTP 트랜스포트는
요청 본문을 제한하고(기본값 **10 MB**; 공개 옵션 `maxRequestSize`는 바이트 단위 `number` 또는
`'10mb'`와 같은 사람이 읽을 수 있는 문자열을 허용 — `transport/types.ts`),
WebSocket은 자체 숫자형 `maxPayload`(`websocket/types.ts`)를 가집니다.
`maxPayloadBytes` 옵션은 존재하지 않습니다.

더 큰 전송(파일 업로드, 대량 데이터)의 경우 다음을 사용하세요:

- **스트리밍 메서드** — 하나의 거대한 배열 대신 청크 단위로 yield합니다.
- **대역 외(Out-of-band) 전송** — Netron을 통해 URL이나 스토리지 키를 전달하고, 별도의 HTTP 경로로 바이트를 가져오거나 업로드합니다.

## 왕복 타입 충실도 {#round-trip-type-fidelity}

공통 코덱은 `Date`를 에포크 밀리초로, `BigInt`를 10진수 숫자로, `Map`을 쌍 개수에 이은
인코딩된 키와 값으로 인코딩합니다. `undefined`는 자체 확장을 가집니다. `undefined`로
설정된 필드는 디코딩 후에도 그대로 존재하며, 누락된 필드나 `null`과 구별할 수 있습니다.

애플리케이션 데이터에는 일반 레코드(plain record)를 사용하세요. 커스텀 클래스의 인스턴스를
재생성하려면 등록된 코덱이 필요합니다. 함수 값과 순환 그래프는 일반 레코드로 전송할 수 없습니다.

## 성능 {#performance}

대표적인 요청과 응답에서 인코딩 및 디코딩 비용을 측정하세요.
응답에 사용되지 않는 필드가 포함되어 있다면 인코딩하기 전에 결과를 필요한 형태만 추려내세요(project).
트랜스포트의 패킷 제한을 초과하는 컬렉션의 경우 스트림을 반환하세요.
[패키지 벤치마크](../../utilities/msgpack.md#performance)

## 안티패턴 {#anti-patterns}

- **DB 행 전체를 그대로 전송하기.** 리포지토리 조회는 모든 컬럼이 포함된 행을 반환하지만, 클라이언트는 그중 세 개만 필요합니다. 서버에서 더 작은 형태로 추려내세요.
- **문자열 ID를 `BigInt`로 처리하기.** msgpack의 `BigInt` 인코딩은 양방향 모두 문자열 변환을 거칩니다. 값이 `Number` 범위(`Number.isSafeInteger` 이내)에 들어간다면 `number`를 사용하고, 64비트 DB ID라면 `string`을 사용하세요.
- **오류를 일반 객체로 인코딩하기.** 클래스 정체성이 사라집니다. `TitanError` 하위 클래스를 사용하면 프레임워크의 코덱이 이를 보존합니다.
