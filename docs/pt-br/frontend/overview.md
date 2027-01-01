---
sidebar_position: 1
id: "pt-br/frontend/overview"
slug: "/pt-br/docs/frontend/overview"
title: "Visão geral do frontend"
description: "Três pacotes que cobrem tudo o que roda no navegador em uma aplicação Titan."
locale: "pt-br"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Visão geral do frontend {#frontend-overview}

> O Netron **do lado do servidor** fica dentro do próprio Titan
> (`@omnitron-dev/titan/netron`, incluindo todos os quatro
> transportes). Esta seção aborda o **lado do navegador**.

Pacotes do lado do navegador:

| Pacote | Função | Framework | Tamanho |
| ------ | ------ | --------- | ------- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transporte RPC (HTTP + WebSocket), middleware, autenticação, pool multi-backend | **Agnóstico a framework** — JS puro, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooks do React, cache de query/mutation, guards de autenticação, devtools | **Somente React** — camada opcional sobre o netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design system: componentes MUI v9, blocos, layouts, formulários, hooks | **Somente React** (MUI v9 é React) — opcional | Depende dos componentes e peers selecionados; módulos não utilizados são descartados |

`netron-browser` funciona em qualquer lugar. Adicione `netron-react` + `prism`
**somente** em aplicações React. Para Vue / Svelte / Solid / Angular / Lit,
use o `netron-browser` diretamente e encapsule as chamadas nas primitivas de
reatividade do seu framework.

## Como eles se compõem {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Uma tela típica:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Três pacotes, uma tela, sem geração de código.

## Tipagem de ponta a ponta {#end-to-end-types}

Não há arquivo de schema, etapa de geração de código ou sincronização manual. O
compilador TypeScript é a fonte da verdade:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Uma alteração na assinatura de um método no servidor faz o build falhar em
todos os chamadores na mesma execução do `tsc`.

## Montando uma aplicação do zero {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

O roteador renderiza a página selecionada dentro dos provedores de rede, autenticação e tema. `useService` chama serviços publicados pelo backend conectado. A API de autenticação é `login` / `logout`
(de `useAuth()`) com os guards de rota `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — veja
[netron-react / Autenticação](./netron/auth.md) para a superfície completa.

## Multi-backend pronto para uso {#multi-backend-out-of-the-box}

Precisa se comunicar com vários servidores Netron? Troque `NetronProvider` por
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Suporte a multi-backend](./netron/react.md#multi-backend-support).

## Onde fica cada recurso {#what-lives-where}

| Você precisa de… | Use |
| ---------------- | --- |
| Tema, cores, tipografia | `@omnitron-dev/prism/theme` |
| Estrutura de dashboard / autenticação / data-grid | `@omnitron-dev/prism/blocks` |
| Layout com barra lateral + barra superior | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Campo de formulário | `@omnitron-dev/prism` ou `@omnitron-dev/prism/components` |
| Formulários orientados a schema | `@omnitron-dev/prism/forms` |
| Estado de UI persistido (barra lateral aberta, modo escuro) | `@omnitron-dev/prism/state` |
| Hooks React puros (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Chamada RPC com segurança de tipos dentro de um componente | `useService` de `@omnitron-dev/netron-react` |
| Dados em tempo real via WebSocket | `useSubscription` de `@omnitron-dev/netron-react` |
| Fluxo de login + guards de rota | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Configuração multi-backend | `MultiBackendProvider` de `@omnitron-dev/netron-react` |
| Cliente RPC puro (sem React) | `createClient` de `@omnitron-dev/netron-browser` |
| Sincronização de autenticação entre abas | `AuthenticationClient` de `@omnitron-dev/netron-browser` |
| Cache, retry, circuit breaker | `@omnitron-dev/netron-browser` (interface HTTP fluente) / `@omnitron-dev/netron-http-core` |

## Estratégia de bundle {#bundle-strategy}

| Etapa | Objetivo do bundle |
| ----- | ------------------ |
| Primeira renderização (tela de autenticação) | Carregar a tela de autenticação e seus provedores |
| Shell autenticado | Adicionar o layout do dashboard e a navegação compartilhada após a autenticação |
| Página por rota | Carregar sob demanda com `React.lazy()` e medir os chunks de rota emitidos |
| Gráficos / editor / mapas | Carregar motores e estilos junto com as rotas que os utilizam |

Importações nomeadas da raiz e de `@omnitron-dev/prism/components` descartam
módulos não utilizados. Subcaminhos públicos como `components/card`, `components/chart`,
`components/map`, `components/editor` e `components/emoji-picker` também estão
disponíveis para composição explícita e carregamento sob demanda. Apenas os exports
declarados são públicos; não há mapeamento com curinga para todos os diretórios de origem.

Importe a entrada CSS documentada de cada componente quando necessário. O CSS permanece
na saída de produção. A verificação do pacote gerado confirma que um consumidor simples de `Card`
não retém motores opcionais e que as dependências selecionadas de calendário, mapa e
folhas de estilo permanecem. Ela não estabelece uma promessa de tamanho para toda a aplicação:
meça as requisições iniciais, os chunks de rota e as peer dependencies compartilhadas no build
de produção real.

## Referência em produção {#production-reference}

O Omnitron Console (`apps/omnitron/webapp/`) é construído inteiramente
com esses três pacotes. ~20 páginas, multi-backend, RBAC completo,
assinaturas em tempo real, devtools — veja
[Console](../omnitron/console.md) para o mapa de rotas.

## Leia mais {#read-on}

- [Prism](./prism/index.md) — design system em profundidade
- [netron-browser](./netron/browser.md) — o cliente de transporte
- [netron-react](./netron/react.md) — hooks React
