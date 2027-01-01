---
sidebar_position: 11
id: "pt-br/frontend/netron/ssr"
slug: "/pt-br/docs/frontend/netron/ssr"
title: "Renderização no servidor (SSR)"
description: "Renderização no servidor — dehydrate / hydrate e segurança de hidratação."
locale: "pt-br"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Renderização no servidor (SSR) {#ssr}

O netron-react oferece suporte à renderização no servidor ao serializar o
QueryCache no servidor e reidratá-lo no cliente.

## Padrão — estilo Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

O método `dehydrate()` no servidor retorna um snapshot em objeto simples
do cache (de forma síncrona — sem `await`). O método `hydrate()` no
cliente preenche o cache do cliente recém-criado a partir desse snapshot.

## Semântica de hidratação {#hydration-semantics}

Após a hidratação:
- Queries em cache vindas do servidor **não** são refeitas na montagem
  (até ficarem obsoletas conforme `staleTime`). `DehydratedState` omite `QueryRead`
  e `hydrate()` inicializa cada entrada com `lastReadRevision: 0` e
  `isReadConfirmed: false` — snapshots SSR hidratados nunca afirmam
  confirmação de leitura no lado do cliente.
- Assinaturas não são transferidas — elas se reinscrevem no lado do
  cliente.
- O estado de mutações não é desidratado (ele é local à requisição).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` retorna `{ isHydrating, markHydrated }` (`HydrationContextValue`),
e não um booleano. Quando a renderização no lado do cliente precisa **ramificar**
conforme a hidratação já foi concluída ou não, faça a desestruturação de `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Útil para qualquer interface que dependa de estado exclusivo do navegador
(localStorage, `window.matchMedia`, etc.) — renderize `null` até que seja
hidratada para evitar divergências entre SSR e cliente.

## SSR com streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para streaming, prefira limites `<Suspense>` ao redor das seções vinculadas
a dados; passe `{ suspense: true }` para `useQuery` e ele se integra
perfeitamente.

## Desidratação por usuário {#per-user-dehydration}

Use um cache com escopo de requisição para dados autenticados. Para um serviço
upstream que aceita credenciais bearer, coloque o token no cliente HTTP que faz
a chamada. Mantenha a URL base do upstream em uma configuração confiável no servidor.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Inclua na página apenas os dados que o usuário solicitante tem permissão para receber.

## Excluindo queries da desidratação {#excluding-queries-from-dehydration}

`dehydrate()` não recebe argumentos — ele desidrata automaticamente apenas
queries regulares **bem-sucedidas**. Queries com erro ou em andamento e todas
as entradas de [`useSensitiveQuery`](./react.md#usesensitivequery) (que retornam
idle durante o SSR e vivem em namespaces privados de cache) são excluídas
automaticamente, e o estado de mutações é local à requisição. Para manter outras
entradas comuns de cache fora do snapshot, remova-as antes de desidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerações sobre o tamanho do bundle {#bundle-size-considerations}

O navegador e o SSR usam o mesmo ponto de entrada do pacote. Selecionar
`transport: 'http'` executa o caminho HTTP e evita abrir um socket no servidor.
O tamanho do bundle depende das importações e da saída do bundler.

## Ressalvas {#caveats}

- **Assinaturas não persistem.** No servidor, elas não são
  iniciadas; o cliente assume a partir daí.
- **Mutações otimistas** em andamento no momento da desidratação são
  perdidas — deixe-as serem concluídas primeiro.
- **Dados sensíveis ao tempo** (relógios, "há X minutos") precisam de
  `suppressHydrationWarning` no elemento wrapper ou de renderização
  controlada por `useHydration`.

## Boas práticas {#best-practices}

- **Faça prefetch dos dados visíveis na dobra inicial.** Não desidrate a
  aplicação inteira — escolha as queries que preenchem a renderização inicial.
- **Clientes por usuário.** Não reutilize um cliente no lado do servidor
  entre requisições.
- **`staleTime > 0` para queries desidratadas.** Caso contrário, o
  cliente refaz a busca imediatamente, anulando o benefício do SSR.
- **`useHydration` para UI exclusiva do navegador.** Seletor de tema,
  geolocalização, feature flags — controle a renderização com ele.

## Antipadrões {#anti-patterns}

- **Compartilhar um cache desidratado entre usuários.** Vaza dados.
- **Streaming via WebSocket no servidor.** WS não funciona antes da
  hidratação; o cache é reidratado, mas as assinaturas em tempo real
  começam no cliente.
- **`client.hydrate()` sem um prefetch correspondente no servidor.** O
  cache fica vazio; você adicionou complexidade à toa.

## Veja também {#see-also}

- [Cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semântica de SSR do `useQuery`
- [Transportes](./transports.md) — HTTP para runtimes de edge
