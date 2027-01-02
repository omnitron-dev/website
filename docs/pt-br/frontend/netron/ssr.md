---
sidebar_position: 11
id: "pt-br/frontend/netron/ssr"
slug: "/pt-br/docs/frontend/netron/ssr"
title: "Renderização no servidor (SSR)"
description: "Renderização no servidor — desidratação / hidratação e segurança na hidratação."
locale: "pt-br"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Renderização no servidor (SSR) {#ssr}

O netron-react oferece suporte à renderização no servidor serializando o
QueryCache no servidor e reidratando no cliente.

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
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

O `dehydrate()` no servidor retorna um snapshot em objeto simples do
cache (de forma síncrona — sem `await`). Chamar `client.hydrate(dehydratedState)`
preenche o cache antes da renderização inicial, enquanto passar `dehydratedState` para
`<NetronProvider>` controla `useHydration().isHydrating` e protege a hidratação
contra redefinições de escopo de query (sem a prop, `useHydration().isHydrating`
permanece `false`).

## Semântica da hidratação {#hydration-semantics}

Após a hidratação:
- As queries em cache vindas do servidor **não** são buscadas novamente na montagem
  (até ficarem obsoletas conforme o `staleTime`). `DehydratedState` omite `QueryRead`
  e `hydrate()` inicializa cada entrada com `lastReadRevision: 0` e
  `isReadConfirmed: false` — snapshots hidratados de SSR nunca afirmam confirmação
  de leitura no lado do cliente.
- As assinaturas não são transferidas — elas se reinscrevem no
  lado do cliente.
- O estado das mutações não é desidratado (ele é local à requisição).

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
e não um booleano. Quando a renderização no lado do cliente precisar **ramificar** com base na
conclusão da hidratação, desestruture `isHydrating`:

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

Isso é útil para qualquer UI que dependa de estado exclusivo do navegador (localStorage,
`window.matchMedia`, etc.) — renderize `null` até que a hidratação ocorra para
evitar divergências entre SSR e cliente.

## SSR com streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para streaming, prefira limites `<Suspense>` ao redor das seções vinculadas a
dados; passe `{ suspense: true }` para `useQuery` e a integração
ocorrerá de forma limpa.

## Desidratação por usuário {#per-user-dehydration}

Use um cache com escopo por requisição para dados autenticados. Para um serviço upstream
que aceita credenciais bearer, coloque o token no cliente HTTP que faz
a chamada. Mantenha a URL base de upstream em uma configuração confiável no servidor.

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

`dehydrate()` não recebe argumentos — ele desidrata automaticamente
apenas queries regulares **bem-sucedidas**. Queries com erro / em andamento e todas as
entradas de [`useSensitiveQuery`](./react.md#usesensitivequery) (que retornam idle
durante o SSR e ficam em namespaces privados de cache) são excluídas automaticamente,
e o estado de mutação é local à requisição. Para manter entradas comuns adicionais do cache
fora do snapshot, remova-as antes de desidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerações sobre tamanho de bundle {#bundle-size-considerations}

O navegador e o SSR usam o mesmo ponto de entrada do pacote. Selecionar
`transport: 'http'` executa o caminho HTTP e evita abrir um socket no servidor.
O tamanho do bundle depende das importações e da saída do empacotador.

## Ressalvas {#caveats}

- **As assinaturas não persistem.** No lado do servidor elas não são
  iniciadas; o cliente assume o controle.
- **Mutações otimistas** em andamento no momento da desidratação são
  perdidas — deixe que sejam concluídas primeiro.
- **Dados sensíveis ao tempo** (relógios, "há X minutos") precisam de
  `suppressHydrationWarning` no elemento wrapper ou de renderização
  condicionada por `useHydration`.

## Boas práticas {#best-practices}

- **Faça prefetch dos dados visíveis acima da dobra.** Não desidrate toda a
  aplicação — escolha as queries que preenchem a renderização inicial.
- **Clientes por usuário.** Não reutilize um cliente do lado do servidor
  entre requisições.
- **`staleTime > 0` para queries desidratadas.** Caso contrário, o
  cliente fará uma nova busca imediatamente, anulando o benefício do SSR.
- **`useHydration` para UI exclusiva do navegador.** Alternância de tema, geolocalização,
  feature flags — condicione a renderização deles.

## Antipadrões {#anti-patterns}

- **Compartilhar um cache desidratado entre usuários.** Isso vaza dados.
- **Streaming via WebSocket no servidor.** WS não funciona
  antes da hidratação; o cache é reidratado, mas as assinaturas ao vivo
  começam no cliente.
- **`client.hydrate()` sem um prefetch correspondente no servidor.** O
  cache estará vazio; você terá adicionado complexidade à toa.

## Veja também {#see-also}

- [Cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semântica de SSR do `useQuery`
- [Transportes](./transports.md) — HTTP para runtimes de borda
