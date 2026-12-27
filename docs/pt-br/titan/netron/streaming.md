---
sidebar_position: 5
id: "pt-br/titan/netron/streaming"
slug: "/pt-br/docs/titan/netron/streaming"
title: "Streaming de dados"
description: "Métodos AsyncIterable, push do servidor e contrapressão."
locale: "pt-br"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Streaming de dados {#streaming}

O Netron oferece suporte a métodos de streaming no servidor. No servidor, você escreve um gerador `async *` (ou retorna uma `NetronReadableStream` diretamente). Quando um método retorna um gerador assíncrono e o chamador é remoto, o stub de serviço encapsula o gerador em uma `NetronWritableStream` e faz o pipe (`stream.pipeFrom(generator)`), retornando uma `StreamReference` pela rede (a ramificação `isAsyncGenerator` de `ServiceStub.call`). O par receptor reconstrói a outra metade como uma `NetronReadableStream` (`TYPE_STREAM` em `RemotePeer.handlePacket`).

As primitivas de stream são construídas sobre o **pacote `readable-stream`** (a implementação userland de streams do Node.js), e não sobre a API WHATWG Web Streams nem sobre iteráveis assíncronos nativos: `NetronReadableStream extends Readable` e `NetronWritableStream extends Writable`, ambas em `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`). Como a stream recebida é uma `Readable`, você pode consumi-la tanto com eventos de stream (`.on('data')` / `.on('end')`) quanto com `for await` — uma `Readable` é assincronamente iterável. Os exemplos abaixo usam `for await` por brevidade.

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

O streaming requer transporte WebSocket, TCP ou Unix. O transporte HTTP não abre um canal de streaming — em vez disso, ele **coleta um gerador `async *` em um array** antes de enviar a resposta (`collectAsyncGeneratorValues` em `netron/transport/http/server.ts`). A coleta é limitada por `maxAsyncGeneratorItems` (uma opção do servidor, padrão `10000`, a constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Quando o gerador excede esse limite, o servidor lança um `TitanError` com o código `PAYLOAD_TOO_LARGE` (a partir desse mesmo método); outras falhas de iteração (que não sejam `TitanError`) retornam os resultados parciais coletados até o momento, em vez de falhar a requisição inteira. Portanto, via HTTP você obtém um lote limitado, não uma stream em tempo real — use WS/TCP/Unix para streaming real ou utilize paginação.

## Definindo um método de streaming {#defining-a-streaming-method}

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

O método é um gerador assíncrono (`async *`). Cada `yield` se torna um valor enviado ao cliente.

## Consumindo uma stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

O loop `for await` é executado enquanto o servidor produzir valores. Quando o gerador do servidor retorna, o loop termina. Se o servidor lançar uma exceção, o loop também lança.

## Contrapressão (Backpressure) {#backpressure}

A contrapressão é real. O produtor é encapsulado em uma `NetronWritableStream`, que usa o loop padrão `write()` → `await once('drain')`; como `sendPacket` aguarda o callback de envio do socket também para pacotes de stream (corrigido em T#43), o produtor sente o congestionamento real do socket e o gerador `async *` pausa efetivamente no `yield`.

Existem, porém, buffers limitados: o lado de leitura mantém um buffer de reordenação (`MAX_BUFFER_SIZE`, 10.000 chunks) e **destrói a stream** com um erro de contrapressão caso ele transborde, além de haver limites na quantidade de streams por par. Portanto, o transbordamento é um modo de falha tratado, não uma impossibilidade.

Isso significa que um cliente lento pode desacelerar um produtor rápido. Se você precisar de drenagem no lado do produtor (por exemplo, quando o produtor é uma fila que vai transbordar), implemente uma lógica explícita de descarte ou desconexão:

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

## Cancelamento {#cancellation}

O cancelamento é **unidirecional na rede**, e a direção importa.

A direção **produtor → consumidor** é conectada. Quando a `NetronWritableStream` do servidor termina (`end()`), ela envia um chunk final de fim de stream; quando sofre `destroy()`, envia um pacote explícito `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), e a stream de leitura do consumidor reage forçando o fechamento (`TYPE_STREAM_CLOSE` em `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Os dois são mutuamente exclusivos — um encerramento gracioso usa o chunk EOS, e uma destruição usa o pacote de fechamento (a guarda `finalizing` em `writable-stream.ts` impede a emissão de ambos).

A direção **consumidor → produtor** *não* é conectada. A stream recebida é uma `NetronReadableStream`, e o seu `destroy()` (`NetronReadableStream.destroy`) faz o encerramento apenas localmente — ele **não** envia nenhum pacote de volta ao produtor. Não há nenhum caminho de código em que uma stream de leitura quebrada/destruída notifique a stream de escrita a montante. Portanto, um `break` limpo do cliente para sair do loop `for await` **não** sinaliza o servidor: o gerador continua sendo consumido até que a próxima escrita de `sendStreamChunk` falhe no socket inativo (ou a conexão caia), momento em que `pipeFrom` captura o erro e destrói a stream de escrita. Não dependa de um encerramento imediato no servidor a partir de um `break` do cliente — trate o encerramento como eventual, disparado pela falha de escrita, e não imediato.

Como o gerador *é* desenrolado quando o lado de escrita falha (ou a conexão cai), sempre libere os recursos em um bloco `finally`:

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

Para um cancelamento determinístico, forneça ao cliente um método explícito de "unsubscribe"/"stop" no serviço em vez de depender do encerramento do iterador.

## Reconexão {#reconnection}

O WebSocket reconecta automaticamente (configurável via cliente). Na reconexão, **as streams não são retomadas** — o cliente precisa se inscrever novamente. Isso é intencional: o servidor não tem como saber o que o cliente perdeu.

Para streams retomáveis, seu contrato deve aceitar um ponto de verificação (checkpoint):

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

O cliente passa o último ID visto para retomar:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Streaming bidirecional {#bidirectional-streaming}

Não existe açúcar sintático *duplex* em um único método — um método não retorna um único canal bidirecional. Mas as primitivas para comunicação full-duplex existem: uma `NetronWritableStream` transmite no sentido **cliente→servidor**, e uma stream (de leitura ou de escrita) pode ser **passada como argumento de método** — o Netron a serializa como uma referência de stream e reconstrói uma stream ativa no outro lado.

Assim, para protocolos full-duplex (edição colaborativa, jogos multijogador), você compõe streams unidirecionais: retorna uma stream servidor→cliente e/ou passa uma stream cliente→servidor como argumento.

## Desempenho {#performance}

Cada stream possui:

- Uma conexão persistente (WS / TCP / Unix).
- Um ID de correlação de mensagem por stream.
- Um iterador assíncrono em cada lado.

O custo por emissão (yield) é o mesmo de uma chamada unária — codificação msgpack + escrita. A vazão (throughput) é limitada pelo transporte.

## Antipadrões {#anti-patterns}

- **Retornar uma stream de valores triviais.** Uma stream de strings, uma por emissão, é um desperdício — a sobrecarga por mensagem supera a carga útil. Agrupe em arrays sempre que possível.
- **Não usar `finally` para liberação de recursos.** Toda stream deve fazer a limpeza ao ser cancelada. Esquecer disso causa vazamentos que se acumulam ao longo das reconexões.
- **Buffers ilimitados.** Não armazene valores em buffer sem contrapressão. Faça o yield diretamente a partir do iterador de origem e deixe o transporte aplicar a contrapressão.
- **Usar streaming onde polling resolveria.** Uma stream que produz valores a cada 30 segundos é apenas polling, com mais estado. Use um método unário chamado por um temporizador.
