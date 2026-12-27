---
sidebar_position: 1
id: "pt-br/titan/application/bootstrap"
slug: "/pt-br/docs/titan/application/bootstrap"
title: "Inicialização"
description: "Como Application.create + start realmente executam."
locale: "pt-br"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Inicialização {#bootstrap}

A inicialização (bootstrap) é a ponte entre "eu tenho uma classe" e "eu tenho um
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

Auxiliares relacionados:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` não é `Application.create`.** A função `createApp` exportada
> pela raiz do pacote é um wrapper síncrono fino sobre o construtor
> (`new Application(options)`). Ela **não** registra um módulo principal,
> módulos core nem executa auto-descoberta — essas etapas acontecem dentro da
> factory assíncrona `Application.create` (ou sob demanda durante `start()`).
> Use `Application.create({ modules: [...] })` quando você quiser toda a
> composição resolvida antecipadamente. (Existe um `createApp` separado na
> Simple API em `@omnitron-dev/titan/application` que *é* vinculado a
> `Application.create` — mas o export do barrel raiz é o síncrono.)

O que acontece dentro de `create`:

1. **Instância de `Application`** — `new Application(options)` constrói a
   instância com seu contêiner, máquina de estados do ciclo de vida, registro
   de módulos e coordenador de encerramento.
2. **Registro do módulo principal** — se você passou uma classe de módulo como
   primeiro argumento, ela é registrada.
3. **Módulos core** — a menos que `disableCoreModules: true`,
   `ConfigModule` e `LoggerModule` são registrados.
4. **Auto-descoberta** — se `autoDiscovery: true` ou `scanPaths` estiver
   definido, os módulos são descobertos no sistema de arquivos (desativado por
   padrão).
5. **Módulos adicionais** — tudo o que estiver em `options.modules` é
   registrado em seguida; tudo o que estiver em `options.imports` é importado
   por token.
6. **Providers no nível raiz** — se `options.providers` estiver definido, um
   módulo raiz sintético os envolve e registra cada um no contêiner.
7. **Inicialização eager de singletons** — `container.eagerlyInitialize()` é
   executado para que dependências entre módulos possam ser resolvidas quando
   os hooks de ciclo de vida dispararem.

Depois que `create` retorna, o contêiner está totalmente conectado, mas
**nenhum hook de ciclo de vida foi disparado**. O estado é `Created`.

## Etapa 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

O que acontece, em ordem:

1. **Transição de estado** — `Created → Starting`. A máquina de estados do
   ciclo de vida assume o controle.
2. **Fase `onInit`** — todo provider que implementa `OnInit` (ou tem um método
   `@PostConstruct`) executa em **ordem de dependência**.
3. **Fase `onStart`** — todo provider que implementa `OnStart` executa em
   ordem de dependência. É aqui que a maioria dos módulos abre conexões
   externas.
4. **Transição de estado** — `Starting → Started`.

Depois que `start` resolve, todo provider teve seu `onInit` e `onStart`
chamados. A aplicação está **ativa**.

> **Nota de implementação.** As fases acima são o *contrato* que o framework
> garante, não uma correspondência literal 1:1 da ordem de chamadas dentro de
> `_doStart`. Na prática, o contêiner Nexus dispara a maioria dos hooks
> `onInit` / `@PostConstruct` dos providers durante a inicialização eager de
> singletons que ocorre dentro de `Application.create` (e uma varredura final
> `container.initialize()` ao fim de `start`), enquanto os hooks `onStart` dos
> módulos executam durante `start`. No que você pode confiar: o `onInit` de
> um provider conclui antes do seu próprio `onStart`, e ambos respeitam a
> ordem de dependência. Não dependa da intercalação temporal absoluta entre as
> fases de providers não relacionados.

Uma falha em qualquer fase aborta a inicialização, reverte os módulos que
chegaram a `onStart` (em ordem inversa) por meio de seus `onStop`, descarta o
contêiner, faz a transição para `Failed` e rejeita com o erro original.

## Etapa 3 — em execução {#step-3--running}

Entre `start` e `stop`, a aplicação não faz quase nada por conta própria. O
kernel aguarda, escutando por:

- Uma chamada a `stop()`.
- Um sinal do sistema operacional vinculado (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uma exceção não capturada ou rejeição não tratada (configurável).

Quando um desses eventos dispara, o kernel faz a transição para `Stopping` e
executa o coordenador de encerramento (veja [Encerramento](./shutdown.md)).

## Variantes úteis {#useful-variants}

### `createAndStartApp` — quando você quer as duas chamadas juntas {#createandstartapp--when-you-want-both-calls-together}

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

A função chama `createApp(...)`, registra todos os módulos da lista via
`app.use()` e, em seguida, aguarda `app.start()`. Use quando você não precisar
do estado intermediário `Created`.

### `titan()` — o ponto de entrada mais simples {#titan--the-simplest-entry-point}

A Simple API em `@omnitron-dev/titan/application` (reexportada como o export
padrão do pacote) encapsula tudo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Padrões inteligentes: logging formatado em dev, JSON em prod, encerramento
gracioso habilitado e caminhos de varredura configurados. Use para protótipos e
aplicações pequenas; para stacks em produção, use `Application.create`
explicitamente para que a configuração fique visível.

## Diagnósticos de inicialização {#bootstrap-diagnostics}

Defina `debug: true` ou `logging: { level: 'debug' }` para ver cada fase no log
estruturado. Procure pelos campos `phase` e `provider` para rastrear a ordem
do ciclo de vida.

## Antipadrões {#anti-patterns}

- **Chamar `start` duas vezes.** É um no-op após a primeira inicialização
  bem-sucedida, mas depender da idempotência esconde bugs.
- **Fazer logging em construtores.** Construtores executam durante a resolução
  do contêiner, antes de `LoggerModule` ter iniciado completamente. Em vez
  disso, use `onInit` ou `onStart`.
- **Abrir conexões em construtores.** Construtores devem ser leves. Abra
  recursos custosos em `onStart`.
- **Capturar erros de `start` e continuar.** Um `start` com falha deixa a
  aplicação no estado `Failed`. Relance o erro e deixe o supervisor reiniciar
  o processo.
