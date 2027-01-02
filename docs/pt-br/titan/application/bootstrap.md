---
sidebar_position: 1
id: "pt-br/titan/application/bootstrap"
slug: "/pt-br/docs/titan/application/bootstrap"
title: "Inicialização"
description: "Como Application.create + start funcionam na prática."
locale: "pt-br"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Inicialização {#bootstrap}

A inicialização é a ponte entre "eu tenho uma classe" e "eu tenho um
serviço em execução". Três etapas, nesta ordem.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Etapa 1 — `Application.create(...)` {#step-1--applicationcreate}

Duas sobrecargas:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Funções auxiliares relacionadas:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` não é `Application.create`.** Tanto a raiz do pacote quanto
> `@omnitron-dev/titan/application` exportam o mesmo wrapper síncrono enxuto
> `createApp` sobre o construtor (`new Application(options)`). Ele **não**
> registra um módulo principal, módulos centrais nem executa autodescoberta —
> isso acontece dentro da factory assíncrona `Application.create` (ou de forma
> lazy durante `start()`). Use `Application.create({ modules: [...] })` quando
> quiser toda a configuração conectada antecipadamente.

O que acontece dentro de `create`:

1. **Instância da aplicação** — `new Application(options)` constrói a
   instância com seu contêiner, máquina de estados do ciclo de vida, registro
   de módulos e coordenador de encerramento.
2. **Registro do módulo principal** — se você passou uma classe de módulo
   como primeiro argumento, ela é registrada.
3. **Serviços centrais** — a menos que `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule` **e** uma instância singleton `Netron`
   (`NETRON_TOKEN`, configurada a partir de `config.netron`) são registrados.
4. **Autodescoberta** — se `autoDiscovery: true` ou `scanPaths` estiver
   definido, os módulos são descobertos a partir do sistema de arquivos
   (desativado por padrão).
5. **Módulos adicionais** — tudo o que estiver em `options.modules` é
   registrado em seguida; tudo o que estiver em `options.imports` é importado
   por token.
6. **Provedores no nível raiz** — se `options.providers` estiver definido,
   cada tupla `[token, providerDef]` é registrada diretamente no contêiner
   (sem `{ override: true }`, portanto colidir com um token de módulo
   existente lança `DuplicateRegistrationError`).
7. **Inicialização eager de singletons** — `container.eagerlyInitialize()` é
   executado e resolve os singletons eager (executando seus hooks
   `@PostConstruct` / `onInit()` neste ponto — se o `onInit()` de um
   provedor eager lançar uma exceção, a própria chamada
   `Application.create()` é rejeitada antes de `app.start()` ser alcançado).

Depois que `create` retorna, o contêiner está conectado e os provedores eager
estão inicializados, enquanto os hooks `onStart` dos módulos ainda não foram
disparados. O estado é `Created`.

## Etapa 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

O que acontece, em ordem:

1. **Transição de estado** — `Created → Starting`. A máquina de estados do
   ciclo de vida assume o controle.
2. **Fase `onInit` (provedores)** — provedores singleton eager já executaram
   `onInit` / `@PostConstruct` com comportamento fail-fast em **ordem de
   dependência** durante o `eagerlyInitialize()` de `Application.create()`; ao
   final de `start()`, `container.initialize()` varre quaisquer hooks
   restantes ainda não inicializados de forma concorrente via `Promise.all`
   (capturando e registrando erros de hooks no log sem abortar a
   inicialização).
3. **Fase `onStart` (módulos e hooks da aplicação)** — toda classe `@Module`
   registrada que implementa `onStart(app)` é executada em ordem de
   dependência de módulos, seguida pelos callbacks `app.onStart()`. (O Nexus DI
   **não** chama `onStart()` em provedores individuais `@Injectable()` /
   `@Service()` — veja [Ciclo de vida](./lifecycle.md).)
4. **Transição de estado** — `Starting → Started`.

Depois que `start` é resolvido, os provedores já executaram `onInit` e os
módulos já executaram `onStart`. A aplicação está **ativa**.

> **Nota de implementação.** A execução fail-fast e em ordem de dependência de
> `onInit` / `@PostConstruct` dos provedores ocorre durante o
> `eagerlyInitialize()` de `Application.create()`, enquanto a varredura de
> `container.initialize()` ao final de `start()` invoca quaisquer hooks
> restantes não inicializados de forma concorrente via `Promise.all` e registra
> erros no log sem abortar a inicialização. Os hooks `onStart(app)` dos
> módulos são executados sequencialmente em ordem de dependência durante
> `start()`. O que você pode garantir: singletons eager concluem `onInit` em
> ordem de dependência antes que qualquer `onStart` de módulo seja executado.
> Não dependa da intercalação temporal absoluta entre fases de provedores não
> relacionados.

Uma falha em qualquer fase aborta a inicialização, reverte os módulos que
chegaram a `onStart` (em ordem inversa) por meio de seus `onStop`, descarta o
contêiner, faz a transição para `Failed` e rejeita com o erro original.

## Etapa 3 — em execução {#step-3--running}

Entre `start` e `stop`, a aplicação quase não faz nada por conta própria. O
kernel aguarda, escutando:

- Uma chamada a `stop()`.
- Um sinal do sistema operacional vinculado (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uma exceção não capturada ou rejeição não tratada (configurável).

Quando um desses eventos é disparado, o kernel faz a transição para
`Stopping` e executa o coordenador de encerramento (veja
[Encerramento](./shutdown.md)).

## Variantes úteis {#useful-variants}

### `createAndStartApp` — quando você quer ambas as chamadas juntas {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Assinatura (do código-fonte real):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

A função chama `createApp(...)`, registra cada instância `IModule` da lista
via `app.use()` e, em seguida, aguarda `app.start()`. Passe objetos `IModule`
instanciados aqui (não construtores de classe); para classes decoradas com
`@Module` ou módulos dinâmicos (`forRoot()`), use
`Application.create({ modules: [AppModule] })` seguido de `await app.start()`.
Use `createAndStartApp` quando você tiver instâncias `IModule` e não precisar
do estado intermediário `Created`.

### `titan()` — o ponto de entrada mais simples {#titan--the-simplest-entry-point}

A Simple API em `@omnitron-dev/titan/application` (a exportação padrão de
`@omnitron-dev/titan/application`; a raiz do pacote `@omnitron-dev/titan` não
tem exportação padrão) encapsula tudo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Padrões inteligentes: logs formatados em desenvolvimento, JSON em produção,
graceful shutdown habilitado e caminhos de varredura definidos. Use em
protótipos e aplicações pequenas; para stacks de produção, use
`Application.create` explicitamente para que a configuração fique visível.

## Diagnóstico de inicialização {#bootstrap-diagnostics}

Defina `debug: true` ou `logging: { level: 'debug' }` para ver cada fase no
log estruturado. Procure pelos campos `phase` e `provider` para rastrear a
ordem do ciclo de vida.

## Antipadrões {#anti-patterns}

- **Chamar `start` duas vezes.** Assim que `app.state === 'started'`, uma
  segunda chamada a `app.start()` lança `Conflict` (`409` —
  `'Application is already started or starting'`); apenas chamadas concorrentes
  enquanto a aplicação ainda está em `Starting` convergem para a promise de
  inicialização em andamento.
- **Registrar logs em construtores.** Construtores são executados durante a
  resolução do contêiner, antes que `LoggerModule` tenha sido totalmente
  iniciado. Em vez disso, use `onInit` ou `onStart`.
- **Abrir conexões em construtores.** Construtores devem ser baratos. Abra
  recursos custosos em `onStart`.
- **Capturar erros de `start` e continuar.** Um `start` que falha deixa a
  aplicação no estado `Failed`. Relance o erro e deixe o supervisor reiniciar o
  processo.
