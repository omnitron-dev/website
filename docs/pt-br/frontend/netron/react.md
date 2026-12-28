---
sidebar_position: 4
id: "pt-br/frontend/netron/react"
slug: "/pt-br/docs/frontend/netron/react"
title: "netron-react — Integração React"
description: "Bindings React de nível de produção para Netron RPC — hooks com tipagem segura, múltiplos backends e autenticação."
locale: "pt-br"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` é a **camada React opcional** sobre o
[netron-browser](./browser.md). Fornece bindings para React 18+ / 19:
hooks com tipagem segura para consultas, mutações, assinaturas e
consultas infinitas; cache de consultas e mutações; suporte a múltiplos
backends; um sistema de autenticação com guardas de rota; e a estrutura
base para devtools.

> **Instale apenas se o seu frontend usar React.** Para Vue / Svelte
> / Solid / Angular / Lit / JS puro — use o
> [`netron-browser`](./browser.md) diretamente e envolva as chamadas nos
> primitivos de reatividade do seu framework.
>
> **Não confunda com o Netron do lado do servidor** em
> `@omnitron-dev/titan/netron` — esse faz parte do framework Titan.
> Este pacote consome o servidor por meio do `netron-browser`.

Em uma aplicação com React Server Components, crie o cliente Netron dentro do
componente cliente que renderiza o provedor. As entradas raiz, de hooks, de
autenticação e de testes React preservam a diretiva client no pacote publicado.
O código do lado do servidor pode importar `@omnitron-dev/netron-react/cache`
diretamente, e consumidores CommonJS resolvem as mesmas exportações de
`@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`)
que consumidores ESM.

Verificado com base em `packages/netron-react/src/` (camada de dados em
paridade nos três hooks de consulta; sem dependência externa de busca de dados).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` é uma peer dependency — instale ambos.

## Provedor {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` e a fábrica `createNetronClient(config)`
retornam o mesmo cliente React. Use `'websocket'` para um endpoint com um
listener WebSocket do Netron. O padrão `'auto'`, exclusivo do React, inicializa
HTTP no servidor. No navegador, ele precisa concluir o handshake WebSocket antes
de inicializar HTTP. Consulte [seleção de transporte](./transports.md#react-transport-selection).

> Os nomes dos campos de configuração são exatos: é `cacheTime` (não `gcTime`),
> e `retry` aceita um número simples **ou** um objeto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — não
> existe `maxAttempts`. `defaults` é um objeto plano, e não `{ queryOptions: … }`.

## Visão geral dos hooks {#hooks-at-a-glance}

| Hook | Forma | Finalidade |
| ---- | ---- | ------- |
| `useQuery` | independente ou proxy | Busca de dados em cache a partir de um método de serviço |
| `useMutation` | independente ou proxy | Chamada de mutação com invalidação e atualizações otimistas |
| `useInfiniteQuery` | independente | Consultas paginadas ou baseadas em cursor |
| `useQueries` | independente | Consultas paralelas — várias ao mesmo tempo, com `combine` opcional |
| `useSubscription` | independente | Assinatura de eventos em tempo real sincronizada com o estado do React |
| `useService` | — | Proxy de serviço tipado com `.call` / `.useQuery` / `.useMutation` por método |
| `createServiceHook` | — | `useService` com currying para um nome de serviço específico |

Mais os hooks de contexto:

| Hook | Finalidade |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Acessar o cliente bruto a partir do contexto |
| `useNetronConnection` | Estado reativo da conexão |
| `useDefaults` | Ler os padrões definidos no provedor |
| `useHydration` | Estado de hidratação SSR |

> **Proxy vs. independente.** O proxy `useService` expõe
> `.call`, `.useQuery` e `.useMutation` por método.
> `useInfiniteQuery`, `useQueries` e `useSubscription` são
> **hooks independentes** — eles não são métodos no proxy. Chame-os
> diretamente e monte você mesmo a `queryKey` / `queryFn` (ou `event`).

## `useQuery` — o hook principal {#usequery--the-workhorse}

Pelo proxy tipado (recomendado — passe um array posicional de argumentos;
as opções omitem `queryKey`/`queryFn` porque o proxy os fornece):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Forma independente — forneça `queryKey` + `queryFn` por conta própria:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

O que você recebe de volta (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### Opções de consulta {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (quando `retry` é um objeto):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Por padrão, as tentativas de repetição são 3, com limite rígido em
`MAX_RETRIES = 10`. As novas tentativas param imediatamente em erros não
repetíveis (`retryable === false`, incluindo `QueryCapacityError`), erros de
aborto/cancelamento, falhas de autenticação ou status HTTP não repetíveis
(exceto `ErrorCode.TOO_EARLY` e códigos repetíveis). Quando o servidor retorna
uma janela de nova tentativa (`retryAfterMs` ou `details.retryAfter`), o atraso
da nova tentativa respeita o maior valor entre o atraso de backoff e a janela
do servidor, rejeitando imediatamente se a espera necessária exceder `maxDelay`
ou o limite do temporizador (`2_147_483_647` ms). O polling por intervalo ignora
chaves que já estão sendo buscadas e é pausado em abas ocultas, a menos que
`refetchIntervalInBackground: true` esteja definido.

### Chave de cache {#cache-key}

Na forma de proxy, a chave é `[service, method, ...args]`. Dois componentes
que chamam a mesma consulta compartilham os dados; uma única invalidação
atualiza ambos. Na forma independente, você fornece a `queryKey` diretamente.

### `keepPreviousData` {#keeppreviousdata}

Quando a `queryKey` muda (ao paginar, filtrar ou trocar a seleção), mantém os
dados da chave anterior visíveis enquanto a nova carrega, em vez de limpar a
tela para o estado de carregamento. A renderização mantida é marcada com
`isPreviousData: true`:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` volta para `false` assim que a nova chave é resolvida.
Suportado em `useQuery`, `useInfiniteQuery` e por consulta em `useQueries`.
Desative `keepPreviousData` ao cruzar limites de conta ou permissão para que o
snapshot de uma identidade anterior não seja exibido enquanto uma visualização
não autorizada é carregada (consulte
[Cache — limites de conta e permissão](./caching.md#account-and-permission-boundaries)).

## `useMutation` — para escritas {#usemutation--for-writes}

Pelo proxy (a `mutationFn` é fornecida automaticamente; o argumento de `mutate`
é o argumento do método):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Campos de `MutationResult`:

| Campo | Finalidade |
| ----- | ------- |
| `mutate(variables)` | Mutação sem aguardar o retorno (fire-and-forget) |
| `mutateAsync(variables)` | Retorna uma `Promise` do resultado |
| `isLoading` | Em execução no momento (**não** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Sinalizadores de status |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Resultado, erro e últimas variáveis |
| `context` | Valor retornado por `onMutate` |
| `reset()` | Redefine o status para `idle` |

Opções: `mutationFn` (somente na forma independente), `mutationKey`,
`onMutate`, `onSuccess(data, variables, context)`,
`onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` e
`invalidateQueries: QueryKey[]` (invalidadas em caso de sucesso).

### Atualizações otimistas {#optimistic-updates}

O cache é acessado por meio de `client.getQueryCache()` para leituras e
escritas diretas (`get` / `set`), e o próprio cliente expõe os auxiliares
`*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — dados em tempo real {#usesubscription--live-data}

`useSubscription` é um hook **independente e baseado em eventos** (não é um
método no proxy de serviço). Assine um evento nomeado do servidor entregue por
WebSocket:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (item mais recente), `history` (itens recebidos,
limitados a 100), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`,
`resubscribe()`, `clearHistory()`. Opções: `event` (obrigatório), `filter`,
`transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`,
`onError`, `onConnect`, `onDisconnect`. O gerenciador de assinaturas do React
registra novamente os eventos depois que o WebSocket se reconecta. Recupere
eventos perdidos usando o cursor do serviço ou um novo snapshot.

## `useInfiniteQuery` — paginação {#useinfinitequery--pagination}

Hook independente. Forneça `queryKey`, uma `queryFn` que receba o `pageParam`
tipado, `getNextPageParam` e `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` /
`fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` /
`isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` /
`isError` / `isSuccess`, `isPreviousData`, `refetch()`. As opções também
aceitam `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`,
`onSuccess(data)` / `onError`, além de `suspense`, `useErrorBoundary` e
`keepPreviousData` (mesma semântica de `useQuery`).

> Os tipos de consulta infinita (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) são exportados a partir da
> raiz do pacote.

## `useQueries` — leituras paralelas {#usequeries--parallel-reads}

Hook independente. Cada entrada é uma **configuração completa de consulta**
(`queryKey` + `queryFn`, mais quaisquer opções por consulta) — não o formato
`{ service, method, args }`. Um `combine` opcional reduz os resultados a um
valor personalizado:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Com `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Cada entrada é um `QueryObserverResult<T>` (mesmo formato de `QueryResult`,
incluindo `isPreviousData`); todas as consultas são disparadas em paralelo.
`suspense`, `useErrorBoundary` e `keepPreviousData` são respeitados **por
consulta**.

## Suspense e error boundaries {#suspense--error-boundaries}

**Não existe** um hook `useSuspenseQuery`. O Suspense é uma **opção** nos hooks
existentes — `suspense: true` faz com que o hook lance a busca em andamento
para que o `<Suspense>` mais próximo exiba seu fallback até que os dados sejam
resolvidos:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` relança um erro de consulta para o error boundary do React
mais próximo em vez de retorná-lo em `error`. Ele aceita um booleano ou um
predicado `(error) => boolean` para escalonamento seletivo:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Tanto `suspense` quanto `useErrorBoundary` são suportados em `useQuery`,
`useInfiniteQuery` e por consulta em `useQueries`. (Quando `suspense` está
ativado, os erros de consulta são escalonados para o error boundary
automaticamente.)

## `useService` — proxy tipado {#useservice--typed-proxy}

O ponto de entrada recomendado. Retorna um proxy em que cada método expõe
`.call`, `.useQuery` e `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Os tipos fluem diretamente da interface importada — sem sincronização de
esquema, sem geração de código e sem divergência de formato.
(`useInfiniteQuery`, `useQueries` e `useSubscription` são independentes —
consulte as seções correspondentes.)

### Hook de serviço personalizado {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` é o `useService` com currying para
um nome de serviço — útil quando vários componentes acessam o mesmo serviço.

## Autenticação {#authentication}

`@omnitron-dev/netron-react/auth` fornece um contexto de autenticação e
guardas de rota. Configure o provedor com um bloco `config` e um handler
`onLogin` que execute o login real (por exemplo, executando sua core-task de
autenticação do Netron) e retorne um `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` retorna `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`,
`useIsAuthenticated` e `useAuthRequired` são seletores de conveniência.) O
`AuthProvider` escuta eventos `cross-tab-sync` de `AuthenticationClient` e
extrai `user.roles` e `user.permissions` diretamente de `AuthContext.roles` /
`permissions`.

### Guardas {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Guardas exportados: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`,
`Show`, `Hide`.

## Suporte a múltiplos backends {#multi-backend-support}

Quando a aplicação conversa com vários servidores Netron — por exemplo, um para
identidade, um para mídia e um para análises — use `createMultiBackendClient`
(de **netron-browser**) com `MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` também aceita `defaultBackend` e um bloco `shared`
(timeout / headers / auth aplicados a todos os backends); `routing` suporta
`patterns` e mapas explícitos em `services`.

### Hooks com reconhecimento de backend {#backend-aware-hooks}

| Hook | Finalidade |
| ---- | ------- |
| `useBackend(name)` | Obtém o cliente de backend tipado pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Consulta em um backend específico |
| `useBackendMutation(backend, mutation)` | Mutação em um backend específico |
| `useAllBackendsConnected()` | Verdadeiro se, e somente se, todos os backends estiverem conectados |
| `useAnyBackendConnected()` | Verdadeiro se, e somente se, pelo menos um estiver conectado |

### Componentes com reconhecimento de backend {#backend-aware-components}

Consulte [renderização sensível à conexão](./multi-backend.md#connection-aware-rendering), que apresenta um exemplo funcional usando um único backend nomeado, um grupo de backends obrigatórios e um par de failover.

## Renderização ciente de conexão (backend único) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Gerenciamento de cache {#cache-management}

O **client** expõe as operações amplas de cache; o `QueryCache`
(via `client.getQueryCache()`) expõe leituras e escritas por chave.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Métodos do client:

| Método | Efeito |
| ------ | ------ |
| `invalidateQueries(filters?)` | Marca as consultas correspondentes como desatualizadas; componentes inscritos refazem a busca |
| `removeQueries(filters?)` | Remove as consultas correspondentes do cache |
| `cancelQueries(filters?)` | Aborta as consultas correspondentes em andamento |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Pré-carrega o cache sem renderizar (evita duplicação com requisições em andamento; ignora quando a fila de leitura está cheia) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Limpa os caches de consulta e mutação e incrementa a revisão de escopo para que `<NetronProvider>` remonte os observadores sem reconectar |
| `clear()` | Remove tudo |
| `getQueryCache()` / `getMutationCache()` | Os caches subjacentes (`getQueryCache().getReadStats()` retorna contadores agregados de admissão de leitura) |
| `getQueryState(queryKey)` | Lê o estado completo de uma consulta |
| `dehydrate()` / `hydrate(state)` | SSR (veja abaixo) |

Métodos de `QueryCache` (para leituras e escritas diretas em `onMutate`):

| Método | Efeito |
| ------ | ------ |
| `get(queryKey)` | Lê os dados em cache sem se inscrever |
| `set(queryKey, data, staleTime?)` | Grava no cache |
| `invalidate(queryKey)` | Marca uma chave como desatualizada |
| `remove(queryKey)` | Remove uma chave |
| `findAll(filters?)` | Lista as consultas correspondentes |
| `cancelAll(filters?)` | Aborta as consultas correspondentes em andamento |
| `subscribe(queryKey, observer, cacheTime?)` | Inscrição de baixo nível para alterações |

Os filtros são um objeto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — e **não** um array de chaves
simples. A correspondência parcial de chave é o padrão:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Suporte a SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Defina `ssr: { enabled: true, dehydrateTimeout? }` na configuração do
client para ativar o modo SSR. `useHydration()` expõe a flag de hidratação
para componentes que precisam evitar incompatibilidade de hidratação na
primeira renderização. `<NetronProvider>` também protege a hidratação de
`dehydratedState` contra alterações de escopo de consulta que ocorram entre
a renderização inicial e a execução do efeito, para que dados antigos de SSR
não sejam aplicados após uma redefinição de autenticação ou de escopo.

## Gerenciamento de estado {#state-management}

O `netron-react` **não** fornece uma biblioteca de estado de propósito
geral. (Um módulo anterior e não exportado de átomos `state/` foi removido —
não existe o subcaminho `@omnitron-dev/netron-react/state`.) Para estado
local de UI, use as próprias primitivas do React; para stores em nível de
aplicação, prefira `createPrismStore` / `createPersistedStore` do Prism,
disponíveis em `@omnitron-dev/prism/state` (persistência com suporte a
versionamento). O estado do servidor pertence ao cache de consultas, não a
uma store separada.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Estruturado, ainda sem renderização.** `NetronDevtools` é atualmente
> um placeholder que renderiza `null` (a implementação completa do painel
> está pendente). O subcaminho `/devtools` também exporta os auxiliares de
> log (`setLogger`, `getLogger`, `setLogLevel`, `log`) e o tipo
> `DevToolsConfig`. Ainda não dependa de um painel visual de devtools.

## Testes {#testing}

`@omnitron-dev/netron-react/test` oferece um provider de testes em
memória e auxiliares de mock (sem WebSocket ou fetch reais):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` aceita `testConfig` (a partir do qual ele constrói um
client) ou um `client` criado por você com `createTestClient` — não existe
uma prop `services`. Os mocks são correspondidos pelo par `service.method`
e respondem com um `response` **estático** ou um `error` lançado; `delay` é
por mock e `defaultDelay` é o valor padrão. Não existe forma de função por
chamada; portanto, um mock cuja resposta precisa depender dos argumentos deve
ficar em um client construído manualmente, e não aqui.

`createMockService<T>(implementations)` é uma ferramenta separada e recebe
**um** argumento — o objeto com as implementações dos métodos, que podem
ser dinâmicas. Ele retorna um objeto stub simples para injetar onde uma
instância de serviço é esperada; ele não registra nada no provider.

Para hooks, `createWrapper(client?, testConfig?)` retorna um wrapper de
`renderHook` em torno do mesmo provider.

Também são exportados: `createTestClient`, os auxiliares de consulta
`waitForQuery` / `createQueryKey`, os auxiliares de asserção
`expectLoading` / `expectSuccess` / `expectError` e os utilitários de
temporizador `advanceTimersAndFlush` / `nextTick`.

## Subcaminhos {#subpaths}

O pacote expõe exatamente estes pontos de entrada:

| Subcaminho | Conteúdo |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Raiz — client, provider, todos os hooks, classes de cache (`QueryCapacityError`, `QueryLimits`), multi-backend, hooks de contexto |
| `@omnitron-dev/netron-react/hooks` | Os hooks isoladamente (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utilitários de chave |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + auxiliares de log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitários de teste |

`NetronReactClient`, `MultiBackendProvider`, os hooks multi-backend e
`useService` estão todos no ponto de entrada **raiz** — não existem os
subcaminhos `/core`, `/service`, `/multi-backend` ou `/state`.

## Boas práticas {#best-practices}

- **Prefira `useService` ao `useQuery` direto.** Os tipos fluem da
  interface e refatorações ficam seguras.
- **Um client por backend.** Trate-o como um singleton de longa duração —
  recriá-lo na renderização destrói o cache e a conexão.
- **Invalide com o filtro mais amplo que faça sentido.** Mutações que
  afetam múltiplas visualizações devem chamar `invalidateQueries({ queryKey })`
  no prefixo compartilhado mais amplo.
- **Use `select` para extrair fatias.** Reduz novas renderizações quando
  apenas parte de `data` muda.
- **`keepPreviousData`** para paginação/filtragem, para que a UI não
  pisque vazia entre chaves.
- **Atualizações otimistas** para feedback rápido; reverta em `onError` e
  invalide em `onSettled`.
- **`enabled: false`** para consultas condicionais — melhor do que um
  retorno antecipado no componente (preserva o cache e a ordem dos hooks).

## Antipadrões {#anti-patterns}

- **Chamar `useQuery` dentro de loops/condicionais.** Regras dos hooks do
  React — use `useQueries` para um conjunto dinâmico.
- **Armazenar resultados de consultas no estado do componente.** Anula o
  compartilhamento de cache; em vez disso, leia diretamente do cache.
- **Tentar usar um hook `useSuspenseQuery`.** Ele não existe — passe
  `suspense: true` para `useQuery`.
- **Passar um array de chaves simples para `invalidateQueries`.** Ele aceita
  um objeto `QueryFilters`: `{ queryKey: [...] }`.
- **Retentativa personalizada sobre a retentativa do provider.**
  Retentativas duplicadas amplificam a carga de falhas.
- **Montar `<MultiBackendProvider>` por rota.** Trata-se de estado em nível
  de aplicação — monte uma única vez na raiz.
- **Usar polling em vez de `useSubscription`** quando o servidor emite o
  evento. Inscrições são mais leves e mais responsivas.

## Veja também {#see-also}

- [netron-browser](./browser.md) — o transporte subjacente
- [Cache](./caching.md) — detalhes internos do cache e invalidação
- [SSR](./ssr.md) — renderização no servidor e hidratação
- [Testes](./testing.md) — o provider de testes e mocks
- [Multi-backend](./multi-backend.md) — roteamento entre múltiplos servidores
- [Prism](../prism/index.md) — componentes de UI que trabalham junto com esses hooks
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
