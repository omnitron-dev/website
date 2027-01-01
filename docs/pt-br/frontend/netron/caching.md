---
sidebar_position: 6
id: "pt-br/frontend/netron/caching"
slug: "/pt-br/docs/frontend/netron/caching"
title: "Cache"
description: "Cache LRU, stale-while-revalidate e invalidação por tags."
locale: "pt-br"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Cache {#caching}

O netron-browser faz cache de respostas HTTP por meio de sua **interface HTTP
fluente** (`HttpCacheManager`); o netron-react adiciona um cache de consultas
sobre essa camada com assinaturas integradas ao React.

## Duas camadas de cache {#two-cache-layers}

| Camada | Quando usar |
| ------ | ----------- |
| **Cache fluente do netron-browser** (`HttpCacheManager`) | JS puro / web workers / clientes HTTP sem React |
| **QueryCache do netron-react** | Aplicações React — usado pelo `useQuery` |

Ambos compartilham a mesma semântica de TTL, stale-while-revalidate e invalidação
por tags. Escolha apenas um — não faça cache duplo.

> O cache fluente é opcional por chamada (`.cache(...)`) em um serviço obtido
> via `peer.queryFluentInterface(...)`. O caminho básico `createClient()` /
> `HttpClient` **não** faz cache (`NetronClientOptions.http` não possui opções
> de cache; apenas `HttpBackendOptions` multibackend mantém os campos legados
> inertes `caching`/`cacheTTL`/`batching`).

## QueryCache do netron-react {#netron-react-querycache}

Usado automaticamente por todo `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opção | Padrão | Significado |
| ----- | ------ | ----------- |
| `staleTime` | `0` | Os dados permanecem atualizados por N ms; enquanto atualizados, não há nova busca ao montar ou assinar |
| `cacheTime` | `5 * 60_000` | Remove do cache N ms após o último assinante ser desmontado |
| `refetchOnWindowFocus` | `true` | Refaz a busca quando a aba recupera o foco |
| `refetchOnReconnect` | `true` | Refaz a busca quando o WS ou a rede reconecta |
| `refetchInterval` | `false` | Nova busca periódica em ms (compartilha um único temporizador por `(cache, delay, queryKey)` entre observadores; ignora ticks em andamento/enfileirados/em backoff e valores inválidos ou `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Continua a verificação periódica enquanto a aba está oculta (`document.hidden`) |
| `enabled` | `true` | Ignora a consulta quando `false` |
| `placeholderData` | — | Valor inicial antes da primeira busca |
| `select` | — | Transforma `data` por assinatura |

### Chave de cache {#cache-key}

Gerada a partir de `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Os argumentos são comparados por igualdade profunda — `{a:1, b:2}` e `{b:2, a:1}`
correspondem entre si. Os helpers de baixo nível para correspondência de chaves e
agrupamento em lote (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`,
`batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) também
podem ser importados diretamente de `@omnitron-dev/netron-react/cache`.

### Acesso programático ao cache {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Os métodos de filtro no estilo TanStack ficam no **client**; os métodos de
leitura e escrita de baixo nível ficam no **QueryCache**
(`client.getQueryCache()`):

| Método | Onde fica | Efeito |
| ------ | --------- | ------ |
| `getQueryCache().get(key)` | cache | Lê dados em cache sem criar assinatura |
| `getQueryCache().set(key, data)` | cache | Escreve diretamente no cache e substitui leituras em andamento para essa chave |
| `getQueryCache().setError(key, error)` | cache | Registra um estado de erro explícito na entrada da consulta |
| `getQueryCache().getReadStats()` | cache | Agrega contadores de admissão de leitura (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sem chaves, usuários nem payloads |
| `invalidateQueries(filters)` | client | Marca consultas regulares e infinitas correspondentes como obsoletas, mantendo os valores em cache visíveis; assinantes ativos refazem a busca (consultas infinitas atualizam as páginas retidas em ordem e confirmam tudo em conjunto) |
| `removeQueries(filters)` | client | Remove do cache |
| `cancelQueries(filters)` | client | Aborta consultas em andamento que correspondem ao filtro |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Aquece o cache sem renderizar; junta-se a uma leitura já pendente mesmo quando a fila está cheia ou ignora sem alocar estado de cache quando saturada |
| `resetQueryScope()` | client | Incrementa a revisão do escopo de consulta (`getQueryScopeRevision()`), limpa os caches de consultas e mutações e notifica os provedores |
| `clear()` | client | Remove tudo |

Escritas diretas (`set`) e invalidações substituem leituras em andamento e
sinalizam o cancelamento para evitar que uma resposta atrasada de uma requisição
anterior substitua o estado atual. Todo snapshot de consulta rastreia `QueryRead`
(`lastReadRevision: number` e `isReadConfirmed: boolean`): `lastReadRevision`
avança monotonicamente uma vez por leitura de cache aceita entre observadores,
enquanto escritas locais (`set`/`update`), `invalidate`, `setError`, backoff de
nova tentativa (`onBackoff`) e hidratação SSR definem `isReadConfirmed` como
`false` sem reverter `lastReadRevision`. Remontar com dados retidos e um erro
registrado exibe o status `'error'` em vez de ocultar a falha na leitura em
segundo plano. Consultas regulares e consultas infinitas armazenam entradas de
cache separadas, enquanto os métodos de filtro do cliente (`invalidateQueries`,
`removeQueries`, `cancelQueries`) correspondem a ambas pelo mesmo `QueryFilters`.

### Limites de conta e permissão {#account-and-permission-boundaries}

Depois que o transporte conclui qualquer renovação de token, um `401` ou `403`
final limpa tanto as entradas regulares quanto as infinitas para aquela chave de
consulta exata (incluindo páginas retidas e cursores) e descarta qualquer cópia
exibida via `keepPreviousData`. Uma indisponibilidade temporária pode manter a
última resposta bem-sucedida visível, ao passo que, depois que o acesso foi
recusado, uma falha posterior mantém o resultado vazio.

Quando o servidor envia um evento de revogação de acesso antes da próxima
leitura, marque a chave afetada imediatamente:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela leituras pendentes para essa chave para que uma resposta
tardia não possa repovoá-la, e os observadores ignoram `initialData` e
`placeholderData` enquanto a recusa estiver em cache até que ocorra uma leitura
bem-sucedida subsequente ou uma escrita explícita.

A partir do Omnitron 0.4.42, o `NetronReactClient` observa automaticamente o
`AuthenticationClient` configurado por meio de `watchAuthScope` (usando um
`WeakRef` para que o cliente não fique retido na memória) e redefine os caches de
consultas e mutações sempre que o escopo autenticado muda (ID de usuário, ID de
sessão, funções, permissões, escopos, tipo/emissor/público do token, tokens opacos
ou metadados de contexto não vazios). Renovações comuns de token que preservam o
mesmo escopo verificado mantêm o cache intacto.

Quando a sua aplicação alterna um limite de autorização fora do próprio token de
autenticação (por exemplo, um workspace, tenant ou organização ativa), redefina o
escopo de cache explicitamente sem derrubar as conexões de transporte:

- Chame `client.resetQueryScope()` em um `NetronReactClient` de backend único
  (`<NetronProvider>` usa `getQueryScopeRevision()` como chave de sua subárvore de
  contexto para que os observadores sejam remontados de forma limpa enquanto a
  posse do transporte permanece fora do limite chaveado).
- Passe uma prop opaca `cacheScope` (uma revisão de tenant/org/permissão, nunca
  um token) para `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Inclua o workspace ou tenant ativo na chave da consulta e desabilite
  `keepPreviousData` ao cruzar limites de autorização.
- Use [`useSensitiveQuery`](./react.md#usesensitivequery) para visualizações que
  precisam ser retiradas de forma síncrona em `pagehide`, aba oculta ou perda de
  foco da janela. Variantes sensíveis vivem em namespaces de cache privados
  isolados das entradas comuns de `useQuery` (e excluídos de `dehydrate()`),
  expiram imediatamente quando o último observador é desmontado e continuam
  sendo revogadas por chamadas públicas de `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` e recusas de acesso 401/403.

### Leituras compartilhadas limitadas e cancelamento {#bounded-shared-reads-and-cancellation}

Cada `QueryCache` aplica um `QueryScheduler` por cache após a coalescência por
chave de consulta e antes do despacho RPC. Configure os limites via `QueryLimits`
no `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) ou em
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Limites inválidos lançam `RangeError`. Leituras distintas além da fila FIFO são
rejeitadas com `QueryCapacityError` (`retryable === false`), enquanto novas
tentativas mantêm o mesmo slot de admissão. O `QueryCache` também rastreia
leitores ativos habilitados separadamente de ouvintes passivos: quando o último
observador habilitado é desmontado ou desabilitado, uma leitura em segundo plano
não retida é abortada após uma microtask (preservando o React StrictMode e a
reinscrição de irmãos). Buscas explícitas via `refetch()`, `prefetchQuery()` e
`suspense: true` permanecem retidas mesmo após a desmontagem.

Para ler ou aplicar um patch funcional diretamente em um valor em cache, use
`client.getQueryData(queryKey)` e `client.setQueryData(queryKey, updater)` (que
emite `'queryUpdated'` para observadores ativos):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Padrões de filtro {#filter-patterns}

Os métodos de filtro do cliente recebem um objeto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Por padrão, `queryKey` faz correspondência por prefixo; adicione `exact: true`
para uma correspondência exata.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

A forma funcional `predicate` permite invalidar por idade, estado ou qualquer
condição personalizada.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Fluxo quando o componente é montado:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` é exposto no resultado — os componentes podem exibir um indicador
sutil de "atualizando" enquanto o stale-while-revalidate é executado.

## Atualizações otimistas {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Padrão:
1. **Cancelar** para evitar condição de corrida com buscas em andamento.
2. **Snapshot** para rollback.
3. **Escrita otimista** para feedback instantâneo na UI.
4. **Rollback em caso de erro** — restaura o snapshot.
5. **Invalidar ao concluir** — ressincroniza com a verdade do servidor.

## Invalidação baseada em tags {#tag-based-invalidation}

Para clientes HTTP sem React, anexe um `HttpCacheManager` ao peer e marque as
chamadas por meio do método fluente `.cache({ tags })`:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

As tags são strings arbitrárias — padrões típicos:

- `user:<id>` — invalida as consultas de um usuário
- `tenant:<id>` — invalida as consultas de um tenant
- `entity:<type>` — invalida uma coleção
- `feature:<flag>` — invalida quando uma flag muda de estado

Uma única entrada de cache pode carregar várias tags; invalidar qualquer uma
delas remove a entrada e desconecta quaisquer leituras pendentes correspondentes
em andamento. `cache.invalidate()` também aceita uma `RegExp` de chave ou uma
string `'prefix*'` para invalidação baseada em padrão.

O `HttpCacheManager` também expõe um objeto `scope` rotacionado em `clear()`
(revogando preenchimentos em andamento e redefinindo o escopo de deduplicação),
`getShared(key, fetcher, options, onEntry?, signal?)` para coalescer cache misses
concorrentes que compartilham política de cache e tags ordenadas correspondentes,
e despejo combinado por ordem de escrita `maxEntries` + `maxSizeBytes` (entradas
acima do limite ignoram o armazenamento e limpam qualquer valor anterior naquela
chave sem despejar entradas não relacionadas). No `QueryBuilder`,
`.dedupe(intentId)` limita o escopo da deduplicação em andamento para
`(transport, cacheManager.scope, service, method, intent, optimistic)` (uma
escrita otimista só é deduplicada com um `.dedupe(intentId)` explícito),
`.optimistic()` e `.background()` não podem ser combinados, e
`.invalidateOn(tags)` invalida as tags uma vez em caso de sucesso dentro do
`cacheManager.scope` de origem.

## Pré-busca {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Quando o usuário passa o mouse sobre um link, faça a pré-busca dos dados de
destino para que a página seja renderizada instantaneamente. O `fetcher` recebe um
`AbortSignal`; `prefetchQuery` se junta a uma leitura já pendente para a mesma
chave mesmo se a fila de leitura estiver cheia e, caso contrário, ignora sem
alocar estado de cache (incrementando `getReadStats().rejected`) quando a
capacidade estiver saturada.

## Estatísticas de cache {#cache-stats}

O `HttpCacheManager` fluente expõe estatísticas de acertos e falhas:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Exiba em devtools ou em um painel de métricas.

## Paridade com o React Query {#react-query-parity}

A API `QueryCache` do netron-react é intencionalmente compatível com o TanStack
Query em alto nível — se você já usou React Query, o modelo mental se aplica
diretamente. As diferenças:

- A chave de cache é `[service, method, args]`, não em formato livre.
- Baseado no netron-browser, não em fetch puro.
- Assina via hooks `useService` / `useQuery`; mesmo formato.

## Boas práticas {#best-practices}

- **`staleTime` ≥ 30 s** para a maioria das consultas de leitura — evita novas
  buscas desnecessárias.
- **`refetchOnWindowFocus: true`** para painéis e interfaces administrativas —
  mantém os dados atualizados após retornar a uma aba.
- **Atualizações otimistas** para mutações com feedback rápido — mas sempre
  invalide ao concluir para convergir com a verdade do servidor.
- **Invalide pela chave mais ampla que fizer sentido** após mutações — invalidar
  `['users']` após criar um usuário abrange quem chama `list`, `count` e
  `getUser`.
- **Use tags para clientes sem React** — mais fáceis de raciocinar do que
  padrões de chave.
- **Não faça cache de chamadas mutantes.** `delete` / `update` nunca devem ler do
  cache.

## Antipadrões {#anti-patterns}

- **`staleTime: 0` em todos os lugares.** Anula o cache; cada montagem
  faz uma nova busca.
- **`cacheTime: Infinity`.** O cache cresce sem limites; a primeira chamada
  após o recarregamento da página é fria de qualquer forma.
- **Gravações manuais no cache a partir de múltiplos componentes.** Use
  invalidação; gravações manuais divergem.
- **Armazenar listas paginadas em cache sem chaves que considerem a página.**
  `[users, list, {page: 1}]` e `[users, list, {page: 2}]`
  devem ser chaves separadas.
- **Invalidar após cada tecla digitada.** Aplique debounce ou mova para
  `onBlur`.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluente
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Múltiplos backends](./multi-backend.md) — cache compartilhado entre backends
