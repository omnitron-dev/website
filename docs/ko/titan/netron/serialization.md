---
sidebar_position: 7
id: "ko/titan/netron/serialization"
slug: "/ko/docs/titan/netron/serialization"
title: "직렬화"
description: "전송 포맷으로서의 msgpack — 지원 타입, 커스텀 코덱, 재정의가 필요한 시점."
locale: "ko"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# 직렬화 {#serialization}

Netron은 RPC 인자, 결과 및 오류를 `@omnitron-dev/msgpack`으로 인코딩합니다.
일반 값은 MessagePack 전송 포맷을 사용합니다. JavaScript 타입과 Netron 서비스
참조는 양쪽 피어가 합의한 확장 코드를 사용합니다. Titan과 Netron
브라우저 클라이언트는 이러한 값에 대해 동일한 전송 계약을 구성합니다.
[MessagePack 및 전송 호환성](../../utilities/msgpack.md#spec-compliance)

## 직렬화기가 기본적으로 처리하는 항목 {#what-the-serializer-handles-natively}

| 타입                | 전송 형태                              |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 0바이트 하나를 포함하는 확장 0 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) 또는 float (32/64)    |
| `string`            | 길이 접두사가 있는 utf-8               |
| `Buffer` | bin (원시 바이트) |
| 일반 객체           | map                                    |
| 배열                | array                                  |

그 외의 모든 것(`Date`, `BigInt`, `Map`, `Set`, 커스텀 클래스 등)은
아래의 *등록된 타입(registered types)*을 통해 처리됩니다.

## Titan이 기본 제공하는 등록된 타입 {#registered-types-titan-ships}

등록된("확장") 타입은 `encode`/`decode` 콜백과 쌍을 이루는 단일 바이트
코드입니다. 코드는 1바이트(`0..127`)이며, 등록 맵
(`packages/msgpack/src/index.ts`의 `registerCommonTypesFor`)은 범위를
다음과 같이 분할합니다:

- **`119..126`** — 표준 라이브러리 / 런타임 타입(공통 타입 등록).
- **`110..118`** — 예약됨(`TitanError`가 Titan 전송 계층에 의해
  `110`번에 등록됩니다).
- **`100..109`** — Netron 자체 프록시/스트림 연결.
- **`1..99`** — 사용자 커스텀 타입을 위해 자유롭게 사용할 수 있는 영역.

`registerCommonTypesFor` (`packages/msgpack/src/index.ts`)에 의해 등록되는
공통 타입은 다음과 같습니다:

| 타입    | 코드  | 전송 형태                                                       |
| ------- | ----- | --------------------------------------------------------------- |
| `Long`  | `119` | 부호 없는 플래그 + 64비트 정수 (`long` 패키지)                  |
| `BigInt`| `120` | 10진수 문자열로 인코딩                                          |
| `RegExp`| `121` | `source` + `flags`                                              |
| `Set`   | `123` | 크기 접두사 + 각 값                                             |
| `Map`   | `124` | 크기 접두사 + 각 `key`, `value`                                 |
| `Date`  | `125` | `UInt64` 형식의 에포크 밀리초 (ISO 아님)                        |
| `Error` | `126` | 표준 오류 id + `name` / `stack` / `message` + 고유 커스텀 필드  |

(`122`는 예약되어 있으며 사용되지 않습니다.)

Titan 전송 계층
(`packages/titan/src/netron/packet/serializer.ts`)은 나머지를 등록합니다:

| 타입              | 코드  | 비고                                                    |
| ----------------- | ----- | ------------------------------------------------------- |
| `TitanError`      | `110` | 클래스와 코드를 보존하는 전체 구조화된 오류             |
| `Definition`      | `109` | 서비스 정의 메타데이터 (내부용)                         |
| `Reference`       | `108` | 서비스 참조 (내부 프록시 연결)                          |
| `StreamReference` | `107` | 스트림 핸들 (내부용; [스트리밍](./streaming.md) 참조)   |

`TitanError` (코드 `110`)는 타입이 지정된 오류가 전송 과정에서 손상 없이
전달되도록 합니다. 이는 제네릭 `Error` 핸들러(`126`)보다 먼저 검사되도록
하기 위해 공통 타입 **이전에** 등록됩니다
(`packages/titan/src/netron/packet/serializer.ts`) — `TitanError`는 `Error`를
상속하므로 더 구체적인 코덱이 우선 적용되어야 합니다. 디코딩 시에는
`code`, `message`, 추적 필드, `cause` 체인 및 하위 클래스별 필드
(`serviceId`, `requiredPermission`, `retryAfter`, …)를 포함하여 일치하는
오류를 재구성합니다. 서버 내부 경로가 유출되는 것을 방지하기 위해 스택
트레이스는 **기본적으로 전송 시 생략됩니다**
(`packages/titan/src/netron/packet/serializer.ts`의 `includeStackTraces`, 보안 정책 T#38).
개발 도구는 `setSerializerErrorOptions({ includeStackTraces: true })`를 통해
이를 활성화할 수 있습니다.

## 커스텀 타입 {#custom-types}

수신 측에서 클래스 정체성을 유지한 채 도메인 타입을 그 자체로 전송하려면
공유 `serializer`에 타입을 등록하세요. 시그니처는 **위치 기반(positional)**입니다:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode`는
`0..127` 범위 내에 있어야 하며, 그렇지 않으면 `register`가 `RangeError`를
발생시킵니다. `100..126`은 예약되어 있으므로(위 표 참조)
**`1..99`** 사용자 대역에서 선택하세요. `encode` 콜백은
`(value, buf) => void`이며 `decode` 콜백은 재구성된 값을 반환합니다.
`buf`는 `SmartBuffer`입니다. `serializer.encode(field, buf)`로 필드를
기록하고 **동일한 순서로** `serializer.decode(buf)`를 사용하여 다시 읽어
들입니다(또는 내장 `Date` 코덱이 `writeUInt64BE`/`readUInt64BE`를 사용하는
것처럼 버퍼의 타입별 프리미티브를 직접 사용할 수 있습니다).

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
각 피어는 해당 코드를 자체 생성자에 바인딩할 수 있습니다. 한쪽만
등록했거나 코드가 다르면 수신 측에서 값을 재구성할 수 없습니다.

## 커스텀 코덱을 사용하지 말아야 할 때 {#when-not-to-use-a-custom-codec}

- **JSON 형태 데이터의 경우.** 일반 객체와 배열은 기본적으로 직렬화됩니다.
  `User`나 `Order`에 대한 커스텀 코덱은 의미 변화 없이 오버헤드만
  추가합니다.
- **일회성 타입의 경우.** 커스텀 코덱은 인프라스트럭처입니다. 단 하나의
  메서드만 특정 타입을 사용한다면 일반 객체를 전송하고 반대편에서
  재구성하세요.
- **피어가 독립적으로 업데이트되는 경우.** 수신 측은 알 수 없는 확장
  코드를 만나면 오류를 발생시킵니다. 새 확장을 보내기 전에 먼저
  리더(reader)를 도입하세요.

## 페이로드 제한 {#payload-limits}

기본 패킷 상한은 **16 MiB**
(`netron/packet/index.ts`의 `DEFAULT_MAX_PACKET_SIZE`)이며, `maxPacketSize`
옵션(`netron/transport/types.ts`의 `maxPacketSize`)을 통해 트랜스포트별로
재정의할 수 있습니다. 이 제한은 msgpack 디코더가 실행되기 **전에**
`decodePacket` 내부에서 확인되므로(같은 파일의 `decodePacket`), 과도하게
큰 프레임이 그에 상응하는 스크래치 할당을 유발하여 호스트에 OOM을
일으키는 것을 방지합니다. 제한을 초과하면 디코딩 시 `PAYLOAD_TOO_LARGE`
코드(HTTP 413)를 가진 `TitanError`가 발생합니다. TCP는 본문을 읽기 전에
*선언된(declared)* 길이를 기준으로 추가로 거부합니다(`TcpTransport`).

각 트랜스포트에는 그 위에 자체 본문/프레임 상한도 계층화되어 있습니다.
HTTP 트랜스포트는 요청 본문을 제한하며(기본값 **10 MB**; 공개 옵션은
`'10mb'`와 같은 사람이 읽을 수 있는 문자열 형태의 `maxRequestSize` —
`transport/types.ts`), WebSocket은 자체 숫자형 `maxPayload`
(`websocket/types.ts`)를 가집니다. `maxPayloadBytes` 옵션은 존재하지
않습니다.

더 큰 전송(파일 업로드, 대량 데이터)에는 다음을 사용하세요:

- **스트리밍 메서드** — 하나의 큰 배열 대신 청크를 yield합니다.
- **대역 외 전송(Out-of-band transfer)** — Netron을 통해 URL이나
  스토리지 키를 전달하고, 별도의 HTTP 경로를 통해 바이트를 가져오거나
  업로드합니다.

## 왕복 타입 충실도 {#round-trip-type-fidelity}

공통 코덱은 `Date`를 에포크 밀리초로, `BigInt`를 10진수 자릿수로,
`Map`을 쌍의 개수와 그 뒤에 이어지는 인코딩된 키와 값으로 인코딩합니다.
`undefined`는 자체 확장을 가집니다. `undefined`로 설정된 필드는 디코딩
후에도 그대로 남아 있으며 누락된 필드나 `null`과 구별됩니다.

애플리케이션 데이터에는 일반 레코드를 사용하세요. 커스텀 클래스는
인스턴스를 다시 생성하기 위해 등록된 코덱이 필요합니다. 함수 값과
순환 그래프는 일반 레코드로 전송할 수 없습니다.

## 성능 {#performance}

대표적인 요청과 응답에서 인코딩 및 디코딩 비용을 측정하세요.
응답에 사용되지 않는 필드가 포함되어 있다면 인코딩하기 전에 결과를
프로젝션(project)하세요. 트랜스포트의 패킷 제한을 초과하는 컬렉션의
경우 스트림을 반환하세요.
[패키지 벤치마크](../../utilities/msgpack.md#performance)

## 안티패턴 {#anti-patterns}

- **DB 행 전체 전송.** 리포지토리 조회는 모든 컬럼이 포함된 행을
  반환하지만 클라이언트는 그중 세 개만 필요로 합니다. 서버에서 더
  작은 형태로 프로젝션하세요.
- **문자열 ID를 `BigInt`로 처리.** msgpack `BigInt` 인코딩은
  양방향 모두 문자열 변환을 수행합니다. 값이 `Number` 범위
  (`Number.isSafeInteger` 이내)에 맞으면 `number`를 사용하고,
  64비트 DB ID라면 `string`을 사용하세요.
- **오류를 일반 객체로 인코딩.** 클래스 정체성이 사라집니다.
  `TitanError` 하위 클래스를 사용하세요. 프레임워크의 코덱이
  이를 보존합니다.
