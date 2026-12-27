---
sidebar_position: 6
id: "pt-br/frontend/netron/caching"
slug: "/pt-br/docs/frontend/netron/caching"
title: "Cache"
description: "Cache LRU, stale-while-revalidate e invalidação por tags."
locale: "pt-br"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Cache {#caching}

O netron-browser armazena respostas HTTP em cache por meio de sua **interface HTTP fluente** (`HttpCacheManager`); o netron-react adiciona um cache de consultas em camada superior com assinaturas integradas ao React.

## Duas camadas de cache {#two-cache-layers}

| Camada | Quando usar |
| ------ | ----------- |
| **Cache fluente do netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / clientes HTTP sem React |
| **QueryCache do netron-react** | Aplicações React — usado pelo `useQuery` |

Ambas compartilham a mesma semântica de TTL / stale-while-revalidate / invalidação por tags. Escolha uma — não faça cache duplo.

> O cache fluente é opcional por chamada (`.cache(...)`) em um serviço obtido via `peer.queryFluentInterface(...)`. O caminho básico `createClient()` / `HttpClient` **não** faz cache — suas opções `http.caching` / `http.cacheTTL` estão atualmente inativas.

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
| `staleTime` | `0` | Os dados permanecem atualizados por N ms; enquanto atualizados, não há nova busca ao assinar |
| `cacheTime` | `5 * 60_000` | Remove do cache N ms após o último assinante ser desmontado |
| `refetchOnMount` | `true` | Refaz a busca quando um componente é montado assinando esta chave |
| `refetchOnWindowFocus` | `false` | Refaz a busca quando a aba recupera o foco |
| `refetchOnReconnect` | `true` | Refaz a busca quando o WS / rede reconecta |
| `refetchInterval` | `false` | Nova busca periódica em ms |
| `enabled` | `true` | Pula a consulta quando `false` |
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

Os argumentos são comparados por igualdade profunda — `{a:1, b:2}` e `{b:2, a:1}` correspondem à mesma chave.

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

Os métodos de filtro no estilo TanStack ficam no **cliente**; os métodos de leitura/escrita de baixo nível ficam no **QueryCache** (`client.getQueryCache()`):

| Método | Fica em | Efeito |
| ------ | ------- | ------ |
| `getQueryCache().get(key)` | cache | Lê dados em cache sem assinar |
| `getQueryCache().set(key, data)` | cache | Escreve diretamente no cache |
| `invalidateQueries(filters)` | cliente | Marca como desatualizado → assinantes refazem a busca |
| `removeQueries(filters)` | cliente | Remove do cache |
| `cancelQueries(filters)` | cliente | Aborta consultas em andamento que correspondam ao filtro |
| `prefetchQuery(key, fetcher)` | cliente | Aquece o cache sem renderizar |
| `clear()` | cliente | Remove tudo |

Para atualizar parcialmente um valor em cache de forma funcional, leia e depois defina:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Padrões de filtro {#filter-patterns}

Os métodos de filtro do cliente recebem um objeto `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` faz correspondência por prefixo por padrão; adicione `exact: true` para uma correspondência exata.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

A forma funcional com `predicate` permite invalidar por idade, estado ou qualquer condição personalizada.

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

`isStale` é exposto no resultado — os componentes podem exibir um indicador discreto de "atualizando" enquanto o stale-while-revalidate é executado.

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
2. **Capturar snapshot** para reversão.
3. **Escrita otimista** para feedback instantâneo na interface.
4. **Reversão em caso de erro** — restaura o snapshot.
5. **Invalidar ao finalizar** — ressincroniza com o estado real do servidor.

## Invalidação baseada em tags {#tag-based-invalidation}

Para clientes HTTP sem React, anexe um `HttpCacheManager` ao peer e marque as chamadas com tags por meio do método fluente `.cache({ tags })`:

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

Uma única entrada de cache pode carregar múltiplas tags; invalidar qualquer uma delas remove a entrada. `cache.invalidate()` também aceita uma `RegExp` de chave ou uma string `'prefix*'` para invalidação baseada em padrões.

## Pré-carregamento {#prefetching}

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Quando o usuário passa o cursor sobre um link, faça o pré-carregamento dos dados de destino para que a página seja renderizada instantaneamente.

## Estatísticas de cache {#cache-stats}

O `HttpCacheManager` fluente expõe estatísticas de acertos e erros:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Exiba em devtools ou em um painel de métricas.

## Paridade com o React Query {#react-query-parity}

A API QueryCache do netron-react é intencionalmente compatível em alto nível com o TanStack Query — se você já usou React Query, o modelo mental se mantém. As diferenças:

- A chave de cache é `[service, method, args]`, não um formato livre.
- Apoiado pelo netron-browser, não por fetch bruto.
- Assina por meio dos hooks `useService` / `useQuery`; mesmo formato.

## Boas práticas {#best-practices}

- **`staleTime` ≥ 30 s** para a maioria das consultas de leitura — economiza novas buscas desnecessárias.
- **`refetchOnWindowFocus: true`** para dashboards e interfaces administrativas — mantém os dados atualizados ao retornar para uma aba.
- **Atualizações otimistas** para mutações com feedback rápido — mas sempre invalide ao finalizar para convergir com a verdade do servidor.
- **Invalide pela chave mais ampla que faça sentido** após mutações — invalidar `['users']` após criar um usuário cobre chamadas de `list` + `count` + `getUser`.
- **Use tags para clientes sem React** — mais fáceis de raciocinar do que padrões de chave.
- **Não faça cache de chamadas mutantes.** `delete` / `update` nunca devem ler do cache.

## Antipadrões {#anti-patterns}

- **`staleTime: 0` em todo lugar.** Anula o propósito do cache; cada montagem refaz a busca.
- **`cacheTime: Infinity`.** O cache cresce indefinidamente; a primeira chamada após recarregar a página já começa fria de qualquer maneira.
- **Escritas manuais no cache a partir de múltiplos componentes.** Use invalidação; escritas manuais geram divergências.
- **Fazer cache de listas paginadas sem chaves sensíveis à página.** `[users, list, {page: 1}]` e `[users, list, {page: 2}]` devem ser chaves separadas.
- **Invalidar após cada tecla digitada.** Aplique debounce ou mova para `onBlur`.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluente
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache compartilhado entre backends
