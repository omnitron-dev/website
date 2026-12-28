---
sidebar_position: 1
id: "pt-br/titan/di/overview"
slug: "/pt-br/docs/titan/di/overview"
title: "Injeção de Dependência"
description: "Nexus — o contêiner IoC que gerencia todos os objetos controlados pelo Titan."
locale: "pt-br"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Injeção de Dependência {#dependency-injection}

O contêiner de DI é a fonte única de verdade para todos os objetos em uma
aplicação Titan. Ele se chama **Nexus** e é distribuído no subcaminho
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Esta página traz a visão geral; você encontra cada mecanismo descrito nas páginas de referência.

## O que um contêiner de DI faz {#what-a-di-container-does}

Três funções principais:

1. **Registro** — você informa ao contêiner: "este token corresponde a
   este provedor".
2. **Resolução** — você solicita um token ao contêiner; ele constrói
   (ou retorna a instância em cache de) o que o provedor definir.
3. **Ciclo de vida** — o contêiner decide quando uma instância construída
   é reutilizada, vinculada a um escopo ou descartada.

Em uma aplicação Titan, você quase nunca chama `container.resolve` diretamente.
Você declara uma classe com dependências no construtor; o contêiner
analisa a assinatura do construtor, resolve cada dependência e
faz a injeção automaticamente.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## O que o Nexus oferece além de um contêiner de DI básico {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> Os módulos experimentais Service Mesh, Distributed Tracing e o depurador
> DevTools foram removidos (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` e `DEVTOOLS` são todos `false`). A exportação do
> grafo de dependências e os observadores de ciclo de vida permanecem como
> diagnósticos estáveis — consulte [DevTools](./devtools.md).

- **Multi-tokens** — um único token pode armazenar múltiplos provedores
  (`createMultiToken<T>('Validators')`, resolvidos via `resolveAll` ou `@InjectAll`).
- **Injeção contextual** — `ContextManager` + estratégias
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) resolvem diferentes provedores por requisição /
  tenant / feature flag.
- **Middleware de DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` envolvem a própria resolução.
- **Multiplataforma** — Node, Bun, Deno e navegador. Detecção de runtime
  via `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Hooks de ciclo de vida** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, além de observadores integrados (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Você não precisa aprender um novo modelo mental — o Nexus é "DI como você
já conhece" —, mas as páginas mais aprofundadas abordam os recursos que vão
além do básico.

## Um exemplo completo {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

Em uma aplicação Titan, você não escreve chamadas `container.register` —
`@Module`, `@Service` e `@Injectable` traduzem-se nos mesmos registros
nos bastidores.

## O que o contêiner garante {#what-the-container-guarantees}

| Garantia                                      | Explicação                                                     |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Resolução topológica**                      | As dependências são construídas antes dos dependentes          |
| **Detecção de ciclos**                        | Lança `CircularDependencyError` em tempo de resolução          |
| **Consistência de escopo**                    | Um `Singleton` retorna sempre a mesma instância                |
| **Descarte**                                  | `container.dispose()` executa a limpeza de ciclo de vida       |
| **Segurança de tipos**                        | Os tokens são tipados; `resolve(LOGGER)` retorna `ILogger`     |
| **Resolução assíncrona**                      | `resolveAsync<T>(token)` para provedores assíncronos           |

## Tipos de erro expostos {#error-types-exposed}

A hierarquia de erros do Nexus (`NexusError` → subclasses especializadas):

| Classe de erro                    | Quando ocorre                                     |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Registro de provedor inválido                     |
| `ResolutionError`                 | Falha genérica de resolução                       |
| `DependencyNotFoundError`         | Provedor para o token não registrado              |
| `CircularDependencyError`         | Ciclo no construtor detectado                     |
| `ScopeMismatchError`              | Escopo mais restrito capturado em escopo mais amplo |
| `NotInjectableError`              | Classe sem o decorador `@Injectable`              |
| `DuplicateRegistrationError`      | Dois provedores para o mesmo token único          |
| `InvalidProviderError`            | Definição de provedor malformada                  |
| `InitializationError`             | A construção do provedor lançou uma exceção       |
| `AsyncResolutionError`            | `resolve()` síncrono em um provedor assíncrono    |
| `ContainerDisposedError`          | Resolução após o descarte                         |
| `DisposalError`                   | Erro durante a limpeza                            |
| `NexusAggregateError`             | Múltiplos erros agrupados (ex.: descarte paralelo) |
| `ModuleError`                     | Erro de configuração em nível de módulo           |

## Leia as páginas aprofundadas {#read-the-deep-pages}

| Tópico                                        | Quando ler                                                |
| --------------------------------------------- | --------------------------------------------------------- |
| [Provedores](./providers.md)                  | Os tipos de provedores e quando usar cada um              |
| [Escopos](./scopes.md)                        | Transient / Singleton / Scoped / Request                  |
| [Tokens](./tokens.md)                         | Tokens de classe, símbolo, multi-, lazy, async e opcionais |
| [Injeção múltipla](./multi-injection.md)      | Padrões de plugin e cadeias de middleware                 |
| [Injeção contextual](./contextual-injection.md) | Por requisição / por tenant / por ambiente              |
| [Middleware](./middleware.md)                 | Como envolver a própria resolução                         |
| [Dependências Circulares](./circular-dependencies.md) | Como diagnosticar e corrigir ciclos               |
| [DevTools](./devtools.md)                     | Como inspecionar o contêiner em tempo de execução         |
