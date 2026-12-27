---
sidebar_position: 4
id: "pt-br/frontend/netron/transports"
slug: "/pt-br/docs/frontend/netron/transports"
title: "Transportes"
description: "Escolha um transporte do Netron, delimite o tempo de vida de uma chamada e observe a recuperação da conexão."
locale: "pt-br"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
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
| `NetronReactClient` | Consultas, mutações e assinaturas de eventos em React | `http`, `websocket` ou `auto` específico do React |

## HTTP {#http}

Forneça uma URL base absoluta. O cliente de navegador anexa `/netron/invoke` e
envia um POST em JSON. O método `connect()` de HTTP inicializa o cliente localmente. Para verificar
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

### Tempo de vida e repetição de invocações {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` é um estado de controle local, nunca parte do payload na rede. O cancelamento
rejeita com `signal.reason`. O prazo abrange tentativas de transporte, backoff,
decodificação do corpo da resposta e middleware de resposta. Uma resposta cujos cabeçalhos chegam
antes do prazo ainda pode expirar enquanto seu corpo está sendo lido.
O cancelamento e a expiração do prazo não acionam repetição de rede nem renovação de autenticação.
Abortar o chamador não reverte uma operação já aceita pelo servidor.

Repetições de rede exigem **tanto** `http.retry: true` no cliente quanto `idempotent: true`
na invocação. A segunda opção é a declaração do chamador sobre a operação,
não uma chave de idempotência nem uma garantia de deduplicação no servidor. Não a defina para uma
escrita apenas porque uma conexão com falha não retornou resposta. Use um ID de
operação de domínio com semântica de repetição no lado do servidor quando uma escrita precisar ser repetida.
O cliente HTTP direto não infere essa propriedade a partir do nome de um método.

Para um endpoint RPC fixo, use `http.redirect` em `createClient` ou passe
`redirect: 'error'` diretamente para `HttpClient`.
O Fetch então rejeita um redirecionamento antes de repetir a requisição em outro endereço.
Isso protege corpos de publicação e cabeçalhos de credenciais personalizados. Com múltiplos
backends, defina `http.redirect` no backend que precisa dessa política. Omitir
a opção preserva o comportamento padrão de redirecionamento do Fetch.

Os hooks de consulta de serviço encaminham o sinal de cancelamento da consulta. A desmontagem de um componente não
cancela automaticamente uma mutação: seu resultado no lado do servidor já pode ter sido confirmado.

### Formato de rede HTTP {#http-wire-format}

O transporte direto de navegador envia JSON via POST para `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Uma resposta bem-sucedida contém o mesmo `id`, `success: true` e `data`.
Uma invocação com falha contém `success: false` e um `error` estruturado. O Titan também pode
rejeitar uma requisição antes da admissão RPC com um erro de transporte HTTP. O
cliente distingue essa recusa de um envelope RPC bem-sucedido. Um ID
incompatível, um envelope malformado ou uma falha HTTP carregando um sucesso RPC é rejeitado.
Os payloads da aplicação ainda exigem seus próprios schemas em tempo de execução; um tipo de retorno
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
conectado. Ela é opt-in. Só a habilite para um endpoint confiável. Como alternativa,
forneça um mapa `serviceDefinitions` conhecido. Registre uma tarefa nomeada iniciada pelo servidor
com `socket.onTask(name, handler)` quando o contrato do serviço exigir.

### Comportamento de reconexão {#reconnect-behaviour}

A reconexão automática fica habilitada por padrão. O intervalo base de repetição é de 1.000 ms
e o limite padrão de tentativas é `Infinity`. Repetições comuns usam backoff exponencial
com jitter, limitado a 30 segundos com a base padrão. Uma reinicialização do servidor
anunciada pelo código de fechamento 1012 recebe um atraso inicial com jitter de 1–3 segundos.
O evento `reconnecting` expõe o atraso real. Esgotar um limite finito
define o estado como `failed` e emite `reconnect-failed`. Chamar `disconnect()` explicitamente
encerra o loop de reconexão.

Um socket fechado rejeita suas invocações pendentes. Para uma escrita interrompida,
verifique seu resultado registrado antes de enviá-la novamente. Para eventos, o gerenciador
de assinaturas do React registra novamente os nomes assinados após a reconexão. Recupere
os eventos perdidos durante a indisponibilidade usando o cursor do serviço ou um snapshot atualizado.

## Seleção de transporte no React {#react-transport-selection}

Use `transport: 'http'` para uma API somente HTTP, incluindo uma aplicação React
atrás de um gateway HTTP. Use `'websocket'` para um serviço somente WebSocket.

`NetronReactClient` usa `'auto'` por padrão. Sem um `window` de navegador, ele seleciona
HTTP. No navegador, ele abre o WebSocket primeiro, aguarda o handshake e então
inicializa o HTTP com a mesma URL configurada. As chamadas preferem o WebSocket
conectado e podem usar o cliente HTTP inicializado enquanto o socket estiver fora do ar.
Se a conexão WebSocket inicial falhar, `connect()` rejeita antes da inicialização do HTTP.
Para esse modo, forneça uma base HTTP(S) absoluta que sirva tanto o upgrade WebSocket
quanto o caminho RPC HTTP. Para endpoints separados, configure cada backend explicitamente.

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
em milissegundos. Use um cache de consultas ou a [interface HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
quando leituras individuais exigirem cache ou deduplicação.

## Veja também {#see-also}

- [Clientes HTTP e WebSocket](./browser.md)
- [Autenticação e transporte de cookies](./auth.md)
- [Assinaturas no React](./react.md)
- [Roteamento multi-backend](./multi-backend.md)
