---
sidebar_position: 8
id: "pt-br/frontend/netron/multi-backend"
slug: "/pt-br/docs/frontend/netron/multi-backend"
title: "Múltiplos backends"
description: "Um frontend, vários servidores Netron — roteamento, hooks e componentes."
locale: "pt-br"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Múltiplos backends {#multi-backend}

Quando a aplicação se comunica com vários backends Netron — algo típico em uma
arquitetura fan-out — crie um cliente para todos eles e passe-o para
`MultiBackendProvider`.

Duas características decorrem do formato desse cliente e valem ser
conhecidas antes dos exemplos. Os backends ficam atrás de **uma única
`baseUrl`, separados por caminho** — um gateway com `/auth`,
`/media`, `/streams` abaixo dele, e não um cliente por hostname. Além disso,
o provider não cria o cliente: ele recebe uma instância que você criou,
motivo pelo qual o mesmo cliente pode ser usado fora do React (em um worker,
em uma etapa de SSR ou em um teste) sem precisar de uma segunda configuração.

## Configuração {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Um padrão em string faz correspondência por **prefixo**, e não como um glob — veja
[Padrões de roteamento](#routing-patterns). Uma chamada que não corresponde
a nenhum padrão é enviada para `defaultBackend`; ela não lança erro.

## Backend padrão {#default-backend}

`defaultBackend` é para onde vai tudo o que não tem rota definida e, na
prática, é obrigatório — sem ele, o primeiro backend da configuração
é utilizado, fazendo o fallback depender da ordem das chaves.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Qualquer item sem correspondência é roteado para `defaultBackend`. Isso é útil
quando a maioria dos serviços reside em um único backend e apenas alguns são extraídos.

## Hooks de serviço por backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` endereça um backend explicitamente;
a correspondência de padrões do roteador é ignorada. Quando `autoConnect: true` é
passado para `useBackend` ou `useBackendService`, a conexão automática é interrompida caso esse
backend já tenha registrado um erro de recusa de conexão (`backendState?.error`),
evitando loops infinitos de reconexão; chame `connect()` explicitamente para tentar novamente após uma
recusa.

## `useService` roteado {#routed-useservice}

Quando você usa a forma roteada, o roteador resolve o backend
a partir do nome do serviço:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

A forma baseada no roteador é recomendada — os componentes não precisam
saber em qual backend um serviço reside; a configuração de roteamento é
o contrato.

## Hooks por backend {#per-backend-hooks}

| Hook | Finalidade |
| ---- | ---------- |
| `useBackend(name)` | Obtém o cliente tipado do backend pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Query executada contra um backend específico |
| `useBackendMutation(backend, mutation)` | Mutation executada contra um backend específico |
| `useAllBackendsConnected()` | `true` se, e somente se, todos os backends estiverem conectados |
| `useAnyBackendConnected()` | `true` se, e somente se, pelo menos um estiver conectado |
| `useMultiBackendContext()` / `useMultiBackend()` | Valor completo do contexto (avançado; `useMultiBackend` é um alias; as variantes seguras anuláveis `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` e os contextos brutos `MultiBackendContext` / `MultiBackendConnectionContext` também são exportados) |
| `useMultiBackendConnectionState()` | Estados de conexão de todos os backends |

(`@omnitron-dev/netron-react/hooks` também exporta aliases de hooks para o contexto padrão:
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` e `useServiceDefault`.)

## Renderização sensível à conexão {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Use `RequireAllBackends` ou `RequireAnyBackend` para verificar todos os backends do provider. Para um subconjunto nomeado, passe `backends` e `requireAll` para `MultiBackendConnectionAware`. Os elementos filhos são renderizados assim que a condição selecionada é satisfeita quando você fornece um fallback para o estado desconectado.

## Autenticação por backend {#per-backend-auth}

O campo `auth` de um backend aceita um `AuthenticationClient` que você já
criou ou `AuthOptions` para que o cliente crie um:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Omitir `auth` é a forma de deixar um backend sem autenticação; não
existe `auth: false`.

Compartilhe um `AuthenticationClient` entre backends apenas quando eles aceitarem as mesmas credenciais. Atribua clientes separados para identidades distintas. O exemplo mantém o token em memória. Use um adaptador `LocalTokenStorage` explícito quando a aplicação exigir persistência no navegador.

## Verificações de integridade (health checks) {#health-checks}

`BackendPool` — a camada abaixo do cliente — pode consultar periodicamente seus
backends com `enableHealthChecks` (desativado por padrão) e
`healthCheckInterval` (30s). O que isso oferece é **observabilidade,
não alternância de rota**.

Nada dentro da biblioteca lê a flag resultante:
`invoke(backend, service, method)` recebe o nome do backend de quem faz
a chamada, portanto não há nenhuma decisão de roteamento que um resultado de saúde
possa alterar. Os únicos consumidores são os métodos públicos
`getHealthyBackends()` / `getUnhealthyBackends()` — úteis para um
indicador de status e o ponto de partida para você implementar seu próprio failover.

Logo, não há mapa de `failover`, política `onUnhealthy` nem
fila de requisições. Uma chamada para um backend fora do ar falha como qualquer
outra chamada.

:::note{title="A mesma opção significa outra coisa no servidor"}
O multi-backend do `@omnitron-dev/titan` realmente roteia com base na integridade — ele
ignora backends marcados como não íntegros e possui um circuit breaker. Um único
nome de opção, dois pacotes no mesmo monorepo, sendo o pacote de
navegador aquele em que essa opção não toma nenhuma decisão.
:::

## Cache compartilhado {#shared-cache}

O motor de queries do provider possui um único `QueryCache` compartilhado
entre todos os backends, limitado por `cacheOptions`
(`MultiBackendQueryEngineConfig`, que estende `QueryLimits` com `maxConcurrent`
padrão `16` e `maxQueued` padrão `256`). As chaves de cache diferenciam as entradas —
inclua o backend na chave (por exemplo, `['auth', 'users', 'getUser', 'u_42']`)
quando o mesmo nome de serviço existir em mais de um backend.

`MultiBackendProvider` se inscreve em `client.onQueryScopeChange` (observando
as instâncias de `AuthenticationClient` configuradas e alterações na configuração dos backends) e também
aceita uma prop explícita `cacheScope?: string | number` para fronteiras no nível
da aplicação (como um tenant, organização ou revisão de permissões — nunca passe
tokens). Quando o escopo de autenticação ou `cacheScope` muda, o provider cria
um novo `MultiBackendQueryEngine` sem desconectar nem reabrir conexões de
transporte (`pendingConnections` e a propriedade do transporte permanecem estritamente vinculados a
`client`).

Invalidação entre backends — o cliente conectado invalida sobre
o cache compartilhado:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pool de backends (sem React) {#backend-pool-no-react}

Para JS puro / web workers / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Para acessar um backend pelo nome em vez de usar o roteamento, `client.backend('media')`
retorna o respectivo `BackendClient`. Importar `createMultiBackendClient` /
`MultiBackendClient` de `@omnitron-dev/netron-browser/client/multi-backend`
(ou `BackendClient` de `@omnitron-dev/netron-browser/client/backend`) adia
o carregamento do transporte para que apenas o módulo de cliente HTTP ou WebSocket configurado seja
importado dinamicamente na primeira chamada de `connect()` / `invoke()`, compartilhando inicializações
concorrentes e cancelando importações pendentes (`DOMException('Backend disconnected', 'AbortError')`)
caso `disconnect()` ou `destroy()` seja executado antes. A identidade do construtor é preservada
entre a raiz, `/client`, `/client/backend` e `/client/multi-backend`.
`BackendPool` — a camada subjacente — funciona apenas como o registro: `get(name)`,
`connect(name)`, `connectAll()`, sem roteamento próprio.

`MultiBackendProvider` recebe esse mesmo cliente — o roteamento
fica no cliente, enquanto o provider adiciona a integração de inscrições
do React. Essa separação é o motivo pelo qual o cliente acima funciona sem alterações em
um worker ou em uma etapa de SSR.

## Padrões de roteamento {#routing-patterns}

Não é glob. Um padrão em string faz correspondência por **prefixo** (ou de forma exata);
qualquer expressão mais avançada usa uma `RegExp`. Os padrões são testados na
ordem do array e a primeira correspondência vence — o tamanho do padrão não interfere.

| Padrão | Corresponde a | Não corresponde a |
| ------ | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | exatamente esse nome e qualquer outro que comece com ele | — |

`'users.*'`, `'*.public'` e `'**'` são strings comuns aqui:
`*` não tem nenhum significado especial, portanto `'users.*'` corresponde apenas a um serviço
literalmente chamado `users.*…`. Para "todo o restante", defina
`defaultBackend` — esse é o fallback, aplicado sempre que
nenhum mapeamento explícito nem padrão corresponder.

Ordem de resolução: `routing.services` (correspondência exata, vence imediatamente) →
`routing.patterns` (em ordem) → `defaultBackend`.

Não existe formato baseado em função: `routing` aceita `services` e
`patterns`, e um padrão `RegExp` é a válvula de escape para
tudo o que um prefixo não consegue expressar.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Integração com o Prism {#prism-integration}

`@omnitron-dev/prism/netron` reexporta `MultiBackendProvider` diretamente de
`@omnitron-dev/netron-react` (junto com `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` e os hooks do Netron) como uma única superfície de importação ao lado
dos componentes de UI e guardas de autenticação do Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Trata-se de uma reexportação direta com comportamento idêntico ao
`MultiBackendProvider` de `@omnitron-dev/netron-react` — monte `<PrismProvider>`
separadamente para temas e configurações do Prism.

## Boas práticas {#best-practices}

- **Um `MultiBackendProvider` por aplicação**, montado na raiz.
- **A configuração de roteamento é o contrato.** Os componentes não devem
  saber qual backend estão acessando.
- **Alinhe os limites dos backends a domínios lógicos.** Não divida
  arbitrariamente; separe apenas quando escalabilidade, propriedade ou ciclo de vida
  forem realmente diferentes.
- **`AuthenticationClient` compartilhado** entre backends em arquiteturas
  fan-out.
- **`RequireBackendConnection`** para rotas que dependem de um backend
  específico ativo — uma UX com falha rápida é melhor do que um estado de carregamento inexplicável.
- **Trate a indisponibilidade de um backend onde você possa agir sobre ela.** O
  cliente não redireciona automaticamente para longe de um backend não íntegro, portanto um
  componente que precise continuar funcionando caso um deles caia precisa de seu próprio
  fallback.

## Antipadrões {#anti-patterns}

- **`MultiBackendProvider` por rota.** Perde o compartilhamento de conexão
  e o cache; reconecta a cada troca de rota.
- **`AuthenticationClient` por backend** em uma arquitetura fan-out.
  Gera múltiplas instâncias, tokens dessincronizados e o logout não
  se propaga.
- **Um padrão pega-tudo.** Não existe sintaxe de glob para definir
  essa regra, já que `defaultBackend` já atua como o fallback.
- **Codificar nomes de backends diretamente nos componentes.** Use `useService`
  (roteado) para que os componentes permaneçam independentes de transporte.

## Veja também {#see-also}

- [netron-react](./react.md) — equivalentes para backend único
- [Gerenciador de autenticação](./auth.md) — autenticação compartilhada entre backends
- [Cache](./caching.md) — cache compartilhado entre backends
- [Transportes](./transports.md) — transporte por backend
