---
sidebar_position: 3
id: "pt-br/titan/di/scopes"
slug: "/pt-br/docs/titan/di/scopes"
title: "Escopos"
description: "Transient, Singleton, Scoped, Request — como o Nexus decide quando reutilizar uma instância."
locale: "pt-br"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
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

| Escopo        | Nova instância por …                               | Use para                                              |
| ------------- | -------------------------------------------------- | ----------------------------------------------------- |
| `Singleton`   | Container (uma para toda a aplicação)              | Serviços sem estado, infraestrutura (logger, pool de DB) |
| `Transient`   | Chamada `resolve()` (toda vez)                     | Objetos de valor leves, builders                      |
| `Scoped`      | Escopo de container filho                          | Estado por funcionalidade, factories sensíveis à requisição |
| `Request`     | Escopo de requisição                               | Dados por requisição — usuário atual, ID da requisição |

`Singleton` é o padrão.

## Singleton {#singleton}

Uma instância durante todo o ciclo de vida do container. O container armazena em cache
o resultado do primeiro `resolve()` e o retorna em todas as
chamadas subsequentes.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Use para**: serviços sem estado, serviços que mantêm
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

**Use para**: objetos de valor leves (builders, formatters,
calculadores de curta duração) cuja instanciação é barata.

**Evite para**: serviços que alocam recursos (descritores de arquivo,
sockets, caches grandes). Cada instância vaza memória a menos que seja
descartada explicitamente.

## Scoped {#scoped}

Uma instância por escopo de container filho. Usado para isolar o estado de uma
funcionalidade ou de um manipulador de requisição.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

No código Titan do dia a dia, `Scoped` se sobrepõe ao encapsulamento em nível
de módulo; normalmente você consegue obter o mesmo isolamento
declarando o provider no módulo que detém o escopo e não o
exportando.

## Request {#request}

Uma instância por escopo de requisição. O container cria um escopo filho
por requisição (normalmente por chamada Netron); providers no escopo
`Request` vivem exatamente enquanto esse escopo durar.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Use para**:
- Manter o usuário atual (definido pelo middleware de autenticação, lido pela
  lógica de negócios).
- Transportar contexto de rastreamento entre manipuladores dentro de uma mesma requisição.
- Handles de transação por requisição em módulos de banco de dados.

**Evite para**: infraestrutura compartilhada. Um pool de banco de dados com
escopo `Request` criaria uma nova conexão por requisição — exatamente o que o
pool tem como objetivo evitar.

## Misturando escopos — a regra do "mais restrito para mais amplo" {#mixing-scopes--the-narrower-into-wider-rule}

Um provider de escopo mais amplo **não deve** depender de um com escopo
mais restrito. Isso gera um `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Por quê: um singleton vive por toda a aplicação. Se ele captura um
objeto com escopo de requisição, esse objeto sobrevive além do seu escopo. Requisições
subsequentes veem dados obsoletos.

A solução: injete uma *factory* que resolva o escopo mais restrito sob
demanda, ou use `Lazy` (consulte [Tokens](./tokens.md)).

## Ciclo de vida por escopo {#lifetime-by-scope}

| Escopo        | Criado                        | Descartado                                          |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Primeiro resolve              | `container.dispose()`                               |
| `Transient`   | Todo resolve                  | Nunca (responsabilidade do chamador)                |
| `Scoped`      | Primeiro resolve no escopo    | Descarte do escopo filho                            |
| `Request`     | Primeiro resolve na requisição | Fim da requisição                                   |

Instâncias `Transient` não são rastreadas pelo container. Se elas
mantiverem recursos, o chamador deverá descartá-las.

## Antipadrões {#anti-patterns}

- **`Singleton` para estado por requisição.** Erro comum; geralmente
  corrigido encapsulando o estado em um serviço que injeta um
  contexto com escopo `Request`.
- **`Transient` para serviços que mantêm recursos.** Cada instância
  vaza recursos. Use `Singleton` ou pooling explícito.
- **`Request` para calculadores sem estado.** Desperdício — uma nova
  instância por requisição, sem nenhuma vantagem.
