---
sidebar_position: 4
id: "pt-br/frontend/netron/react"
slug: "/pt-br/docs/frontend/netron/react"
title: "netron-react — Camada React"
description: "Bindings React de nível de produção para Netron RPC — hooks com tipagem segura, múltiplos backends e autenticação."
locale: "pt-br"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` é a **camada React opcional** sobre
[netron-browser](./browser.md). Fornece bindings para React 18+ / 19:
hooks com tipagem segura para queries, mutations, subscriptions e
queries infinitas; um cache de queries e mutations; suporte a múltiplos
backends; um sistema de autenticação com guards de rota; e uma
estrutura base para devtools.

> **Instale apenas se o seu frontend usar React.** Para Vue / Svelte
> / Solid / Angular / Lit / JS puro — use
> [`netron-browser`](./browser.md) diretamente e envolva as chamadas nas
> primitivas de reatividade do seu framework.
>
> **Não confunda com o Netron do lado do servidor** em
> `@omnitron-dev/titan/netron` — isso faz parte do framework Titan.
> Este pacote consome o servidor por meio de `netron-browser`.

Em uma aplicação com React Server Components, crie o cliente Netron dentro do
componente de cliente que renderiza o provedor. As entradas raiz, de hooks, de
autenticação e de testes React preservam a diretiva de cliente no pacote publicado.
O código do lado do servidor pode importar `@omnitron-dev/netron-react/cache`
diretamente, e consumidores CommonJS resolvem as mesmas exportações de
`@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`)
que consumidores ESM.

Verificado em relação a `packages/netron-react/src/` (camada de dados com
paridade entre os três hooks de query; sem dependência externa de busca de
dados).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` é uma dependência direta de `netron-react` (é recomendável instalar ambos explicitamente quando você importar `AuthenticationClient` ou auxiliares de transporte diretamente).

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

`new NetronReactClient(config)` e a factory `createNetronClient(config)`
retornam o mesmo cliente React. Use `'websocket'` para um endpoint com
um listener WebSocket do Netron. O padrão `'auto'`, exclusivo do React,
inicializa HTTP no servidor. No navegador, ele precisa concluir o handshake
WebSocket antes de inicializar HTTP. Consulte [seleção de transporte](./transports.md#react-transport-selection).

> Os nomes dos campos de configuração são exatos: é `cacheTime` (não `gcTime`),
> e `retry` aceita um número simples **ou** um objeto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — não existe `maxAttempts`. `defaults` é um
> objeto plano, não `{ queryOptions: … }`.

## Visão geral dos hooks {#hooks-at-a-glance}

| Hook | Forma | Finalidade |
| ---- | ----- | ---------- |
| `useQuery` | standalone ou proxy | Busca de dados em cache a partir de um método de serviço |
| `useSensitiveQuery` | standalone | Leitura privada no escopo da visita que se retira em `pagehide`/hidden/blur, exclui SSR/desidratação e deduplica a restauração |
| `useMutation` | standalone ou proxy | Chamada de escrita com invalidação + atualizações otimistas |
| `useInfiniteQuery` | standalone | Queries paginadas / baseadas em cursor |
| `useQueries` | standalone | Queries paralelas — várias de uma vez, com `combine` opcional |
| `useSubscription` | standalone | Subscription de eventos ao vivo sincronizada com o estado do React |
| `useService` | — | Proxy de serviço tipado com `.call` / `.useQuery` / `.useMutation` por método |
| `createServiceHook` | — | `useService` com aplicação parcial (curried) de um nome de serviço |

E mais os hooks de contexto:

| Hook | Finalidade |
| ---- | ---------- |
| `useNetronClient` / `useNetronClientSafe` | Acessar o cliente bruto a partir do contexto |
| `useNetronConnection` | Estado reativo da conexão |
| `useDefaults` | Ler os padrões no nível do provedor |
| `useHydration` | Estado de hidratação SSR |

> **Proxy vs. standalone.** O proxy `useService` expõe
> `.call`, `.useQuery` e `.useMutation` por método.
> `useInfiniteQuery`, `useQueries` e `useSubscription` são
> **hooks standalone** — eles não são métodos no proxy. Chame-os
> diretamente e monte você mesmo `queryKey` / `queryFn` (ou `event`).

## `useQuery` — o hook principal {#usequery--the-workhorse}

Por meio do proxy tipado (recomendado — passe um array posicional de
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

Forma standalone — forneça `queryKey` + `queryFn` você mesmo:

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
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Observando uma leitura aceita (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` e `useSensitiveQuery` estendem
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` começa em `0` e avança de forma monotônica uma vez por
  leitura de cache aceita em todos os observadores (mesmo quando os payloads ou
  timestamps forem iguais).
- `isReadConfirmed` é `true` apenas quando o valor exibido veio de uma leitura
  aceita para a chave atual: permanece `true` durante uma atualização em segundo
  plano até a primeira falha, e é limpo imediatamente em backoff de nova
  tentativa (`onBackoff`), escritas locais no cache (`set`/`update`),
  `invalidate`, erros, erros de seleção,
  `initialData`/`placeholderData`/`keepPreviousData`, snapshots SSR hidratados ou
  ao anexar uma página a uma query infinita invalidada.
- **Observadores passivos desabilitados (`QueryObserverOptions`):** `useQuery` e
  `useQueries` permitem `{ queryKey, enabled: false }` **sem** `queryFn` para
  observar uma chave compartilhada sem disparar trabalho RPC (`refetch()` sem
  um `queryFn` retorna o snapshot confirmado atual).

### Opções de query {#query-options}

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

O padrão é de 3 tentativas, com teto máximo fixo de `MAX_RETRIES = 10`.
As novas tentativas param imediatamente em erros não repetíveis
(`retryable === false`, incluindo `QueryCapacityError`), erros de
abort/cancelamento, falhas de autenticação ou status HTTP não repetíveis
(exceto `ErrorCode.TOO_EARLY` e códigos repetíveis). Quando um servidor retorna
uma janela de nova tentativa (`retryAfterMs` ou `details.retryAfter`),
`fetchWithRetry` usa `retryDelayFloorMs(err)` de
`@omnitron-dev/netron-protocol` para respeitar o maior valor entre o atraso de
backoff e a janela do servidor, e rejeita imediatamente se a espera necessária
exceder `maxDelay` ou o limite do timer (`2_147_483_647` ms). O polling por
intervalo compartilha um único `setInterval` por `(cache, delay, queryKey)`
entre os observadores montados, ignora ticks enquanto
`fetchStatus === 'fetching'` (incluindo leituras enfileiradas e esperas de
backoff de nova tentativa) e pausa em abas ocultas, a menos que
`refetchIntervalInBackground: true` seja definido.

### Chave de cache {#cache-key}

Na forma com proxy, a chave é `[service, method, ...args]`. Dois componentes
chamando a mesma query compartilham dados; uma única invalidação atualiza
ambos. Na forma standalone, você fornece a `queryKey` diretamente.

### `keepPreviousData` {#keeppreviousdata}

Quando a `queryKey` muda (paginação, filtragem, troca de seleção), continua
exibindo os dados da chave anterior enquanto a nova carrega, em vez de voltar
para o estado de carregamento em branco. A renderização mantida é sinalizada com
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

`isPreviousData` volta para `false` assim que a nova chave é resolvida, e
`previousDataRef` vincula `{ key, data, dataUpdatedAt }` em conjunto para que
dados obsoletos sejam revogados imediatamente em caso de erro na chave, troca de
cliente ou remoção do cache. Há suporte em `useQuery`, `useInfiniteQuery` e por
query em `useQueries`. Desabilite `keepPreviousData` ao cruzar limites de conta
ou permissão para que o snapshot de uma identidade principal anterior não seja
exibido enquanto uma visualização não autorizada é carregada (consulte
[Cache — limites de conta e permissão](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — leituras privadas no escopo da visita {#usesensitivequery}

Use `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(exportado de `@omnitron-dev/netron-react` e `@omnitron-dev/netron-react/hooks`,
e reexportado como `useNetronSensitiveQuery` em `@omnitron-dev/prism/netron`)
ao exibir credenciais, códigos de recuperação, saldos de carteira ou outros
registros sensíveis que não devem permanecer na memória entre abas ocultas,
navegação ou mudanças de acesso:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` aceita `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
mais `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (padrão
`false`) e `visitKey?: string | number`. Novas tentativas automáticas
(`retry: false`), polling, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` e `refetchOnReconnect` são
deliberadamente omitidos:

- **Barreiras de SSR e visibilidade:** Retorna ocioso durante SSR, enquanto
  estiver desabilitado ou enquanto estiver oculto/sem foco (automaticamente
  excluído de `QueryCache.dehydrate()`). Em `pagehide`, `visibilitychange`
  oculto ou `blur` (quando `clearOnWindowBlur: true`, incluindo garantia contra
  perda de evento blur via `document.hasFocus()`), retira os dados de forma
  síncrona via `flushSync`, exclui suas entradas privadas de cache e aborta
  leituras pendentes. Uma barreira de `pagehide` persiste entre desmontagens de
  observadores e novas visitas até que `pageshow` chegue.
- **Isolamento de visita e cache:** Armazena entradas em namespaces privados de
  cache indexados por política, geração e `visitKey`, isoladas das entradas
  comuns de `useQuery` com a mesma `queryKey` pública, nunca inicializadas na
  montagem a partir de um leitor que está saindo. As revogações públicas
  `remove`, `invalidate`, `cancelAll` e 401/403 ainda alcançam todas as
  variantes sensíveis ativas correspondentes àquela `queryKey` pública.
- **Restauração deduplicada e `refetch()`:** O retorno via `pageshow` /
  visível / foco dispara uma única leitura nova compartilhada por cache,
  política, visita e chave, independentemente de `staleTime`. Chamar
  `refetch()` retira o resultado privado atual de forma síncrona em todos os
  observadores compartilhados e aborta qualquer leitura anterior antes de buscar
  novamente (uma atualização com falha redefine `data` para `undefined`). Na
  última desmontagem, os resultados concluídos expiram imediatamente, enquanto
  as leituras em andamento retêm uma microtask para reconexão do React
  StrictMode.

## `useMutation` — para escritas {#usemutation--for-writes}

Por meio do proxy (a `mutationFn` é fornecida automaticamente;
o argumento de `mutate` é a tupla de argumentos `TArgs` do método):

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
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
| `mutate(variables)` | Executa a mutation sem aguardar o retorno (fire-and-forget) |
| `mutateAsync(variables)` | Retorna uma `Promise` com o resultado |
| `isLoading` | Em execução no momento (**não** é `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Sinalizadores de status |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Resultado, erro e últimas variáveis |
| `context` | Valor retornado por `onMutate` |
| `reset()` | Limpa o status de volta para ocioso |

Opções: `mutationFn` (apenas standalone), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`,
`retryDelay` e `invalidateQueries: QueryKey[]` (invalidadas em caso de
sucesso).

### Atualizações otimistas {#optimistic-updates}

O cache é acessado por meio de `client.getQueryCache()` para
leituras/escritas diretas (`get` / `set`), e o próprio cliente expõe os
auxiliares `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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

## `useSubscription` — dados ao vivo {#usesubscription--live-data}

`useSubscription` é um hook **autônomo e baseado em eventos** (não é
um método no proxy de serviço). Ele usa tarefas nativas do protocolo Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` recebida) na
primeira conexão e nas reconexões, funciona tanto sob `<NetronProvider>` (omita
`backend`) quanto sob `<MultiBackendProvider>` (passe `backend` indicando o nome de um
backend WebSocket) e entrega os argumentos de `emit` do servidor como uma tupla:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (item mais recente), `history` (itens
recebidos, limitado a 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (contador monotônico por conexão), `gap` (contador de eventos perdidos),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opções:
`event` (obrigatório), `backend` (obrigatório sob `MultiBackendProvider`, proibido
sob `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` e `onConnect` disparam **somente após uma resposta `accepted` do servidor**
(`null`/`undefined` ou `{ success: true }`): uma resposta negativa remota define
`status: 'refused'`, enquanto um erro de transporte/timeout ou payload inválido define
`'unconfirmed'`. Chamar `resubscribe()` tenta novamente uma assinatura recusada ou não
confirmada sob demanda, e cancelar a assinatura descarta atualizações em buffer do hook.
Conclua uma leitura autoritativa para o backend, evento, escopo de acesso,
`generation` e `gap` atuais antes de suspender o polling HTTP de fallback.

## `useInfiniteQuery` — paginação {#useinfinitequery--pagination}

Hook autônomo. Forneça `queryKey`, uma `queryFn` que recebe o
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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. As opções também aceitam
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, além de `suspense`,
`useErrorBoundary` e `keepPreviousData` (mesma semântica de
`useQuery`).

> Os tipos de consulta infinita (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) são exportados a partir da raiz
> do pacote.

## `useQueries` — leituras em paralelo {#usequeries--parallel-reads}

Hook autônomo. Cada entrada é uma **configuração completa de query** (`queryKey`
+ `queryFn`, mais quaisquer opções por query) — e não um
formato `{ service, method, args }`. Um `combine` opcional reduz
os resultados a um valor personalizado:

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
`QueryResult`, incluindo `isPreviousData`, `lastReadRevision` e
`isReadConfirmed`, e aceitando entradas passivas `{ queryKey, enabled: false }`
sem `queryFn`); todas as queries disparam em
paralelo. `suspense`, `useErrorBoundary` e `keepPreviousData`
são respeitados **por query**.

## Suspense e limites de erro {#suspense--error-boundaries}

**Não** existe um hook `useSuspenseQuery`. O Suspense é uma **opção**
nos hooks existentes — `suspense: true` faz o hook lançar a
requisição em andamento para que o limite `<Suspense>` mais próximo exiba seu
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

`useErrorBoundary` relança um erro de query para o limite de erro
(error boundary) do React mais próximo em vez de retorná-lo em `error`. Ele aceita um
booleano ou um predicado `(error) => boolean` para escalonamento
seletivo:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Tanto `suspense` quanto `useErrorBoundary` têm suporte em `useQuery`,
`useInfiniteQuery` e por query em `useQueries`. (Quando `suspense`
está ativado, erros de query escalam automaticamente para o limite de erro.)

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
sem codegen e sem divergência de formato. (`useInfiniteQuery`, `useQueries` e
`useSubscription` são autônomos — consulte as seções correspondentes.)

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
(currying) do nome do serviço — útil quando muitos componentes acessam o mesmo
serviço.

## Autenticação {#authentication}

`@omnitron-dev/netron-react/auth` fornece um contexto de autenticação e proteções
de rota (guards). Crie **um único** `AuthenticationClient` compartilhado e passe-o tanto para
`NetronReactClient({ auth: { client: auth } })` quanto para `<AuthProvider client={auth} ...>`
para que as chamadas RPC de saída carreguem o token de sessão e o `NetronReactClient` limpe
as queries em cache no login, logout ou troca de conta (passar `config={...}`
sem um `client` compartilhado isola o `AuthProvider` do `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` retorna `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` e
`useAuthRequired` são seletores de conveniência.) `AuthProvider` escuta
eventos `cross-tab-sync` de `AuthenticationClient` e extrai `user.roles`
e `user.permissions` diretamente de `AuthContext.roles` / `permissions`.

### Proteções de rota {#guards}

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

Quando a aplicação conversa com vários servidores Netron — por exemplo, um para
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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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
bloco `shared` (timeout / cabeçalhos / autenticação aplicados a todos os backends);
`routing` dá suporte a `patterns` e mapas explícitos de `services`.

### Hooks sensíveis ao backend {#backend-aware-hooks}

| Hook | Finalidade |
| ---- | ---------- |
| `useBackend(name)` | Obtém o cliente de backend tipado pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Query em um backend específico |
| `useBackendMutation(backend, mutation)` | Mutation em um backend específico |
| `useAllBackendsConnected()` | Verdadeiro se, e somente se, todos os backends estiverem conectados |
| `useAnyBackendConnected()` | Verdadeiro se, e somente se, pelo menos um estiver conectado |

### Componentes sensíveis ao backend {#backend-aware-components}

Consulte [renderização sensível à conexão](./multi-backend.md#connection-aware-rendering) para conferir um exemplo funcional com um único backend nomeado, um grupo de backends obrigatórios e um par de failover.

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

O **cliente** expõe as operações de cache de escopo amplo; o
`QueryCache` (via `client.getQueryCache()`) expõe leituras e escritas
por chave.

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
| `invalidateQueries(filters?)` | Marca as queries correspondentes como desatualizadas (stale); componentes inscritos refazem a busca |
| `removeQueries(filters?)` | Remove do cache as queries correspondentes |
| `cancelQueries(filters?)` | Cancela queries correspondentes em andamento |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Aquece o cache sem renderizar (deduplica em relação a requisições em andamento; ignora quando a fila de leitura está cheia) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Limpa os caches de query e mutation e incrementa a revisão de escopo para que `<NetronProvider>` remonte os observers sem reconectar |
| `clear()` | Remove tudo |
| `getQueryCache()` / `getMutationCache()` | Os caches subjacentes (`getQueryCache().getReadStats()` retorna contadores agregados de admissão de leitura) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Lê ou atualiza funcionalmente os dados em cache diretamente (emitindo `'queryUpdated'`) |
| `getQueryState(queryKey)` | Lê o estado completo de uma query |
| `dehydrate()` / `hydrate(state)` | SSR (veja abaixo) |

Métodos do `QueryCache` (para leituras e escritas diretas em `onMutate`):

| Método | Efeito |
| ------ | ------ |
| `get(queryKey)` | Lê dados em cache sem se inscrever |
| `set(queryKey, data, staleTime?)` | Grava no cache |
| `invalidate(queryKey)` | Marca uma chave como desatualizada (stale) |
| `remove(queryKey)` | Remove uma chave |
| `findAll(filters?)` | Lista queries correspondentes |
| `cancelAll(filters?)` | Cancela queries correspondentes em andamento |
| `subscribe(queryKey, observer, cacheTime?)` | Assinatura de alterações de baixo nível |

Os filtros são um objeto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — e **não** um array simples
de chaves. A correspondência parcial de chave é o padrão:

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

`client.dehydrate()` e `client.hydrate(dehydratedState)` funcionam diretamente sem
flags SSR extras (`ssr.enabled` não é usado atualmente e `ssr.dehydrateTimeout` ainda
não está implementado). Passe `dehydratedState` para `<NetronProvider>` para que
`useHydration()` exponha a flag de hidratação a componentes que precisam evitar uma
divergência de hidratação (hydration mismatch) na primeira renderização. `<NetronProvider>` também protege
a hidratação de `dehydratedState` contra alterações de escopo de query que ocorram entre
a renderização inicial e a execução do efeito, evitando que dados SSR desatualizados sejam aplicados após uma
redefinição de autenticação ou escopo.

## Gerenciamento de estado {#state-management}

O `netron-react` **não** inclui uma biblioteca de estado de propósito geral.
(Um módulo anterior não exportado de átomos `state/` foi removido — não existe
o subcaminho `@omnitron-dev/netron-react/state`.) Para estado local de UI,
use as primitivas do próprio React; para stores em nível de aplicação, prefira
`createPrismStore` / `createPersistedStore` do Prism em
`@omnitron-dev/prism/state` (persistência com controle de versão). O estado do servidor
pertence ao cache de queries, não a uma
store separada.

## Ferramentas de desenvolvimento {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Estrutura inicial, ainda sem renderização.** `NetronDevtools` é atualmente
> um placeholder que renderiza `null` (a implementação completa do painel está
> pendente). O subcaminho `/devtools` também exporta os auxiliares de
> logging (`setLogger`, `getLogger`, `setLogLevel`, `log`) e o
> tipo `DevToolsConfig`. Não dependa de um painel visual de devtools
> por enquanto.

## Testes {#testing}

`@omnitron-dev/netron-react/test` fornece um provider de teste em
memória e auxiliares de mock (sem WebSocket / fetch reais):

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

`TestNetronProvider` aceita `testConfig` (a partir do qual ele cria um
cliente) ou um `client` criado por você mesmo com
`createTestClient` — não existe uma prop `services`. Os mocks são
correspondidos pelo par `service.method` e respondem com uma `response`
**estática** ou um `error` lançado; `delay` é por mock e
`defaultDelay` é o fallback. Não existe uma forma em função por chamada,
portanto um mock cuja resposta precisa depender dos argumentos pertence a um
cliente criado manualmente em vez daqui.

`createMockService<T>(implementations)` é uma ferramenta separada e
recebe **um** argumento — o objeto com as implementações dos métodos,
que podem ser dinâmicas. Ela retorna um objeto stub simples para injetar
onde uma instância de serviço é esperada; ela não registra
nada no provider.

Para hooks, `createWrapper(client?, testConfig?)` retorna um
wrapper para `renderHook` em torno do mesmo provider.

Também exportados: `createTestClient`, os auxiliares de query
`waitForQuery` / `createQueryKey`, os auxiliares de asserção
`expectLoading` / `expectSuccess` / `expectError` e os utilitários de
timer `advanceTimersAndFlush` / `nextTick`.

## Subcaminhos {#subpaths}

O pacote expõe exatamente estes pontos de entrada:

| Subcaminho | Conteúdo |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Raiz — cliente, provedor, todos os hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, classes de cache (`QueryCapacityError`, `QueryLimits`), multi-backend e hooks de contexto |
| `@omnitron-dev/netron-react/hooks` | Os hooks isoladamente (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits` e utilitários de chave |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth` e guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (placeholder) + auxiliares de log |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService` e utilitários de teste |

`NetronReactClient`, `MultiBackendProvider`, os hooks de multi-backend
e `useService` estão todos na entrada **raiz** — não existe
subcaminho `/core`, `/service`, `/multi-backend` ou `/state`.

## Boas práticas {#best-practices}

- **Prefira `useService` ao `useQuery` direto.** Os tipos fluem da
  interface; as refatorações são seguras.
- **Um cliente por backend.** Trate-os como singletons de longa duração —
  recriar durante a renderização destrói o cache e a conexão.
- **Invalide com o filtro mais amplo que faça sentido.** Mutações que
  afetam múltiplas visualizações devem chamar `invalidateQueries({ queryKey })`
  no prefixo compartilhado mais amplo.
- **Use `select` para extrair fatias.** Reduz re-renderizações quando
  apenas parte de `data` muda.
- **`keepPreviousData`** para paginação/filtragem, para que a UI não
  pisque vazia entre chaves.
- **Atualizações otimistas** para feedback rápido; reverta em
  `onError`; invalide em `onSettled`.
- **`enabled: false`** para consultas condicionais — melhor do que um
  retorno antecipado do componente (preserva o cache e a ordem dos hooks).

## Antipadrões {#anti-patterns}

- **Chamar `useQuery` dentro de loops/condicionais.** Regras dos hooks
  do React — use `useQueries` para um conjunto dinâmico.
- **Armazenar resultados de consulta no estado do componente.** Anula o
  compartilhamento de cache; em vez disso, leia do cache.
- **Procurar um hook `useSuspenseQuery`.** Ele não existe —
  passe `suspense: true` para `useQuery`.
- **Passar um array de chaves puro para `invalidateQueries`.** Ele recebe um
  objeto `QueryFilters`: `{ queryKey: [...] }`.
- **Retentativas personalizadas por cima das do provedor.** Retentativas
  duplicadas amplificam a carga de falhas.
- **Montar `<MultiBackendProvider>` por rota.** Trata-se de estado em nível
  de aplicação — monte uma única vez na raiz.
- **Fazer polling em vez de `useSubscription`** quando o servidor emite
  o evento. Assinaturas são mais baratas e mais responsivas.

## Veja também {#see-also}

- [netron-browser](./browser.md) — o transporte subjacente
- [Cache](./caching.md) — detalhes internos do cache + invalidação
- [SSR](./ssr.md) — renderização no servidor + hidratação
- [Testes](./testing.md) — o provedor de testes + mocks
- [Multi-backend](./multi-backend.md) — roteamento entre múltiplos servidores
- [Prism](../prism/index.md) — componentes de UI que combinam com esses hooks
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
