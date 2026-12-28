---
sidebar_position: 2
id: "pt-br/titan/decorators/lifecycle"
slug: "/pt-br/docs/titan/decorators/lifecycle"
title: "Decorators de Ciclo de Vida"
description: "PostConstruct, PreDestroy — e quando preferir interfaces."
locale: "pt-br"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Decorators de Ciclo de Vida {#lifecycle-decorators}

O trabalho de ciclo de vida pode ser declarado de duas formas: implementando as interfaces `OnInit` / `OnDestroy` (exportadas de `@omnitron-dev/titan` e `@omnitron-dev/titan/application`) e `OnStart` / `OnStop` (exportadas de `@omnitron-dev/titan/application`, não da entrada raiz), ou decorando métodos com `@PostConstruct` / `@PreDestroy`.

O framework os trata de forma idêntica. Escolha pela intenção.

## `@PostConstruct()` {#postconstruct}

Executa após o contêiner construir a instância, na fase `onInit` ordenada por dependências. Equivalente a implementar `OnInit.onInit()`.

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

Múltiplos métodos `@PostConstruct` em uma mesma classe executam na ordem de declaração.

## `@PreDestroy()` {#predestroy}

Executa durante o encerramento, na fase `onDestroy`. Equivalente a implementar `OnDestroy.onDestroy()`.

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

Múltiplos métodos `@PreDestroy` em uma mesma classe executam na ordem de declaração. (É a ordem de descarte *entre instâncias/módulos* que é invertida — dependentes são desmontados antes de suas dependências — e não os múltiplos métodos `@PreDestroy` dentro de uma única classe.)

## Quando preferir a forma de interface {#when-to-prefer-the-interface-form}

A forma de interface (`implements OnInit`) é recomendada para:

- **Trabalho de ciclo de vida de propósito único** — um método por fase, com uma assinatura imposta pelo sistema de tipos.
- **API pública** — a classe declara a participação no ciclo de vida em sua assinatura de tipo, tornando-a explícita para quem lê.
- **Suporte de ferramentas** — IDEs e o framework podem detectar a interface e oferecer melhor preenchimento automático / correções rápidas.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Quando preferir decorators {#when-to-prefer-decorators}

A forma com decorator é útil quando:

- **Múltiplos métodos de ciclo de vida do mesmo tipo** — você quer que duas coisas aconteçam em `onInit`, separadas para melhorar a legibilidade:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Padrões de mixin** — uma classe base quer comportamento de ciclo de vida sem forçar subclasses a implementar uma interface.

## Mapeamento para fases do ciclo de vida {#mapping-to-lifecycle-phases}

| Decorator        | Interface equivalente   | Fase        |
| ---------------- | ----------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()`       | `onInit`    |
| —                | `OnStart.onStart()`     | `onStart`   |
| —                | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`    | `OnDestroy.onDestroy()` | `onDestroy` |

Não há equivalente em decorator para `onStart` / `onStop` porque a distinção entre `onInit`/`onStart` e `onStop`/`onDestroy` é semanticamente importante — o framework quer que você escolha pela fase, e a interface força essa escolha.

Para trabalho de `onStart` / `onStop`, implemente a interface.

## Antipadrões {#anti-patterns}

- **Misturar decorators e interfaces na mesma classe.** Para a fase de inicialização, os dois *não* são aditivos: se uma classe tiver qualquer método `@PostConstruct`, o contêiner executa esses métodos e **ignora** `onInit()`. Não conte com a execução de ambos — escolha um estilo por classe.
- **Decorators de ciclo de vida em métodos privados.** Eles funcionam — mas a intenção não fica clara. O trabalho de ciclo de vida faz parte do contrato público da classe, mesmo que o método seja privado.
- **Trabalho de ciclo de vida em métodos comuns.** Chamar `await this.warmCache()` a partir de um construtor ou de um `setImmediate` adiado contorna as garantias de ordenação do framework. Use o hook adequado.
