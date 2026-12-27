---
sidebar_position: 4
id: "pt-br/frontend/netron/react"
slug: "/pt-br/docs/frontend/netron/react"
title: "netron-react — Camada React"
description: "Bindings React prontos para produção para Netron RPC — hooks com tipagem segura, múltiplos backends e autenticação."
locale: "pt-br"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` é a **camada React opcional** sobre
o [netron-browser](./browser.md). Fornece bindings para React 18+ / 19:
hooks com tipagem segura para queries, mutations, subscriptions e
infinite queries; um cache de queries + mutations; suporte a múltiplos
backends; um sistema de autenticação com guards de rota; e uma
estrutura base para devtools.

> **Instale apenas se o seu frontend usa React.** Para Vue / Svelte
> / Solid / Angular / Lit / JS puro — use o
> [`netron-browser`](./browser.md) diretamente e encapsule as chamadas nas
> primitivas de reatividade do seu framework.
>
> **Não confunda com o Netron do lado do servidor** em
> `@omnitron-dev/titan/netron` — isso faz parte do framework Titan.
> Este pacote consome o servidor por meio do
> `netron-browser`.

Em uma aplicação React Server Component, crie o cliente Netron dentro do
componente client que renderiza o provider. As entradas raiz, hooks, autenticação e
testes React preservam a diretiva client no pacote publicado.
Código do lado do servidor pode importar `@omnitron-dev/netron-react/cache` diretamente.

Verificado em relação a `packages/netron-react/src/` (camada de dados com
paridade entre todos os três hooks de query; nenhuma dependência externa de
busca de dados).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` é uma peer dependency — instale ambos.

## Provider {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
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

`new NetronReactClient(config)` e a factory `createNetronClient(config)`
retornam o mesmo cliente React. Use `'websocket'` para um endpoint com
um listener WebSocket do Netron. O padrão `'auto'` exclusivo do React inicializa HTTP
no servidor. No navegador, ele precisa concluir o handshake WebSocket antes de
inicializar HTTP. Veja [seleção de transporte](./transports.md#react-transport-selection).

> Os nomes dos campos de configuração são exatos: é `cacheTime` (não `gcTime`),
> e `retry` aceita um número simples **ou** um objeto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — não existe `maxAttempts`. `defaults` é um
> objeto plano, não `{ queryOptions: … }`.

## Hooks em resumo {#hooks-at-a-glance}

| Hook | Forma | Finalidade |
| ---- | ----- | ---------- |
| `useQuery` | standalone ou proxy | Busca de dados em cache a partir de um método de serviço |
| `useMutation` | standalone ou proxy | Chamada de mutação com invalidação + atualizações otimistas |
| `useInfiniteQuery` | standalone | Queries paginadas / baseadas em cursor |
| `useQueries` | standalone | Queries em paralelo — várias de uma vez, `combine` opcional |
| `useSubscription` | standalone | Assinatura de eventos ao vivo sincronizada com o estado do React |
| `useService` | — | Proxy de serviço tipado com `.call` / `.useQuery` / `.useMutation` por método |
| `createServiceHook` | — | `useService` com aplicação parcial (*curried*) de um nome de serviço |

Além dos hooks de contexto:

| Hook | Finalidade |
| ---- | ---------- |
| `useNetronClient` / `useNetronClientSafe` | Acessar o cliente bruto a partir do contexto |
| `useNetronConnection` | Estado reativo da conexão |
| `useDefaults` | Ler os padrões definidos no nível do provider |
| `useHydration` | Estado de hidratação SSR |

> **Proxy vs. standalone.** O proxy `useService` expõe
> `.call`, `.useQuery` e `.useMutation` por método.
> `useInfiniteQuery`, `useQueries` e `useSubscription` são
> **hooks standalone** — eles não são métodos no proxy. Chame-os
> diretamente e monte você mesmo `queryKey` / `queryFn` (ou `event`).

## `useQuery` — o carro-chefe {#usequery--the-workhorse}

Pelo proxy tipado (recomendado — passe um array posicional de
argumentos; as opções omitem `queryKey`/`queryFn` porque o proxy
os fornece):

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

Forma standalone — forneça você mesmo `queryKey` + `queryFn`:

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

### Opções de query {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### Chave de cache {#cache-key}

Na forma de proxy, a chave é `[service, method, ...args]`. Dois
componentes chamando a mesma query compartilham dados; uma invalidação
atualiza ambos. Na forma standalone, você fornece a `queryKey`
diretamente.

### `keepPreviousData` {#keeppreviousdata}

Quando a `queryKey` muda (paginação, filtragem, troca de
seleção), continua exibindo os dados da chave anterior enquanto a nova
carrega, em vez de limpar para o estado de carregamento. A
renderização mantida é marcada com `isPreviousData: true`:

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
Suportado em `useQuery`, `useInfiniteQuery` e por query em
`useQueries`. Desative `keepPreviousData` ao cruzar fronteiras de conta ou
permissão para que o snapshot de um principal anterior não seja exibido enquanto
carrega uma visualização não autorizada (veja [Cache — fronteiras de conta e permissão](./caching.md#account-and-permission-boundaries)).

## `useMutation` — para escritas {#usemutation--for-writes}

Pelo proxy (a `mutationFn` é fornecida automaticamente;
o argumento de `mutate` é o argumento do método):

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
| ----- | ---------- |
| `mutate(variables)` | Mutação *fire-and-forget* |
| `mutateAsync(variables)` | Retorna uma `Promise` do resultado |
| `isLoading` | Atualmente em execução (**não** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Flags de status |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Resultado, erro, últimas variáveis |
| `context` | Valor retornado de `onMutate` |
| `reset()` | Limpa o status de volta para `idle` |

Opções: `mutationFn` (apenas standalone), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` e `invalidateQueries: QueryKey[]` (invalidada em caso de
sucesso).

### Atualizações otimistas {#optimistic-updates}

O cache é acessado por meio de `client.getQueryCache()` para leituras/escritas
diretas (`get` / `set`), e o próprio cliente expõe os auxiliares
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

`useSubscription` é um hook **standalone, baseado em eventos** (não é
um método no proxy de serviço). Inscreva-se em um evento nomeado do servidor
entregue via WebSocket:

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

`SubscriptionResult`: `data` (item mais recente), `history` (itens
recebidos, limitado a 100), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Opções:
`event` (obrigatório), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. O gerenciador de assinaturas do React registra novamente os eventos após a reconexão do WebSocket.
Recupere eventos perdidos a partir do cursor do serviço ou de um snapshot novo.

## `useInfiniteQuery` — paginação {#useinfinitequery--pagination}

Hook standalone. Forneça `queryKey`, uma `queryFn` que recebe o
`pageParam` tipado, `getNextPageParam` e `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `refetch()`. As opções também aceitam
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, além de `suspense`,
`useErrorBoundary` e `keepPreviousData` (mesma semântica de
`useQuery`).

> Os tipos de infinite-query (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) são exportados a partir da raiz do
> pacote.

## `useQueries` — leituras em paralelo {#usequeries--parallel-reads}

Hook standalone. Cada entrada é uma **configuração completa de query** (`queryKey`
+ `queryFn`, além de quaisquer opções por query) — não um formato
`{ service, method, args }`. Um `combine` opcional reduz
os resultados em um valor personalizado:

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

Cada entrada é um `QueryObserverResult<T>` (o mesmo formato de
`QueryResult`, incluindo `isPreviousData`); todas as queries disparam em
paralelo. `suspense`, `useErrorBoundary` e `keepPreviousData`
são respeitados **por query**.

## Suspense + error boundaries {#suspense--error-boundaries}

**Não** existe um hook `useSuspenseQuery`. Suspense é uma **opção**
nos hooks existentes — `suspense: true` faz o hook lançar a
busca em andamento para que o boundary `<Suspense>` mais próximo exiba seu
fallback até que os dados sejam resolvidos:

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

`useErrorBoundary` relança um erro de query para o error boundary React
mais próximo em vez de retorná-lo em `error`. Ele aceita um
booleano ou um predicado `(error) => boolean` para escalonamento
seletivo:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Tanto `suspense` quanto `useErrorBoundary` são suportados em `useQuery`,
`useInfiniteQuery` e por query em `useQueries`. (Quando `suspense`
está ativo, erros de query escalam para o error boundary automaticamente.)

## `useService` — proxy tipado {#useservice--typed-proxy}

O ponto de entrada recomendado. Retorna um proxy em que cada método
expõe `.call`, `.useQuery` e `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Os tipos fluem a partir da interface importada — sem sincronização de schema,
sem codegen, sem divergência de formato. (`useInfiniteQuery`, `useQueries` e
`useSubscription` são standalone — veja suas respectivas seções.)

### Hook de serviço personalizado {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` é `useService` com aplicação parcial
de um nome de serviço — útil quando muitos componentes acessam o mesmo
serviço.

## Autenticação {#authentication}

`@omnitron-dev/netron-react/auth` fornece um contexto de autenticação + guards
de rota. Configure o provider com um bloco `config` e um
handler `onLogin` que executa o login real (por exemplo, executando
sua core-task de autenticação Netron) e retorna um `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` retorna `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` e
`useAuthRequired` são seletores de conveniência.)

### Guards {#guards}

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

Guards exportados: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Suporte a múltiplos backends {#multi-backend-support}

Quando a aplicação se comunica com vários servidores Netron — por exemplo, um para
identidade, um para mídia e um para analytics — use
`createMultiBackendClient` (de **netron-browser**) +
`MultiBackendProvider`:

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

`MultiBackendClientOptions` também aceita `defaultBackend` e um
bloco `shared` (timeout / headers / auth aplicados a todos os backends);
`routing` suporta `patterns` e mapas explícitos de `services`.

### Hooks orientados a backend {#backend-aware-hooks}

| Hook | Finalidade |
| ---- | ---------- |
| `useBackend(name)` | Obter o cliente de backend tipado pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Query direcionada a um backend específico |
| `useBackendMutation(backend, mutation)` | Mutation direcionada a um backend específico |
| `useAllBackendsConnected()` | `true` se e somente se todos os backends estiverem conectados |
| `useAnyBackendConnected()` | `true` se e somente se pelo menos um estiver conectado |

### Componentes orientados a backend {#backend-aware-components}

Veja [renderização sensível à conexão](./multi-backend.md#connection-aware-rendering) para um exemplo funcional com um único backend nomeado, um grupo de backends obrigatórios e um par de failover.

## Renderização sensível à conexão (backend único) {#connection-aware-rendering-single-backend}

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
(via `client.getQueryCache()`) expõe leituras e escritas por
chave.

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

Métodos do cliente:

| Método | Efeito |
| ------ | ------ |
| `invalidateQueries(filters?)` | Marca as consultas correspondentes como obsoletas; os componentes inscritos refazem a busca |
| `removeQueries(filters?)` | Remove as consultas correspondentes do cache |
| `cancelQueries(filters?)` | Cancela consultas em andamento correspondentes |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Aquece o cache sem renderizar (faz deduplicação com consultas em andamento) |
| `clear()` | Limpa tudo |
| `getQueryCache()` / `getMutationCache()` | Os caches subjacentes |
| `getQueryState(queryKey)` | Lê o estado completo de uma consulta |
| `dehydrate()` / `hydrate(state)` | SSR (veja abaixo) |

Métodos de `QueryCache` (para leituras/escritas diretas em `onMutate`):

| Método | Efeito |
| ------ | ------ |
| `get(queryKey)` | Lê dados em cache sem se inscrever |
| `set(queryKey, data, staleTime?)` | Escreve no cache |
| `invalidate(queryKey)` | Marca uma chave como obsoleta |
| `remove(queryKey)` | Remove uma chave |
| `findAll(filters?)` | Lista consultas correspondentes |
| `cancelAll(filters?)` | Cancela consultas em andamento correspondentes |
| `subscribe(queryKey, observer, cacheTime?)` | Inscrição de baixo nível para alterações |

Os filtros são um objeto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — e **não** um array
simples de chaves. A correspondência parcial de chaves é o padrão:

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

Defina `ssr: { enabled: true, dehydrateTimeout? }` na configuração
do cliente para o modo SSR. `useHydration()` expõe a flag de
hidratação para componentes que precisam evitar incompatibilidade de
hidratação na primeira renderização.

## Gerenciamento de estado {#state-management}

O `netron-react` **não** inclui uma biblioteca de estado de propósito
geral. (Um módulo `state/` de átomos não exportado anteriormente foi
removido — não existe o subcaminho `@omnitron-dev/netron-react/state`.)
Para estado local de UI, use as próprias primitivas do React; para
stores no nível da aplicação, prefira `createPrismStore` /
`createPersistedStore` do Prism em `@omnitron-dev/prism/state`
(persistência com reconhecimento de versão). O estado do servidor
pertence ao cache de consultas, não a uma store separada.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Com estrutura inicial pronta, mas ainda sem renderização.**
> `NetronDevtools` é atualmente um placeholder que renderiza `null`
> (a implementação completa do painel está pendente). O subcaminho
> `/devtools` também exporta os utilitários de log (`setLogger`,
> `getLogger`, `setLogLevel`, `log`) e o tipo `DevToolsConfig`.
> Ainda não conte com um painel visual de devtools.

## Testes {#testing}

`@omnitron-dev/netron-react/test` fornece um provider de testes em
memória e utilitários de mock (sem WebSocket / fetch real):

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

`TestNetronProvider` recebe `testConfig` (a partir do qual ele cria
um cliente) ou um `client` que você mesmo construiu com
`createTestClient` — não existe a prop `services`. Os mocks são
correspondidos pelo par `service.method` e respondem com um
`response` **estático** ou um `error` lançado; `delay` é por mock e
`defaultDelay` é o fallback. Não há forma de função por chamada,
portanto um mock cuja resposta dependa dos argumentos pertence a um
cliente construído manualmente em vez de ficar aqui.

`createMockService<T>(implementations)` é uma ferramenta separada e
recebe **um** argumento — o objeto de implementações de métodos, que
pode ser dinâmico. Ele retorna um objeto stub simples para injetar
onde uma instância de serviço é esperada; ele não registra nada no
provider.

Para hooks, `createWrapper(client?, testConfig?)` retorna um wrapper
de `renderHook` em torno do mesmo provider.

Também são exportados: `createTestClient`, os utilitários de consulta
`waitForQuery` / `createQueryKey`, os auxiliares de asserção
`expectLoading` / `expectSuccess` / `expectError` e os utilitários de
temporizador `advanceTimersAndFlush` / `nextTick`.

## Subcaminhos {#subpaths}

O pacote expõe exatamente estes pontos de entrada:

| Subcaminho | Conteúdo |
| ---------- | -------- |
| `@omnitron-dev/netron-react` | Raiz — cliente, provider, todos os hooks, classes de cache, multi-backend, hooks de contexto |
| `@omnitron-dev/netron-react/hooks` | Os hooks isoladamente (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, utilitários de chaves |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + utilitários de log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilitários de teste |

`NetronReactClient`, `MultiBackendProvider`, os hooks multi-backend e
`useService` estão todos na entrada **raiz** — não há subcaminho
`/core`, `/service`, `/multi-backend` ou `/state`.

## Boas práticas {#best-practices}

- **Prefira `useService` a `useQuery` diretamente.** Os tipos fluem da
  interface; refatorações são seguras.
- **Um cliente por backend.** Trate-os como singletons de longa duração
  — recriar durante a renderização destrói o cache e a conexão.
- **Invalide com o filtro mais amplo que faça sentido.** Mutações que
  afetam múltiplas visualizações devem chamar
  `invalidateQueries({ queryKey })` no prefixo compartilhado mais amplo.
- **Use `select` para extrair fatias.** Reduz re-renderizações quando
  apenas parte de `data` muda.
- **`keepPreviousData`** para paginação/filtragem para que a UI não
  pisque vazia entre chaves.
- **Atualizações otimistas** para feedback rápido; reverta em
  `onError`; invalide em `onSettled`.
- **`enabled: false`** para consultas condicionais — melhor do que um
  retorno antecipado do componente (preserva o cache e a ordem dos hooks).

## Antipadrões {#anti-patterns}

- **Chamar `useQuery` dentro de loops/condicionais.** Regras dos hooks
  do React — use `useQueries` para um conjunto dinâmico.
- **Armazenar resultados de consulta no estado do componente.** Anula o
  compartilhamento do cache; leia diretamente do cache em vez disso.
- **Procurar por um hook `useSuspenseQuery`.** Ele não existe — passe
  `suspense: true` para `useQuery`.
- **Passar um array simples de chaves para `invalidateQueries`.** Ele
  espera um objeto `QueryFilters`: `{ queryKey: [...] }`.
- **Retry personalizado por cima do retry do provider.** Retentativas
  duplicadas amplificam a carga de falhas.
- **Montar `<MultiBackendProvider>` por rota.** É estado no nível da
  aplicação — monte uma única vez na raiz.
- **Fazer polling em vez de usar `useSubscription`** quando o servidor
  emite o evento. Assinaturas são mais baratas e mais responsivas.

## Veja também {#see-also}

- [netron-browser](./browser.md) — o transporte subjacente
- [Cache](./caching.md) — funcionamento interno do cache + invalidação
- [SSR](./ssr.md) — renderização no servidor + hidratação
- [Testes](./testing.md) — o provider de testes + mocks
- [Multi-backend](./multi-backend.md) — roteamento entre múltiplos servidores
- [Prism](../prism/index.md) — componentes de UI que combinam com esses hooks
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
