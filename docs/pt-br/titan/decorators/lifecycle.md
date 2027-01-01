---
sidebar_position: 2
id: "pt-br/titan/decorators/lifecycle"
slug: "/pt-br/docs/titan/decorators/lifecycle"
title: "Decorators de Ciclo de Vida"
description: "PostConstruct, PreDestroy — e quando preferir interfaces."
locale: "pt-br"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Decorators de Ciclo de Vida {#lifecycle-decorators}

Tarefas de ciclo de vida podem ser declaradas de duas formas: implementando as interfaces `OnInit` / `OnDestroy` (exportadas de `@omnitron-dev/titan` e `@omnitron-dev/titan/application`) e `OnStart` / `OnStop` (exportadas de `@omnitron-dev/titan/application`, não do ponto de entrada raiz), ou decorando métodos com `@PostConstruct` / `@PreDestroy`.

O framework trata ambas de forma idêntica. Escolha pela intenção.

## `@PostConstruct()` {#postconstruct}

É executado após o contêiner construir a instância, na fase `onInit` ordenada por dependências. Equivalente a implementar `OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Vários métodos `@PostConstruct` em uma mesma classe são executados na ordem de declaração.

## `@PreDestroy()` {#predestroy}

É executado durante o encerramento, na fase `onDestroy`. Equivalente a implementar `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Vários métodos `@PreDestroy` em uma mesma classe são executados na ordem de declaração. (É a ordem de descarte *entre instâncias/módulos* que é invertida — dependentes são desmontados antes de suas dependências —, e não os múltiplos métodos `@PreDestroy` dentro de uma única classe.)

## Quando preferir a forma de interface {#when-to-prefer-the-interface-form}

A forma de interface (`implements OnInit`) é recomendada para:

- **Trabalho de ciclo de vida de propósito único** — um método por fase, com uma assinatura imposta pelo sistema de tipos.
- **API pública** — a classe declara participação no ciclo de vida em sua assinatura de tipo, tornando isso explícito para quem lê o código.
- **Suporte de ferramentas** — IDEs e o framework podem detectar a interface e oferecer melhor preenchimento automático / correções rápidas.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Provedores não executam `onStart` / `onStop`:** O Nexus DI invoca apenas `onInit()` / `initialize()` / `@PostConstruct` e `dispose()` / `onDestroy()` / `@PreDestroy` em provedores `@Service` e `@Injectable`. Coloque `onStart` / `onStop` em classes `@Module` (`IModule`) ou registre-os via `app.onStart()` / `app.onStop()`.

## Quando preferir decorators {#when-to-prefer-decorators}

A forma com decorators é útil quando:

- **Vários métodos de ciclo de vida do mesmo tipo** — você quer que duas coisas aconteçam em `onInit`, separadas para melhor legibilidade:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Padrões de mixin** — uma classe base precisa de comportamento de ciclo de vida sem forçar as subclasses a implementarem uma interface.

## Mapeamento para fases do ciclo de vida {#mapping-to-lifecycle-phases}

| Decorator         | Interface equivalente | Responsável | Fase |
| ----------------- | --------------------- | ----------- | ---- |
| `@PostConstruct`  | `OnInit.onInit()`    | Provedores (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Classes `@Module` e `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Classes `@Module` e `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Provedores (`@Injectable` / `@Service`) | `onDestroy` |

Não há um decorator equivalente para `onStart` / `onStop` porque esses hooks pertencem a classes `@Module` (`IModule`) e à `Application` (`app.onStart` / `app.onStop`), e não a provedores individuais de DI. Implemente `IModule` na classe do módulo ou registre os hooks `app.onStart()` / `app.onStop()`.

## Antipadrões {#anti-patterns}

- **Misturar decorators e interfaces na mesma classe.** Para a fase de inicialização, os dois *não* são aditivos: se uma classe tiver qualquer método `@PostConstruct`, o contêiner executa esses métodos e **ignora** `onInit()`. Não conte com a execução de ambos — escolha um estilo por classe.
- **Decorators de ciclo de vida em métodos privados.** Eles funcionam — mas a intenção não fica clara. O trabalho de ciclo de vida faz parte do contrato público da classe, mesmo que o método seja privado.
- **Trabalho de ciclo de vida em métodos comuns.** Chamar `await this.warmCache()` a partir de um construtor ou de um `setImmediate` adiado contorna as garantias de ordenação do framework. Use o hook apropriado.
