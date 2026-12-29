---
sidebar_position: 4
id: "pt-br/frontend/netron/transports"
slug: "/pt-br/docs/frontend/netron/transports"
title: "Transportes"
description: "Escolha um transporte do Netron, delimite o tempo de vida de uma chamada e observe a recuperação de conexão."
locale: "pt-br"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Transportes {#transports}

Escolha o transporte que o serviço expõe na URL que você está chamando. Um gateway
pode servir RPC HTTP em um caminho e upgrades WebSocket em outro.

| Cliente | Use para | Seleção de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independente de framework para um backend | `http` por padrão, ou `websocket` explícito |
| `HttpClient` | RPC HTTP com autenticação ou middleware personalizado | HTTP |
| `WebSocketClient` | RPC binário, tarefas iniciadas pelo servidor e eventos de reconexão | WebSocket |
| `createMultiBackendClient` | Vários backends com endpoints e políticas separados | Configure `http` ou `websocket` por backend |
| `NetronReactClient` | Queries, mutations e assinaturas de eventos no React | `http`, `websocket` ou `auto` específico do React |

## HTTP {#http}

Forneça uma URL base absoluta. O cliente de navegador acrescenta `/netron/invoke` e
envia um POST JSON. O `connect()` HTTP inicializa o cliente localmente. Para verificar
se um serviço está acessível, invoque uma leitura permitida ou sua sonda de prontidão.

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

### Tempo de vida e replay da invocação {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` é um estado de controle local, nunca parte do payload na rede. O cancelamento
rejeita com `signal.reason`. O prazo da invocação começa **antes do
middleware `PRE_REQUEST`** (o middleware pode restringir `ctx.request.timeout`, mas
não pode reiniciar nem estender o cronômetro) e cobre `PRE_REQUEST`, descoberta
WebSocket, tentativas de transporte, backoff, decodificação do corpo da resposta e
middleware `POST_RESPONSE`. Uma resposta cujos cabeçalhos chegam antes do prazo
ainda pode atingir timeout enquanto seu corpo está sendo lido. Chamar `disconnect()` no
`HttpClient` ou fechar/desconectar o `WebSocketClient` aborta todas as invocações ativas e
na fila para que nunca sejam retomadas em uma conexão substituta.
Cancelamento e expiração de prazo não disparam nova tentativa de rede nem renovação de autenticação.
Abortar o chamador não desfaz uma operação já aceita pelo servidor.

Novas tentativas de rede exigem **tanto** `http.retry: true` no cliente quanto
`idempotent: true` na invocação. A segunda opção é a declaração do chamador sobre a operação,
não uma chave de idempotência nem uma garantia de deduplicação no servidor. Não a defina para uma
escrita apenas porque uma conexão com falha não retornou resposta. Use um ID de operação
de domínio com semântica de replay no servidor quando uma escrita precisar ser tentada novamente.
O cliente HTTP direto não infere essa propriedade a partir do nome de um método.

Para um endpoint RPC fixo, use `http.redirect` em `createClient` ou passe
`redirect: 'error'` diretamente para `HttpClient`.
O Fetch então rejeita um redirecionamento antes de reenviar a requisição para outro endereço.
Isso protege corpos de publicação e cabeçalhos de credenciais personalizados. Com múltiplos
backends, defina `http.redirect` no backend que precisa dessa política. Omitir
a opção preserva o comportamento padrão de redirecionamento do Fetch.

Hooks de query de serviço encaminham o sinal de cancelamento da query. A desmontagem de um componente não
cancela automaticamente uma mutation: seu resultado no servidor já pode ter sido confirmado.

### Formato de transmissão HTTP {#http-wire-format}

O transporte direto de navegador envia JSON via POST para `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Uma resposta bem-sucedida contém o mesmo `id`, `success: true` e `data`.
Uma invocação com falha contém `success: false` e um `error` estruturado. O Titan também pode
rejeitar uma requisição antes da admissão RPC com um erro de transporte HTTP. O
cliente distingue essa recusa de um envelope RPC bem-sucedido. Um ID
incompatível, envelope malformado ou uma falha HTTP carregando um sucesso RPC é rejeitado.
Payloads de aplicação ainda exigem seus próprios schemas em tempo de execução; um tipo de retorno
TypeScript não consegue validar bytes recebidos pela rede.

## WebSocket {#websocket}

Use a URL de um listener WebSocket binário do Netron. Aguarde `connect()` antes de
emitir chamadas. Ele aguarda o handshake do Netron. Use o cliente direto para
eventos de conexão, descoberta de serviços ou handlers de tarefas iniciadas pelo servidor.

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

A descoberta de serviços resolve o ID de definição de rede de um serviço no servidor
conectado. Ela é opt-in. Habilite-a apenas para um endpoint confiável. Como alternativa,
forneça um mapa `serviceDefinitions` conhecido. Registre uma tarefa nomeada iniciada pelo servidor
com `socket.onTask(name, handler)` quando o contrato do serviço exigir.
`discoverServices()` agrupa consultas concorrentes com a descoberta automática de `invoke()`,
enquanto `clearDiscoveredDefinitions()` e reconexões encerram consultas
pendentes (respostas tardias rejeitam com `ConnectionError`). Se uma invocação atingir um
erro de definição obsoleta, o `WebSocketClient` limpa o `defId` em cache e
refaz a descoberta automaticamente + tenta novamente na mesma chamada **apenas quando `options.idempotent === true`**;
chamadas não idempotentes invalidam a definição em cache e relançam o erro.

`isConnected()` torna-se `true` e `'connect'` é emitido apenas após o término do
handshake do Netron. Os listeners de socket são vinculados estritamente à instância de socket
atual para que callbacks ou respostas de tarefas de um socket aposentado/fechado sejam ignorados.

### Comportamento de reconexão {#reconnect-behaviour}

A reconexão automática está habilitada por padrão. O intervalo base de tentativa é de 1.000 ms
e o limite padrão de tentativas é `Infinity`. Tentativas comuns usam backoff
exponencial com jitter, limitado a 30 segundos com a base padrão. Uma reinicialização de servidor
anunciada pelo código de fechamento 1012 recebe um atraso inicial com jitter de 1 a 3 segundos.
O evento `reconnecting` expõe o atraso real. Esgotar um limite finito
define o estado como `failed` e emite `reconnect-failed`. Um `disconnect()` explícito
encerra o loop de reconexão.

Um socket fechado rejeita suas invocações pendentes. Para uma escrita interrompida,
verifique seu resultado registrado antes de enviá-la novamente. Para eventos, o gerenciador
de assinaturas do React registra novamente os nomes assinados após a reconexão. Recupere
eventos perdidos durante a interrupção usando o cursor do serviço ou um novo snapshot.

Classes de cliente direto também podem ser importadas individualmente de
`@omnitron-dev/netron-browser/client/http` e
`@omnitron-dev/netron-browser/client/websocket`.

### Eleição de líder WebSocket entre múltiplas abas {#multi-tab-leader-election}

Para manter um WebSocket compartilhado por perfil de navegador entre várias abas abertas, use
`createLeaderElection` de `@omnitron-dev/netron-browser` (apoiado por
`createWebLocksAdapter` e `createBroadcastChannelAdapter`, ou adaptadores injetáveis
`ILeaderLock` / `ILeaderChannel` em testes; lança
`LeaderElectionUnavailableError` quando nem Web Locks nem BroadcastChannel estão
presentes):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Quando a aba líder fecha ou chama `dispose()`, o navegador libera o Web
Lock e promove automaticamente a próxima aba em espera.

## Seleção de transporte no React {#react-transport-selection}

Use `transport: 'http'` para uma API somente HTTP, incluindo uma aplicação React
atrás de um gateway HTTP. Use `'websocket'` para um serviço somente WebSocket.

`NetronReactClient` usa `'auto'` por padrão. Sem um `window` de navegador, ele seleciona
HTTP. No navegador, ele abre o WebSocket primeiro, aguarda o handshake e então
inicializa o HTTP com a mesma URL configurada. As chamadas preferem o WebSocket
conectado e podem usar o cliente HTTP inicializado enquanto o socket estiver fora do ar.
Se a conexão WebSocket inicial falhar, `connect()` rejeita antes da inicialização do
HTTP. Para esse modo, forneça uma base HTTP(S) absoluta que sirva
tanto o upgrade WebSocket quanto o caminho RPC HTTP. Para endpoints separados,
configure cada backend explicitamente.

## Estado da conexão e métricas {#connection-state-and-metrics}

Os clientes diretos de navegador expõem `getState()` e `getMetrics()`.
Os estados de conexão são `disconnected`, `connecting`, `connected`,
`reconnecting` e `failed`. Um componente React dentro de `NetronProvider`
pode ler `state`, `error` e `reconnect` a partir de `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Esses contadores pertencem a este cliente. `avgLatency` é opcional e medido
em milissegundos. Use um cache de queries ou a [interface HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
quando leituras individuais exigirem cache ou deduplicação.

## Veja também {#see-also}

- [Clientes HTTP e WebSocket](./browser.md)
- [Autenticação e transporte por cookies](./auth.md)
- [Assinaturas no React](./react.md)
- [Roteamento multi-backend](./multi-backend.md)
