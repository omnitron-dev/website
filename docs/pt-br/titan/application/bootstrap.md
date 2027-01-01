---
sidebar_position: 1
id: "pt-br/titan/application/bootstrap"
slug: "/pt-br/docs/titan/application/bootstrap"
title: "Inicialização"
description: "Como Application.create e start funcionam na prática."
locale: "pt-br"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Inicialização {#bootstrap}

A inicialização (bootstrap) é a ponte entre "eu tenho uma classe" e "eu tenho um
serviço em execução". Três passos, nesta ordem.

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

## Passo 1 — `Application.create(...)` {#step-1--applicationcreate}

Duas sobrecargas:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Auxiliares relacionados:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` não é `Application.create`.** Tanto a raiz do pacote quanto
> `@omnitron-dev/titan/application` exportam o mesmo wrapper síncrono simples
> `createApp` sobre o construtor (`new Application(options)`). Ele **não**
> registra um módulo principal, módulos centrais (core) nem executa a autodescoberta —
> tudo isso acontece dentro da factory assíncrona `Application.create` (ou sob
> demanda durante `start()`). Use `Application.create({ modules: [...] })`
> quando quiser toda a conexão configurada desde o início.

O que acontece dentro de `create`:

1. **Instância da aplicação** — `new Application(options)` constrói a
   instância com seu container, máquina de estados do ciclo de vida,
   registro de módulos e coordenador de encerramento.
2. **Registro do módulo principal** — se você passou uma classe de módulo
   como primeiro argumento, ela é registrada.
3. **Serviços centrais** — a menos que `disableCoreModules: true`, são
   registrados `ConfigModule`, `LoggerModule` **e** uma instância singleton
   de `Netron` (`NETRON_TOKEN`, configurada a partir de `config.netron`).
4. **Autodescoberta** — se `autoDiscovery: true` ou `scanPaths` estiver
   definido, os módulos são descobertos no sistema de arquivos (desativado por
   padrão).
5. **Módulos adicionais** — tudo o que estiver em `options.modules` é
   registrado em seguida; tudo o que estiver em `options.imports` é importado
   por token.
6. **Provedores no nível raiz** — se `options.providers` estiver definido,
   cada tupla `[token, providerDef]` é registrada diretamente no container
   (sem `{ override: true }`, portanto, colidir com um token de módulo existente
   lança `DuplicateRegistrationError`).
7. **Inicialização imediata (eager) de singletons** —
   `container.eagerlyInitialize()` é executado e resolve os singletons eager
   (executando seus hooks `@PostConstruct` / `onInit()` exatamente aqui — se o
   `onInit()` de um provedor eager lançar um erro, a própria
   `Application.create()` é rejeitada antes de `app.start()` ser alcançado).

Após `create` retornar, o container está conectado e os provedores eager estão
inicializados, enquanto os hooks `onStart` dos módulos ainda não foram
disparados. O estado é `Created`.

## Passo 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

O que acontece, em ordem:

1. **Transição de estado** — `Created → Starting`. A máquina de estados do
   ciclo de vida assume o controle.
2. **Fase `onInit` (provedores)** — todo provedor que implementa `OnInit`
   (ou possui um método `@PostConstruct`) é executado em **ordem de
   dependência**.
3. **Fase `onStart` (módulos e hooks da aplicação)** — toda classe `@Module`
   registrada que implementa `onStart(app)` é executada em ordem de dependência
   dos módulos, seguida pelos callbacks `app.onStart()`. (O Nexus DI **não**
   chama `onStart()` em provedores individuais `@Injectable()` / `@Service()` —
   veja [Ciclo de vida](./lifecycle.md).)
4. **Transição de estado** — `Starting → Started`.

Após `start` resolver, os provedores já executaram `onInit` e os módulos já
executaram `onStart`. A aplicação está **no ar**.

> **Nota de implementação.** As fases acima são o *contrato* que o
> framework garante, não uma correspondência literal 1:1 da ordem de chamadas
> dentro de `_doStart`. Na prática, o container Nexus dispara a maioria dos hooks
> `onInit` / `@PostConstruct` dos provedores durante a inicialização eager de
> singletons executada dentro de `Application.create` (e uma varredura final
> `container.initialize()` ao fim de `start`), enquanto os hooks `onStart` dos
> módulos são executados durante `start`. O que você pode assumir com segurança:
> o `onInit` de um provedor termina antes do seu próprio `onStart`, e ambos
> respeitam a ordem de dependência. Não dependa da intercalação temporal
> absoluta entre fases de provedores não relacionados.

Uma falha em qualquer fase aborta a inicialização, reverte os módulos que
chegaram ao `onStart` (em ordem inversa) por meio de seus `onStop`, descarta o
container, faz a transição para `Failed` e rejeita com o erro original.

## Passo 3 — execução {#step-3--running}

Entre `start` e `stop`, a aplicação quase não faz nada por conta própria.
O kernel aguarda, escutando por:

- Uma chamada a `stop()`.
- Um sinal do sistema operacional vinculado (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uma exceção não capturada ou rejeição não tratada (configurável).

Quando um desses eventos dispara, o kernel faz a transição para `Stopping` e
executa o coordenador de encerramento (veja [Encerramento](./shutdown.md)).

## Variantes úteis {#useful-variants}

### `createAndStartApp` — quando você quer ambas as chamadas juntas {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

A função chama `createApp(...)`, registra os módulos da lista via `app.use()` e
depois aguarda `app.start()`. Use quando você não precisar do estado
intermediário `Created`.

### `titan()` — o ponto de entrada mais simples {#titan--the-simplest-entry-point}

A Simple API em `@omnitron-dev/titan/application` (o export padrão de
`@omnitron-dev/titan/application`; a raiz do pacote `@omnitron-dev/titan` não
possui export padrão) encapsula tudo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Padrões inteligentes: logging formatado (pretty) em desenvolvimento, JSON em
produção, encerramento gracioso habilitado e caminhos de varredura (scan paths)
definidos. Use para protótipos e aplicações pequenas; para stacks de produção,
use `Application.create` explicitamente para que a configuração fique visível.

## Diagnóstico de inicialização {#bootstrap-diagnostics}

Defina `debug: true` ou `logging: { level: 'debug' }` para ver cada fase
no log estruturado. Procure os campos `phase` e `provider` para rastrear a
ordem do ciclo de vida.

## Antipadrões {#anti-patterns}

- **Chamar `start` duas vezes.** Quando `app.state === 'started'`, uma segunda
  chamada a `app.start()` lança `Conflict` (`409` —
  `'Application is already started or starting'`); apenas chamadas concorrentes
  enquanto a aplicação ainda está em `Starting` convergem na promise de
  inicialização em andamento.
- **Fazer logging em construtores.** Construtores são executados durante a
  resolução do container, antes de `LoggerModule` ter sido totalmente iniciado.
  Em vez disso, use `onInit` ou `onStart`.
- **Abrir conexões em construtores.** Construtores devem ser leves. Abra
  recursos custosos em `onStart`.
- **Capturar erros de `start` e continuar.** Uma falha em `start` deixa a
  aplicação no estado `Failed`. Relance o erro e deixe o supervisor reiniciar o
  processo.
