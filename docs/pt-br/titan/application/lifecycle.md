---
sidebar_position: 2
id: "pt-br/titan/application/lifecycle"
slug: "/pt-br/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy — quando cada um é disparado, em qual ordem e o que colocar em cada hook."
locale: "pt-br"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Ciclo de vida {#lifecycle}

Todo provedor no contêiner tem a opção de participar do ciclo de vida
da aplicação. Quatro interfaces de hooks, disparadas em ordem de
dependência, com contratos tipados.

## Os quatro hooks {#the-four-hooks}

| Interface     | Método            | Quando é disparado                                                              |
| ------------- | ----------------- | ------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Após o contêiner resolver o provedor; antes de `onStart`                        |
| `OnStart`     | `onStart()`       | Após a conclusão de todos os `onInit`; assim que a aplicação entra em execução  |
| `OnStop`      | `onStop()`        | Quando `app.stop()` é executado; em ordem **inversa** de dependência            |
| `OnDestroy`   | `onDestroy()`     | Fase final de limpeza; após `onStop`                                            |

O diagrama abaixo mostra as fases dos hooks em relação ao eixo público
`ApplicationState` (`created → starting → started → stopping → stopped`,
além de `failed`). `onInit` é executado dentro da transição `starting`
(principalmente durante a inicialização antecipada — consulte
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

Implemente apenas os que você precisar. Um provedor sem hooks não é
problema — ele é construído e utilizado; nenhum código de ciclo de
vida é executado para ele.

## Quando usar cada um {#when-to-use-which}

- **`onInit`** — trabalho que produz estado do qual *os consumidores do
  seu construtor* dependem. Aquecimento de cache, validação de schema,
  pré-compilação de decodificadores. É executado antes que qualquer
  serviço que dependa de você possa concluir o *próprio* `onInit`.
- **`onStart`** — trabalho que abre recursos externos ou inicia
  atividades em segundo plano. Pool de conexões com banco de dados,
  cliente Redis, registro de tarefas agendadas, observador de arquivos.
- **`onStop`** — feche o que `onStart` abriu. Drene o trabalho em
  andamento. Cancele temporizadores.
- **`onDestroy`** — limpeza final. Esvazie buffers. Grave o último
  estado em disco. **Não inicie novo trabalho aqui.**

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

Todos os quatro métodos podem ser `async`. O framework aguarda cada um
deles. As assinaturas são `() => void | Promise<void>`.

## Hooks marcados com decorators {#decorator-marked-hooks}

Os decorators equivalentes a `OnInit` e `OnDestroy` são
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
`OnDestroy.onDestroy()`. Para `OnStart` e `OnStop`, implemente o formato
de interface — não existem decorators equivalentes, o que é intencional
(a fronteira entre início e parada é semanticamente distinta e a
interface força essa escolha).

## Garantias de ordem de dependência {#dependency-order-guarantees}

Considere:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

A ordem do ciclo de vida é:

| Fase        | Ordem                                                                    |
| ----------- | ------------------------------------------------------------------------ |
| `onInit`    | `A`, depois `B` e `D` em paralelo, depois `C`                            |
| `onStart`   | A mesma de `onInit`                                                      |
| `onStop`    | `C`, depois `B` e `D` em paralelo, depois `A`                            |
| `onDestroy` | Ordem inversa; coordenação em fases — consulte [Encerramento](./shutdown.md) |

**Garantia.** O seu `onInit` não será chamado até que todos os
provedores dos quais o seu construtor depende tenham concluído
`onInit`. O seu `onStop` será chamado antes que qualquer provedor do qual
o seu construtor depende tenha o respectivo `onStop` chamado.

## Semântica de falhas {#failure-semantics}

- **Falha em `onInit` ou `onStart`** — o processo de inicialização é
  interrompido. Quaisquer módulos que já tenham concluído `onStart` são
  revertidos por meio de seus `onStop` em ordem inversa, o contêiner é
  descartado, a aplicação faz a transição para `Failed` e `start()` é
  rejeitado com o erro original (falhas de módulo são encapsuladas com o
  nome do módulo e a fase em que ocorreu a falha).
- **Falha em `onStop`** — o encerramento continua. A falha é registrada
  em log com o nome do provedor que falhou; o `onStop` do próximo
  provedor é executado. Um `onStop` com falha não deve deixar órfãos os
  recursos mantidos por outros provedores.
- **Falha em `onDestroy`** — o mesmo que `onStop`. De todo modo, o
  encerramento em fases possui um tempo limite rígido; consulte
  [Encerramento](./shutdown.md).

## Hooks de ciclo de vida no nível da aplicação {#application-level-lifecycle-hooks}

A interface `IApplication` também expõe métodos simples de registro para
hooks pontuais (não vinculados a um provedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Eles são úteis para configurações no nível da aplicação que não pertencem
a nenhum módulo específico (por exemplo, vincular um SDK de terceiros).

## Antipadrões {#anti-patterns}

- **Laços com sleep em hooks de ciclo de vida.** Se você se pegar
  escrevendo `while (!this.ready) await sleep(100)`, você está
  invertendo a dependência. Faça com que aquilo que produz a prontidão
  seja uma dependência deste provedor; o framework sequenciará isso para
  você.
- **Estado entre provedores em `onInit`.** Ler o estado de outro
  provedor durante `onInit` tem comportamento indefinido — o outro
  provedor pode ainda não ter concluído seu próprio `onInit`. Use
  `onStart` para estado entre provedores, se for estritamente necessário.
- **Lançar exceções para condições passíveis de nova tentativa.** Um erro
  lançado interrompe o arranque. Se um banco de dados estiver brevemente
  indisponível na partida, você quer que `onStart` tente novamente com
  backoff (use o helper `computeBackoff` em `@omnitron-dev/titan/utils`),
  e não que derrube o processo.
- **Coordenação de encerramento independente.** Ao executar workers fora
  de `Application`, use `LifecycleController` de
  `@omnitron-dev/titan/lifecycle` diretamente — consulte
  [Encerramento gracioso](./shutdown.md#standalone-lifecycle-controller).
- **Esquecer `onStop`.** Tudo o que você abriu em `onStart` deve ser
  fechado em `onStop`. O framework não pode liberar descritores de
  arquivo, sockets ou handles de temporizador por você.
