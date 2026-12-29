---
sidebar_position: 5
id: "pt-br/titan/netron/streaming"
slug: "/pt-br/docs/titan/netron/streaming"
title: "Streaming de dados"
description: "Métodos AsyncIterable, envio pelo servidor (server-push) e contrapressão (backpressure)."
locale: "pt-br"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Streaming de dados {#streaming}

O Netron oferece suporte a métodos de streaming no servidor. No servidor, você escreve um gerador `async *` (ou retorna um `NetronReadableStream` diretamente). Quando um método retorna um gerador assíncrono e o chamador é remoto, o stub de serviço envolve o gerador em um `NetronWritableStream` e faz o encadeamento (`stream.pipeFrom(generator)`), retornando uma `StreamReference` pela rede (a ramificação `isAsyncGenerator` de `ServiceStub.call`). O par receptor reconstrói a outra metade como um `NetronReadableStream` (`TYPE_STREAM` em `RemotePeer.handlePacket`).

As primitivas de stream são construídas sobre o **pacote `readable-stream`** (a implementação em userland dos streams do Node.js), e não sobre a API WHATWG Web Streams nem sobre iteráveis assíncronos nativos: `NetronReadableStream extends Readable` e `NetronWritableStream extends Writable`, ambos em `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` também exporta a guarda de tipo `isNetronStream(value)`). Como o stream recebido é um `Readable`, você pode consumi-lo tanto com eventos de stream (`.on('data')` / `.on('end')`) quanto com `for await` — um `Readable` é um iterável assíncrono. Os exemplos abaixo usam `for await` por brevidade.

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

O streaming requer transporte WebSocket, TCP ou Unix. O transporte HTTP não abre um canal de streaming — em vez disso, ele **coleta um gerador `async *` em um array** antes de enviar a resposta (`collectAsyncGeneratorValues` em `netron/transport/http/server.ts`). A coleta é limitada por `maxAsyncGeneratorItems` (uma opção do servidor, padrão `10000`, a constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Quando o gerador excede esse limite, o servidor lança um `TitanError` com o código `PAYLOAD_TOO_LARGE` (a partir desse mesmo método); outras falhas de iteração (que não sejam `TitanError`) retornam os resultados parciais coletados até o momento em vez de falhar toda a requisição. Portanto, sobre HTTP você obtém um lote limitado, não um stream em tempo real — use WS/TCP/Unix para streaming real ou faça paginação.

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

## Consumindo um stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

O laço `for await` é executado enquanto o servidor estiver emitindo valores com `yield`. Quando o gerador do servidor retorna, o laço termina. Se o servidor lançar uma exceção, o laço também lança.

## Contrapressão (Backpressure) {#backpressure}

A contrapressão é real. O produtor é envolvido em um `NetronWritableStream`, que usa o laço padrão `write()` → `await once('drain')`; como `sendPacket` também aguarda o callback de envio do socket para pacotes de stream (corrigido em T#43), o produtor sente o congestionamento real do socket e o gerador `async *` efetivamente pausa no `yield`.

Existem *sim* buffers limitados, porém: o lado legível mantém um buffer de reordenação (`MAX_BUFFER_SIZE`, 10 000 chunks) e **destrói o stream** com um erro de contrapressão se ele transbordar, e há limites de quantidade de streams por par. Portanto, o transbordamento é um modo de falha tratado, não uma impossibilidade.

Isso significa que um cliente lento pode desacelerar um produtor rápido. Se você precisar de esvaziamento no lado do produtor (por exemplo, o produtor é uma fila que vai transbordar), implemente uma lógica explícita de descarte ou desconexão:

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

A direção **produtor → consumidor** é conectada pela rede. Quando o `NetronWritableStream` do servidor termina (`end()`), ele envia um chunk final de fim de stream; quando é destruído com `destroy()`, ele envia um pacote explícito `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), e o lado legível do consumidor reage forçando o fechamento (`TYPE_STREAM_CLOSE` em `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Os dois são mutuamente exclusivos — um encerramento gracioso usa o chunk de EOS, enquanto uma destruição usa o pacote de fechamento (a guarda `finalizing` em `writable-stream.ts` impede a emissão de ambos).

A direção **consumidor → produtor** *não* é conectada pela rede. O stream recebido é um `NetronReadableStream`, e seu `destroy()` (`NetronReadableStream.destroy`) apenas encerra localmente — ele **não** envia nenhum pacote de volta ao produtor. Não há caminho de código em que um stream legível quebrado ou destruído notifique o stream gravável a montante. Assim, um `break` limpo do cliente para sair do laço `for await` **não** sinaliza o servidor: o gerador continua sendo puxado até que a próxima escrita de `sendStreamChunk` falhe contra o socket morto (ou a conexão caia), momento em que `pipeFrom` captura o erro e destrói o stream gravável. Não dependa de um encerramento imediato no lado do servidor a partir de um `break` do cliente — trate o encerramento como eventual, acionado pela escrita com falha, e não imediato.

Como o gerador *de fato* é desenrolado quando o lado de escrita falha (ou a conexão cai), sempre libere recursos em um bloco `finally`:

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

Para cancelamento determinístico, forneça ao cliente um método explícito de "cancelar inscrição"/"parar" no serviço em vez de depender do encerramento do iterador.

## Reconexão {#reconnection}

O WebSocket reconecta automaticamente (configurável pelo cliente). Na reconexão, **os streams não são retomados** — o cliente precisa se inscrever novamente. Isso é intencional: o servidor não tem como saber o que o cliente perdeu.

Para streams retomáveis, o seu contrato deve aceitar um ponto de verificação (checkpoint):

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

Não existe açúcar sintático *duplex* em um único método — um método não retorna um canal bidirecional único. Mas as primitivas para comunicação full-duplex existem: um `NetronWritableStream` transmite no sentido **cliente→servidor**, e um stream (legível ou gravável) pode ser **passado como argumento de método** — o Netron o serializa como uma referência de stream e reconstrói um stream ativo do outro lado.

Portanto, para protocolos full-duplex (edição colaborativa, jogos multijogador), você compõe streams unidirecionais: retorna um stream servidor→cliente e/ou passa um stream cliente→servidor como argumento.

## Desempenho {#performance}

Cada stream possui:

- Uma conexão persistente (WS / TCP / Unix).
- Um ID de correlação de mensagem por stream.
- Um iterador assíncrono em cada lado.

O custo por `yield` é o mesmo de uma chamada unária — codificação msgpack + escrita. A taxa de transferência é limitada pelo transporte.

## Antipadrões {#anti-patterns}

- **Retornar um stream de valores triviais.** Um stream de strings, uma por `yield`, é um desperdício — a sobrecarga por mensagem excede o payload. Agrupe em arrays sempre que possível.
- **Não usar `finally` para liberação de recursos.** Todo stream deve fazer a limpeza ao ser cancelado. Esquecer isso causa vazamentos que se acumulam ao longo das reconexões.
- **Buffers ilimitados.** Não armazene valores em buffer sem contrapressão. Emita diretamente com `yield` a partir do iterador de origem e deixe o transporte aplicar a contrapressão.
- **Usar streaming onde polling resolveria.** Um stream que emite valores a cada 30 segundos é apenas polling, com mais estado. Use um método unário chamado em um temporizador.
