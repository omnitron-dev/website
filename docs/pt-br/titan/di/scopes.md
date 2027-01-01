---
sidebar_position: 3
id: "pt-br/titan/di/scopes"
slug: "/pt-br/docs/titan/di/scopes"
title: "Escopos"
description: "Transient, Singleton, Scoped, Request — como o Nexus decide quando reutilizar uma instância."
locale: "pt-br"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Escopos {#scopes}

Um escopo é a resposta do container para "quando devo criar uma nova instância?"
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

| Escopo        | Nova instância por …                               | Use para                                                   |
| ------------- | -------------------------------------------------- | ---------------------------------------------------------- |
| `Singleton`   | Container (uma para toda a aplicação)              | Serviços stateless, infraestrutura (logger, pool de BD)    |
| `Transient`   | Chamada a `resolve()` (toda vez)                   | Value objects leves, builders                              |
| `Scoped`      | Escopo de container filho                          | Estado por funcionalidade, factories cientes de requisição |
| `Request`     | Escopo de requisição                               | Dados por requisição — usuário atual, ID da requisição     |

`Singleton` é o padrão. A precedência de escopo é `scope` explícito do provider >
metadados do decorador de classe > opções de registro (`useValue` sempre retorna o
valor fornecido). Resoluções assíncronas concorrentes particionam promessas em andamento por
`(scopeId, registration)`, de modo que escopos diferentes nunca compartilham promessas pendentes.

## Singleton {#singleton}

Uma instância durante todo o tempo de vida do container. O container armazena em cache
o resultado do primeiro `resolve()` e o retorna em todas as
chamadas subsequentes.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Use para**: serviços stateless, serviços que mantêm
infraestrutura compartilhada (pool, client, registry), serviços com
construção custosa.

**Evite para**: serviços que mantêm estado por requisição (usuário atual,
handle de transação). Em vez disso, use `Request`.

## Transient {#transient}

Uma nova instância toda vez que o container resolve o token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Use para**: value objects leves (builders, formatadores,
calculadoras de curta duração) cuja instanciação seja barata.

**Evite para**: serviços que alocam recursos (handles de arquivo,
sockets, caches grandes). Cada instância vaza recursos se não for
explicitamente descartada.

## Scoped {#scoped}

Uma instância por escopo de container filho. Usado para isolar estado de uma
funcionalidade ou de um handler de requisição.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

No código Titan do dia a dia, `Scoped` se sobrepõe ao encapsulamento em nível
de módulo; normalmente você consegue obter o mesmo isolamento
declarando o provider no módulo dono do escopo e não o
exportando.

## Request {#request}

Uma instância por escopo de requisição. O container cria um escopo filho
por requisição (tipicamente por chamada Netron); providers no escopo
`Request` vivem exatamente enquanto esse escopo existir.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Use para**:
- Armazenar o usuário atual (definido pelo middleware de autenticação, lido pela
  lógica de negócio).
- Transportar o contexto de trace entre handlers dentro de uma mesma requisição.
- Handles de transação por requisição em módulos de banco de dados.

**Evite para**: infraestrutura compartilhada. Um pool de banco de dados no escopo
`Request` criaria uma nova conexão por requisição — exatamente o que o
pool existe para evitar.

## Misturando escopos — a regra "mais restrito dentro do mais amplo" {#mixing-scopes--the-narrower-into-wider-rule}

Um provider de escopo mais amplo **não deve** depender de um de escopo
mais restrito (por exemplo, um singleton injetando um objeto com escopo de requisição):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Por quê: um singleton vive por toda a aplicação. Se ele capturar um
objeto com escopo de requisição, esse objeto sobreviverá ao seu escopo e
requisições subsequentes verão dados obsoletos.

> **Nota sobre validação:** Embora `ScopeMismatchError` seja exportado de
> `@omnitron-dev/titan/nexus`, atualmente o container **não** o detecta nem o
> lança em tempo de execução quando um singleton depende de um provider com escopo de requisição.
> Garanta esse limite por meio de revisão de código e testes.

A solução: injete uma *factory* que resolve o escopo mais restrito sob
demanda, ou use `@Lazy` (veja [Tokens](./tokens.md)).

## Ciclo de vida por escopo {#lifetime-by-scope}

| Escopo        | Criado                         | Descartado                                          |
| ------------- | ------------------------------ | --------------------------------------------------- |
| `Singleton`   | Primeiro resolve               | `container.dispose()`                               |
| `Transient`   | Todo resolve                   | Nunca (responsabilidade do chamador)                |
| `Scoped`      | Primeiro resolve no escopo     | Descarte do escopo filho                            |
| `Request`     | Primeiro resolve na requisição | Fim da requisição                                   |

Instâncias `Transient` não são rastreadas pelo container. Se elas
mantiverem recursos, quem chama deve descartá-las.

## Antipadrões {#anti-patterns}

- **`Singleton` para estado por requisição.** Erro comum; geralmente
  resolvido encapsulando o estado em um serviço que injeta um
  contexto no escopo `Request`.
- **`Transient` para serviços que mantêm recursos.** Cada instância
  vaza recursos. Use `Singleton` ou pooling explícito.
- **`Request` para calculadoras stateless.** Desperdício — uma nova
  instância por requisição, sem nenhum benefício.
