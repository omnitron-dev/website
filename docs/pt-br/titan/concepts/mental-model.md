---
sidebar_position: 3
id: "pt-br/titan/concepts/mental-model"
slug: "/pt-br/docs/titan/concepts/mental-model"
title: "Modelo Mental"
description: "Como pensar sobre uma aplicação Titan em execução."
locale: "pt-br"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "e084eb3bdf15b500"
---

# Modelo Mental {#mental-model}

Uma visão de uma aplicação Titan em execução, a partir de três pontos de vista:

## Ponto de vista 1 — De fora do processo {#viewpoint-1--from-outside-the-process}

Um serviço Titan, visto a partir da rede, é **um conjunto de métodos nomeados
por trás de um identificador versionado**. O identificador é `name@semver`, os
métodos são tudo o que estiver marcado com `@Public`, e o formato na rede é
Netron — escolha o seu transporte.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Um cliente não se importa com qual contêiner de DI instanciou o serviço,
qual módulo o declarou ou qual fase do ciclo de vida está em execução. Ele se importa
com o contrato de rede. **O contrato de rede é a interface TypeScript.**

## Ponto de vista 2 — De dentro de um método de serviço {#viewpoint-2--from-inside-a-service-method}

Dentro do corpo de um método, o seu serviço é uma classe TypeScript comum:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

O que *não* está visível no corpo do método — mas é real:

- O contêiner instanciou este objeto exatamente uma vez (escopo padrão:
  Singleton) e o reutiliza em todas as chamadas.
- `this.logger` está vinculado ao nome do serviço, portanto cada linha de log
  carrega `service: 'orders'` automaticamente.
- O parâmetro `id` foi validado contra `IdSchema` *antes*
  de o corpo do método ser executado.
- Um contexto de rastreamento é anexado ao escopo assíncrono atual; chamadas deste
  método para outros serviços o propagam.
- Tudo o que este método lançar chega ao cliente **como sua própria classe**.
  Um `TitanError` chega como um `TitanError` com seu `code`, `message`
  e detalhes; um `Error` simples chega como um `Error`, e um `TypeError`
  como um `TypeError` — o serializador registra os erros padrão junto ao
  `TitanError`, para que a identidade da classe sobreviva à transmissão na rede. Não existe
  classe `NetronError` nem wrapper `InternalError`.

  Isso importa para o que você coloca em uma mensagem: **a mensagem atravessa
  literalmente**, então `throw new Error(\`bad password for ${user}\`)` envia
  essa string para o chamador. Os stack traces são a parte removida
  por padrão (consulte [Serialização](../netron/serialization.md)); a
  mensagem não é. Lance um `TitanError` com uma mensagem intencional para
  qualquer coisa que um cliente deva ver e registre os detalhes no log separadamente.

Você escreve o método como se essas coisas não estivessem lá. O framework as
conecta para você.

## Ponto de vista 3 — Da perspectiva do ciclo de vida {#viewpoint-3--from-the-lifecycles-perspective}

A máquina de estados do ciclo de vida enxerga a aplicação como **um conjunto de
provedores ordenados topologicamente**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

O framework garante:

- O `onInit` de um provedor só é chamado depois que o `onInit` de todas as suas
  dependências tiver sido resolvido.
- O `onStop` de um provedor é chamado antes do `onStop` de qualquer dependência.
- Uma falha durante o `onInit` aborta toda a inicialização; os provedores
  parcialmente inicializados têm seu `onStop` chamado na limpeza.
- Uma falha durante o `onStop` não aborta o desligamento; a falha é
  registrada no log e o `onStop` do próximo provedor é executado.

Essa é a mesma garantia que frameworks modernos de DI (Spring, Guice, Dagger)
oferecem. A implementação do estado do ciclo de vida está disponível no
[repositório-fonte](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/titan/src/application/_internal/lifecycle-state.ts).
Esse arquivo-fonte não é uma importação de pacote suportada; use as
[APIs de aplicação e ciclo de vida](../../reference/api-index.mdx) públicas.

## Três coisas para internalizar {#three-things-to-internalise}

### 1. O contêiner é o mundo {#1-the-container-is-the-world}

Quando você se perguntar "de onde vem X?", a resposta é "o
contêiner o resolveu a partir de um provedor declarado em algum módulo." Sempre.
Não existem globais. Não existem singletons armazenados em `Object` ou
importados de um arquivo `state.ts`. Se você perceber que está recorrendo a
estado em nível de módulo, está saindo do modelo do Titan.

### 2. Métodos são apenas métodos {#2-methods-are-just-methods}

Um método `@Public` não é diferente de um método privado, exceto pelo fato de que
o Netron pode despachar chamadas para ele. Você pode chamar `this.findById(...)` de
dentro da mesma classe; é uma chamada de método normal. Você pode chamar
`other.findById(...)` a partir de outro serviço no mesmo processo; é
uma chamada de método normal. Somente quando a chamada atravessa a rede é que o Netron
entra em cena — e o envolvimento do Netron é invisível para o corpo do
método.

É por isso que testar serviços Titan é fácil: instancie a classe com
dependências simuladas (mocks) e chame os métodos diretamente. Não é necessário nenhum "cliente de teste",
a menos que você esteja testando a própria camada de rede.

### 3. O framework sai do caminho {#3-the-framework-gets-out-of-the-way}

Depois que uma `Application` é iniciada, o framework não faz quase nada
durante uma requisição. O Netron decodifica um pacote, busca um serviço em um
mapa, valida parâmetros, chama o método e codifica o resultado. O
contêiner não é consultado a cada chamada (os serviços são singletons por
padrão; suas instâncias já estão na memória). O ciclo de vida não é
consultado (ele já concluiu o `onStart` e está aguardando o `onStop`).

Você está executando um método TypeScript em um processo Node.js. O
framework é a estrutura de suporte ao redor, não um interpretador por chamada.

## O que isso significa para o desempenho {#what-this-means-for-performance}

O caminho crítico (hot path) de um serviço Titan é:

1. O transporte recebe bytes.
2. O msgpack desserializa em uma requisição.
3. Busca do descritor de serviço (uma consulta em um Map).
4. Validação de parâmetros (validador Zod pré-compilado).
5. Invocação do método.
6. Serialização do resultado.
7. O transporte envia bytes.

As etapas 3–6 são código do framework. Elas são O(1) por chamada. O contêiner de DI
não está no caminho crítico. O ciclo de vida não está no caminho crítico. O
barramento de eventos não está no caminho crítico.

Quando você otimiza o Titan para vazão (throughput), você está otimizando o corpo do seu método,
os seus esquemas de validação e a configuração do seu transporte. O
framework em si é praticamente invisível em tempo de execução.

Consulte [inicialização da aplicação](../application/bootstrap.md) para ver a ordem em que o Titan constrói o contêiner e inicia os transportes.
