---
sidebar_position: 6
id: "pt-br/frontend/netron/caching"
slug: "/pt-br/docs/frontend/netron/caching"
title: "Cache"
description: "Cache LRU, stale-while-revalidate, invalidação por tags."
locale: "pt-br"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Cache {#caching}

O netron-browser armazena respostas HTTP em cache por meio de sua **interface HTTP
fluente** (`HttpCacheManager`); o netron-react adiciona uma camada de cache de
consultas por cima com inscrições compatíveis com o React.

## Duas camadas de cache {#two-cache-layers}

| Camada | Quando usar |
| ------ | ----------- |
| **Cache fluente do netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / clientes HTTP sem React |
| **QueryCache do netron-react** | Aplicações React — usado pelo `useQuery` |

Ambos compartilham a mesma semântica de TTL / stale-while-revalidate /
invalidação por tags. Escolha um — não faça cache duplo.

> O cache fluente é opcional por chamada (`.cache(...)`) em um
> serviço obtido via `peer.queryFluentInterface(...)`. O caminho
> básico `createClient()` / `HttpClient` **não** faz cache —
> suas opções `http.caching` / `http.cacheTTL` estão atualmente
> inativas.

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
| `staleTime` | `0` | Os dados ficam atualizados por N ms; enquanto estiverem atualizados, não há nova busca ao se inscrever |
| `cacheTime` | `5 * 60_000` | Remove do cache N ms após a desmontagem do último assinante |
| `refetchOnMount` | `true` | Refaz a busca quando um componente é montado inscrevendo-se nesta chave |
| `refetchOnWindowFocus` | `true` | Refaz a busca quando a aba recupera o foco |
| `refetchOnReconnect` | `true` | Refaz a busca quando o WS / a rede se reconecta |
| `refetchInterval` | `false` | Nova busca periódica em ms (compartilha um timer por `(cache, delay, queryKey)` entre os observadores; ignora ticks em andamento/na fila/em backoff e valores inválidos/`> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Continua a sondagem por intervalo enquanto a aba estiver oculta (`document.hidden`) |
| `enabled` | `true` | Ignora a consulta quando `false` |
| `placeholderData` | — | Valor inicial antes da primeira busca |
| `select` | — | Transforma `data` por inscrição |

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
correspondem. Utilitários de baixo nível para correspondência de chaves e agrupamento em lote (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) também podem ser importados diretamente de
`@omnitron-dev/netron-react/cache`.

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Os métodos de filtro no estilo TanStack ficam no **cliente**; os
métodos de leitura/gravação de baixo nível ficam no **QueryCache**
(`client.getQueryCache()`):

| Método | Fica em | Efeito |
| ------ | ------- | ------ |
| `getQueryCache().get(key)` | cache | Lê dados em cache sem se inscrever |
| `getQueryCache().set(key, data)` | cache | Grava diretamente no cache e substitui leituras em andamento para essa chave |
| `getQueryCache().setError(key, error)` | cache | Registra um estado de erro explícito na entrada da consulta |
| `getQueryCache().getReadStats()` | cache | Agrega contadores de admissão de leitura (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sem chaves, usuários ou payloads |
| `invalidateQueries(filters)` | cliente | Marca consultas regulares e infinitas correspondentes como obsoletas mantendo os valores em cache visíveis; assinantes ativos refazem a busca (consultas infinitas atualizam as páginas retidas em ordem e confirmam juntas) |
| `removeQueries(filters)` | cliente | Remove do cache |
| `cancelQueries(filters)` | cliente | Aborta consultas em andamento que correspondem ao filtro |
| `prefetchQuery(key, (signal) => ..., opts?)` | cliente | Aquece o cache sem renderizar; junta-se a uma leitura já pendente mesmo quando a fila está cheia; caso contrário, ignora sem alocar estado de cache quando saturado |
| `resetQueryScope()` | cliente | Incrementa a revisão do escopo de consultas (`getQueryScopeRevision()`), limpa os caches de consulta + mutação e notifica os provedores |
| `clear()` | cliente | Remove tudo |

Gravações diretas (`set`) e invalidações substituem leituras em andamento e sinalizam
o cancelamento para impedir que uma resposta tardia de uma requisição anterior substitua
dados mais atuais. Consultas regulares e consultas infinitas armazenam entradas de cache separadas, enquanto
os métodos de filtro do cliente (`invalidateQueries`, `removeQueries`, `cancelQueries`)
correspondem a ambos pelos mesmos `QueryFilters`.

### Limites de conta e permissão {#account-and-permission-boundaries}

Após o transporte concluir qualquer atualização de token, um `401` ou `403` final limpa
tanto as entradas regulares quanto as infinitas para essa chave de consulta exata (incluindo páginas
retidas e cursores) e descarta qualquer cópia exibida via `keepPreviousData`. Uma indisponibilidade
transitória pode manter a última resposta bem-sucedida visível, ao passo que, uma vez que o acesso
tenha sido recusado, uma indisponibilidade posterior mantém o resultado vazio.

Quando o servidor envia um evento de acesso revogado antes da próxima leitura, marque a
chave afetada imediatamente:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela leituras pendentes para essa chave para impedir que uma resposta tardia volte
a preenchê-la, e os observadores ignoram `initialData` e `placeholderData` enquanto
a recusa permanecer em cache até uma leitura bem-sucedida subsequente ou uma gravação explícita.

A partir do Omnitron 0.4.42, o `NetronReactClient` observa automaticamente o
`AuthenticationClient` configurado por meio de `watchAuthScope` (usando um `WeakRef` para que o cliente
não seja retido na memória) e redefine os caches de consulta e mutação sempre que o
escopo autenticado muda (ID de usuário, ID de sessão, funções, permissões, escopos,
tipo/emissor/audiência do token, tokens opacos ou metadados de contexto não vazios).
Renovações comuns de token que preservam o mesmo escopo verificado mantêm o cache
intacto.

Quando sua aplicação alterna um limite de autorização fora do próprio token de autenticação
(por exemplo, um workspace, tenant ou organização ativa), redefina o
escopo do cache explicitamente sem derrubar as conexões de transporte:

- Chame `client.resetQueryScope()` em um `NetronReactClient` de backend único
  (`<NetronProvider>` define a chave de sua subárvore de contexto por `getQueryScopeRevision()` para que os
  observadores remontem de forma limpa enquanto a propriedade do transporte permanece fora do limite
  com chave).
- Passe uma prop opaca `cacheScope` (uma revisão de tenant/org/permissão, nunca um
  token) para `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Inclua o workspace ou tenant ativo na chave de consulta e desative
  `keepPreviousData` ao cruzar limites de autorização.
- Use [`useSensitiveQuery`](./react.md#usesensitivequery) para visualizações que precisam ser
  retiradas sincronamente em `pagehide`, aba oculta ou perda de foco da janela. Variantes
  sensíveis vivem em namespaces de cache privados, isolados das entradas comuns de `useQuery`
  (e excluídos de `dehydrate()`), expiram imediatamente quando o último
  observador é desmontado e ainda são revogadas por `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` públicos e recusas de acesso 401/403.

### Leituras compartilhadas limitadas e cancelamento {#bounded-shared-reads-and-cancellation}

Cada `QueryCache` impõe um `QueryScheduler` por cache após a coalescência de chave de consulta
e antes do despacho RPC. Configure os limites via `QueryLimits` em
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) ou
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

Limites inválidos lançam `RangeError`. Leituras distintas além da fila FIFO são rejeitadas
com `QueryCapacityError` (`retryable === false`), enquanto novas tentativas mantêm o mesmo
slot de admissão. O `QueryCache` também rastreia leitores ativos habilitados separadamente dos
ouvintes passivos: quando o último observador habilitado é desmontado ou desabilitado, uma
leitura em segundo plano não retida é abortada após uma microtask (preservando o React
StrictMode e a reinscrição de irmãos). Buscas explícitas com `refetch()`,
`prefetchQuery()` e `suspense: true` permanecem retidas entre desmontagens.

Para atualizar parcialmente um valor em cache de forma funcional, leia e depois grave:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Padrões de filtro {#filter-patterns}

Os métodos de filtro do cliente recebem um objeto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` faz correspondência por prefixo por padrão; adicione `exact: true` para
uma correspondência exata.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

A forma funcional com `predicate` permite invalidar por idade,
estado ou qualquer condição personalizada.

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

`isStale` é exposto no resultado — os componentes podem exibir um
indicador sutil de "atualizando" enquanto o stale-while-revalidate
é executado.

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
3. **Gravação otimista** para feedback instantâneo na interface.
4. **Rollback em caso de erro** — restaure o snapshot.
5. **Invalidar ao concluir** — ressincronize com a verdade do servidor.

## Invalidação baseada em tags {#tag-based-invalidation}

Para clientes HTTP sem React, anexe um `HttpCacheManager` ao
peer e marque as chamadas com tags por meio do `.cache({ tags })` fluente:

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
- `feature:<flag>` — invalida quando uma flag muda

Uma única entrada de cache pode carregar várias tags; invalidar qualquer
uma delas remove a entrada e desanexa quaisquer leituras pendentes em andamento correspondentes.
`cache.invalidate()` também aceita uma `RegExp` de chave ou uma string `'prefix*'` para
invalidação baseada em padrões.

O `HttpCacheManager` também expõe um objeto `scope` rotacionado em `clear()` (revogando
preenchimentos em andamento e redefinindo o escopo de deduplicação), `getShared(key, fetcher, options, onEntry?, signal?)`
para coalescer cache misses concorrentes que compartilham política de cache e tags ordenadas correspondentes,
e remoção combinada por ordem de gravação com `maxEntries` + `maxSizeBytes` (entradas acima do tamanho máximo
ignoram o armazenamento e limpam qualquer valor anterior nessa chave sem remover
entradas não relacionadas). No `QueryBuilder`, `.dedupe(intentId)` define o escopo da deduplicação
em andamento para `(transport, cacheManager.scope, service, method, intent, optimistic)`
(uma gravação otimista só faz deduplicação com um `.dedupe(intentId)` explícito),
`.optimistic()` e `.background()` não podem ser combinados, e `.invalidateOn(tags)`
invalida as tags uma vez em caso de sucesso dentro do `cacheManager.scope` de origem.

## Pré-carregamento (prefetching) {#prefetching}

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

Quando o usuário passa o cursor sobre um link, pré-carregue os dados do destino para que a
página renderize instantaneamente. O `fetcher` recebe um `AbortSignal`;
`prefetchQuery` junta-se a uma leitura já pendente para a mesma chave mesmo se a fila de leitura
estiver cheia e, caso contrário, ignora sem alocar estado de cache (incrementando
`getReadStats().rejected`) quando a capacidade estiver saturada.

## Estatísticas de cache {#cache-stats}

O `HttpCacheManager` fluente expõe estatísticas de acertos/erros (hit/miss):

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Exponha no devtools ou em um painel de métricas.

## Paridade com React Query {#react-query-parity}

A API QueryCache do netron-react é intencionalmente compatível com o TanStack
Query em alto nível — se você já usou React
Query, o modelo mental se aplica diretamente. As diferenças:

- A chave de cache é `[service, method, args]`, não em formato livre.
- Baseado no netron-browser, não em fetch puro.
- Inscreve-se por meio dos hooks `useService` / `useQuery`; mesma estrutura.

## Boas práticas {#best-practices}

- **`staleTime` ≥ 30 s** para a maioria das consultas de leitura — evita novas
  buscas desnecessárias.
- **`refetchOnWindowFocus: true`** para painéis e áreas administrativas —
  mantém os dados atualizados ao retornar para uma aba.
- **Atualizações otimistas** para mutações com feedback rápido — mas
  sempre invalide ao concluir para convergir com a verdade do servidor.
- **Invalide pela chave mais ampla que faça sentido** após mutações —
  invalidar `['users']` após criar um usuário alcança os chamadores de `list`
  + `count` + `getUser`.
- **Use tags para clientes sem React** — mais fáceis de raciocinar
  do que padrões de chave.
- **Não faça cache de chamadas mutantes.** `delete` / `update` nunca
  devem ler do cache.

## Antipadrões {#anti-patterns}

- **`staleTime: 0` em todo lugar.** Anula o cache; toda montagem
  refaz a busca.
- **`cacheTime: Infinity`.** O cache cresce sem limites; a primeira chamada
  após recarregar a página é fria de qualquer maneira.
- **Gravações manuais no cache a partir de vários componentes.** Use
  invalidação; gravações manuais perdem sincronia.
- **Fazer cache de listas paginadas sem chaves cientes da página.**
  `[users, list, {page: 1}]` e `[users, list, {page: 2}]`
  devem ser chaves separadas.
- **Invalidar a cada tecla digitada.** Aplique debounce ou mova para
  `onBlur`.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluente
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Múltiplos backends](./multi-backend.md) — cache compartilhado entre backends
