---
sidebar_position: 8
id: "pt-br/frontend/netron/multi-backend"
slug: "/pt-br/docs/frontend/netron/multi-backend"
title: "Múltiplos backends"
description: "Um frontend, vários servidores Netron — roteamento, hooks e componentes."
locale: "pt-br"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Múltiplos backends {#multi-backend}

Quando a aplicação se comunica com vários backends Netron — algo típico em
uma arquitetura fan-out — crie um cliente para todos eles e passe-o
para `MultiBackendProvider`.

Duas características decorrem do formato desse cliente e valem ser
conhecidas antes dos exemplos. Os backends ficam atrás de **uma única
`baseUrl`, separados por caminho** — um gateway com `/auth`,
`/media`, `/streams` abaixo dele, e não um cliente por hostname. Além disso, o
provedor não cria o cliente: ele recebe um que você criou, razão pela
qual o mesmo cliente pode ser usado fora do React (um worker, uma
passagem de SSR, um teste) sem uma segunda configuração.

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

Um padrão de string faz a correspondência por **prefixo**, não como um glob — veja
[Padrões de roteamento](#routing-patterns). Uma chamada que não corresponde a
nada vai para `defaultBackend`; ela não lança exceção.

## Backend padrão {#default-backend}

`defaultBackend` é para onde vai tudo o que não foi roteado, e ele é
obrigatório na prática — sem ele, o primeiro backend na configuração
é usado, o que faz o fallback depender da ordem das chaves.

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

Tudo o que não corresponder é roteado para `defaultBackend`. Útil quando
a maioria dos serviços reside em um backend e alguns poucos são extraídos.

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

`useBackendService(backend, service)` endereça explicitamente um
backend; a correspondência de padrões do roteador é ignorada. Quando `autoConnect: true` é
passado para `useBackend` ou `useBackendService`, a conexão automática para se esse
backend já tiver registrado um erro de recusa de conexão (`backendState?.error`),
evitando loops infinitos de reconexão; chame `connect()` explicitamente para tentar novamente após uma
recusa.

## `useService` roteado {#routed-useservice}

`useService` destina-se a contextos `<NetronProvider>` de backend único — chamá-lo
dentro de `<MultiBackendProvider>` falha porque `MultiBackendQueryEngine` não
expõe `invoke()`. Dentro de `<MultiBackendProvider>`, use
`useBackendService(backend, service)` (ou `useBackendQuery` /
`useBackendMutation`) ao direcionar para um backend específico, ou obtenha um
proxy de serviço resolvido pelo roteador via `useMultiBackend().client.service<T>(name)`
e passe sua chamada para `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Rotear por meio de `client.service<T>()` mantém os componentes desacoplados dos nomes
dos backends — a configuração de roteamento continua sendo o contrato.

## Hooks por backend {#per-backend-hooks}

| Hook | Finalidade |
| ---- | ---------- |
| `useBackend(name)` | Obtém o cliente tipado do backend pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Query em um backend específico |
| `useBackendMutation(backend, mutation)` | Mutation em um backend específico |
| `useAllBackendsConnected()` | Verdadeiro se e somente se todos os backends estiverem conectados |
| `useAnyBackendConnected()` | Verdadeiro se e somente se pelo menos um estiver conectado |
| `useMultiBackendContext()` / `useMultiBackend()` | Valor completo do contexto (avançado; `useMultiBackend` é um alias; variantes seguras anuláveis `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` e contextos brutos `MultiBackendContext` / `MultiBackendConnectionContext` também são exportados) |
| `useMultiBackendConnectionState()` | Estados de conexão de todos os backends |

(`@omnitron-dev/netron-react/hooks` também exporta aliases de hooks de contexto padrão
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

Use `RequireAllBackends` ou `RequireAnyBackend` para verificar todos os backends no provedor. Para um subconjunto nomeado, passe `backends` e `requireAll` para `MultiBackendConnectionAware`. Seus filhos são renderizados assim que a condição selecionada é satisfeita quando você fornece um fallback de desconexão.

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

Omitir `auth` é a forma de um backend operar sem autenticação; não existe
`auth: false`.

Compartilhe um `AuthenticationClient` entre backends apenas quando eles aceitarem as mesmas credenciais. Atribua clientes separados para identidades separadas. O exemplo mantém o token em memória. Use um adaptador explícito `LocalTokenStorage` quando a aplicação exigir persistência no navegador.

## Verificações de integridade {#health-checks}

`BackendPool` — a camada abaixo do cliente — pode consultar periodicamente seus
backends: `enableHealthChecks` (desativado por padrão) e
`healthCheckInterval` (30s). O que isso oferece é **observabilidade,
não alternância automática**.

Nada dentro da biblioteca lê a flag resultante:
`invoke(backend, service, method)` recebe o nome do backend do
chamador, portanto não há nenhuma decisão de roteamento que um resultado de integridade
possa alterar. Os únicos consumidores são os métodos públicos
`getHealthyBackends()` / `getUnhealthyBackends()` — úteis para um
indicador de status e o lugar certo para você construir o failover por conta própria.

Portanto, não há mapa de `failover`, nenhuma política `onUnhealthy` e nenhuma
fila de requisições. Uma chamada para um backend que está fora do ar falha como qualquer
outra chamada.

### Drenagem de um backend nomeado {#draining-a-named-backend}

Para pausar novas RPCs para um backend específico durante manutenção ou desativação enquanto
permite que chamadas em andamento terminem, inicie-o com `draining: true` ou chame
`client.setBackendDraining('core', true)` e verifique
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Novas chamadas (inclusive por proxies de serviço obtidos anteriormente) rejeitam
  imediatamente com `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), novas tentativas HTTP de autenticação/rede param e o
  backend é excluído de `getHealthyBackends()` e
  `ServiceRouter.isBackendAvailable()`.
- Serviços nomeados **nunca** são redirecionados para outro backend.
- `BackendPool.removeBackend` e `BackendPool.updateBackend` aposentam a entrada anterior do pool
  imediatamente antes de aguardar `destroy()`, para que proxies retidos não possam reabrir em um
  backend substituto com o mesmo nome (`updateBackend` preserva `draining`
  a menos que `config.draining` seja fornecido).

### Assinaturas WebSocket em `MultiBackendProvider` {#multi-backend-subscriptions}

Ao usar [`useSubscription`](./react.md#usesubscription--live-data) dentro de
`MultiBackendProvider`, passe `backend: '<ws-backend-name>'` apontando para um
backend com suporte a WebSocket (obrigatório em `MultiBackendProvider`, proibido
no `NetronProvider` de backend único). Se esse backend inicializar de forma preguiçosa (lazy), a
assinatura é anexada automaticamente no seu primeiro `connect`.

:::note{title="A mesma opção significa outra coisa no servidor"}
O suporte multibackend de `@omnitron-dev/titan` realmente roteia com base na integridade — ele
ignora backends marcados como não íntegros e possui um circuit breaker. Um mesmo
nome de opção, dois pacotes no mesmo monorepo, e o pacote do navegador
é onde ela não decide nada.
:::

## Cache compartilhado {#shared-cache}

O mecanismo de queries do provedor possui um único `QueryCache` compartilhado
entre todos os backends, limitado por `cacheOptions`
(`MultiBackendQueryEngineConfig`, estendendo `QueryLimits` com `maxConcurrent`
padrão `16` e `maxQueued` padrão `256`). Chaves de cache distinguem entradas —
codifique o backend na chave (por exemplo, `['auth', 'users', 'getUser', 'u_42']`)
quando o mesmo nome de serviço existir em mais de um backend.

`MultiBackendProvider` assina `client.onQueryScopeChange` (observando
instâncias configuradas de `AuthenticationClient` e alterações de configuração de backend) e também
aceita uma prop explícita `cacheScope?: string | number` para limites em nível de
aplicação (como um tenant, organização ou revisão de permissão — nunca passe
tokens). Quando o escopo de autenticação ou `cacheScope` muda, o provedor cria
um novo `MultiBackendQueryEngine` sem desconectar nem reabrir conexões de
transporte (`pendingConnections` e a posse do transporte permanecem estritamente vinculados ao
`client`).

Invalidação entre backends — o cliente conectado em ponte invalida sobre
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

Para acessar um backend pelo nome em vez de pelo roteamento, `client.backend('media')`
retorna seu `BackendClient`. Importar `createMultiBackendClient` /
`MultiBackendClient` de `@omnitron-dev/netron-browser/client/multi-backend`
(ou `BackendClient` de `@omnitron-dev/netron-browser/client/backend`) adia o
carregamento de transporte para que apenas o módulo de cliente HTTP ou WebSocket configurado seja
importado dinamicamente no primeiro `connect()` / `invoke()`, compartilhando a
inicialização concorrente e aposentando importações pendentes (`DOMException('Backend disconnected', 'AbortError')`)
se `disconnect()` ou `destroy()` executar primeiro. A identidade do construtor é preservada
entre a raiz, `/client`, `/client/backend` e `/client/multi-backend`.
`BackendPool` — a camada abaixo — é apenas o registro: `get(name)`,
`connect(name)`, `connectAll()`, sem roteamento próprio.

`MultiBackendProvider` recebe esse mesmo cliente — o roteamento
vive no cliente, e o provedor adiciona a cola de assinatura do React.
Essa separação é o motivo pelo qual o cliente acima funciona sem alterações em
um worker ou em uma passagem de SSR.

## Padrões de roteamento {#routing-patterns}

Não é glob. Um padrão de string corresponde por **prefixo** (ou exatamente);
qualquer coisa mais expressiva é uma `RegExp`. Os padrões são testados na
ordem do array e a primeira correspondência vence — o comprimento não importa.

| Padrão | Corresponde a | Não corresponde a |
| ------ | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | esse nome exato e qualquer outro que comece com ele | — |

`'users.*'`, `'*.public'` e `'**'` são strings comuns aqui:
`*` não tem significado especial, portanto `'users.*'` corresponde apenas a um serviço
literalmente chamado `users.*…`. Para "todo o resto", defina
`defaultBackend` — esse é o fallback, e ele se aplica sempre que
nenhum mapeamento explícito e nenhum padrão corresponderem.

Ordem de resolução: `routing.services` (exato, vence imediatamente) →
`routing.patterns` (em ordem) → `defaultBackend`.

Não há forma de função: `routing` recebe `services` e
`patterns`, e um padrão `RegExp` é a válvula de escape para
qualquer coisa que um prefixo não consiga expressar.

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
`QueryLimits` e os hooks do Netron) como uma superfície única de importação ao lado
dos componentes de UI e de guarda de autenticação do Prism:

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

É uma reexportação direta (pass-through) com comportamento idêntico ao
`MultiBackendProvider` de `@omnitron-dev/netron-react` — monte `<PrismProvider>`
separadamente para temas e configurações do Prism.

## Boas práticas {#best-practices}

- **Um `MultiBackendProvider` por aplicação**, montado na raiz.
- **A configuração de roteamento é o contrato.** Componentes não devem
  saber qual backend estão acessando.
- **Alinhe os limites dos backends às responsabilidades lógicas.** Não divida
  arbitrariamente; divida quando escalabilidade / propriedade / ciclo de vida
  realmente diferirem.
- **`AuthenticationClient` compartilhado** entre backends em arquiteturas
  fan-out.
- **`RequireBackendConnection`** para rotas que precisam de um backend
  específico ativo — uma UX de falha rápida supera um estado de carregamento misterioso.
- **Trate a indisponibilidade de um backend onde você puder agir sobre ela.** O
  cliente não redireciona para longe de um backend não íntegro, portanto um
  componente que precise sobreviver à queda de um deles precisa de seu próprio
  fallback.

## Antipadrões {#anti-patterns}

- **`MultiBackendProvider` por rota.** Perde o compartilhamento de conexão
  e o cache; reconecta a cada mudança de rota.
- **`AuthenticationClient` por backend** em uma arquitetura fan-out.
  Múltiplas instâncias, tokens incompatíveis, e o logout não
  se propaga.
- **Um padrão pega-tudo (catch-all).** Não existe sintaxe glob para definir esse tipo de regra, e `defaultBackend` já atua como fallback.
- **Chamar `useService` dentro de `MultiBackendProvider` ou fixar nomes de backends nos componentes.** `useService` destina-se apenas ao `<NetronProvider>` de backend único; dentro de `<MultiBackendProvider>`, faça o roteamento via `useMultiBackend().client.service<T>(name)` ou centralize os nomes de backends em hooks de domínio que envolvam `useBackendService`.

## Veja também {#see-also}

- [netron-react](./react.md) — equivalentes para backend único
- [Gerenciador de autenticação](./auth.md) — autenticação compartilhada entre backends
- [Cache](./caching.md) — cache compartilhado entre backends
- [Transportes](./transports.md) — transporte por backend
