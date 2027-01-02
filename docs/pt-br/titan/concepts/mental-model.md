---
sidebar_position: 3
id: "pt-br/titan/concepts/mental-model"
slug: "/pt-br/docs/titan/concepts/mental-model"
title: "Modelo Mental"
description: "Como pensar sobre uma aplicação Titan em execução."
locale: "pt-br"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "f99bc149764d3fb8"
---

# Modelo Mental {#mental-model}

Uma visão geral de uma aplicação Titan em execução, sob três pontos de vista:

## Ponto de vista 1 — De fora do processo {#viewpoint-1--from-outside-the-process}

Um serviço Titan, visto a partir da rede, é **um conjunto de métodos nomeados
sob um identificador versionado**. O identificador é `name@semver`, os
métodos são tudo o que estiver marcado com `@Public`, e o formato na rede é o
Netron — você escolhe o transporte.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Um cliente não se importa com qual contêiner de DI instanciou o serviço,
qual módulo o declarou ou qual fase do ciclo de vida está em execução. Ele se
importa com o contrato de rede. **O contrato de rede é a interface
TypeScript.**

## Ponto de vista 2 — De dentro de um método de serviço {#viewpoint-2--from-inside-a-service-method}

Dentro do corpo de um método, o seu serviço é uma classe TypeScript comum:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

O que *não* é visível a partir do corpo do método — mas é real:

- O contêiner instanciou este objeto exatamente uma vez (escopo padrão:
  Singleton) e o reutiliza a cada chamada.
- `this.logger` vem do `LoggerModule` (e pode receber escopo via
  `logger.child({ service: 'orders' })` ou `@Logger('orders')`).
- Como `@Contract(OrdersContract)` fica acima de `@Service`, o Netron valida
  o argumento `id` contra `IdSchema` *antes* da execução do corpo do método
  (lançando `TitanError` `400 INVALID_ARGUMENT` em caso de incompatibilidade;
  para validação de `@Validate` ou `output` com `422 ValidationError`, envolva
  com `ValidationMiddleware`).
- Se você instalar `@omnitron-dev/titan/tracing` no seu middleware de entrada
  (`extractTraceparent` + `withTrace`), `currentTrace()` permanece vinculado por
  todo o escopo assíncrono (observe que o Netron não propaga automaticamente
  cabeçalhos `traceparent` na `v0.4.48` — conecte os cabeçalhos de saída
  explicitamente via `formatTraceparent`).
- O comportamento de erros na rede depende do transporte:
  - Um `TitanError` (incluindo subclasses como `NetronError`, `HttpError`,
    `ValidationError`) trafega intacto com seu `code`, `httpStatus`, `message`
    e `details` em todos os transportes.
  - Um `Error` / `TypeError` simples lançado sobre **HTTP** passa por
    `toTitanError` e é retornado como `500 INTERNAL_ERROR`. Sobre **transportes
    binários** (WebSocket, TCP, Unix), o serializador msgpack codifica
    subclasses padrão de `Error` via ext `126`, preservando a identidade da
    classe e a mensagem enquanto remove stack traces por padrão (veja
    [Serialização](../netron/serialization.md)).

  Isso importa para o que você coloca em uma mensagem: em transportes binários,
  **a mensagem atravessa literalmente**, portanto
  `throw new Error(\`bad password for ${user}\`)` envia essa string ao
  chamador. Lance um `TitanError` com uma mensagem intencional voltada ao
  cliente para falhas esperadas e registre detalhes sensíveis separadamente em
  log.

Você escreve o método como se nada disso estivesse lá. O framework conecta
tudo para você.

## Ponto de vista 3 — Da perspectiva do ciclo de vida {#viewpoint-3--from-the-lifecycles-perspective}

A máquina de estados do ciclo de vida enxerga a aplicação como **um conjunto
de provedores ordenados topologicamente**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

O framework garante:

- O `onInit` de um provedor só é chamado depois que o `onInit` de cada
  dependência tiver sido resolvido.
- Os provedores são encerrados (`onDestroy` / `dispose` / `@PreDestroy`) antes
  que seus módulos proprietários executem `onStop` / `onDestroy` na ordem
  inversa de dependência entre módulos.
- Uma falha durante um `onInit` imediato rejeita `Application.create()`; uma
  falha durante o `onStart` do módulo reverte os módulos iniciados via `onStop`
  e descarta o contêiner.
- Uma falha durante `onStop` / `onDestroy` (sem timeout) é registrada em log e
  a limpeza continua para os módulos/provedores restantes.

Essa é a mesma garantia que frameworks modernos de DI (Spring, Guice, Dagger)
oferecem. A implementação do estado do ciclo de vida está disponível no
[repositório de código-fonte](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/application/_internal/lifecycle-state.ts).
Esse arquivo-fonte não é uma importação de pacote suportada; use as
[APIs de aplicação e ciclo de vida](../../reference/api-index.mdx) públicas.

## Três pontos para internalizar {#three-things-to-internalise}

### 1. O contêiner é o mundo {#1-the-container-is-the-world}

Quando você se perguntar "de onde vem X?", a resposta é "o contêiner o
resolveu a partir de um provedor declarado em algum módulo." Sempre. Não
existem globais. Não existem singletons armazenados em `Object` ou importados
de um arquivo `state.ts`. Se você perceber que está recorrendo a estado em
nível de módulo, está saindo do modelo do Titan.

### 2. Métodos são apenas métodos {#2-methods-are-just-methods}

Um método `@Public` não é diferente de um método privado, exceto pelo fato de
que o Netron pode despachar chamadas para ele. Você pode chamar
`this.findById(...)` de dentro da mesma classe; é uma chamada de método
normal. Você pode chamar `other.findById(...)` de outro serviço no mesmo
processo; é uma chamada de método normal. Somente quando a chamada cruza a
rede é que o Netron entra em cena — e o envolvimento do Netron é invisível
para o corpo do método.

É por isso que testar serviços Titan é fácil: instancie a classe com
dependências simuladas e chame os métodos diretamente. Não é necessário nenhum
"cliente de teste", a menos que você esteja testando a própria camada de rede.

### 3. O framework sai do caminho {#3-the-framework-gets-out-of-the-way}

Depois que uma `Application` é iniciada, o framework quase não faz nada
durante uma requisição. O Netron decodifica o pacote, localiza o serviço em um
registro indexado, confere os parâmetros recebidos, invoca o método e codifica
o resultado. O contêiner não é consultado a cada chamada (os serviços são
singletons por padrão; suas instâncias já estão na memória). O ciclo de vida
não é consultado (ele já concluiu `onStart` e está aguardando `onStop`).

Você está executando um método TypeScript em um processo Node.js. O framework
é a estrutura ao redor, não um interpretador por chamada.

## O que isso significa para o desempenho {#what-this-means-for-performance}

O caminho crítico (hot path) de um serviço Titan é:

1. O transporte recebe bytes.
2. O msgpack desserializa em uma requisição.
3. Busca do descritor de serviço (uma única busca em Map).
4. Validação de parâmetros (validador Zod pré-compilado).
5. Invocação do método.
6. Serialização do resultado.
7. O transporte envia bytes.

As etapas 3–6 são código do framework. Elas são O(1) por chamada. O contêiner
de DI não está no caminho crítico. O ciclo de vida não está no caminho crítico.
O barramento de eventos não está no caminho crítico.

Quando você ajusta o Titan para maior vazão (throughput), está ajustando o
corpo do seu método, os seus esquemas de validação e a configuração do seu
transporte. O framework em si é praticamente invisível em tempo de execução.

Veja [inicialização da aplicação](../application/bootstrap.md) para conferir a ordem em que o Titan constrói o contêiner e inicia os transportes.
