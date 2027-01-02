---
sidebar_position: 2
id: "pt-br/titan/application/lifecycle"
slug: "/pt-br/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy — quando cada um é disparado, em que ordem e o que colocar em cada um."
locale: "pt-br"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Ciclo de vida {#lifecycle}

Providers e módulos participam do ciclo de vida da aplicação por meio de contratos de hook distintos:

- **Providers (`@Injectable()` / `@Service()`)** — O Nexus DI invoca `onInit()` / `initialize()` / `@PostConstruct` na inicialização e `onDestroy()` / `dispose()` / `@PreDestroy` no encerramento (se um provider definir tanto `dispose()` quanto `onDestroy()`, **apenas `dispose()` é executado**). O Nexus DI **não** invoca `onStart()` nem `onStop()` em providers.
- **Módulos (`@Module` / `IModule`) e `Application`** — O Titan invoca `onRegister(app)`, `onStart(app)` e `onStop(app)` nas classes registradas com `@Module`, bem como callbacks registrados via `app.onStart()` e `app.onStop()`.

## Os quatro hooks {#the-four-hooks}

| Interface / Hook | Método | Proprietário | Quando é disparado |
| ---------------- | ------ | ------------ | ------------------ |
| `OnInit` | `onInit()` / `initialize()` | Providers (`@Injectable` / `@Service`) | Após o contêiner resolver o provider (singletons eager executam durante `Application.create()`); antes de `onStart` do módulo |
| `IModule` (`OnStart`) | `onStart(app)` | Classes `@Module` e `app.onStart()` | Sequencialmente em ordem de dependência de módulos durante `app.start()` (`onRegister(app)` executa durante `app.start()` imediatamente antes do `onStart(app)` de cada módulo) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Providers (`@Injectable` / `@Service`) | Durante `app.stop()` **antes** de `onStop` / `onDestroy` do módulo (para que providers drenem enquanto os pools mantidos pelos módulos permanecem abertos) |
| `IModule` (`OnStop`) | `onStop(app)` | Classes `@Module` e `app.onStop()` | Durante `app.stop()` **após** o descarte de providers (`destroyInstances()`), sequencialmente em ordem **inversa** de dependência de módulos, seguido pela parada e limpeza do Netron |

O diagrama abaixo mostra as fases dos hooks em relação ao eixo público `ApplicationState` (`created → starting → started → stopping → stopped`, além de `failed`). O `onInit` de providers eager executa durante `Application.create()` (com qualquer inicialização restante varrida durante `start()`), e durante `stop()` o Titan executa hooks `app.onStop` → tarefas de encerramento → `onDestroy` / `dispose` de providers → `onStop` / `onDestroy` de módulos → parada do Netron → limpeza:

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

Implemente apenas os que você precisar. Um provider sem hooks funciona normalmente — ele é construído e utilizado; nenhum código de ciclo de vida é executado para ele.

## Quando usar cada um {#when-to-use-which}

- **`onInit` (provider)** — trabalho que produz estado do qual os *consumidores do seu construtor* dependem. Aquecimento de cache, validação de esquema, pré-compilação de decodificadores. Executa antes que qualquer provider que dependa de você possa concluir *o próprio* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabalho que abre recursos externos ou inicia atividades em segundo plano depois que a conexão de DI está concluída. Pool de conexões com banco de dados, cliente Redis, registro de jobs agendados, observador de arquivos.
- **`onStop` (`@Module` / `app.onStop`)** — feche o que `onStart` abriu. Drene o trabalho em andamento. Cancele temporizadores.
- **`onDestroy` / `dispose` (provider)** — limpeza final de recursos durante o descarte do contêiner. Descarregue buffers, feche handles. **Não inicie novos trabalhos aqui.**

## Assinaturas dos hooks {#hook-signatures}

Providers implementam `onInit()` / `onDestroy()` (ou `@PostConstruct` / `@PreDestroy`):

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

Todos os métodos de hook podem ser `async`. O framework aguarda (`await`) cada um deles. Hooks de providers não recebem argumentos; hooks `onRegister` / `onStart` / `onStop` de módulos recebem a instância de `IApplication`.

## Hooks marcados com decoradores {#decorator-marked-hooks}

Os decoradores equivalentes a `OnInit` e `OnDestroy` são `@PostConstruct` e `@PreDestroy`:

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

`@PostConstruct` é equivalente a `OnInit.onInit()`; `@PreDestroy` é equivalente a `OnDestroy.onDestroy()` (lembre-se: se um provider definir `dispose()`, o Nexus DI chama `dispose()` em vez de `onDestroy()`). Para as fases de início/parada de módulos, implemente `onStart(app)` / `onStop(app)` na sua classe `@Module` (ou registre `app.onStart()` / `app.onStop()`) — não existem decoradores equivalentes, e `onStart` / `onStop` em providers `@Injectable()` ou `@Service()` não são invocados pelo Nexus DI.

## Garantias de ordem de dependência {#dependency-order-guarantees}

Dado:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

A ordem do ciclo de vida é:

| Fase      | Ordem                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (providers) | Ordem topológica de dependência (`A`, depois `B` e `D` após `A`, depois `C` após `B`) |
| `onStart` (módulos)  | Ordem topológica de módulos **sequencial** (`A`, depois `B`, `D`, `C`) |
| `onDestroy` / `dispose` (providers) | Executa **antes** de `onStop` do módulo para que providers em drenagem ainda possam usar pools mantidos pelos módulos |
| `onStop` / `onDestroy` (módulos) | Ordem topológica inversa de módulos **sequencial** (`C`, `D`, `B`, depois `A`) |

**Garantia.** O `onInit` do seu provider não será chamado até que todo provider do qual o seu construtor depende tenha concluído `onInit`. Durante o encerramento, providers de DI são descartados antes que os módulos executem `onStop` em ordem inversa de dependência, e os hooks de módulo executam sequencialmente (nunca competindo com módulos irmãos).

## Semântica de falhas {#failure-semantics}

- **Falha em `onInit` ou `onStart`** — um provider singleton eager cujo `onInit` lança uma exceção durante `eagerlyInitialize()` de `Application.create()` rejeita `Application.create()` imediatamente (enquanto quaisquer hooks restantes varridos por `container.initialize()` ao final de `start()` capturam e registram erros sem abortar a inicialização). Uma falha no `onStart` de um módulo ou da aplicação aborta a inicialização: módulos que já concluíram `onStart` são revertidos por meio de seus `onStop` em ordem inversa, o contêiner é descartado, a aplicação faz transição para `Failed` e `start()` rejeita com o erro original (falhas de módulo são encapsuladas com o nome do módulo e a fase que falhou).
- **Falha em `onStop`** — durante o encerramento gracioso (o padrão), falhas em `onStop` de módulos são registradas em log e o encerramento continua para que um módulo com falha não deixe recursos retidos por outros módulos sem liberação. Chamar `app.stop({ graceful: false })` (sem `force: true`) relança erros de `onStop` de módulos.
- **Falha em `onDestroy`** — o mesmo comportamento do `onStop` gracioso. De qualquer forma, o encerramento em fases possui um tempo limite rígido; veja [Encerramento](./shutdown.md).

## Hooks de ciclo de vida no nível da aplicação {#application-level-lifecycle-hooks}

A interface `IApplication` também expõe métodos de registro simples para hooks avulsos (não vinculados a um provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Eles são úteis para configurações no nível da aplicação que não pertencem a nenhum módulo específico (por exemplo, vincular um SDK de terceiros).

## Antipadrões {#anti-patterns}

- **Loops com sleep em hooks de ciclo de vida.** Se você se pegar escrevendo `while (!this.ready) await sleep(100)`, você está invertendo a dependência. Faça com que o componente que produz a prontidão seja uma dependência deste provider; o framework fará o sequenciamento para você.
- **Estado entre providers em `onInit`.** Ler o estado de outro provider durante `onInit` é comportamento indefinido — o outro provider pode ainda não ter concluído o próprio `onInit`. Use `onStart` para estado entre providers se for realmente necessário.
- **Lançar exceções para condições passíveis de repetição.** Um erro lançado aborta a inicialização. Se um banco de dados estiver brevemente indisponível no boot, você quer que `onStart` tente novamente com backoff (use o helper `computeBackoff` em `@omnitron-dev/titan/utils`), e não que derrube o processo.
- **Coordenação de encerramento independente.** Ao executar workers fora de `Application`, use `LifecycleController` de `@omnitron-dev/titan/lifecycle` diretamente — veja [Encerramento gracioso](./shutdown.md#standalone-lifecycle-controller).
- **Esquecer `onStop`.** Tudo o que você abriu em `onStart` deve ser fechado em `onStop`. O framework não consegue liberar descritores de arquivo, sockets ou handles de temporizador por você.
