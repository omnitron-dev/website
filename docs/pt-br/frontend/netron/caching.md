---
sidebar_position: 6
id: "pt-br/frontend/netron/caching"
slug: "/pt-br/docs/frontend/netron/caching"
title: "Cache"
description: "Cache LRU, stale-while-revalidate e invalidação por tags."
locale: "pt-br"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Cache {#caching}

O netron-browser armazena respostas HTTP em cache por meio de sua **interface
HTTP fluente** (`HttpCacheManager`); o netron-react adiciona uma camada de
cache de consultas sobre ela com assinaturas compatíveis com React.

## Duas camadas de cache {#two-cache-layers}

| Camada | Quando usar |
| ------ | ----------- |
| **Cache fluente do netron-browser** (`HttpCacheManager`) | JS puro / web workers / clientes HTTP sem React |
| **QueryCache do netron-react** | Aplicações React — usado por `useQuery` |

Ambas compartilham a mesma semântica de TTL / stale-while-revalidate /
invalidação por tags. Escolha uma — não faça cache duplo.

> O cache fluente é opcional por chamada (`.cache(...)`) em um
> serviço obtido via `peer.queryFluentInterface(...)`. O caminho básico
> `createClient()` / `HttpClient` **não** faz cache —
> suas opções `http.caching` / `http.cacheTTL` são atualmente
> inertes.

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
| `staleTime` | `0` | Os dados permanecem atualizados por N ms; enquanto atualizados, não há refetch ao assinar |
| `cacheTime` | `5 * 60_000` | Remove do cache N ms após a desmontagem do último assinante |
| `refetchOnMount` | `true` | Faz refetch quando um componente é montado assinando esta chave |
| `refetchOnWindowFocus` | `true` | Faz refetch quando a aba recupera o foco |
| `refetchOnReconnect` | `true` | Faz refetch quando o WS / a rede reconecta |
| `refetchInterval` | `false` | Refetch periódico em ms |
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
correspondem. Auxiliares de baixo nível para correspondência de chaves e agrupamento (`hashQueryKey`,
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

Os métodos de filtro no estilo TanStack ficam no **client**; os
métodos de leitura/escrita de baixo nível ficam no **QueryCache**
(`client.getQueryCache()`):

| Método | Onde fica | Efeito |
| ------ | --------- | ------ |
| `getQueryCache().get(key)` | cache | Lê dados em cache sem assinar |
| `getQueryCache().set(key, data)` | cache | Escreve diretamente no cache e substitui leituras em andamento para essa chave |
| `getQueryCache().setError(key, error)` | cache | Registra um estado de erro explícito na entrada da consulta |
| `invalidateQueries(filters)` | client | Marca consultas regulares e infinitas correspondentes como obsoletas mantendo os valores em cache visíveis; assinantes ativos fazem refetch (consultas infinitas atualizam páginas retidas em ordem e aplicam tudo em conjunto) |
| `removeQueries(filters)` | client | Remove do cache |
| `cancelQueries(filters)` | client | Aborta consultas em andamento que correspondam ao filtro |
| `prefetchQuery(key, fetcher)` | client | Aquece o cache sem renderizar |
| `clear()` | client | Remove tudo |

Escritas diretas (`set`) e invalidações substituem leituras em andamento e sinalizam
cancelamento para que uma resposta tardia de uma requisição anterior não sobrescreva o estado
mais recente. Consultas regulares e consultas infinitas armazenam entradas de cache separadas, enquanto
os métodos de filtro do client (`invalidateQueries`, `removeQueries`, `cancelQueries`)
correspondem a ambas usando o mesmo `QueryFilters`.

### Limites de conta e permissão {#account-and-permission-boundaries}

Após o transporte concluir qualquer renovação de token, um `401` ou `403` final limpa
tanto as entradas regulares quanto as infinitas para aquela chave de consulta exata (incluindo páginas
retidas e cursores) e descarta qualquer cópia exibida via `keepPreviousData`. Uma falha
transitória pode deixar a última resposta bem-sucedida visível, enquanto, uma vez que o acesso tenha
sido recusado, uma falha posterior mantém o resultado vazio.

Quando o servidor envia um evento de revogação de acesso antes da próxima leitura, marque a
chave afetada imediatamente:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela leituras pendentes para aquela chave para que uma resposta tardia não possa
repovoá-la, e os observadores ignoram `initialData` e `placeholderData` enquanto
a recusa estiver em cache até uma leitura bem-sucedida subsequente ou escrita explícita.

Alterar credenciais de autenticação em um transporte existente ainda não
particiona automaticamente o `QueryCache`. Para evitar que leituras em cache de uma conta ou função
apareçam após trocar de usuário ou revogar acesso:

- Inclua a conta ativa ou o escopo de permissão na chave da consulta quando visualizações
  em cache puderem sobreviver a uma mudança de identidade.
- Desabilite `keepPreviousData` entre limites de workspace ou autorização.
- Chame `client.clear()`, construa um novo `NetronReactClient` ou remonte
  `NetronProvider` / `MultiBackendProvider` com uma nova `key` do React ao sair
  ou trocar de conta.

Para atualizar parcialmente um valor em cache de forma funcional, leia e depois escreva:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Padrões de filtro {#filter-patterns}

Os métodos de filtro do client aceitam um objeto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` faz correspondência por prefixo por padrão; adicione `exact: true` para
uma correspondência exata.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

A forma funcional `predicate` permite invalidar por idade,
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

`isStale` é exposto no resultado — componentes podem exibir um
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
3. **Escrita otimista** para feedback instantâneo na interface.
4. **Rollback em caso de erro** — restaure o snapshot.
5. **Invalidar ao concluir** — ressincronize com a verdade do servidor.

## Invalidação baseada em tags {#tag-based-invalidation}

Para clientes HTTP sem React, anexe um `HttpCacheManager` ao
peer e marque chamadas com tags por meio do método fluente `.cache({ tags })`:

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

Tags são strings arbitrárias — padrões típicos:

- `user:<id>` — invalida as consultas de um usuário
- `tenant:<id>` — invalida as consultas de um tenant
- `entity:<type>` — invalida uma coleção
- `feature:<flag>` — invalida quando uma flag muda de estado

Uma única entrada de cache pode carregar múltiplas tags; invalidar qualquer
uma delas descarta a entrada. `cache.invalidate()` também aceita uma chave
`RegExp` ou uma string `'prefix*'` para invalidação baseada em padrões.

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

Quando o usuário passa o cursor sobre um link, faça o pré-carregamento dos dados do destino para que ele
renderize instantaneamente.

## Estatísticas de cache {#cache-stats}

O `HttpCacheManager` fluente expõe estatísticas de acertos/erros:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Exiba em devtools ou em um painel de métricas.

## Paridade com React Query {#react-query-parity}

A API do QueryCache do netron-react é intencionalmente compatível em alto nível com o TanStack
Query — se você já usou React Query, o modelo mental se aplica diretamente. As diferenças:

- A chave de cache é `[service, method, args]`, não formato livre.
- Baseado no netron-browser, não em fetch puro.
- Assina via hooks `useService` / `useQuery`; mesmo formato.

## Boas práticas {#best-practices}

- **`staleTime` ≥ 30 s** para a maioria das consultas de leitura — evita refetches
  desnecessários.
- **`refetchOnWindowFocus: true`** para dashboards e interfaces
  administrativas — mantém os dados atualizados ao retornar para uma aba.
- **Atualizações otimistas** para mutações com feedback rápido — mas
  sempre invalide ao concluir para convergir com a verdade do servidor.
- **Invalide pela chave mais ampla que fizer sentido** após mutações —
  invalidar `['users']` após criar um usuário abrange chamadas de `list`
  + `count` + `getUser`.
- **Use tags para clientes sem React** — mais fácil de raciocinar do que
  padrões de chave.
- **Não faça cache de chamadas mutáveis.** `delete` / `update` nunca devem
  ler do cache.

## Antipadrões {#anti-patterns}

- **`staleTime: 0` em todo lugar.** Anula o propósito do cache; toda montagem
  faz refetch.
- **`cacheTime: Infinity`.** O cache cresce sem limites; a primeira chamada
  após recarregar a página já é fria de qualquer maneira.
- **Escritas manuais no cache a partir de múltiplos componentes.** Use
  invalidação; escritas manuais divergem.
- **Fazer cache de listas paginadas sem chaves sensíveis à página.**
  `[users, list, {page: 1}]` e `[users, list, {page: 2}]`
  devem ser chaves separadas.
- **Invalidar após cada tecla digitada.** Aplique debounce ou mova para
  `onBlur`.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluente
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — cache compartilhado entre backends
