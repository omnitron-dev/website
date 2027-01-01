---
sidebar_position: 4
id: "pt-br/frontend/netron/transports"
slug: "/pt-br/docs/frontend/netron/transports"
title: "Transportes"
description: "Escolha um transporte do Netron, delimite o tempo de vida de uma chamada e observe a recuperação da conexão."
locale: "pt-br"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Transportes {#transports}

Escolha o transporte que o serviço expõe na URL que você está chamando. Um gateway
pode servir HTTP RPC em um caminho e upgrades WebSocket em outro.

| Cliente | Para que usar | Seleção de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independente de framework para um backend | `http` por padrão, ou `websocket` explícito |
| `HttpClient` | HTTP RPC com autenticação ou middleware personalizado | HTTP |
| `WebSocketClient` | RPC binário, tarefas iniciadas pelo servidor e eventos de reconexão | WebSocket |
| `createMultiBackendClient` | Vários backends com endpoints e políticas separados | Configure `http` ou `websocket` por backend |
| `NetronReactClient` | Queries, mutations e assinaturas de eventos no React | `http`, `websocket` ou `auto` específico do React |

## HTTP {#http}

Forneça uma URL base absoluta. O cliente no navegador anexa `/netron/invoke` e
envia um POST JSON. No HTTP, `connect()` inicializa o cliente localmente. Para
verificar se um serviço está acessível, invoque uma leitura permitida ou a sonda
de prontidão (readiness probe).

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Tempo de vida da invocação e replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` é um estado de controle local e nunca faz parte do payload transmitido
na rede. O cancelamento rejeita a chamada com `signal.reason`. O prazo limite
da invocação começa **antes do middleware `PRE_REQUEST`** (o middleware pode
reduzir `ctx.request.timeout`, mas não pode reiniciar nem estender o relógio) e
abrange `PRE_REQUEST`, descoberta WebSocket, tentativas de transporte, backoff,
decodificação do corpo da resposta e middleware `POST_RESPONSE`. Uma resposta
cujos cabeçalhos chegam antes do prazo ainda pode expirar enquanto o corpo está
sendo lido. Chamar `disconnect()` no `HttpClient` ou fechar/desconectar o
`WebSocketClient` aborta todas as invocações ativas e na fila para que nunca
sejam retomadas em uma conexão substituta. O cancelamento e a expiração do prazo
não acionam novas tentativas de rede nem atualização de autenticação. Abortar o
chamador não reverte uma operação já aceita pelo servidor.

Novas tentativas de rede exigem **ambos** `http.retry: true` no cliente e
`idempotent: true` na invocação. A segunda opção é uma afirmação do chamador
sobre a operação, não uma chave de idempotência nem uma garantia de deduplicação
no servidor. Não a defina para uma escrita apenas porque uma conexão com falha
não retornou resposta. Use um ID de operação de domínio com semântica de replay
no lado do servidor quando uma escrita precisar ser repetida. O cliente HTTP
direto não infere essa propriedade a partir do nome de um método.

Para um endpoint RPC fixo, use `http.redirect` em `createClient` ou passe
`redirect: 'error'` diretamente para `HttpClient`.
A API Fetch então rejeita um redirecionamento antes de reenviar a requisição
para outro endereço. Isso protege corpos de publicação e cabeçalhos de
credenciais personalizados. Com múltiplos backends, defina `http.redirect` no
backend que precisa dessa política. Omitir a opção preserva o comportamento
padrão de redirecionamento da Fetch.

Os hooks de query de serviço encaminham o sinal de cancelamento da query. A
desmontagem de um componente não cancela automaticamente uma mutation: seu
resultado no servidor já pode ter sido confirmado.

### Formato de transmissão HTTP {#http-wire-format}

O transporte direto no navegador envia JSON via POST para `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Uma resposta bem-sucedida contém o mesmo `id`, `success: true` e `data`.
Uma invocação com falha contém `success: false` e um `error` estruturado. O Titan
ou um gateway upstream também pode rejeitar uma requisição antes da admissão RPC
com uma recusa HTTP `429`/`503` não correlacionada (`{ success: false, error: { code, message, details? } }`
sem `id`/`data`/`result`, ou o formato plano `error: true` do Titan sem
`id`/`success`/`data`/`result`), preservando `Retry-After` como
`HttpRefusalError.retryAfterMs`. Um ID incompatível, envelope misto/malformado
ou uma falha HTTP trazendo um sucesso RPC é rejeitado com `InvalidResponseError`.
Os payloads da aplicação ainda exigem seus próprios schemas de tempo de execução;
um tipo de retorno TypeScript não consegue validar bytes recebidos pela rede.

## WebSocket {#websocket}

Use a URL de um listener WebSocket binário do Netron. Aguarde `connect()` com
`await` antes de emitir chamadas. Ele aguarda o handshake do Netron. Use o
cliente direto para eventos de conexão, descoberta de serviços ou handlers de
tarefas iniciadas pelo servidor.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

A descoberta de serviços resolve o ID de definição de transmissão de um serviço
no servidor conectado. Ela é opcional (opt-in). Só a habilite para um endpoint
confiável. Como alternativa, forneça um mapa `serviceDefinitions` conhecido.
Registre uma tarefa nomeada iniciada pelo servidor com `socket.onTask(name, handler)`
quando o contrato do serviço exigir. `discoverServices()` agrupa buscas
concorrentes com a descoberta automática de `invoke()`, enquanto
`clearDiscoveredDefinitions()` e reconexões encerram buscas pendentes (respostas
tardias são rejeitadas com `ConnectionError`). Se uma invocação encontrar um erro
de definição obsoleta, o `WebSocketClient` limpa o `defId` em cache e redescobre
+ tenta novamente automaticamente na mesma chamada **somente quando `options.idempotent === true`**;
chamadas não idempotentes invalidam a definição em cache e relançam o erro.

`isConnected()` se torna `true` e `'connect'` é emitido somente após a conclusão
do handshake do Netron. Os listeners de socket são vinculados estritamente à
instância de socket atual, de modo que callbacks ou respostas de tarefas de um
socket aposentado/fechado são ignorados.

Para conexões WebSocket peer-to-peer, `WebSocketPeer.connect()` habilita
`netronHandshake: true` por padrão (cobrindo a saudação em texto ou binário
UTF-8 pequeno `{ type: 'id' }` / `{ type: 'client-id' }` dentro de
`connectTimeout`; `WebSocketConnection` bruto define `netronHandshake` como
`false` por padrão, fecha qualquer socket em estado `CLOSING` antes de
reconectar e faz a correspondência de pongs de keep-alive estritamente por
`keepAlivePingId`). `WebSocketPeer` envia `set`, `get`, `call`,
`query_interface` e `invalidate_cache` no formato de transmissão em array
posicional do Titan, delega tarefas `subscribe`/`unsubscribe`/de entrada `emit`
ao `RemoteSubscriptions` compartilhado e remove tanto os caches de definição
quanto as entradas/aliases de descoberta de serviços em
`invalidateDefinitionCache(pattern)` ou ao desconectar.

### Comportamento de reconexão {#reconnect-behaviour}

A reconexão automática é habilitada por padrão. O intervalo base de nova
tentativa é de 1.000 ms e o limite padrão de tentativas é `Infinity`.
Tentativas comuns usam backoff exponencial com jitter, limitado a 30 segundos
com a base padrão. Uma reinicialização de servidor anunciada pelo código de
fechamento 1012 recebe um atraso inicial com jitter de 1–3 segundos. O evento
`reconnecting` expõe o atraso real. Esgotar um limite finito define o estado
como `failed` e emite `reconnect-failed`. Chamar `disconnect()` explicitamente
encerra o loop de reconexão.

Um socket fechado rejeita suas invocações pendentes. Para uma escrita
interrompida, verifique seu resultado registrado antes de enviá-la novamente.
Para eventos, o gerenciador de assinaturas do React registra novamente os nomes
assinados após a reconexão. Recupere eventos perdidos durante a interrupção
usando o cursor do serviço ou um novo snapshot.

As classes de cliente direto também podem ser importadas individualmente de
`@omnitron-dev/netron-browser/client/http` e
`@omnitron-dev/netron-browser/client/websocket`.

### Eleição de líder WebSocket entre múltiplas abas {#multi-tab-leader-election}

Para manter um único WebSocket compartilhado por perfil de navegador entre várias
abas abertas, use `createLeaderElection` de `@omnitron-dev/netron-browser`
(apoiado por `createWebLocksAdapter` e `createBroadcastChannelAdapter`, ou
adaptadores injetáveis `ILeaderLock` / `ILeaderChannel` em testes; lança
`LeaderElectionUnavailableError` quando nem Web Locks nem BroadcastChannel
estão presentes, a menos que você opte por `fallback: 'single-tab'`, que executa
em `mode: 'single-tab'` com autoentrega local por microtask):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

O handle expõe `mode` (`'coordinated' | 'single-tab'`) e `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), usando um canal de controle
de heartbeat separado para que a verificação de atividade nunca usurpe a posse
do Web Lock. Em `pagehide` ou `freeze` do documento, uma aba libera seu Web Lock
(abortando qualquer `ILeaderLock.acquire(..., signal)` na fila), pausa
`broadcast`/entrega enquanto estiver oculta ou congelada e retorna em
`pageshow`/`resume`. Quando a aba líder fecha ou chama `dispose()`, o navegador
libera o Web Lock e promove automaticamente a próxima aba em espera.

## Seleção de transporte no React {#react-transport-selection}

Use `transport: 'http'` para uma API somente HTTP, incluindo uma aplicação React
atrás de um gateway HTTP. Use `'websocket'` para um serviço somente WebSocket.

`NetronReactClient` usa `'auto'` por padrão. Sem um `window` do navegador, ele
seleciona HTTP. No navegador, ele abre o WebSocket primeiro, aguarda o handshake
e então inicializa o HTTP com a mesma URL configurada. As chamadas preferem o
WebSocket conectado e podem usar o cliente HTTP inicializado enquanto o socket
estiver indisponível. Se a conexão WebSocket inicial falhar, `connect()` rejeita
antes da inicialização do HTTP. Para esse modo, forneça uma base HTTP(S) absoluta
que sirva tanto o upgrade WebSocket quanto o caminho HTTP RPC. Para endpoints
separados, configure cada backend explicitamente.

## Estado da conexão e métricas {#connection-state-and-metrics}

Os clientes diretos do navegador expõem `getState()` e `getMetrics()`.
Os estados de conexão são `disconnected`, `connecting`, `connected`,
`reconnecting` e `failed`. Um componente React dentro de `NetronProvider`
pode ler `state`, `error` e `reconnect` a partir de `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Esses contadores pertencem a este cliente. `avgLatency` é opcional e medido em
milissegundos. Use um cache de queries ou a [interface HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
quando leituras individuais exigirem cache ou deduplicação.

## Veja também {#see-also}

- [Clientes HTTP e WebSocket](./browser.md)
- [Autenticação e transporte de cookies](./auth.md)
- [Assinaturas no React](./react.md)
- [Roteamento multi-backend](./multi-backend.md)
