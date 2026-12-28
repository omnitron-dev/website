---
sidebar_position: 3
id: "pt-br/titan/di/scopes"
slug: "/pt-br/docs/titan/di/scopes"
title: "Escopos"
description: "Transient, Singleton, Scoped, Request — como o Nexus decide quando reutilizar uma instância."
locale: "pt-br"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Escopos {#scopes}

Um escopo é a resposta do contêiner para "quando devo criar uma nova instância?"
O Nexus tem quatro:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Escopo        | Nova instância por …                               | Usar para                                                           |
| ------------- | -------------------------------------------------- | ------------------------------------------------------------------- |
| `Singleton`   | Contêiner (uma para toda a aplicação)              | Serviços stateless, infraestrutura (logger, pool de banco de dados) |
| `Transient`   | Chamada a `resolve()` (todas as vezes)             | Objetos de valor leves, builders                                    |
| `Scoped`      | Escopo de contêiner filho                          | Estado por funcionalidade, factories cientes da requisição          |
| `Request`     | Escopo de requisição                               | Dados por requisição — usuário atual, id da requisição              |

`Singleton` é o padrão.

## Singleton {#singleton}

Uma instância para todo o ciclo de vida do contêiner. O contêiner armazena em cache
o resultado da primeira chamada a `resolve()` e o retorna em todas as
chamadas subsequentes.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Use para**: serviços stateless, serviços que mantêm infraestrutura
compartilhada (pool, cliente, registro), serviços com construção
custosa.

**Evite para**: serviços que mantêm estado por requisição (usuário atual,
handle de transação). Use `Request` em vez disso.

## Transient {#transient}

Uma nova instância toda vez que o contêiner resolve o token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Use para**: objetos de valor leves (builders, formatadores,
calculadoras de vida curta) nos quais a instanciação é barata.

**Evite para**: serviços que alocam recursos (descritores de arquivo,
sockets, caches grandes). Cada instância vaza recursos a menos que seja
descartada explicitamente.

## Scoped {#scoped}

Uma instância por escopo de contêiner filho. Usado para isolar o estado de uma
funcionalidade ou de um handler de requisição.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

No código Titan do dia a dia, `Scoped` se sobrepõe ao encapsulamento
em nível de módulo; normalmente você consegue o mesmo isolamento
declarando o provedor no módulo que detém o escopo e evitando
exportá-lo.

## Request {#request}

Uma instância por escopo de requisição. O contêiner cria um escopo filho
por requisição (normalmente por chamada Netron); provedores no escopo
`Request` vivem exatamente enquanto durar esse escopo.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Use para**:
- Manter o usuário atual (definido pelo middleware de autenticação, lido pela
  lógica de negócios).
- Transportar o contexto de rastreamento entre handlers dentro de uma requisição.
- Handles de transação por requisição em módulos de banco de dados.

**Evite para**: infraestrutura compartilhada. Um pool de banco de dados com
escopo `Request` criaria uma nova conexão por requisição — exatamente o que o
pool existe para evitar.

## Misturando escopos — a regra "mais restrito no mais amplo" {#mixing-scopes--the-narrower-into-wider-rule}

Um provedor de escopo mais amplo **não deve** depender de um de escopo
mais restrito (por exemplo, um singleton injetando um objeto com escopo de requisição):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Por quê: um singleton vive durante toda a aplicação. Se ele capturar um
objeto com escopo de requisição, esse objeto sobrevive ao seu escopo e as
requisições subsequentes verão dados obsoletos.

> **Nota sobre aplicação:** Embora `ScopeMismatchError` seja exportado de
> `@omnitron-dev/titan/nexus`, o contêiner atualmente **não** o detecta nem o
> lança em tempo de execução quando um singleton depende de um provedor com escopo de requisição.
> Garanta esse limite por meio de revisão de código e testes.

A solução: injete uma *factory* que resolva o escopo mais restrito sob
demanda, ou use `@Lazy` (veja [Tokens](./tokens.md)).

## Tempo de vida por escopo {#lifetime-by-scope}

| Escopo        | Criada                           | Descartada                                          |
| ------------- | -------------------------------- | --------------------------------------------------- |
| `Singleton`   | Primeira resolução               | `container.dispose()`                               |
| `Transient`   | Toda resolução                   | Nunca (responsabilidade de quem chama)              |
| `Scoped`      | Primeira resolução no escopo     | Descarte do escopo filho                            |
| `Request`     | Primeira resolução na requisição | Fim da requisição                                   |

Instâncias `Transient` não são rastreadas pelo contêiner. Se elas
mantiverem recursos, quem chama deve descartá-los.

## Antipadrões {#anti-patterns}

- **`Singleton` para estado por requisição.** Erro comum; normalmente
  corrigido encapsulando o estado em um serviço que injeta um
  contexto com escopo `Request`.
- **`Transient` para serviços que mantêm recursos.** Cada instância
  vaza recursos. Use `Singleton` ou pooling explícito.
- **`Request` para calculadoras stateless.** Desperdício — uma nova
  instância por requisição, sem nenhum benefício.
