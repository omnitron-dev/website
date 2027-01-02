---
sidebar_position: 5
id: "ko/titan/netron/streaming"
slug: "/ko/docs/titan/netron/streaming"
title: "스트리밍"
description: "AsyncIterable 메서드, 서버 푸시, 백프레셔."
locale: "ko"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# 스트리밍 {#streaming}

Netron은 서버 스트리밍 메서드를 지원합니다. 서버에서는 `async *` 제너레이터를 작성하거나 `NetronReadableStream`을 직접 반환합니다. 메서드가 비동기 제너레이터를 반환하고 호출자가 원격에 있는 경우, 서비스 스텁은 제너레이터를 `NetronWritableStream`으로 감싸 파이핑(`stream.pipeFrom(generator)`)한 뒤 네트워크를 통해 `StreamReference`를 반환합니다(`ServiceStub.call`의 `isAsyncGenerator` 분기). 수신 측 피어는 반대편 절반을 `NetronReadableStream`으로 재구성합니다(`RemotePeer.handlePacket`의 `TYPE_STREAM`).

스트림 기본 요소는 WHATWG Web Streams API나 네이티브 비동기 이터러블이 아닌 **`readable-stream` 패키지**(유저랜드 Node.js 스트림 구현체)를 기반으로 구축되었습니다. `NetronReadableStream extends Readable` 및 `NetronWritableStream extends Writable`는 모두 `objectMode`로 동작합니다(`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron`은 `isNetronStream(value)` 가드도 내보냅니다). 수신된 스트림은 `Readable`이므로 스트림 이벤트(`.on('data')` / `.on('end')`)나 `for await`로 소비할 수 있습니다. `Readable` 자체가 비동기 이터러블이기 때문입니다. 아래 예제에서는 간결함을 위해 `for await`를 사용합니다.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

스트리밍에는 WebSocket, TCP 또는 Unix 전송 계층이 필요합니다. HTTP 전송 계층은 스트리밍 채널을 열지 않고, 대신 응답을 보내기 전에 **`async *` 제너레이터의 값을 배열로 수집**합니다(`netron/transport/http/server.ts`의 `collectAsyncGeneratorValues`). 수집 개수는 `maxAsyncGeneratorItems`(서버 옵션, 기본값 `10000`, 상수 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`)로 제한됩니다. 제너레이터가 이 한도를 초과하면 서버는 동일한 메서드에서 `PAYLOAD_TOO_LARGE` 코드와 함께 `TitanError`를 발생시킵니다. 그 밖의(`TitanError`가 아닌) 순회 실패의 경우 전체 요청을 실패시키는 대신 지금까지 수집된 부분 결과를 반환합니다. 따라서 HTTP에서는 실시간 스트림이 아닌 크기가 제한된 배치를 받게 됩니다. 진정한 스트리밍이 필요하면 WS/TCP/Unix를 사용하거나 페이지네이션을 적용하세요.

## 스트리밍 메서드 정의하기 {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

이 메서드는 비동기 제너레이터(`async *`)입니다. 각 `yield`는 클라이언트로 전송되는 값이 됩니다.

## 스트림 소비하기 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

`for await` 루프는 서버가 값을 `yield`하는 동안 계속 실행됩니다. 서버의 제너레이터가 반환하면 루프가 종료되며, 서버에서 예외가 발생하면 루프에서도 예외가 발생합니다.

## 백프레셔 {#backpressure}

백프레셔는 실제로 작동합니다. 생산자는 `NetronWritableStream`으로 감싸져 있으며, 표준 `write()` → `await once('drain')` 루프를 사용합니다. `sendPacket`이 스트림 패킷에 대해서도 소켓 전송 콜백을 대기하므로(T#43에서 수정됨), 생산자는 실제 소켓 혼잡을 감지하고 `async *` 제너레이터가 `yield` 지점에서 실질적으로 일시 정지합니다.

다만 크기 제한이 있는 버퍼는 존재합니다. 읽기 측의 재정렬 및 일시 정지된 리더 큐는 `10,000`개 패킷(`MAX_BUFFER_SIZE`)과 `16 MiB`(`DEFAULT_MAX_PACKET_SIZE`) **모두**로 상한이 제한되며, 두 한도 중 하나라도 초과하면 백프레셔 오류와 함께 **스트림을 파괴**하고, 리더의 수요가 돌아오면 `_read()`에서 버퍼 비우기를 재개합니다. 중복되거나 재전송된 패킷은 기한을 초기화하지 않고 무시되며, 유효하지 않은 인덱스, 마지막이 아닌 null 페이로드 또는 일관되지 않은 종료는 거부됩니다. `streamTimeout`은 `isLive: true` 스트림에서도 누락된 프레임 간격에 대해 적용됩니다(연속적인 라이브 스트림은 계속 무기한 유휴 상태일 수 있으며, 이후 패킷이 이전 누락 프레임의 기한을 연장할 수는 없습니다). `closeStream()`은 연속적으로 버퍼링된 패킷을 비운 뒤 간격 내에 누락된 프레임이 있으면 `streamClosed`로 스트림을 파괴하며, `forceClose()`는 전달되지 않은 버퍼링된 프레임이 남아 있으면 `streamClosed`로 파괴합니다. 또한 RPC 결과보다 청크가 먼저 도착하는 경우 `StreamReference.to`는 기존의 선행 수신자(eager receiver)를 재사용합니다. 피어당 스트림 수 상한도 있으므로, 오버플로는 발생 불가능한 상황이 아니라 처리되는 실패 모드입니다.

즉, 느린 클라이언트가 빠른 생산자의 속도를 늦출 수 있습니다. 생산자 측 드레이닝이 필요한 경우(예: 생산자가 오버플로될 수 있는 큐인 경우)에는 명시적인 드롭(drop) 또는 연결 해제 로직을 구현하세요.

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## 취소 {#cancellation}

취소는 **네트워크상에서 단방향**으로 동작하며, 그 방향이 중요합니다.

**생산자 → 소비자** 방향은 연결되어 있습니다. `NetronReadableStreamOptions`와 `NetronWritableStreamOptions` 모두 선택적 `signal?: AbortSignal`을 받습니다(이미 중단된 경우 예외를 발생시킵니다). 서버의 `NetronWritableStream`이 정상 종료(`end()`)되면 스트림 끝(EOS) 최종 청크를 전송하고, `destroy()`되거나 중단되면 명시적인 `TYPE_STREAM_CLOSE` 패킷을 전송합니다(`NetronWritableStream.finalizing`). 이때 `pipeFrom`은 블로킹된 `iterator.next()`와 `'drain'` 대기를 즉시 취소하여 멈춘 소스 때문에 정리가 지연되지 않도록 하면서 `source.destroy()` 또는 `iterator.return()`을 호출하며, 소비자 측의 읽기 스트림은 강제 종료됩니다(`RemotePeer.handlePacket`의 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`). 이 두 경로는 상호 배타적입니다. 정상 종료는 EOS 청크를 사용하고 파괴는 종료 패킷을 사용합니다(`writable-stream.ts`의 `finalizing` 가드가 둘 다 방출되는 것을 방지합니다).

**소비자 → 생산자** 방향은 연결되어 있지 *않습니다*. 수신된 스트림은 `NetronReadableStream`이며, 이 객체의 `destroy()`(`NetronReadableStream.destroy`)는 로컬에서만 정리를 수행할 뿐 생산자 측으로 패킷을 **전송하지 않습니다**. 손상되거나 파괴된 읽기 스트림이 업스트림 쓰기 스트림에 알리는 코드 경로는 존재하지 않습니다. 따라서 클라이언트가 `for await` 루프에서 깔끔하게 `break`로 빠져나와도 서버에는 신호가 전달되지 **않습니다**. 제너레이터는 끊어진 소켓에 대한 다음 `sendStreamChunk` 쓰기가 실패하거나 연결이 끊길 때까지 계속 값을 생성하며, 그 시점에 `pipeFrom`이 오류를 잡아 쓰기 스트림을 파괴합니다. 클라이언트의 `break`만으로 서버 측이 즉각 정리될 것이라고 기대하지 마세요. 정리는 즉시가 아니라 쓰기 실패에 의해 결과적으로 이루어지는 것으로 간주해야 합니다.

쓰기 측이 실패하거나 연결이 끊길 때 제너레이터가 해제(unwind)되므로, 리소스는 항상 `finally` 블록에서 해제하세요.

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

결정론적인 취소가 필요하다면 이터레이터 정리에 의존하지 말고 서비스에 클라이언트가 호출할 수 있는 명시적인 "unsubscribe" 또는 "stop" 메서드를 제공하세요.

## 재연결 {#reconnection}

WebSocket은 자동으로 재연결됩니다(클라이언트에서 설정 가능). 재연결 시 **스트림은 이어서 재개되지 않으므로** 클라이언트가 다시 구독해야 합니다. 이는 의도된 동작입니다. 서버는 클라이언트가 무엇을 놓쳤는지 알 수 없기 때문입니다.

재개 가능한 스트림을 구현하려면 계약(contract)에서 체크포인트를 받도록 설계해야 합니다.

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

클라이언트는 재개할 때 마지막으로 확인한 ID를 전달합니다.

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## 양방향 스트리밍 {#bidirectional-streaming}

단일 메서드용 *duplex* 편의 문법은 없습니다. 즉, 하나의 메서드가 양방향 채널 하나를 반환하지는 않습니다. 하지만 전이중(full-duplex) 통신을 위한 기본 요소는 갖추어져 있습니다. `NetronWritableStream`은 **클라이언트→서버** 방향으로 스트리밍하며, 스트림(읽기 또는 쓰기)을 **메서드 인자로 전달**할 수 있습니다. Netron은 이를 스트림 참조로 직렬화한 뒤 반대편에서 활성 스트림으로 재구성합니다.

따라서 공동 편집이나 멀티플레이어 게임 같은 전이중 프로토콜을 구현하려면 단방향 스트림을 조합하면 됩니다. 서버→클라이언트 스트림을 반환하거나 클라이언트→서버 스트림을 인자로 전달하고, 또는 두 방식을 함께 사용하세요.

## 성능 {#performance}

각 스트림에는 다음이 사용됩니다.

- 지속적인 연결(WS / TCP / Unix)
- 스트림별 메시지 상관관계(correlation) ID
- 양쪽의 비동기 이터레이터

`yield`당 비용은 단항(unary) 호출과 동일하며(msgpack 인코딩 + 쓰기), 처리량은 전송 계층의 한계에 의해 결정됩니다.

## 안티패턴 {#anti-patterns}

- **사소한 값의 스트림 반환.** `yield`당 문자열 하나씩만 보내는 스트림은 메시지당 오버헤드가 페이로드보다 커서 비효율적입니다. 가능한 한 배열로 묶어(batch) 전송하세요.
- **리소스 해제를 위한 `finally` 누락.** 모든 스트림은 취소 시 리소스를 정리해야 합니다. 이를 누락하면 재연결이 반복될수록 누수가 누적됩니다.
- **무제한 버퍼.** 백프레셔 없이 값을 버퍼링하지 마세요. 소스 이터레이터에서 직접 `yield`하고 전송 계층이 백프레셔를 적용하도록 맡기세요.
- **폴링으로 충분한 경우에 스트리밍 사용.** 30초마다 한 번 값을 생성하는 스트림은 상태만 더 많은 폴링과 다를 바 없습니다. 타이머로 호출하는 단항 메서드를 사용하세요.
