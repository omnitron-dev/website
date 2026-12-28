---
sidebar_position: 11
id: "pt-br/frontend/netron/ssr"
slug: "/pt-br/docs/frontend/netron/ssr"
title: "Renderização no servidor (SSR)"
description: "Renderização no servidor — desidratação/hidratação e segurança na hidratação."
locale: "pt-br"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Renderização no servidor (SSR) {#ssr}

O netron-react oferece suporte à renderização no servidor ao serializar o QueryCache no servidor e reidratá-lo no cliente.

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

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

O método `dehydrate()` do servidor retorna um snapshot em objeto simples do cache (de forma síncrona — sem `await`). O método `hydrate()` do cliente popula o cache do cliente recém-criado a partir desse snapshot.

## Semântica de hidratação {#hydration-semantics}

Após a hidratação:
- Consultas em cache vindas do servidor **não** são refeitas na montagem (até ficarem obsoletas conforme `staleTime`).
- Assinaturas não são transferidas — elas são assinadas novamente no lado do cliente.
- O estado de mutação não é desidratado (ele é local à requisição).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` retorna `{ isHydrating, markHydrated }` (`HydrationContextValue`), e não um booleano. Quando a renderização no lado do cliente precisar **ramificar** conforme a conclusão da hidratação, desestruture `isHydrating`:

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

Útil para qualquer interface que dependa de estado exclusivo do navegador (localStorage, `window.matchMedia`, etc.) — renderize `null` até que a hidratação ocorra para evitar divergências entre SSR e cliente.

## SSR com streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para streaming, prefira limites `<Suspense>` ao redor de seções vinculadas a dados; passe `{ suspense: true }` para `useQuery` e ele se integrará perfeitamente.

## Desidratação por usuário {#per-user-dehydration}

Use um cache com escopo de requisição para dados autenticados. Para um serviço upstream que aceita credenciais bearer, coloque o token no cliente HTTP que faz a chamada. Mantenha a URL base do upstream em uma configuração confiável do servidor.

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

## Exclusão de consultas da desidratação {#excluding-queries-from-dehydration}

`dehydrate()` não recebe argumentos — ele desidrata automaticamente apenas consultas **bem-sucedidas**. Consultas com erro ou em andamento são ignoradas para que o cliente tente novamente do zero, e o estado de mutação é local à requisição. Para manter entradas sensíveis fora do snapshot, remova-as do cache antes de desidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerações sobre o tamanho do bundle {#bundle-size-considerations}

O navegador e o SSR usam o mesmo ponto de entrada do pacote. Selecionar `transport: 'http'` executa o caminho HTTP e evita abrir um socket no servidor. O tamanho do bundle depende das importações e da saída do bundler.

## Ressalvas {#caveats}

- **Assinaturas não persistem.** No lado do servidor elas não são iniciadas; o cliente assume a partir daí.
- **Mutações otimistas** em andamento no momento da desidratação são perdidas — deixe que sejam concluídas primeiro.
- **Dados sensíveis ao tempo** (relógios, "há X minutos") precisam de `suppressHydrationWarning` no elemento wrapper ou de renderização controlada por `useHydration`.

## Boas práticas {#best-practices}

- **Faça prefetch dos dados visíveis acima da dobra.** Não desidrate a aplicação inteira — escolha as consultas que preenchem a renderização inicial.
- **Clientes por usuário.** Não reutilize um cliente do lado do servidor entre requisições.
- **`staleTime > 0` para consultas desidratadas.** Caso contrário, o cliente refaz a busca imediatamente, anulando o propósito do SSR.
- **`useHydration` para interfaces exclusivas do navegador.** Alternador de tema, geolocalização, feature flags — controle-os com ele.

## Antipadrões {#anti-patterns}

- **Compartilhar um cache desidratado entre usuários.** Isso vaza dados.
- **Fazer streaming de WebSocket no servidor.** WS não funciona antes da hidratação; o cache é reidratado, mas as assinaturas ao vivo começam no cliente.
- **`client.hydrate()` sem um prefetch correspondente no servidor.** O cache fica vazio; você adicionou complexidade à toa.

## Veja também {#see-also}

- [Cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semântica de SSR do `useQuery`
- [Transportes](./transports.md) — HTTP para runtimes de edge
