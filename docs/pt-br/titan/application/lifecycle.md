---
sidebar_position: 2
id: "pt-br/titan/application/lifecycle"
slug: "/pt-br/docs/titan/application/lifecycle"
title: "Ciclo de Vida"
description: "OnInit, OnStart, OnStop, OnDestroy — quando cada um é disparado, em qual ordem e o que colocar em cada fase."
locale: "pt-br"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Ciclo de Vida {#lifecycle}

Cada provider no contêiner tem a opção de participar do ciclo de vida da
aplicação. São quatro interfaces de hook, disparadas em ordem de
dependência, com contratos tipados.

## Os quatro hooks {#the-four-hooks}

| Interface     | Método            | Quando é disparado                                                      |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Após o contêiner resolver o provider; antes de `onStart`                |
| `OnStart`     | `onStart()`       | Após todos os `onInit` concluírem; quando a aplicação entra em execução |
| `OnStop`      | `onStop()`        | Quando `app.stop()` é executado; em ordem de dependência **inversa**    |
| `OnDestroy`   | `onDestroy()`     | Fase final de limpeza; após `onStop`                                    |

O diagrama abaixo mostra as fases dos hooks em relação ao eixo público
`ApplicationState` (`created → starting → started → stopping →
stopped`, além de `failed`). `onInit` é executado dentro da transição
`starting` (principalmente durante a inicialização antecipada — veja
[Bootstrap](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implemente apenas os hooks de que você precisar. Um provider sem nenhum
hook é perfeitamente válido — ele é construído e utilizado normalmente,
sem que nenhum código de ciclo de vida seja executado para ele.

## Quando usar cada um {#when-to-use-which}

- **`onInit`** — tarefas que produzem estado do qual os *consumidores do
  seu construtor* dependem. Aquecimento de cache, validação de schema,
  pré-compilação de decodificadores. É executado antes que qualquer serviço
  que dependa de você possa concluir o *próprio* `onInit`.
- **`onStart`** — tarefas que abrem recursos externos ou iniciam atividades
  em segundo plano. Pool de conexões de banco de dados, cliente Redis,
  registro de tarefas agendadas, observador de arquivos.
- **`onStop`** — fechar o que `onStart` abriu. Drenar trabalhos em
  andamento. Cancelar temporizadores.
- **`onDestroy`** — limpeza final. Esvaziar buffers. Gravar o último estado
  em disco. **Não inicie novas tarefas aqui.**

## Assinaturas dos hooks {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Todos os quatro métodos podem ser `async`. O framework aguarda a
conclusão de cada um. As assinaturas são `() => void | Promise<void>`.

## Hooks marcados com decoradores {#decorator-marked-hooks}

Os decoradores equivalentes a `OnInit` e `OnDestroy` são
`@PostConstruct` e `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy` equivale a
`OnDestroy.onDestroy()`. Para `OnStart` e `OnStop`, implemente a forma
com interface — não existem decoradores equivalentes, o que é intencional
(a fronteira entre iniciar e parar é semanticamente distinta e a interface
torna essa escolha explícita).

## Garantias de ordem de dependência {#dependency-order-guarantees}

Considere:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

A ordem do ciclo de vida é:

| Fase        | Ordem                                                                      |
| ----------- | -------------------------------------------------------------------------- |
| `onInit`    | `A`, depois `B` e `D` em paralelo, e então `C`                             |
| `onStart`   | A mesma de `onInit`                                                        |
| `onStop`    | `C`, depois `B` e `D` em paralelo, e então `A`                             |
| `onDestroy` | Ordem inversa; coordenação em fases — veja [Encerramento](./shutdown.md)   |

**Garantia.** O seu `onInit` não será chamado até que todos os providers
dos quais o seu construtor depende tenham concluído `onInit`. O seu
`onStop` será chamado antes que qualquer provider do qual o seu
construtor depende tenha o próprio `onStop` chamado.

## Semântica de falhas {#failure-semantics}

- **Falha em `onInit` ou `onStart`** — a inicialização é interrompida
  imediatamente. Todos os módulos que já finalizaram `onStart` são
  revertidos por meio de seus respectivos `onStop` em ordem inversa, o
  contêiner é descartado, a aplicação passa para o estado `Failed` e
  `start()` é rejeitada com o erro original (falhas de módulo são
  encapsuladas com o nome do módulo e a fase em que ocorreram).
- **Falha em `onStop`** — o encerramento continua. A falha é registrada
  em log com o nome do provider que falhou; o `onStop` do próximo
  provider é executado. Uma falha em `onStop` não deve deixar órfãos
  os recursos mantidos por outros providers.
- **Falha em `onDestroy`** — o mesmo comportamento de `onStop`. De toda
  forma, o encerramento em fases possui um timeout rígido; veja
  [Encerramento](./shutdown.md).

## Hooks de ciclo de vida no nível da aplicação {#application-level-lifecycle-hooks}

A interface `IApplication` também expõe métodos simples de registro
para hooks pontuais (não vinculados a um provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Eles são úteis para configurações no nível da aplicação que não
pertencem a um único módulo (por exemplo, vincular um SDK de terceiros).

## Antipadrões {#anti-patterns}

- **Loops de espera em hooks de ciclo de vida.** Se você perceber que
  está escrevendo `while (!this.ready) await sleep(100)`, está invertendo
  a dependência. Faça com que aquilo que produz a prontidão seja uma
  dependência desse provider; o framework fará o sequenciamento para você.
- **Estado entre providers em `onInit`.** Ler o estado de outro provider
  durante `onInit` tem comportamento indefinido — o outro provider pode
  ainda não ter concluído o próprio `onInit`. Se for necessário acessar
  estado entre providers, use `onStart`.
- **Lançar exceções para condições passíveis de nova tentativa.** Lançar
  um erro interrompe a inicialização. Se um banco de dados estiver
  temporariamente indisponível no boot, o ideal é que `onStart` tente
  novamente com backoff (use o helper `computeBackoff` em
  `utils/backoff`), em vez de derrubar o processo.
- **Esquecer `onStop`.** Tudo o que você abriu em `onStart` deve ser
  fechado em `onStop`. O framework não consegue liberar descritores de
  arquivo, sockets ou handles de temporizadores por você.
