---
sidebar_position: 11
id: "pt-br/frontend/netron/ssr"
slug: "/pt-br/docs/frontend/netron/ssr"
title: "Renderização no servidor (SSR)"
description: "Renderização no servidor — dehydrate / hydrate e segurança de hidratação."
locale: "pt-br"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Renderização no servidor (SSR) {#ssr}

O netron-react oferece suporte à renderização no servidor serializando o
QueryCache no servidor e reidratando-o no cliente.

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

O método `dehydrate()` no servidor retorna um snapshot em objeto simples
do cache (de forma síncrona — sem `await`). O método `hydrate()` no
cliente preenche o cache do novo cliente a partir desse snapshot.

## Semântica de hidratação {#hydration-semantics}

Após a hidratação:
- Queries em cache vindas do servidor **não** são buscadas novamente na montagem
  (até expirarem conforme `staleTime`).
- Assinaturas não são transferidas — elas são reinscritas no lado do
  cliente.
- O estado das mutations não é desidratado (ele é local à requisição).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Quando a renderização no lado do cliente precisa **ramificar** conforme a
hidratação já tenha sido concluída ou não:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Útil para qualquer interface que dependa de estado exclusivo do navegador (localStorage,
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

Para streaming, prefira limites `<Suspense>` ao redor das seções vinculadas a dados;
passe `{ suspense: true }` para `useQuery` e ele se integra
perfeitamente.

## Desidratação por usuário {#per-user-dehydration}

Use um cache com escopo de requisição para dados autenticados. Para um serviço upstream
que aceita credenciais bearer, coloque o token no cliente HTTP que faz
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

`dehydrate()` não recebe argumentos — ele desidrata automaticamente
apenas queries **bem-sucedidas**. Queries com erro ou em andamento são
ignoradas para que o cliente tente novamente do zero, e o estado das mutations é
local à requisição. Para manter entradas sensíveis fora do snapshot,
remova-as do cache antes de desidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerações sobre tamanho do bundle {#bundle-size-considerations}

O navegador e o SSR usam o mesmo ponto de entrada do pacote. Selecionar
`transport: 'http'` executa o caminho HTTP e evita abrir um socket no servidor.
O tamanho do bundle depende das importações e da saída do bundler.

## Ressalvas {#caveats}

- **Assinaturas não persistem.** No lado do servidor elas não são
  iniciadas; o cliente assume o controle.
- **Mutations otimistas** em andamento no momento da desidratação são
  perdidas — deixe-as concluir primeiro.
- **Dados sensíveis ao tempo** (relógios, "há X minutos") precisam de
  `suppressHydrationWarning` no elemento wrapper ou de
  renderização condicionada a `useHydration`.

## Boas práticas {#best-practices}

- **Faça prefetch dos dados visíveis acima da dobra.** Não desidrate a aplicação
  inteira — escolha as queries que preenchem a renderização inicial.
- **Clientes por usuário.** Não reutilize um cliente do lado do servidor
  entre requisições.
- **`staleTime > 0` para queries desidratadas.** Caso contrário, o
  cliente faz uma nova busca imediatamente, anulando o benefício do SSR.
- **`useHydration` para UI exclusiva do navegador.** Alternador de tema, geolocalização,
  feature flags — condicione sua renderização.

## Antipadrões {#anti-patterns}

- **Compartilhar um cache desidratado entre usuários.** Vaza dados.
- **Streaming via WebSocket no servidor.** WS não funciona
  antes da hidratação; o cache reidrata, mas assinaturas ao vivo
  começam no cliente.
- **`client.hydrate()` sem um prefetch correspondente no servidor.** O
  cache fica vazio; você adicionou complexidade sem ganho.

## Veja também {#see-also}

- [Cache](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semântica de `useQuery` em SSR
- [Transportes](./transports.md) — HTTP para runtimes de edge
