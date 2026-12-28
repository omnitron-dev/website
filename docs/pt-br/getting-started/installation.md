---
sidebar_position: 1
id: "pt-br/getting-started/installation"
slug: "/pt-br/docs/getting-started/installation"
title: "Instalação"
description: "Instale apenas o que você precisa. O Netron do lado do servidor já vem dentro do Titan; o cliente para navegador é um pacote separado."
locale: "pt-br"
canonicalId: "getting-started/installation"
canonicalSha256: "9ab10df9e6546e83"
---

# Instalação {#installation}

[Defina o registro do projeto](./package-registry.md#project) como `https://registry.omnitron.dev/`. Ele serve pacotes Omnitron e faz proxy de dependências de terceiros. Você pode instalá-los sem fazer login.

Escolha um pacote abaixo ou execute o [guia de início rápido](./quickstart.md).

| Tarefa | Pacote | O que você recebe |
| --- | --- | --- |
| Executar um serviço | `@omnitron-dev/titan` | Netron no lado do servidor sobre HTTP, WebSocket, TCP e sockets Unix |
| Chamar a partir de um navegador | `@omnitron-dev/netron-browser` | Um cliente utilizável com qualquer framework de UI |
| Adicionar hooks do React | `@omnitron-dev/netron-react` | Providers, hooks e integração de cache para o cliente de navegador |
| Gerenciar processos e stacks | `@omnitron-dev/omnitron` | A CLI e o daemon |

## Pré-requisitos {#prerequisites}

| Ferramenta | Versão | Motivo |
| ---- | ------- | --- |
| **Node.js para Titan** | 22+ | Executa o serviço no guia de início rápido. |
| **Node.js para Omnitron** | 22.14+ na 22.x, 23.6+ na 23.x ou 24+ | O daemon e a CLI usam SQLite por meio de um binding nativo Node-API 10. |
| **pnpm** | 12.16.1 | Use a versão fixada em `packageManager` no checkout da plataforma. O site de documentação tem sua própria versão fixada. O guia de início rápido usa npm. |
| **TypeScript** | Compilador nativo 7.x | Compilações a partir do código-fonte usam `tsc` nativo. Bibliotecas que consomem a Compiler API usam o pacote de compatibilidade fixado do TypeScript 6. |
| **Bun** (opcional) | 1.x | Aplicações Titan podem rodar no Bun; o daemon do Omnitron precisa de Node |
| **Deno** (opcional) | 2.x | Aplicações Titan podem rodar no Deno; o daemon do Omnitron precisa de Node |
| **Docker** (opcional) | latest | Necessário para o provisionamento com `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

O framework de backend. **Este é o único pacote necessário para
construir um serviço Titan.** O Netron do lado do servidor — incluindo todos
os transportes — já vem dentro.

```bash
pnpm add @omnitron-dev/titan
```

Importações por subcaminho (use qualquer uma destas — todas fazem parte
do único pacote `@omnitron-dev/titan`):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Para um descritor compartilhado com clientes de navegador ou React, adicione `@omnitron-dev/netron-protocol` ao pacote de contratos e importe `ServiceDescriptor` dele. O descritor associa o nome de transmissão (wire name) e a versão à interface do serviço. [Contratos de serviço](../titan/netron/services.md)

Os pontos de entrada públicos do Titan incluem os seguintes.

| Subcaminho | Contém |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, e exatamente nove decorators reexportados de `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Não** é uma importação raiz para tudo — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` e os demais ficam apenas em `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create` e as interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | A *estrutura interna* de ciclo de vida: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. As interfaces que você implementa ficam em `/application` |
| `@omnitron-dev/titan/decorators` | Todos os decorators principais (`@Service`, `@Public`, `@Validate`, `@Memoize`, etc.) |
| `@omnitron-dev/titan/netron` | **API do Netron no servidor** — peers, serviços, descritores |
| `@omnitron-dev/titan/netron/transport/http` | Transporte de servidor HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transporte de servidor WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transporte de servidor TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transporte de servidor por socket Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware de transporte HTTP (auth, rate-limit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, verificação de JWT, mapeamento de contexto RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Roteamento multi-backend no lado do servidor |
| `@omnitron-dev/titan/nexus` | Primitivas do contêiner de DI |
| `@omnitron-dev/titan/validation` | Reexportação do zod (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` fica em `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (integrado) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (integrado) |
| `@omnitron-dev/titan/module/rls` | Decorators de RLS |
| `@omnitron-dev/titan/errors` | Fábricas `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Snapshots de diagnóstico em tempo de execução e auxiliares de inspeção |
| `@omnitron-dev/titan/types` | Exportações públicas apenas de tipos |
| `@omnitron-dev/titan/utils` | Utilitários internos |
| `@omnitron-dev/titan/tracing` | Primitivas de rastreamento (tracing) no estilo OpenTelemetry |

O tree-shaking funciona em todos os subcaminhos. Bundles de produção importam
apenas o menor escopo necessário.

## Módulos de backend opcionais {#backend-modules-optional-14-packages}

Instale os módulos que sua aplicação utiliza e mantenha-os na mesma release selecionada para o Titan. Por exemplo, uma aplicação que expõe sondas de prontidão (readiness probes) e registra séries temporais pode instalar os módulos de health e metrics juntos.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

O [catálogo de módulos do Titan](../titan/modules) lista os pacotes publicados, seus pontos de integração e quaisquer drivers adicionais necessários.

## Cliente para navegador — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Cliente RPC agnóstico a framework para o navegador.** Funciona com
qualquer frontend — JS puro, React, Vue, Svelte, Solid, Angular,
Lit, JS simples em um Web Worker, renderer do Electron, etc.

```bash
pnpm add @omnitron-dev/netron-browser
```

Use diretamente (sem framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Inclui:

- Transportes HTTP + WebSocket com reconexão automática.
- Pipeline de middlewares (auth, retry, cache, circuit breaker, tracing).
- `AuthenticationClient` com renovação de token e sincronização entre abas.
- `BackendPool` para roteamento multi-backend.
- Cache LRU com stale-while-revalidate.
- Erros tipados que retornam do servidor intactos.

Subcaminhos:

| Subcaminho | Contém |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Raiz — `createClient`, `watchAuthScope`, `AuthenticationClient`, armazenamento de tokens e transportes |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` cliente autônomo de transporte HTTP |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` cliente autônomo de transporte WebSocket |
| `@omnitron-dev/netron-browser/middleware` | Todos os middlewares integrados e `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hierarquia de erros tipados (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Codificadores/decodificadores de pacotes de transmissão (wire packets) e tipos |
| `@omnitron-dev/netron-browser/types` | Tipos TypeScript de cliente, auth, transporte e multi-backend |
| `@omnitron-dev/netron-browser/utils` | Auxiliares do cliente para navegador |

→ Referência completa: [netron-browser](../frontend/netron/browser.md).

### Quando você não precisa disto {#when-youd-skip-this}

- Seu cliente não é um navegador. Dentro de outra aplicação Titan (Node /
  Bun / Deno), use `@omnitron-dev/titan/netron` diretamente —
  as APIs de servidor e de cliente Node compartilham o mesmo formato.

## Bindings para React — `@omnitron-dev/netron-react` (apenas para aplicações React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooks do React, providers e integração de cache sobre o
`netron-browser`.** Instale **apenas** se o seu frontend usar
React.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

O pacote `netron-react` depende de `netron-browser` como dependência
peer — instale ambos.

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Fornece:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (painel no estilo React DevTools)
- `TestNetronProvider` para testes

→ Referência completa: [netron-react](../frontend/netron/react.md).

### Para Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Use `@omnitron-dev/netron-browser` diretamente. O objeto do cliente
tem métodos idênticos independentemente do framework — envolva-os nas
primitivas de reatividade do seu framework (por exemplo, `reactive` do
Vue, stores do Svelte, signals do Solid).

Pacotes comunitários `netron-vue` / `netron-svelte` poderiam espelhar
exatamente a API do `netron-react`. Enquanto não são lançados, a API direta
do `netron-browser` funciona em qualquer framework.

## Sistema de design — `@omnitron-dev/prism` (opcional, React) {#design-system--omnitron-devprism-optional-react}

Mais de 50 componentes MUI v9, formulários orientados a esquema (schema-aware) e tema. **Apenas para React**,
pois o MUI v9 é React.

```bash
pnpm add @omnitron-dev/prism
```

→ Referência completa: [Prism](../frontend/prism).

## Utilitários (opcional) {#utilities-optional}

Cinco pacotes agnósticos a framework usados internamente e reutilizáveis:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Referência completa: [Utilitários](../utilities).

## Utilitários de teste (apenas desenvolvimento) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Primitivas de teste multi-runtime — Node + Bun + Deno a partir de uma única
fonte. → [Testes](../testing).

## Supervisor (opcional) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

O supervisor de aplicações + CLI + console web + servidor MCP.
**Opcional.** Instale apenas quando uma única aplicação Titan não for mais
suficiente — veja
[Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Para uma CLI local ao projeto, instale o pacote no workspace configurado. Verifique a versão antes de iniciar quaisquer serviços.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Para um comando global, informe o registro explicitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Referência completa: [Omnitron](../omnitron/overview.md).

## Matrizes de instalação — configurações comuns {#install-matrices--common-setups}

### Serviço apenas de backend (servidor RPC, sem frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

O Netron do lado do servidor com transportes HTTP + WS + TCP + Unix já está
dentro do `titan` — nenhuma instalação extra é necessária.

### Backend + cliente de navegador (qualquer framework de frontend) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plataforma completa supervisionada por operador {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Serviço para serviço (uma aplicação Titan chamando outra) {#service-to-service-one-titan-app-calling-another}

Nenhum pacote de cliente é necessário. Use `@omnitron-dev/titan/netron`
diretamente no chamador — mesma API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verificar {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Para o Omnitron:

```bash
omnitron --version
omnitron ping
```
