---
sidebar_position: 2
id: "pt-br/titan/netron/transports"
slug: "/pt-br/docs/titan/netron/transports"
title: "Transportes"
description: "HTTP, WebSocket, TCP, Unix — como escolher e como configurar."
locale: "pt-br"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Transportes {#transports}

Um transporte é o protocolo de rede utilizado pelo Netron. Quatro deles vêm
integrados; cada um é opcional (opt-in). A mesma classe `@Service` pode ser
acessada por qualquer transporte vinculado, com a mesma convenção de chamada e
a mesma pilha de middleware.

## Os quatro transportes {#the-four-transports}

| Transporte | Ideal para                                                 | Latência | Vazão       | Streaming |
| ---------- | ---------------------------------------------------------- | -------- | ----------- | --------- |
| HTTP       | Navegadores, integrações REST, ambientes com proxy reverso | Média    | Baixa–média | Não       |
| WebSocket  | Assinaturas no navegador, sessões persistentes de cliente  | Baixa    | Alta        | Sim       |
| TCP        | Serviço a serviço dentro de um cluster                     | Mínima   | Máxima      | Sim       |
| Unix       | Sidecars, CLI ↔ daemon, IPC local de baixa sobrecarga      | Mínima   | Máxima      | Sim       |

## Configurando transportes {#configuring-transports}

Registre os transportes na instância do `Netron` da aplicação **antes da
inicialização**. `registerTransportServer` armazena uma configuração de
servidor; `app.start()` inicia os listeners registrados:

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
Apenas os transportes iniciados são vinculados. Um serviço publicado sem
restrições fica acessível em cada transporte vinculado. Restrinja sua
superfície remota na declaração do serviço ou de seus membros:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

A superfície efetiva é a interseção das restrições do serviço e do membro.
Omitir `transports` não adiciona restrição; `[]` nega todos os transportes
remotos. `ws` é normalizado para `websocket`. Transportes personalizados usam o
`name` de sua implementação, não um rótulo de listener. Declarações inválidas
falham durante a publicação. As restrições não iniciam listeners nem substituem
autenticação e permissões.

O servidor determina o transporte de entrada. Um cabeçalho de requisição ou
argumento RPC não pode selecionar outra identidade de transporte. Chamadas e
lotes HTTP, chamadas persistentes de métodos e operações de propriedades aplicam
todos o mesmo limite. A descoberta, o OpenAPI e as interfaces de serviço
aninhadas retornadas exibem a superfície correspondente; chamar um nome de
serviço conhecido ou ID de definição não contorna essa restrição. Chamadas
confiáveis no mesmo processo continuam sendo operações locais.

Se a descoberta de interface for negada por uma restrição de transporte, o
cliente receberá a mesma resposta de serviço não encontrado que receberia para
um serviço desconhecido. O servidor registra um aviso com o serviço solicitado,
o ID do peer e o transporte de entrada real, para que os operadores possam
distinguir uma rota negada de uma publicação ausente sem revelar um serviço
privado ao chamador.

Definições encaminhadas carregam restrições de transporte opcionais. Um gateway
não pode ampliá-las; definições de publicadores mais antigos sem esses campos
permanecem sem restrição por transporte. O encaminhamento remoto também exige
uma [ACL de gateway](./authentication.md#forwarding-through-a-gateway) explícita.

## Quando escolher cada um {#when-to-choose-what}

### HTTP {#http}

Escolha HTTP quando:

- Navegadores chamam seu serviço diretamente. (Use WebSocket apenas se precisar
  de streaming ou sessões de longa duração.)
- Há um proxy reverso entre cliente e servidor (NGINX, Cloud Load Balancer,
  K8s Ingress). O HTTP/1.1 atravessa esses componentes sem configuração
  especial.
- Você quer endpoints depuráveis com curl.

Custo: sobrecarga de enquadramento HTTP por chamada (~50–200 µs). Desprezível
para tráfego originado por usuários humanos; significativa em caminhos críticos
entre serviços. No Node.js, o `HttpNativeServer` grava respostas HTTP `200`
`application/json` pequenas de `/netron/invoke` (`<= 4096` caracteres, sem
`content-encoding`) diretamente em `ServerResponse` com drenagem de
contrapressão (backpressure), em vez de envolvê-las em um `ReadableStream` da Web.

### WebSocket {#websocket}

Escolha WebSocket quando:

- Você precisa de envio pelo servidor (assinaturas, eventos de longa duração).
- Você precisa de sessões persistentes (autenticação configurada uma vez por
  conexão e reutilizada em várias chamadas).
- Você quer baixa sobrecarga por chamada a partir de um navegador.

Custo: estado de conexão no servidor. WebSocket mantém estado; aplica-se um
limite de conexões por pod.

### TCP {#tcp}

Escolha TCP quando:

- Comunicação servidor-a-servidor dentro de um cluster, por trás de uma rede
  privada.
- Você precisa da menor latência possível.
- Você não precisa de um proxy reverso (o TCP não atravessa a maioria dos
  proxies exclusivos para HTTP).

Custo: uma conexão TCP persistente por par de peers. As chamadas RPC são
multiplexadas nessa conexão; não é necessário um pool de conexões adicional.

### Sockets Unix {#unix-sockets}

Escolha Unix quando:

- Dois processos no mesmo host precisam se comunicar (padrão sidecar, CLI ↔
  daemon).
- Você quer controle de acesso no nível do sistema operacional por meio de
  permissões do sistema de arquivos.
- Você quer zero sobrecarga de TCP/TLS.

Limitação: apenas no mesmo host. A CLI do Omnitron usa sockets Unix para se
comunicar com supervisores locais.

## Opções de transporte — comuns {#transport-options--common}

Todos os transportes estendem uma base compartilhada `TransportOptions`
(`netron/transport/types.ts`). Os campos mais utilizados:

| Opção               | Padrão                 | Efeito                                          |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Onde escutar (definido nas `options` do servidor) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interface a vincular              |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Teto rígido para um pacote de entrada, verificado antes da decodificação |
| `connectTimeout`    | `10_000`               | Prazo limite para estabelecimento do transporte e saudação do peer, no cliente e no servidor |
| `requestTimeout`    | `5_000` (base); `30_000` no `HttpNativeServer` (`0` desativa) | Tempo limite por requisição |
| `streamTimeout`     | `30_000`               | Tempo limite para stream ocioso                 |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objeto de configuração de keepalive   |
| `compression`       | `false`                | Ativa a compactação de mensagens                |

Opções específicas de cada transporte são aplicadas por cima:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (desativa o algoritmo de Nagle), `keepAliveDelay`,
  `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ex.: `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Não** existe uma opção unificada `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — esses nomes não existem; use os nomes reais acima.

## Compartilhe um orçamento de requisições entre HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crie um limitador por processo e passe o mesmo objeto aos listeners que atendem aos mesmos clientes. Uma chave de cliente tem uma janela fixa compartilhada entre ambos os transportes. O limitador também possui uma janela fixa para todos os clientes. Cada janela começa na primeira requisição aceita e é redefinida após `windowMs`.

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

O HTTP reserva uma unidade antes de ler o corpo. Um lote de N chamadas exige outras N−1 unidades antes que o primeiro handler seja executado. Se o lote exceder a cota restante, a requisição de entrada ainda é contabilizada e nenhum handler é executado. Abrir um WebSocket e iniciar uma chamada ou tarefa consomem uma unidade cada. Respostas a requisições já em andamento podem ser concluídas quando a janela estiver cheia.

A chave padrão é o endereço do socket remoto. Ative `trustProxy` apenas em um listener acessível exclusivamente por meio de um proxy confiável que sobrescreva os cabeçalhos de encaminhamento em requisições comuns e upgrades. Uma requisição HTTP ou upgrade com cota esgotada recebe `429` e `Retry-After` em segundos (que o `HttpClient` converte em `retryAfterMs` sem emitir um segundo envio; a política padrão compartilhada do `RetryManager` exige `idempotent: true` antes de tentar novamente um HTTP `429` automaticamente, pois um handler pode retornar `429` após confirmar uma escrita). Quando tanto a janela por cliente quanto a janela global se esgotam simultaneamente, o limitador contabiliza a rejeição uma única vez em `clientRefusals` sem consumir nenhum dos orçamentos, informa `limit: maxRequests` e calcula `resetAt = Math.max(client.resetAt, global.resetAt)` para que `retryAfter` cubra ambas as janelas.

Chame `requestLimiter.getStats()` para inspecionar os totais de admissão em tempo real em `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (contabilizando unidades de custo admitidas/reembolsadas e recusas desde a criação ou desde o último `destroy()`, que redefine todos os quatro contadores para `0`). Em um WebSocket já estabelecido, o chamador recebe um erro de limite de taxa do Netron. Um stream que não consegue entregar seu próximo quadro, ou um peer que continua enviando enquanto sua recusa ainda está pendente, fecha com o código WebSocket 1013. Trate esse fechamento com backoff limitado de reconexão. Uma chave na `whitelist` opcional ignora ambos os tetos. Processos daemon separados mantêm janelas independentes. A autorização de método continua sendo aplicada após a admissão pelo transporte.

## Limites e ciclo de vida de conexões {#connection-limits-and-lifecycle}

O `Netron` aplica `maxTotalConnections` (padrão **100**) e
`maxConnectionsPerPeer` (padrão **10**) por meio de um único gerenciador de
conexões. Saudações recebidas pendentes ocupam capacidade. Identificadores de
peers HTTP de saída também contam; requisições HTTP de entrada usam os limites
de middleware do próprio transporte. Configure os limites com base na
concorrência de pico medida antes de atualizar uma compilação mais antiga em
que essas configurações apenas emitiam um aviso.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` informa as conexões reais, contagens por
peer e totais de bytes do transporte. Os slots são liberados na desconexão, em
handshakes rejeitados e no encerramento, incluindo clientes que nunca iniciam um
servidor de escuta.

Um ID de peer é uma identidade de roteamento, **não autenticação**. Saudações
recebidas não podem substituir uma identidade já conectada. Use uma instância
separada do `Netron` para cada entidade autenticada concorrente; desconecte a
conexão antiga antes de reutilizar sua identidade no mesmo servidor. Os IDs são
limitados a 256 caracteres, sem espaços em branco ou caracteres de controle. Uma
saudação deve caber em 4096 bytes e ser concluída dentro de `connectTimeout`.

O Netron controla a reconexão junto com o handshake do peer. A reconexão bruta
do transporte é desativada para sockets gerenciados por ele, evitando loops de
recuperação concorrentes. Parar o Netron cancela handshakes e reconexões
pendentes; resultados tardios são fechados.

A inicialização só é bem-sucedida quando todo transporte de servidor configurado
está disponível e foi iniciado. Se qualquer listener falhar, o Netron aguarda as
demais factories finalizarem e, em seguida, fecha todos os listeners e conexões
criados usando o mesmo caminho de limpeza de `stop()`. Uma factory tardia não
pode deixar um socket aberto após uma inicialização com falha. A prontidão do
WebSocket aguarda o listener nativo, incluindo a resolução de host e um servidor
HTTP externo. Erros de vínculo (bind) rejeitam a inicialização em vez de
retornar um adaptador pronto. A porta `0`, em `options` ou em um endereço
`ws://host:0`, solicita ao sistema operacional uma porta livre; ela nunca
seleciona a porta padrão do protocolo. Um `stop()` concorrente junta-se a esse
ciclo de vida; um novo `start()` ou `connect()` é recusado enquanto a limpeza
está em execução. A configuração permanece disponível para uma nova tentativa.

Uma falha ao fechar é relatada em vez de ser tratada como uma parada limpa.
Outros recursos continuam sendo liberados; listeners que falharam permanecem
registrados para que `stop()` possa tentar novamente. `start()` não pode
declarar prontidão sobre um listener deixado por uma limpeza incompleta.
Inspecione o erro original de inicialização e quaisquer erros de limpeza antes de
tentar novamente.

Conexões RPC persistentes permanecem alocadas até a desconexão. As opções de
tamanho de pool, limpeza por ociosidade e heartbeat do pool aplicam-se a
conexões sobressalentes não alocadas e gerenciadas diretamente via
`connectionManager`; elas não criam sockets RPC adicionais nem removem um peer
persistente ocioso. O keepalive do transporte é responsável por verificar sua
atividade.

## TLS {#tls}

Os transportes do Netron não expõem atualmente uma opção integrada de
TLS/`tls`. Faça a terminação TLS no balanceador de carga, ingress ou proxy
reverso à frente do processo — HTTP e WebSocket atravessam esses componentes
sem problemas. Para TCP entre hosts, execute-o em uma rede privada ou por meio
de um túnel.

Sockets Unix não precisam de criptografia de transporte; seu controle de acesso
é feito pelas permissões do sistema de arquivos.

## Mesmo serviço, múltiplos transportes — o que muda? {#same-service-multiple-transports--what-changes}

Nada no código do serviço. Mesma lógica de despacho, mesma pilha de middleware, mesmo mapeamento de erros. O transporte é invisível para o corpo do método.

Algumas diferenças no lado do cliente:

- **Navegador** só pode usar HTTP e WebSocket.
- **Métodos de streaming** (que retornam `AsyncIterable<T>`) exigem WS, TCP
  ou Unix — HTTP não suporta streaming.
- **O estado da conexão WS** persiste entre chamadas. A credencial inicial é
  revalidada antes de cada invocação; revogações e alterações de função não ficam congeladas
  no momento da conexão. O HTTP autentica por requisição.

## O registro de transportes {#the-transport-registry}

Os transportes são conectáveis. **Cada instância de `Netron` possui seu próprio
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

`registerTransportServer` lança `NotFound` a menos que o nome tenha sido
registrado primeiro, portanto as duas chamadas têm ordem obrigatória.

Registre transportes personalizados em cada instância do Netron que os serve. A instância é proprietária do seu registro de transportes.

## Disponibilidade de transportes entre runtimes {#cross-runtime-transport-availability}

| Runtime   | HTTP | WebSocket | TCP | Unix |
| --------- | ---- | --------- | --- | ---- |
| Node      | ✓    | ✓         | ✓   | ✓    |
| Bun       | ✓    | ✓         | ✓   | ✓    |
| Deno      | ✓    | ✓         | ✓   | ✓    |
| Navegador | ✓    | ✓         | —   | —    |

Uma nova instância de `Netron` já vem com `tcp`, `ws`/`websocket` e `unix`.
**HTTP nunca é registrado automaticamente** — registre-o na instância antes
de iniciar um servidor HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Para navegadores, use [o cliente Netron para navegador](../../frontend/netron/browser.md).

## Falhas HTTP e prazos {#http-failures-and-deadlines}

O Titan e o cliente de navegador decodificam erros HTTP por meio do mesmo
contrato `netron-protocol`. Códigos numéricos, strings decimais e códigos simbólicos compartilhados
mantêm sua categoria nos caminhos de peer, conexão direta e dica por requisição.
Símbolos de aplicação desconhecidos permanecem em `details.errorCode`, com o status de falha
HTTP como categoria. Cabeçalhos de requisição, correlação e rastreamento sobrevivem à decodificação.
Uma recusa 401/403 não deve se transformar em um erro interno nem em uma indisponibilidade passível de nova tentativa.

O prazo de uma requisição abrange tanto os cabeçalhos de resposta quanto o consumo do corpo. Cada
requisição simultânea tem seu próprio controlador de cancelamento; fechar a conexão
cancela todas as requisições pendentes. Uma requisição válida enviada por `connection.send()`
propaga falhas de transporte e recusas remotas para o chamador. Um timeout significa
que a confirmação não foi recebida, não que uma mutação remota foi desfeita.

## Antipadrões {#anti-patterns}

- **Vincular todos os quatro transportes por padrão.** Cada transporte aberto
  representa uma porta e uma superfície de ataque. Vincule apenas o que for necessário.
- **HTTP em caminhos críticos entre serviços.** O custo de enquadramento por chamada
  domina. Use TCP ou WS dentro do cluster.
- **WebSocket para clientes de curta duração.** Um cliente de curta duração que
  se conecta, faz uma chamada e se desconecta paga pelo estabelecimento da conexão
  repetidamente. HTTP é mais simples.
- **Deixar o teto de pacotes no padrão de 16 MiB.** Dimensione
  `maxPacketSize` (e `maxRequestSize` do HTTP) para o que o seu
  contrato realmente precisa — isso protege contra amplificação acidental
  de memória em transportes com peers não confiáveis.
