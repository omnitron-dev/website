---
sidebar_position: 2
id: "pt-br/titan/decorators/lifecycle"
slug: "/pt-br/docs/titan/decorators/lifecycle"
title: "Decorators de Ciclo de Vida"
description: "PostConstruct, PreDestroy — e quando preferir interfaces."
locale: "pt-br"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Decorators de Ciclo de Vida {#lifecycle-decorators}

O trabalho de ciclo de vida pode ser declarado de duas formas: implementando as
interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy`, ou
decorando métodos com `@PostConstruct` / `@PreDestroy`.

O framework trata ambas de forma idêntica. Escolha pela intenção.

## `@PostConstruct()` {#postconstruct}

Executa depois que o contêiner constrói a instância, na fase `onInit`
ordenada por dependências. Equivalente a implementar
`OnInit.onInit()`.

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

Múltiplos métodos `@PostConstruct` em uma mesma classe executam na ordem
de declaração.

## `@PreDestroy()` {#predestroy}

Executa durante o encerramento, na fase `onDestroy`. Equivalente a
implementar `OnDestroy.onDestroy()`.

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

Múltiplos métodos `@PreDestroy` em uma mesma classe executam na ordem de declaração.
(É a ordem de descarte *entre instâncias/módulos* que é invertida —
dependentes são desmontados antes de suas dependências — e não os múltiplos
métodos `@PreDestroy` dentro de uma única classe.)

## Quando preferir a forma com interface {#when-to-prefer-the-interface-form}

A forma com interface (`implements OnInit`) é recomendada para:

- **Trabalho de ciclo de vida com propósito único** — um método por fase, com uma
  assinatura imposta pelo sistema de tipos.
- **API pública** — a classe declara sua participação no ciclo de vida em
  sua assinatura de tipo, deixando isso explícito para quem lê.
- **Suporte de ferramentas** — IDEs e o framework conseguem detectar a
  interface e oferecer melhor preenchimento automático / correções rápidas.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Quando preferir decorators {#when-to-prefer-decorators}

A forma com decorator é útil quando:

- **Múltiplos métodos de ciclo de vida do mesmo tipo** — você quer que duas
  coisas aconteçam em `onInit`, separadas para melhor legibilidade:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Padrões de mixin** — uma classe base quer comportamento de ciclo de vida
  sem forçar subclasses a implementar uma interface.

## Mapeamento para fases do ciclo de vida {#mapping-to-lifecycle-phases}

| Decorator         | Interface equivalente   | Fase        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Não existe equivalente por decorator para `onStart` / `onStop` porque
a distinção entre `onInit`/`onStart` e `onStop`/`onDestroy`
é semanticamente importante — o framework quer que você escolha por
fase, e a interface força essa escolha.

Para trabalho de `onStart` / `onStop`, implemente a interface.

## Antipadrões {#anti-patterns}

- **Misturar decorators e interfaces na mesma classe.** Para a fase
  de inicialização, os dois *não* são aditivos: se uma classe tiver qualquer
  método `@PostConstruct`, o contêiner executa esses métodos e **ignora**
  `onInit()`. Não conte com ambos sendo disparados — escolha um estilo por classe.
- **Decorators de ciclo de vida em métodos privados.** Eles funcionam — mas a
  intenção fica obscura. O trabalho de ciclo de vida faz parte do contrato
  público da classe, mesmo que o método seja privado.
- **Trabalho de ciclo de vida em métodos comuns.** Chamar `await
  this.warmCache()` a partir de um construtor ou de um `setImmediate`
  adiado ignora as garantias de ordenação do framework. Use
  o hook adequado.
