---
sidebar_position: 8
id: "pt-br/titan/di/circular-dependencies"
slug: "/pt-br/docs/titan/di/circular-dependencies"
title: "Dependências Circulares"
description: "Detecte, diagnostique e quebre ciclos no grafo de DI."
locale: "pt-br"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Dependências Circulares {#circular-dependencies}

Uma dependência circular é um ciclo no grafo de construtores: o
construtor de A precisa de B e o construtor de B precisa de A. O contêiner não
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
nó do ciclo, em ordem, e lista correções — extrair um serviço
compartilhado, usar injeção preguiçosa, mudar para injeção por propriedade ou
usar `forwardRef()`.

## Por que ciclos são ruins {#why-cycles-are-bad}

Além de "o contêiner não conseguir fazer o trabalho dele":

- **A ordem de construção é indefinida.** Se tanto A quanto B pudessem ser
  construídos em alguma ordem, essa ordem vazaria para a semântica de
  execução. Os testes passariam em uma ordem e falhariam em outra.
- **Refatoração fica frágil.** Um método se move de A para B e o
  ciclo se fecha de repente. O build quebra e ninguém sabe o porquê.
- **Sinal de problema arquitetural.** Dois módulos que dependem mutuamente
  geralmente têm um conceito compartilhado que ambos precisam conhecer.
  Extraí-lo quase sempre é a decisão certa.

## Três maneiras de quebrar um ciclo {#three-ways-to-break-a-cycle}

### 1. Extraia o conceito compartilhado {#1-extract-the-shared-concept}

A maioria dos ciclos esconde um terceiro conceito que deveria ser um módulo próprio.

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

Essa é a correção mais limpa. O terceiro conceito geralmente é um
"directory", "registry", "context" ou "core" do domínio.

### 2. Inverta a dependência {#2-invert-the-dependency}

Se A e B realmente precisam um do outro em tempo de execução, reestruture para que a
dependência de construtor siga em apenas uma direção:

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

### 3. Resolução preguiçosa com `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` adia a resolução da referência até o primeiro uso, quebrando
o ciclo em tempo de construção:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

O contêiner resolve `AuthService` quando o campo é *acessado* pela primeira
vez, não quando `UsersService` é construído. Use com moderação
— isso oculta a conexão entre dependências; futuros leitores terão dificuldade em rastrear o
grafo.

Tokens preguiçosos (`createLazyToken`) servem ao mesmo propósito com uma
API diferente.

## Ciclos entre módulos vs. ciclos entre provedores {#cycles-between-modules-vs-cycles-between-providers}

| Erro | Onde | Detecção |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Ciclo de importação de módulos | `@Module({ imports: [...] })` | Descoberta de módulos (inicialização) |
| Ciclo de construtores de provedores | Assinaturas de construtores | Análise do grafo do contêiner |

Ambos lançam erro na inicialização. Ambos nomeiam o ciclo. Ambos têm as mesmas três
correções.

## Evitando ciclos no design {#avoiding-cycles-in-design}

### Organize seus módulos em camadas {#layer-your-modules}

Organize os módulos em camadas: core (sem dependências de domínio), domínio (depende
de core), funcionalidade (depende de domínio). Um ciclo indica uma
violação de camada.

| Camada | Exemplos de módulos | Direção da dependência |
| --- | --- | --- |
| Funcionalidade | `BillingModule`, `UsersModule`, `OrdersModule` | Domínio e core |
| Domínio | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infraestrutura compartilhada |

Camadas inferiores podem ser importadas por camadas superiores, nunca o contrário.

### Tipos de domínio em seu próprio módulo {#domain-types-in-their-own-module}

Se tanto `UsersModule` quanto `OrdersModule` precisarem de um tipo `User`, coloque
o tipo em um `UsersTypesModule` (ou em um arquivo compartilhado `domain/users.types`
que exporta tipos, mas nenhum provedor). Ambos os módulos importam os
tipos sem depender da implementação.

## Diagnosticando um ciclo em um grafo grande {#diagnosing-a-cycle-in-a-large-graph}

Quando o caminho do ciclo for longo, use o [DevTools](./devtools.md) para
renderizar o grafo completo do contêiner e localizar o ciclo visualmente.
