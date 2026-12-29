---
sidebar_position: 2
id: "pt-br/titan/application/lifecycle"
slug: "/pt-br/docs/titan/application/lifecycle"
title: "Ciclo de vida"
description: "OnInit, OnStart, OnStop, OnDestroy — quando cada um é disparado, em que ordem e o que colocar em cada um."
locale: "pt-br"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Ciclo de vida {#lifecycle}

Providers e módulos participam do ciclo de vida da aplicação por meio de
contratos de hooks distintos:

- **Providers (`@Injectable()` / `@Service()`)** — O Nexus DI invoca
  `onInit()` / `initialize()` / `@PostConstruct` na inicialização e
  `onDestroy()` / `dispose()` / `@PreDestroy` na desmontagem (se um provider
  definir tanto `dispose()` quanto `onDestroy()`, **apenas `dispose()` é executado**).
  O Nexus DI **não** invoca `onStart()` nem `onStop()` em providers.
- **Módulos (`@Module` / `IModule`) e `Application`** — O Titan invoca
  `onRegister(app)`, `onStart(app)` e `onStop(app)` em classes `@Module`
  registradas, bem como callbacks registrados via `app.onStart()` e `app.onStop()`.

## Os quatro hooks {#the-four-hooks}

| Interface / Hook | Método | Responsável | Quando é disparado |
| ---------------- | ------ | ----------- | ------------------ |
| `OnInit` | `onInit()` / `initialize()` | Providers (`@Injectable` / `@Service`) | Após o container resolver o provider; antes do `onStart` do módulo |
| `IModule` (`OnStart`) | `onStart(app)` | Classes `@Module` e `app.onStart()` | Após o `onInit` dos providers eager; assim que a aplicação entra no estado em execução (`onRegister(app)` é executado antes, durante o registro) |
| `IModule` (`OnStop`) | `onStop(app)` | Classes `@Module` e `app.onStop()` | Quando `app.stop()` é executado; em ordem **inversa** de dependência de módulos |
| `OnDestroy` | `onDestroy()` / `dispose()` | Providers (`@Injectable` / `@Service`) | Fase final de descarte do container de DI; após `onStop` |

O diagrama abaixo mostra as fases dos hooks em relação ao eixo público
`ApplicationState` (`created → starting → started → stopping →
stopped`, além de `failed`). `onInit` é executado dentro da transição
`starting` (principalmente durante a inicialização eager — consulte [Inicialização](./bootstrap.md)):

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

Implemente apenas os hooks de que você precisa. Um provider sem hooks
não tem problema — ele é construído e usado; nenhum código de ciclo de vida é executado para ele.

## Quando usar cada um {#when-to-use-which}

- **`onInit` (provider)** — trabalho que produz estado do qual os *consumidores
  do seu construtor* dependem. Aquecimento de cache, validação de schema,
  pré-compilação de decodificador. É executado antes que qualquer provider que dependa de você
  possa concluir *o próprio* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — trabalho que abre recursos
  externos ou inicia atividades em segundo plano depois que a conexão de DI é concluída.
  Pool de conexões de banco de dados, cliente Redis, registro de tarefas agendadas,
  observador de arquivos.
- **`onStop` (`@Module` / `app.onStop`)** — fechar o que `onStart` abriu.
  Drenar trabalhos em andamento. Cancelar temporizadores.
- **`onDestroy` / `dispose` (provider)** — limpeza final de recursos durante
  o descarte do container. Descarregar buffers, fechar handles. **Não inicie novas tarefas aqui.**

## Assinaturas dos hooks {#hook-signatures}

Providers implementam `onInit()` / `onDestroy()` (ou `@PostConstruct` /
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

Todos os métodos de hook podem ser `async`. O framework aguarda cada um deles. Hooks de provider não recebem
argumentos; hooks de módulo `onRegister` / `onStart` / `onStop` recebem a
instância de `IApplication`.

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

`@PostConstruct` é equivalente a `OnInit.onInit()`; `@PreDestroy`
é equivalente a `OnDestroy.onDestroy()` (lembre-se: se um provider definir
`dispose()`, o Nexus DI chama `dispose()` em vez de `onDestroy()`). Para as fases
de início/parada de módulo, implemente `onStart(app)` / `onStop(app)` na sua classe `@Module`
(ou registre `app.onStart()` / `app.onStop()`) — não há decorators
equivalentes, e `onStart` / `onStop` em providers `@Injectable()` ou `@Service()`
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

| Fase      | Ordem                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, depois `B` e `D` em paralelo, depois `C`                  |
| `onStart` | Igual ao `onInit`                                              |
| `onStop`  | `C`, depois `B` e `D` em paralelo, depois `A`                  |
| `onDestroy` | Ordem inversa; coordenação em fases — consulte [Encerramento](./shutdown.md) |

**Garantia.** O seu `onInit` não será chamado até que todos os providers
dos quais o seu construtor depende tenham concluído `onInit`. O seu `onStop` será
chamado antes que qualquer provider do qual o seu construtor depende tenha o seu
`onStop` chamado.

## Semântica de falhas {#failure-semantics}

- **Falha em `onInit` ou `onStart`** — a inicialização é abortada. Módulos
  que já concluíram `onStart` são revertidos por meio de seus `onStop`
  em ordem inversa, o container é descartado, a aplicação faz a transição para
  `Failed` e `start()` é rejeitada com o erro de origem (falhas de módulo
  são encapsuladas com o nome do módulo e a fase que falhou).
- **Falha em `onStop`** — o encerramento continua. A falha é
  registrada em log com o nome do provider que falhou; o `onStop` do próximo provider
  é executado. Um `onStop` com falha não deve deixar retidos recursos mantidos
  por outros providers.
- **Falha em `onDestroy`** — igual a `onStop`. O encerramento
  em fases tem um timeout rígido de qualquer forma; consulte
  [Encerramento](./shutdown.md).

## Hooks de ciclo de vida no nível da aplicação {#application-level-lifecycle-hooks}

A interface `IApplication` também expõe métodos de registro simples
para hooks avulsos (não vinculados a um provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Eles são úteis para configurações no nível da aplicação que não pertencem a nenhum
módulo específico (por exemplo, vincular um SDK de terceiros).

## Antipadrões {#anti-patterns}

- **Loops de sleep em hooks de ciclo de vida.** Se você se pegar escrevendo
  `while (!this.ready) await sleep(100)`, você está invertendo a
  dependência. Faça com que o que estiver produzindo a prontidão seja uma dependência
  deste provider; o framework fará o sequenciamento para você.
- **Estado entre providers em `onInit`.** Ler o estado de outro provider
  durante `onInit` é um comportamento indefinido — o outro provider
  pode ainda não ter concluído o próprio `onInit`. Use `onStart` para
  estado entre providers, se necessário.
- **Lançar exceções para condições passíveis de nova tentativa.** Um erro lançado aborta
  a inicialização. Se um banco de dados estiver brevemente indisponível na inicialização, você deve fazer
  `onStart` tentar novamente com backoff (use o helper `computeBackoff`
  em `@omnitron-dev/titan/utils`), e não derrubar o processo.
- **Coordenação de encerramento autônoma.** Ao executar workers fora de `Application`,
  use `LifecycleController` de `@omnitron-dev/titan/lifecycle` diretamente — consulte
  [Encerramento gracioso](./shutdown.md#standalone-lifecycle-controller).
- **Esquecer `onStop`.** Tudo o que você abriu em `onStart` precisa ser
  fechado em `onStop`. O framework não pode liberar descritores de arquivo,
  sockets ou handles de temporizadores para você.
