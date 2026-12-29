---
sidebar_position: 1
id: "pt-br/titan/application/bootstrap"
slug: "/pt-br/docs/titan/application/bootstrap"
title: "Inicialização (Bootstrap)"
description: "Como Application.create + start realmente funcionam."
locale: "pt-br"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Inicialização (Bootstrap) {#bootstrap}

A inicialização (bootstrap) é a ponte entre "eu tenho uma classe" e "eu tenho um serviço em execução". Três etapas, nesta ordem.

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

> **`createApp` não é `Application.create`.** Tanto a raiz do pacote quanto
> `@omnitron-dev/titan/application` exportam o mesmo wrapper síncrono simples
> `createApp` sobre o construtor (`new Application(options)`). Ele **não**
> registra um módulo principal, módulos centrais nem executa autodescoberta —
> isso acontece dentro da fábrica assíncrona `Application.create` (ou
> tardiamente durante `start()`).
> Use `Application.create({ modules: [...] })` quando você quiser toda a
> conexão configurada desde o início.

O que acontece dentro de `create`:

1. **Instância da aplicação** — `new Application(options)` constrói a
   instância com seu contêiner, máquina de estados de ciclo de vida,
   registro de módulos e coordenador de encerramento.
2. **Registro do módulo principal** — se você passou uma classe de módulo
   como o primeiro argumento, ela é registrada.
3. **Módulos centrais** — a menos que `disableCoreModules: true`,
   `ConfigModule` e `LoggerModule` são registrados.
4. **Autodescoberta** — se `autoDiscovery: true` ou `scanPaths` estiver
   definido, os módulos são descobertos a partir do sistema de arquivos
   (desativado por padrão).
5. **Módulos adicionais** — qualquer item em `options.modules` é registrado
   em seguida; qualquer item em `options.imports` é importado por token.
6. **Provedores no nível raiz** — se `options.providers` estiver definido,
   um módulo raiz sintético os envolve e registra cada um no contêiner.
7. **Inicialização antecipada de singletons** — `container.eagerlyInitialize()`
   é executado para que dependências entre módulos possam ser resolvidas
   quando os hooks de ciclo de vida forem disparados.

Após o retorno de `create`, o contêiner está totalmente conectado, mas
**nenhum hook de ciclo de vida foi disparado**. O estado é `Created`.

## Etapa 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

O que acontece, em ordem:

1. **Transição de estado** — `Created → Starting`. A máquina de estados de
   ciclo de vida assume o controle.
2. **Fase `onInit` (provedores)** — cada provedor que implementa `OnInit`
   (ou tem um método `@PostConstruct`) é executado em **ordem de dependência**.
3. **Fase `onStart` (módulos e hooks da aplicação)** — cada classe `@Module`
   registrada que implementa `onStart(app)` é executada na ordem de dependência
   dos módulos, seguida pelos callbacks de `app.onStart()`. (O Nexus DI **não**
   chama `onStart()` em provedores individuais `@Injectable()` / `@Service()` —
   veja [Ciclo de vida](./lifecycle.md).)
4. **Transição de estado** — `Starting → Started`.

Após `start` resolver, os provedores já executaram `onInit` e os módulos
já executaram `onStart`. A aplicação está **ativa**.

> **Nota de implementação.** As fases acima são o *contrato* que o
> framework garante, não um espelho literal 1:1 da ordem de chamadas dentro
> de `_doStart`. Na prática, o contêiner do Nexus dispara a maioria dos hooks
> `onInit` / `@PostConstruct` dos provedores durante a inicialização antecipada
> de singletons que ocorre dentro de `Application.create` (e uma varredura
> final `container.initialize()` no final de `start`), enquanto os hooks
> `onStart` dos módulos são executados durante `start`. O que você pode
> contar como garantia: o `onInit` de um provedor é concluído antes de seu
> próprio `onStart`, e ambos respeitam a ordem de dependência. Não dependa
> da intercalação exata em tempo real das fases de provedores não relacionados.

Uma falha em qualquer fase aborta a inicialização, reverte os módulos que
alcançaram `onStart` (em ordem inversa) por meio de seus `onStop`, descarta
o contêiner, faz a transição para `Failed` e rejeita com o erro original.

## Etapa 3 — em execução {#step-3--running}

Entre `start` e `stop`, a aplicação quase não faz nada por conta própria.
O kernel aguarda, escutando por:

- Uma chamada a `stop()`.
- Um sinal vinculado do sistema operacional (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uma exceção não capturada ou rejeição não tratada (configurável).

Quando um desses eventos é disparado, o kernel faz a transição para `Stopping`
e executa o coordenador de encerramento (veja [Encerramento](./shutdown.md)).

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

A função chama `createApp(...)`, registra quaisquer módulos da lista via
`app.use()` e, em seguida, aguarda `app.start()`. Use quando você não
precisar do estado intermediário `Created`.

### `titan()` — o ponto de entrada mais simples {#titan--the-simplest-entry-point}

A Simple API em `@omnitron-dev/titan/application` (a exportação padrão de
`@omnitron-dev/titan/application`; a raiz do pacote `@omnitron-dev/titan` não
tem exportação padrão) envolve tudo:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Padrões inteligentes: logs legíveis em desenvolvimento, JSON em produção,
encerramento gracioso habilitado e caminhos de varredura configurados. Use
para protótipos e aplicações pequenas; para stacks de produção, use
`Application.create` explicitamente para que a configuração fique visível.

## Diagnóstico de inicialização {#bootstrap-diagnostics}

Defina `debug: true` ou `logging: { level: 'debug' }` para ver cada fase
no log estruturado. Procure pelos campos `phase` e `provider` para rastrear
a ordenação do ciclo de vida.

## Antipadrões {#anti-patterns}

- **Chamar `start` duas vezes.** É um no-op após a primeira inicialização
  bem-sucedida, mas depender da idempotência esconde bugs.
- **Registrar logs em construtores.** Construtores são executados durante a
  resolução do contêiner, antes de o `LoggerModule` ter iniciado completamente.
  Use `onInit` ou `onStart` em vez disso.
- **Abrir conexões em construtores.** Construtores devem ser leves.
  Abra recursos custosos em `onStart`.
- **Capturar erros de `start` e continuar.** Uma falha em `start` deixa a
  aplicação no estado `Failed`. Relance o erro e deixe o supervisor reiniciar
  o processo.
