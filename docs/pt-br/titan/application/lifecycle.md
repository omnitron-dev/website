---
sidebar_position: 2
id: "pt-br/titan/application/lifecycle"
slug: "/pt-br/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy — quando cada um é disparado, em qual ordem e o que colocar em cada um."
locale: "pt-br"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Ciclo de vida {#lifecycle}

Provedores e módulos participam do ciclo de vida da aplicação por meio de
contratos de hooks distintos:

- **Provedores (`@Injectable()` / `@Service()`)** — O Nexus DI invoca
  `onInit()` / `initialize()` / `@PostConstruct` na inicialização e
  `onDestroy()` / `dispose()` / `@PreDestroy` na desmontagem (se um provedor
  definir tanto `dispose()` quanto `onDestroy()`, **apenas `dispose()` é executado**).
  O Nexus DI **não** invoca `onStart()` nem `onStop()` em provedores.
- **Módulos (`@Module` / `IModule`) e `Application`** — O Titan invoca
  `onRegister(app)`, `onStart(app)` e `onStop(app)` nas classes `@Module`
  registradas, bem como callbacks registrados via `app.onStart()` e `app.onStop()`.

## Os quatro hooks {#the-four-hooks}

| Interface / Hook | Método | Proprietário | Quando é disparado |
| ---------------- | ------ | ------------ | ------------------ |
| `OnInit` | `onInit()` / `initialize()` | Provedores (`@Injectable` / `@Service`) | Após o contêiner resolver o provedor (singletons eager são executados durante `Application.create()`); antes do `onStart` do módulo |
| `IModule` (`OnStart`) | `onStart(app)` | Classes `@Module` e `app.onStart()` | Sequencialmente na ordem de dependência dos módulos durante `app.start()` (`onRegister(app)` é executado antes, durante o registro) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provedores (`@Injectable` / `@Service`) | Durante `app.stop()` **antes** de `onStop` / `onDestroy` do módulo (para que os provedores drenem enquanto os pools pertencentes ao módulo ainda estão abertos) |
| `IModule` (`OnStop`) | `onStop(app)` | Classes `@Module` e `app.onStop()` | Durante `app.stop()` **após** a liberação dos provedores (`destroyInstances()`), sequencialmente na ordem **reversa** de dependência dos módulos, seguido pela parada e limpeza do Netron |

O diagrama abaixo mostra as fases dos hooks em relação ao eixo público
`ApplicationState` (`created → starting → started → stopping →
stopped`, além de `failed`). O `onInit` de provedores eager é executado durante
`Application.create()` (com qualquer inicialização restante concluída durante `start()`), e
durante `stop()` o Titan executa os hooks `app.onStop` → tarefas de encerramento →
`onDestroy` / `dispose` de provedores → `onStop` / `onDestroy` de módulos → parada do Netron →
limpeza:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implemente apenas os que você precisar. Um provedor sem hooks funciona perfeitamente —
ele é construído e utilizado; nenhum código de ciclo de vida é executado para ele.

## Quando usar cada um {#when-to-use-which}

- **`onInit` (provedor)** — trabalho que produz estado do qual os *consumidores
  do seu construtor* dependem. Aquecimento de cache, validação de esquema,
  pré-compilação de decodificador. É executado antes que qualquer provedor que dependa
  de você possa concluir o *próprio* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabalho que abre recursos externos
  ou inicia atividades em segundo plano após a conclusão da injeção de dependências.
  Pool de conexões de banco de dados, cliente redis, registro de tarefas agendadas,
  observador de arquivos.
- **`onStop` (`@Module` / `app.onStop`)** — fecha o que `onStart` abriu.
  Drena trabalhos em andamento. Cancela temporizadores.
- **`onDestroy` / `dispose` (provedor)** — limpeza final de recursos durante a
  liberação do contêiner. Descarrega buffers, fecha handles. **Não inicie novos trabalhos aqui.**

## Assinaturas dos hooks {#hook-signatures}

Os provedores implementam `onInit()` / `onDestroy()` (ou `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Todos os métodos de hook podem ser `async`. O framework aguarda cada um deles. Os hooks de provedor não recebem
argumentos; os hooks de módulo `onRegister` / `onStart` / `onStop` recebem a
instância `IApplication`.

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

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy`
equivale a `OnDestroy.onDestroy()` (lembre-se: se um provedor definir
`dispose()`, o Nexus DI chamará `dispose()` em vez de `onDestroy()`). Para as fases de
início/parada de módulos, implemente `onStart(app)` / `onStop(app)` na sua classe `@Module`
(ou registre `app.onStart()` / `app.onStop()`) — não há decorators
equivalentes, e `onStart` / `onStop` em provedores `@Injectable()` ou `@Service()`
não são invocados pelo Nexus DI.

## Garantias de ordem de dependência {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

A ordem do ciclo de vida é:

| Fase     | Ordem                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (provedores) | Ordem topológica de dependências (`A`, depois `B` e `D` após `A`, depois `C` após `B`) |
| `onStart` (módulos)  | Ordem topológica **sequencial** de módulos (`A`, depois `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provedores) | Executado **antes** do `onStop` do módulo para que provedores em drenagem ainda possam usar pools pertencentes ao módulo |
| `onStop` / `onDestroy` (módulos) | Ordem topológica reversa **sequencial** de módulos (`C`, `D`, `B`, depois `A`) |

**Garantia.** O `onInit` do seu provedor não será chamado até que todos os provedores
dos quais o seu construtor depende tenham concluído `onInit`. Durante o encerramento, os
provedores de DI são liberados antes que os módulos executem `onStop` em ordem reversa de dependência,
e os hooks de módulo são executados sequencialmente (nunca competindo entre módulos irmãos).

## Semântica de falhas {#failure-semantics}

- **Falha em `onInit` ou `onStart`** — a inicialização é abortada. Módulos
  que já concluíram `onStart` são revertidos via seus respectivos `onStop`
  em ordem reversa, o contêiner é liberado, a aplicação faz a transição para
  `Failed` e `start()` rejeita com o erro original (falhas de módulo
  são encapsuladas com o nome do módulo e a fase que falhou).
- **Falha em `onStop`** — o encerramento continua. A falha é
  registrada no log com o nome do provedor que falhou; o `onStop` do próximo provedor
  é executado. Uma falha em `onStop` não deve deixar recursos retidos
  por outros provedores sem liberação.
- **Falha em `onDestroy`** — o mesmo que `onStop`. De toda forma, o encerramento
  em fases possui um tempo limite rígido; consulte
  [Encerramento](./shutdown.md).

## Hooks de ciclo de vida no nível da aplicação {#application-level-lifecycle-hooks}

A interface `IApplication` também expõe métodos simples de registro
para hooks ad-hoc (não vinculados a um provedor):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Eles são úteis para configurações no nível da aplicação que não pertencem a nenhum
módulo específico (por exemplo, vincular um SDK de terceiros).

## Antipadrões {#anti-patterns}

- **Loops com sleep em hooks de ciclo de vida.** Se você se pegar escrevendo
  `while (!this.ready) await sleep(100)`, você está invertendo a
  dependência. Faça com que o que quer que esteja produzindo a prontidão seja uma dependência
  deste provedor; o framework fará o sequenciamento para você.
- **Estado entre provedores no `onInit`.** Ler o estado de outro provedor
  durante `onInit` é comportamento indefinido — o outro provedor
  pode ainda não ter terminado seu próprio `onInit`. Se for necessário usar estado entre provedores,
  use `onStart`.
- **Lançar exceções para condições passíveis de nova tentativa.** Um erro lançado aborta
  a inicialização. Se um banco de dados estiver brevemente indisponível no boot, você deve fazer com que
  `onStart` tente novamente com backoff (use o auxiliar `computeBackoff`
  em `@omnitron-dev/titan/utils`), e não derrubar o processo.
- **Coordenação de encerramento independente.** Ao executar workers fora de `Application`,
  use `LifecycleController` de `@omnitron-dev/titan/lifecycle` diretamente — consulte
  [Encerramento gracioso](./shutdown.md#standalone-lifecycle-controller).
- **Esquecer o `onStop`.** Tudo o que você abriu em `onStart` deve ser
  fechado em `onStop`. O framework não consegue liberar descritores de arquivo,
  sockets ou handles de temporizadores para você.
