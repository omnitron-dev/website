---
sidebar_position: 1
id: "pt-br/frontend/netron/index"
slug: "/pt-br/docs/frontend/netron"
title: "Visão geral"
description: "Netron RPC no navegador — netron-browser + netron-react."
locale: "pt-br"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron no navegador {#netron-in-the-browser}

> **Nota sobre o Netron no servidor:** o servidor reside dentro do
> próprio Titan em `@omnitron-dev/titan/netron` — incluindo todos os
> quatro transportes (HTTP / WebSocket / TCP / Unix). Você não
> instala um pacote separado para o servidor. Esta seção
> aborda apenas os clientes **no navegador**.

Dois pacotes cobrem o lado do navegador do Netron RPC:

| Pacote | Papel | Framework |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Camada de transporte — HTTP, WebSocket, middleware, autenticação, multi-backend | **Agnóstico de framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hooks específicos do React, providers, cache, devtools | **Apenas React** |

Para aplicações React, você instala ambos. Para aplicações que não usam React, instale
apenas o `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Como eles se relacionam {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` é a base** e funciona em qualquer
ambiente JavaScript. **`netron-react` é uma camada opcional**
que adiciona a integração com React: cache, suspense, providers, devtools e
hooks multi-backend. Para aplicações Vue / Svelte / Solid / Angular / Lit,
envolva as chamadas do `netron-browser` diretamente nas primitivas de
reatividade do seu framework.

## Aprofundamentos {#deep-dives}

Referências focadas em tópicos:

- [Transportes](./transports.md) — escolha de um endpoint HTTP ou WebSocket, seleção no React e comportamento de reconexão
- [Middleware](./middleware.md) — pipeline em três estágios, middlewares integrados, middlewares personalizados
- [Cache](./caching.md) — cache LRU, stale-while-revalidate, invalidação por tags
- [Gerenciador de autenticação](./auth.md) — rotação de tokens, sincronização entre abas, tempo limite de inatividade
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`, roteamento, hooks por backend
- [Tratamento de erros](./errors.md) — erros tipados, classificação de retentativas, circuit breaker
- [Testes](./testing.md) — `TestNetronProvider`, padrões de integração
- [SSR](./ssr.md) — desidratação / hidratação

## Início rápido — backend único {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## Início rápido — multi-backend {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## Veja também {#see-also}

- [Integração Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  helpers de reexportação via Prism
- [Titan / Netron](../../titan/netron.md) — lado do servidor
- [Arquitetura](../../titan/concepts/architecture.md) — visão completa
  entre camadas
