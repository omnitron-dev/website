---
sidebar_position: 2
id: "pt-br/titan/netron/transports"
slug: "/pt-br/docs/titan/netron/transports"
title: "Transportes"
description: "HTTP, WebSocket, TCP, Unix — como escolher e como configurar."
locale: "pt-br"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Transportes {#transports}

Um transporte é o protocolo de comunicação de rede que o Netron utiliza. Quatro vêm integrados;
cada um é opcional (*opt-in*). A mesma classe `@Service` pode ser acessada por qualquer
transporte que você vincular, com a mesma convenção de chamada e a mesma
pilha de middleware.

## Os quatro transportes {#the-four-transports}

| Transporte | Ideal para                                                 | Latência | Vazão       | Streaming |
| ---------- | ---------------------------------------------------------- | -------- | ----------- | --------- |
| HTTP       | Navegadores, integrações REST, ambientes com proxy reverso | Média    | Baixa–média | Não       |
| WebSocket  | Assinaturas no navegador, sessões de cliente persistentes  | Baixa    | Alta        | Sim       |
| TCP        | Comunicação serviço a serviço dentro de um cluster         | Mínima   | Máxima      | Sim       |
| Unix       | Sidecars, CLI ↔ daemon, IPC local de baixa sobrecarga      | Mínima   | Máxima      | Sim       |

## Configurando transportes {#configuring-transports}

Registre os transportes na instância `Netron` da aplicação **antes
da inicialização**. `registerTransportServer` armazena uma configuração de servidor;
`app.start()` inicia os listeners registrados:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` recebe uma chave de
transporte, um rótulo de servidor e um objeto `options` (`{ host?, port?, path?, … }`).
Apenas os transportes que você iniciar serão vinculados. Um serviço publicado sem restrições
pode ser acessado por cada transporte vinculado. Restrinja sua superfície remota na
declaração do serviço ou do membro:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

A superfície efetiva é a interseção das restrições do serviço e do membro.
Omitir `transports` não adiciona restrição; `[]` nega todos os transportes remotos.
`ws` é normalizado para `websocket`. Transportes personalizados usam o `name`
de sua implementação, não o rótulo de um listener. Declarações inválidas falham durante a publicação.
As restrições não iniciam listeners nem substituem autenticação e permissões.

O servidor determina o transporte de entrada (*ingress*). Um cabeçalho de requisição ou argumento RPC
não pode selecionar outra identidade de transporte. Chamadas e lotes HTTP, chamadas de
métodos persistentes e operações de propriedades aplicam a mesma fronteira. Descoberta,
OpenAPI e interfaces de serviços aninhados retornadas mostram a superfície correspondente;
chamar um nome de serviço ou ID de definição conhecido não contorna essa restrição. Chamadas
confiáveis no mesmo processo permanecem operações locais.

Se a descoberta de interface for negada por uma restrição de transporte, o cliente recebe
a mesma resposta de serviço não encontrado que receberia para um serviço desconhecido. O servidor registra
um aviso (*warning*) com o serviço solicitado, o ID do peer e o transporte de entrada real, para que
operadores possam distinguir uma rota negada de uma publicação ausente sem
revelar um serviço privado ao chamador.

Definições encaminhadas carregam restrições de transporte opcionais. Um gateway não pode
ampliá-las; definições de publicadores mais antigos sem esses campos permanecem
sem restrição por transporte. O encaminhamento remoto também exige uma
[ACL de gateway](./authentication.md#forwarding-through-a-gateway) explícita.

## Quando escolher qual {#when-to-choose-what}

### HTTP {#http}

Escolha HTTP quando:

- Navegadores chamarem seu serviço diretamente. (Use WebSocket apenas se você
  precisar de streaming ou sessões de longa duração.)
- Um proxy reverso estiver entre o cliente e o servidor (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 atravessa esses proxies sem configuração
  especial.
- Você quiser endpoints depuráveis com curl.

Custo: sobrecarga de enquadramento (*framing*) HTTP por chamada (~50–200 µs). Desprezível para
tráfego acionado por humanos; significativa para caminhos críticos de comunicação serviço a serviço. No Node.js,
`HttpNativeServer` vincula um `AbortController` a `res.once('close', ...)`
(resolvendo o limitador de taxa com o status `499` se o cliente desconectar enquanto
lê o corpo), reutiliza instâncias de `Request` sem corpo sem cloná-las e grava
pequenas respostas HTTP `200` `application/json` de `/netron/invoke`
(`<= 4096` caracteres, sem `content-encoding`) diretamente em
`ServerResponse` com drenagem de contrapressão (*backpressure*) em vez de envolvê-las em uma Web
`ReadableStream`.

### WebSocket {#websocket}

Escolha WebSocket quando:

- Você precisar de *server-push* (assinaturas, eventos de longa duração).
- Você precisar de sessões persistentes (configuração de autenticação uma vez por conexão,
  reutilizada em muitas chamadas).
- Você quiser baixa sobrecarga por chamada a partir de um navegador.

Custo: estado de conexão no servidor. WebSocket é *stateful*; um
limite de conexões por pod se aplica.

### TCP {#tcp}

Escolha TCP quando:

- Comunicação servidor a servidor dentro de um cluster, atrás de uma rede privada.
- Você precisar da menor latência possível.
- Você não precisar de um proxy reverso (TCP não atravessa a maioria dos proxies
  exclusivos para HTTP).

Custo: uma conexão TCP persistente por par de peers. As chamadas RPC são multiplexadas nessa
conexão; um pool de conexões adicional não é necessário.

### Sockets Unix {#unix-sockets}

Escolha Unix quando:

- Dois processos no mesmo host precisarem se comunicar (padrão *sidecar*,
  CLI ↔ daemon).
- Você quiser controle de acesso em nível de sistema operacional por meio de permissões do sistema de arquivos.
- Você quiser zero sobrecarga de TCP/TLS.

Limitação: apenas no mesmo host. A CLI do Omnitron usa sockets Unix para
se comunicar com supervisores locais.

## Opções de transporte — comuns {#transport-options--common}

Todos os transportes estendem uma base `TransportOptions` compartilhada
(`netron/transport/types.ts`). Os campos mais usados:

| Opção            | Padrão                                                       | Efeito                                                                          |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `port` / `path`  | —                                                            | Onde escutar (definido via `options` do servidor)                               |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                   | Interface para vincular                                                         |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                                  | Teto rígido para um pacote de entrada, verificado antes da decodificação        |
| `connectTimeout` | `10_000`                                                     | Prazo de estabelecimento do transporte e saudação do peer, no cliente e no servidor |
| `requestTimeout` | `5_000` (base); `30_000` no `HttpNativeServer` (`0` desabilita) | Timeout por requisição                                                       |
| `streamTimeout`  | `30_000`                                                     | Timeout de stream ocioso                                                        |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                          | Objeto de configuração de keepalive                                             |
| `compression`    | `false`                                                      | Habilita a compressão de mensagens                                              |

Opções específicas de transporte são aplicadas por cima:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (desabilita o algoritmo de Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (por exemplo, `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Não** há uma opção unificada `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — esses nomes não existem; use os nomes
reais acima.

## Compartilhe um orçamento de requisições entre HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crie um limitador por processo e passe o mesmo objeto para os listeners que atendem os mesmos clientes. Uma chave de cliente tem uma janela fixa compartilhada entre ambos os transportes. O limitador também possui uma janela fixa para todos os clientes. Cada janela começa na sua primeira requisição aceita e é reiniciada após `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP reserva uma unidade antes de ler o corpo. Um lote de N chamadas exige outras N−1 unidades antes da execução do primeiro handler. Se o lote exceder a cota restante, a requisição de entrada ainda conta e nenhum handler é executado. Abrir um WebSocket e iniciar uma chamada ou tarefa consomem uma unidade cada. Respostas a requisições já em andamento podem ser concluídas quando a janela estiver cheia.

A chave padrão é o endereço remoto do socket. Habilite `trustProxy` apenas em um listener acessível exclusivamente por meio de um proxy confiável que sobrescreve os cabeçalhos de encaminhamento em requisições comuns e upgrades. Uma requisição HTTP ou upgrade com cota esgotada recebe `429` e `Retry-After` em segundos (que o `HttpClient` analisa em `retryAfterMs` sem emitir um segundo envio; a política padrão compartilhada do `RetryManager` exige `idempotent: true` antes de tentar novamente HTTP `429` automaticamente, porque um handler pode retornar `429` após confirmar uma gravação). Quando tanto a janela por cliente quanto a janela global se esgotam simultaneamente, o limitador contabiliza a recusa uma única vez em `clientRefusals` sem consumir nenhum dos dois orçamentos, relata `limit: maxRequests` e calcula `resetAt = Math.max(client.resetAt, global.resetAt)` para que `retryAfter` cubra ambas as janelas.

Chame `requestLimiter.getStats()` para inspecionar os totais de admissão em tempo real sob `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (contando unidades de custo admitidas/reembolsadas e recusas desde a criação ou o último `destroy()`, que redefine todos os quatro contadores para `0`). Em um WebSocket estabelecido, o chamador recebe um erro de limite de taxa do Netron. Um stream que não consegue entregar seu próximo quadro, ou um peer que continua enviando enquanto sua recusa ainda está pendente, fecha com o código WebSocket 1013. Trate esse fechamento com backoff limitado de reconexão. Uma chave na `whitelist` opcional ignora ambos os tetos. Processos daemon separados mantêm janelas independentes. A autorização de métodos ainda se aplica após a admissão do transporte.

## Limites e ciclo de vida de conexões {#connection-limits-and-lifecycle}

O `Netron` impõe `maxTotalConnections` (padrão **100**) e
`maxConnectionsPerPeer` (padrão **10**) por meio de um único gerenciador de conexões. Saudações
de entrada pendentes ocupam capacidade. Handles de peers HTTP de saída também contam;
requisições HTTP de entrada usam os limites de middleware do seu transporte. Configure os limites
a partir da concorrência de pico medida antes de atualizar uma compilação mais antiga na qual essas
configurações apenas emitiam um aviso.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` relata conexões reais, contagens por peer
e totais de bytes por transporte. Os slots são liberados na desconexão, no handshake
rejeitado e no encerramento, incluindo clientes que nunca iniciam um servidor em escuta.

Um ID de peer é uma identidade de roteamento, **não autenticação**. Saudações de entrada não podem
substituir uma identidade já conectada. Use uma instância `Netron` separada para cada
entidade autenticada simultânea; desconecte a conexão antiga antes de reutilizar
sua identidade no mesmo servidor. Os IDs são limitados a 256 caracteres sem
espaços em branco nem caracteres de controle. Uma saudação deve caber em 4096 bytes e terminar dentro de
`connectTimeout`.

O Netron gerencia a reconexão em conjunto com o handshake do peer. A reconexão do transporte bruto
é desabilitada para os sockets que ele gerencia, evitando loops de recuperação concorrentes. Parar
o Netron cancela handshakes e reconexões pendentes; resultados tardios são fechados.

A inicialização só é bem-sucedida quando todos os transportes de servidor configurados estão disponíveis e foram
iniciados. Se algum listener falhar, o Netron aguarda as demais factories concluírem e,
em seguida, fecha todos os listeners e conexões criados pelo mesmo caminho de limpeza
que `stop()`. Uma factory tardia não pode deixar um socket aberto após uma inicialização com falha.
A prontidão do WebSocket aguarda o listener nativo, incluindo a resolução de host e
um servidor HTTP externo. Erros de vínculo (*bind*) rejeitam a inicialização em vez de retornar um adaptador
pronto. A porta `0`, em opções ou em um endereço `ws://host:0`, solicita ao sistema operacional uma porta
livre; ela nunca seleciona o padrão do protocolo.
Um `stop()` simultâneo se junta a esse ciclo de vida; um novo `start()` ou `connect()` é recusado
enquanto a limpeza estiver em execução. A configuração permanece disponível para uma nova tentativa.

Uma falha no fechamento é relatada em vez de ser tratada como uma parada limpa. Outros recursos
ainda são liberados; listeners com falha permanecem registrados para que `stop()` possa tentar novamente.
`start()` não pode declarar prontidão sobre um listener deixado por uma limpeza incompleta.
Inspecione o erro original de inicialização e quaisquer erros de limpeza antes de tentar novamente.

Conexões RPC persistentes permanecem alocadas (*leased*) até a desconexão. Opções de tamanho do pool, limpeza de
ociosidade e heartbeat do pool aplicam-se a conexões sobressalentes não alocadas gerenciadas diretamente
por meio de `connectionManager`; elas não criam sockets RPC adicionais nem removem
um peer persistente que esteja ocioso. `ConnectionManager` cancela sondagens de integridade
obsoletas em checkout/acquire/error/close, serializa fechamentos de transporte (aguardando
conexões que já estão sendo fechadas em `stop()`), verifica novamente candidatos ociosos após
`connection:idle` e isola exceções de listeners. `BaseConnection` entrega um
pacote binário decodificado diretamente a um único listener `BinaryTransportAdapter` → `RemotePeer`
sem recodificar, enquanto ainda entrega eventos ordenados `'packet'` /
`'message'` sempre que listeners adicionais estiverem registrados. O keepalive do transporte é responsável pela própria verificação de atividade (*liveness*).

## TLS {#tls}

Atualmente, os transportes do Netron não expõem uma opção integrada de TLS/`tls`.
Faça a terminação TLS no balanceador de carga, ingress ou proxy reverso
à frente do processo — HTTP e WebSocket passam por eles sem problemas.
Para TCP entre hosts, execute-o em uma rede privada ou por um túnel.

Sockets Unix não precisam de criptografia de transporte; seu controle de acesso é feito pelas
permissões do sistema de arquivos.

## Mesmo serviço, múltiplos transportes — o que muda? {#same-service-multiple-transports--what-changes}

Nada no código do serviço. Mesma lógica de despacho, mesma pilha de
middlewares, mesmo mapeamento de erros. O transporte é invisível para o corpo do
método.

Algumas diferenças no lado do cliente:

- **Navegador** só pode usar HTTP e WebSocket.
- **Métodos de streaming** (que retornam `AsyncIterable<T>`) exigem WS, TCP
  ou Unix — HTTP não suporta streaming.
- **O estado da conexão WS** persiste entre chamadas. A credencial inicial é
  revalidada antes de cada invocação; revogações e mudanças de papel não ficam congeladas
  no momento da conexão. O HTTP autentica por requisição.

## O registro de transportes {#the-transport-registry}

Os transportes são plugáveis. **Cada instância de `Netron` possui seu próprio
registro** (`new TransportRegistry()` no construtor), que
registra automaticamente `tcp`, `ws`/`websocket` e `unix`. Adicione o seu próprio
implementando a interface de transporte e registrando-o **na
instância**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` lança `NotFound` se o nome não tiver sido
registrado antes, portanto as duas chamadas têm ordem obrigatória.

Registre transportes personalizados em cada instância do Netron que os serve. A instância é dona do seu registro de transportes.

## Disponibilidade de transportes entre runtimes {#cross-runtime-transport-availability}

| Runtime   | HTTP | WebSocket | TCP | Unix |
| --------- | ---- | --------- | --- | ---- |
| Node      | ✓    | ✓         | ✓   | ✓    |
| Bun       | ✓    | ✓         | ✓   | ✓    |
| Deno      | ✓    | ✓         | ✓   | ✓    |
| Navegador | ✓    | ✓         | —   | —    |

Uma instância recém-criada de `Netron` já vem com `tcp`, `ws`/`websocket` e `unix`.
**HTTP nunca é registrado automaticamente** — registre-o na instância antes de
iniciar um servidor HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Para navegadores, use [o cliente Netron para navegador](../../frontend/netron/browser.md).

## Falhas HTTP e prazos {#http-failures-and-deadlines}

O Titan e o cliente de navegador decodificam erros HTTP por meio do mesmo
contrato `netron-protocol`. Códigos numéricos, strings decimais e códigos simbólicos compartilhados
mantêm sua categoria nos caminhos de peer, conexão direta e dicas por requisição.
Símbolos de aplicação desconhecidos permanecem em `details.errorCode`, com o status de falha HTTP
como categoria. Cabeçalhos de requisição, correlação e rastreamento sobrevivem à decodificação.
Uma recusa 401/403 não deve se transformar em um erro interno nem em uma indisponibilidade passível de retentativa.

O prazo de uma requisição cobre tanto os cabeçalhos da resposta quanto o consumo do corpo. No
servidor HTTP, o prazo efetivo da invocação é o menor valor positivo entre
`requestTimeout` e `hints.timeout` do chamador (limitado a `2_147_483_647` ms;
`requestTimeout: 0` desabilita o limite do servidor, enquanto dicas positivas do chamador continuam
valendo). Itens sequenciais em lote medem cada um seu prazo a partir do início do lote e
mantêm a ordem enquanto um predecessor que expirou é desfeito. Tanto invocações em fast-path quanto
com middleware expõem `signal` (`AbortSignal`) e `deadline` (relógio local
`performance.now()`) em `getCurrentInvocationContext()` e
`NetronMiddlewareContext`, verificando cancelamentos ao redor de middlewares, handlers e
yields de geradores assíncronos; handlers interrompidos continuam rastreados em `finishing` para que
`HttpServer.drain()` aguarde por eles (até o tempo limite de drenagem). Os clientes HTTP do Netron para Node
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) herdam automaticamente o
`signal`/`deadline` da invocação pai, transmitem apenas o
`hints.timeout` relativo restante na rede e impõem `redirect: 'error'`
em POSTs para `/netron/invoke`. Cada
requisição concorrente tem seu próprio controlador de cancelamento; fechar a conexão
cancela todas as requisições pendentes. Uma requisição válida enviada por `connection.send()`
propaga falhas de transporte e recusas remotas para o chamador. Um timeout significa
que a confirmação não foi recebida, e não que uma mutação remota foi desfeita.

## Antipadrões {#anti-patterns}

- **Vincular todos os quatro transportes por padrão.** Cada transporte aberto
  é uma porta e uma superfície de ataque. Vincule apenas o necessário.
- **HTTP para caminhos quentes entre serviços.** O custo de framing por chamada
  domina. Use TCP ou WS dentro do cluster.
- **WebSocket para clientes de curta duração.** Um cliente de curta duração que
  conecta, faz uma chamada e desconecta paga pelo custo de estabelecimento da conexão
  repetidas vezes. HTTP é mais simples.
- **Deixar o teto de pacote no padrão de 16 MiB.** Reduza
  `maxPacketSize` (e `maxRequestSize` no HTTP) para o que o seu
  contrato realmente precisa — isso protege contra amplificação acidental de memória
  em transportes com peers não confiáveis.
