---
sidebar_position: 8
id: "pt-br/frontend/netron/multi-backend"
slug: "/pt-br/docs/frontend/netron/multi-backend"
title: "Múltiplos backends"
description: "Um frontend, vários servidores Netron — roteamento, hooks e componentes."
locale: "pt-br"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Múltiplos backends {#multi-backend}

Quando o aplicativo se comunica com vários backends Netron — algo típico em uma arquitetura fan-out — você cria um cliente para todos eles e o entrega ao `MultiBackendProvider`.

Duas características decorrem do formato desse cliente e valem a pena ser conhecidas antes dos exemplos. Os backends ficam atrás de **uma única `baseUrl`, separados por caminho** — um gateway com `/auth`, `/media`, `/streams` abaixo dela, e não um cliente por hostname. Além disso, o provider não cria o cliente: ele recebe um cliente que você mesmo criou, razão pela qual o mesmo cliente pode ser usado fora do React (em um worker, em uma etapa de SSR ou em um teste) sem uma segunda configuração.

## Configuração {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

Um padrão de string faz correspondência por **prefixo**, não como glob — veja
[Padrões de roteamento](#routing-patterns). Uma chamada que não corresponde a
nenhum padrão vai para o `defaultBackend`; ela não lança erro.

## Backend padrão {#default-backend}

O `defaultBackend` é para onde vai tudo o que não foi roteado, e na prática ele
é obrigatório — sem ele, o primeiro backend da configuração é usado, o que faz
o fallback depender da ordem das chaves.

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

Tudo o que não corresponder é roteado para o `defaultBackend`. Isso é útil
quando a maioria dos serviços fica em um único backend e alguns poucos são
extraídos.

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

`useBackendService(backend, service)` endereça explicitamente um backend; a
correspondência de padrões do roteador é ignorada. Quando `autoConnect: true` é
passado para `useBackend` ou `useBackendService`, a conexão automática é
interrompida se esse backend já tiver registrado um erro de recusa de conexão
(`backendState?.error`), evitando loops infinitos de reconexão; chame
`connect()` explicitamente para tentar novamente após uma recusa.

## `useService` roteado {#routed-useservice}

Quando você usa a forma roteada, o roteador resolve o backend a partir do nome
do serviço:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

A forma baseada no roteador é recomendada — os componentes não precisam saber em
qual backend um serviço reside; a configuração de roteamento é o contrato.

## Hooks por backend {#per-backend-hooks}

| Hook | Finalidade |
| ---- | ---------- |
| `useBackend(name)` | Obtém o cliente de backend tipado pelo nome |
| `useBackendConnectionState(name)` | Estado de conexão por backend |
| `useBackendService(backend, service)` | Serviço tipado de um backend específico |
| `useBackendQuery(backend, query)` | Consulta em um backend específico |
| `useBackendMutation(backend, mutation)` | Mutação em um backend específico |
| `useAllBackendsConnected()` | Verdadeiro se e somente se todos os backends estiverem conectados |
| `useAnyBackendConnected()` | Verdadeiro se pelo menos um estiver conectado |
| `useMultiBackendContext()` | Valor completo do contexto (avançado) |
| `useMultiBackendConnectionState()` | Estados de conexão de todos os backends |

## Renderização ciente da conexão {#connection-aware-rendering}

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

Use `RequireAllBackends` ou `RequireAnyBackend` para verificar todos os backends no provider. Para um subconjunto nomeado, passe `backends` e `requireAll` para `MultiBackendConnectionAware`. Seus filhos são renderizados assim que a condição selecionada for satisfeita quando você fornece um fallback para o estado desconectado.

## Autenticação por backend {#per-backend-auth}

O campo `auth` de um backend aceita um `AuthenticationClient` que você já criou
ou um `AuthOptions` para que o cliente crie um:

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

Omitir `auth` é a forma de deixar um backend sem autenticação; não existe
`auth: false`.

Compartilhe um `AuthenticationClient` entre backends somente quando eles aceitarem as mesmas credenciais. Atribua clientes separados a identidades separadas. O exemplo mantém o token em memória. Use um adaptador `LocalTokenStorage` explícito quando o aplicativo exigir persistência no navegador.

## Verificações de integridade {#health-checks}

O `BackendPool` — a camada abaixo do cliente — pode consultar periodicamente
seus backends: `enableHealthChecks` (desativado por padrão) e
`healthCheckInterval` (30s). O que isso oferece é **observabilidade, não
comutação automática**.

Nada dentro da biblioteca lê o sinalizador resultante:
`invoke(backend, service, method)` recebe o nome do backend de quem o chama,
portanto não há nenhuma decisão de roteamento a ser alterada pelo resultado da
verificação. Os únicos consumidores são os métodos públicos
`getHealthyBackends()` / `getUnhealthyBackends()` — úteis para um indicador de
status e o ponto ideal para você implementar o failover por conta própria.

Logo, não há mapa de `failover`, política `onUnhealthy` nem fila de
requisições. Uma chamada para um backend que está fora do ar falha como qualquer
outra chamada.

:::note{title="A mesma opção significa outra coisa no servidor"}
O multi-backend do `@omnitron-dev/titan` realmente faz roteamento com base na
integridade — ele ignora backends marcados como não íntegros e possui um
circuit breaker. Mesmo nome de opção, dois pacotes no mesmo monorepo, e é o
pacote do navegador que não toma nenhuma decisão com base nisso.
:::

## Cache compartilhado {#shared-cache}

O mecanismo de consultas do provider possui um único `QueryCache` compartilhado
entre todos os backends, limitado por `cacheOptions`
(`MultiBackendQueryEngineConfig`, que estende `QueryLimits` com `maxConcurrent`
padrão `16` e `maxQueued` padrão `256`). As chaves de cache distinguem as
entradas — inclua o backend na chave (por exemplo,
`['auth', 'users', 'getUser', 'u_42']`) quando o mesmo nome de serviço existir
em mais de um backend.

O `MultiBackendProvider` se inscreve em `client.onQueryScopeChange` (observando
as instâncias configuradas de `AuthenticationClient` e alterações na
configuração dos backends) e também aceita uma prop explícita
`cacheScope?: string | number` para limites em nível de aplicação (como um
tenant, uma organização ou uma revisão de permissões — nunca passe tokens).
Quando o escopo de autenticação ou o `cacheScope` muda, o provider cria um novo
`MultiBackendQueryEngine` sem desconectar nem reabrir conexões de transporte
(`pendingConnections` e a propriedade do transporte permanecem estritamente
vinculadas ao `client`).

Invalidação entre backends — o cliente integrado em ponte invalida sobre o
cache compartilhado:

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

Para JavaScript puro / web workers / SSR:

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

Para acessar um backend pelo nome em vez de usar roteamento, `client.backend('media')` retorna o respectivo `BackendClient`. O `BackendPool` — a camada subjacente — é apenas o registro: `get(name)`, `connect(name)`, `connectAll()`, sem roteamento próprio.

O `MultiBackendProvider` recebe esse mesmo cliente — o roteamento vive no
cliente, e o provider adiciona a integração de assinaturas do React. Essa
separação é o motivo pelo qual o cliente acima funciona sem alterações em um
worker ou em uma etapa de SSR.

## Padrões de roteamento {#routing-patterns}

Não é glob. Um padrão de string faz correspondência por **prefixo** (ou exata);
qualquer coisa mais expressiva usa uma `RegExp`. Os padrões são testados na
ordem do array e a primeira correspondência vence — o comprimento não faz
diferença.

| Padrão | Corresponde a | Não corresponde a |
| ------ | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | esse nome exatamente e qualquer outro que comece com ele | — |

`'users.*'`, `'*.public'` e `'**'` são strings comuns aqui: `*` não tem
significado especial, portanto `'users.*'` corresponde apenas a um serviço cujo
nome comece literalmente com `users.*…`. Para "todo o restante", defina
`defaultBackend` — esse é o fallback, e ele se aplica sempre que nenhum
mapeamento explícito e nenhum padrão corresponderem.

Ordem de resolução: `routing.services` (exata, vence imediatamente) →
`routing.patterns` (em ordem) → `defaultBackend`.

Não existe forma baseada em função: `routing` aceita `services` e `patterns`, e
um padrão `RegExp` é a válvula de escape para qualquer caso que um prefixo não
consiga expressar.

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
`QueryCapacityError`, `QueryLimits` e os hooks do Netron) como uma superfície
única de importação ao lado dos componentes de UI e de guarda de autenticação
do Prism:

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

- **Um `MultiBackendProvider` por aplicativo**, montado na raiz.
- **A configuração de roteamento é o contrato.** Os componentes não devem
  saber qual backend estão acessando.
- **Alinhe os limites dos backends a responsabilidades lógicas.** Não divida
  arbitrariamente; divida quando escalabilidade, propriedade ou ciclo de vida
  realmente diferirem.
- **`AuthenticationClient` compartilhado** entre backends em arquiteturas
  fan-out.
- **`RequireBackendConnection`** para rotas que precisam de um backend
  específico ativo — uma UX de falha rápida é melhor do que um estado de
  carregamento misterioso.
- **Trate a indisponibilidade de um backend onde você puder agir sobre ela.** O
  cliente não redireciona para longe de um backend não íntegro, portanto um
  componente que precise sobreviver à queda de um backend precisa de seu próprio
  fallback.

## Antipadrões {#anti-patterns}

- **`MultiBackendProvider` por rota.** Perde o compartilhamento de conexão e o
  cache; reconecta a cada troca de rota.
- **`AuthenticationClient` por backend** em uma arquitetura fan-out. Gera
  múltiplas instâncias, tokens dessincronizados e o logout não se propaga.
- **Um padrão genérico (catch-all).** Não há suporte a globs para criar esse
  tipo de regra, e o `defaultBackend` já funciona como fallback.
- **Fixar nomes de backends diretamente nos componentes.** Use `useService`
  (roteado) para que os componentes permaneçam agnósticos ao transporte.

## Veja também {#see-also}

- [netron-react](./react.md) — equivalentes para backend único
- [Gerenciador de autenticação](./auth.md) — autenticação compartilhada entre backends
- [Cache](./caching.md) — cache compartilhado entre backends
- [Transportes](./transports.md) — transporte por backend
