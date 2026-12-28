---
sidebar_position: 8
id: "pt-br/titan/di/circular-dependencies"
slug: "/pt-br/docs/titan/di/circular-dependencies"
title: "Dependências Circulares"
description: "Detecte, diagnostique e quebre ciclos no grafo de DI."
locale: "pt-br"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Dependências Circulares {#circular-dependencies}

Uma dependência circular é um ciclo no grafo de construtores: o
construtor de A precisa de B, e o construtor de B precisa de A. O container não
consegue construir nenhum dos dois sem que o outro já esteja construído. O Nexus
detecta isso e lança `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## O que você vê {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

A mensagem (gerada pelo formatador de erros acionáveis do Nexus) nomeia cada
nó do ciclo, em ordem, e lista as soluções — extrair um serviço
compartilhado, usar injeção preguiçosa (lazy), mudar para injeção por propriedade ou
`forwardRef()`.

## Por que ciclos são ruins {#why-cycles-are-bad}

Além de "o container não conseguir fazer seu trabalho":

- **A ordem de construção é indefinida.** Se tanto A quanto B pudessem ser
  construídos em alguma ordem, essa ordem vazaria para a semântica
  de tempo de execução. Testes passam em uma ordem e falham em outra.
- **Refatoração é frágil.** Um método se move de A para B e o
  ciclo se fecha repentinamente. O build quebra e ninguém sabe o porquê.
- **Sinal de alerta arquitetural.** Dois módulos que dependem mutuamente
  geralmente têm um conceito compartilhado que ambos precisam conhecer.
  Extraí-lo quase sempre é a decisão certa.

## Três formas de quebrar um ciclo {#three-ways-to-break-a-cycle}

### 1. Extraia o conceito compartilhado {#1-extract-the-shared-concept}

A maioria dos ciclos esconde um terceiro conceito que deveria ser seu próprio módulo.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Esta é a solução mais limpa. O terceiro conceito geralmente é um
"directory", "registry", "context" ou "core" do domínio.

### 2. Inverta a dependência {#2-invert-the-dependency}

Se A e B realmente precisarem um do outro em tempo de execução, reestruture para que a
dependência de construtor siga apenas uma direção:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Resolução preguiçosa com `@Lazy` ou `resolveLazy` {#3-lazy-resolution-with-forwardref}

Use o **decorador de propriedade** `@Lazy(() => Token)` de
`@omnitron-dev/titan/decorators` (ou `container.resolveLazy(token)`) para adiar a
resolução do provedor até o primeiro acesso à propriedade:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` é apenas para `imports` de módulos.** No Nexus,
> `forwardRef(() => OtherModule)` retorna a própria arrow function e só é
> desempacotada pelo carregador de módulos dentro de `@Module({ imports: [...] })`.
> Passar `forwardRef(() => AuthService)` para `@Inject(...)` registra a arrow
> function como um token de DI literal e falha com `DependencyNotFoundError` em
> tempo de execução. Em vez disso, use `@Lazy(() => AuthService)` em uma propriedade ou
> `container.resolveLazy(token)` (em conjunto com `createLazyToken`) para ciclos
> de provedores.

Use a resolução preguiçosa com moderação — ela oculta as conexões e torna o grafo de
dependências mais difícil de acompanhar do que extrair um serviço compartilhado.

## Ciclos entre módulos vs. ciclos entre provedores {#cycles-between-modules-vs-cycles-between-providers}

| Erro                            | Onde                           | Detecção                                 |
| ------------------------------- | ------------------------------ | ---------------------------------------- |
| Ciclo de importação de módulo   | `@Module({ imports: [...] })`  | Descoberta de módulos (na inicialização) |
| Ciclo de construtor de provedor | Assinaturas dos construtores   | Análise do grafo do container            |

Ambos lançam erro na inicialização. Ambos nomeiam o ciclo. Ambos têm as mesmas três
soluções.

## Evitando ciclos no design {#avoiding-cycles-in-design}

### Organize seus módulos em camadas {#layer-your-modules}

Organize os módulos em camadas: core (sem dependências de domínio), domain (depende
de core), feature (depende de domain). Um ciclo implica uma violação de
camada.

| Camada  | Módulos de exemplo                             | Direção da dependência       |
| ------- | ---------------------------------------------- | ---------------------------- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain e core                |
| Domain  | `AuthModule`                                   | Core                         |
| Core    | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infraestrutura compartilhada |

Camadas inferiores podem ser importadas por camadas superiores, nunca o inverso.

### Tipos de domínio em seu próprio módulo {#domain-types-in-their-own-module}

Se tanto `UsersModule` quanto `OrdersModule` precisarem de um tipo `User`, coloque
o tipo em um `UsersTypesModule` (ou em um arquivo compartilhado `domain/users.types`
que exporta tipos, mas nenhum provedor). Ambos os módulos importam os
tipos sem depender da implementação.

## Diagnosticando um ciclo em um grafo grande {#diagnosing-a-cycle-in-a-large-graph}

Quando o caminho do ciclo for longo, use o [DevTools](./devtools.md) para
renderizar o grafo completo do container e localizar visualmente o ciclo.
