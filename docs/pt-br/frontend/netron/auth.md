---
sidebar_position: 7
id: "pt-br/frontend/netron/auth"
slug: "/pt-br/docs/frontend/netron/auth"
title: "Cliente de autenticação"
description: "AuthenticationClient — armazenamento de tokens, renovação automática, sincronização entre abas e tempo limite de inatividade."
locale: "pt-br"
canonicalId: "frontend/netron/auth"
canonicalSha256: "fe1837192dab7ab0"
---

# Cliente de autenticação {#auth-client}

:::info
Para conhecer o modelo de autorização em todo o framework (strings de permissão,
ABAC, ponte com RLS), comece por [Autenticação e Autorização](../../auth/index.md).
Esta página é a referência do **ciclo de vida de tokens** no lado do navegador.
:::

O `AuthenticationClient` (de `@omnitron-dev/netron-browser`)
gerencia o estado de autenticação no navegador: onde o token fica armazenado,
quando renová-lo, como propagar login/logout entre abas e
quando encerrar uma sessão ociosa por tempo limite.

Você o anexa a um cliente de transporte (HTTP ou WebSocket) para que cada
chamada RPC carregue o token, e uma renovação seja disparada automaticamente em respostas
401. Em aplicativos React, ele geralmente é encapsulado pelo [`AuthProvider`](./react.md#authentication)
do netron-react — mas o cliente funciona de forma independente.

Verificado com base em `packages/netron-browser/src/auth/`.

## Conexão {#wiring}

Passe um `AuthenticationClient` para o cliente de transporte. O
cliente anexa o token a cada requisição e o middleware integrado
`auth-error-handler` renova e tenta novamente em caso de 401:

```typescript
import { HttpClient, MiddlewareStage } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { createAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

const auth = new AuthenticationClient({
  storage:          new LocalTokenStorage('platform:token'),
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,                 // refresh 5 min before expiry
  refreshConfig:    { endpoint: '/auth/refresh' },
  inactivityConfig: { timeout: 30 * 60_000 },   // 30 min
  crossTabSync:     { enabled: true },
});

const client = new HttpClient({ url: 'https://api.example.com', auth });

// Refresh-then-retry on 401 (and surface 403 / 429) — must run in ERROR stage:
client.use(
  createAuthErrorMiddleware({
    authClient:        auth,
    onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
  }),
  undefined,
  MiddlewareStage.ERROR,
);

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
try {
  await auth.logout(); // POSTs logoutConfig.endpoint if set, then calls clearAuth()
} finally {
  auth.clearAuth();    // guarantees local sign-out if logoutConfig fetch throws or returns !ok
}
```

> `AuthenticationClient` é a classe real — não existem
> `AuthManager`, `setTokens` nem `clear()`. Use `setAuth()` /
> `clearAuth()` / `logout()` e `getToken()`.

## Opções do construtor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — todos os campos são opcionais:

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `storage` | `new MemoryTokenStorage()` | Uma instância de `TokenStorage` (veja abaixo). **Seguro por padrão** — em memória, não no localStorage. |
| `storageKey` | `'netron_auth_token'` | Conveniência: se `storage` for omitido, mas `storageKey` for definido, uma `LocalTokenStorage(storageKey)` será criada |
| `autoRefresh` | `true` | Agenda uma renovação antes da expiração |
| `refreshThreshold` | `5 * 60_000` | Renova esta quantidade de ms antes de `expiresAt` |
| `autoAttach` | `true` | Anexa o token às requisições enviadas |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Desconexão automática por inatividade |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sincroniza login/logout entre abas |
| `transport` | — | Uma estratégia de transporte de token (Bearer / Cookie / Hybrid — veja abaixo) |

## Backends de armazenamento {#storage-backends}

`storage` recebe uma **instância** de `TokenStorage` (não uma string).
Quatro implementações vêm incluídas em `@omnitron-dev/netron-browser`:

| Classe | Persiste após | Caso de uso |
| ------ | ------------- | ----------- |
| `MemoryTokenStorage` | nada (recarregar limpa) | **Padrão.** Segurança máxima; o usuário se autentica novamente ao recarregar |
| `LocalTokenStorage(key?)` | fechamento da aba + recarregamento | Sessões de longa duração; maioria dos aplicativos |
| `SessionTokenStorage(key?)` | recarregamento (por aba) | "Lembrar de mim" desativado |
| `NoopTokenStorage` | — | Modo cookie — o navegador mantém um cookie HttpOnly, nada é armazenado no cliente |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

A interface `TokenStorage` define `getToken() / setToken() /
removeToken() / hasToken()`, além dos métodos genéricos `getValue() / setValue()
/ removeValue()` (o cliente persiste um contexto serializado
junto com o token). `LocalTokenStorage` e `SessionTokenStorage` operam em modo
melhor esforço: falhas de gravação no armazenamento (como restrições de navegação privada ou
cota excedida) são silenciadas em vez de lançar exceções.

### Transportes de token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

A forma como o token chega ao servidor é definida por um
`IClientTokenTransport` conectável (T#176). Passe uma instância em `transport`:

| Transporte | Envia | Opções / Uso |
| ---------- | ----- | ------------ |
| `BearerClientTokenTransport` | cabeçalho `Authorization: Bearer <token>` (+ `?token=` no WS) | Modelo padrão de bearer token; aceita `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nada — define `credentials: 'include'` para que o navegador envie o cookie HttpOnly | Autenticação em modo cookie (use com `NoopTokenStorage`); aceita `{ credentials? }` |
| `HybridClientTokenTransport` | ambos — credenciais de cookie + cabeçalho bearer | Migração / modo duplo; aceita `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Ressalva sobre renovação e logout no modo cookie"}
Na versão `v0.4.48`, as chamadas `fetch()` integradas de `refreshConfig` e `logoutConfig`
do `AuthenticationClient` **não** encaminham `credentials: 'include'` do `transport`, e
`refreshToken()` retorna imediatamente `{ success: false, error: 'No refresh token available' }`
quando nenhum `refreshToken` mantido no cliente está presente (o que sempre ocorre com
`NoopTokenStorage`). No modo cookie HttpOnly, realize a renovação e o logout por meio de
uma chamada explícita `fetch(..., { credentials: 'include' })` ou chamada RPC e depois invoque
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Formatos de token e resultado {#token--result-shapes}

Após autenticar, você entrega ao cliente um `AuthResult` (o
formato retornado pela tarefa de autenticação do seu servidor):

```typescript
interface AuthResult {
  success:   boolean;
  context?:  AuthContext;            // user identity + roles/permissions
  error?:    string;
  metadata?: Record<string, any>;    // tokens live here: { accessToken, refreshToken, refreshTokenExpiresAt }
}

interface AuthContext {
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];
  token?:       { type: 'bearer' | 'mac' | 'custom'; expiresAt?: Date; issuer?: string; audience?: string[] };
  metadata?:    Record<string, any>;
}
```

`setAuth(result)` é uma operação silenciosa sem efeito (no-op) se `!result.success || !result.context`;
caso contrário, resolve o token de acesso a partir de `metadata.accessToken`, usando como fallback
`metadata.token` e `context.metadata.token`, lê `metadata.refreshToken`
e usa `context.token.expiresAt` para a renovação proativa. Para um token isolado (sem um
resultado completo), use `setToken(token, context?)`: passar uma string vazia chama
`clearAuth()`, atualizações do mesmo usuário preservam o `refreshToken` e o
`sessionId` existentes, e trocar o usuário ou usar um token opaco descarta o
`refreshToken` anterior e rotaciona o `sessionId`.

## Fluxo de renovação automática {#auto-refresh-flow}

```mermaid
sequenceDiagram
  participant App
  participant MW as auth-error-handler
  participant Auth as AuthenticationClient
  participant Server

  App->>Auth: getAuthHeaders()  (attached to every call)
  Note over Auth: a timer fires refreshToken() ~refreshThreshold before expiry
  Auth->>Server: POST refreshConfig.endpoint(refreshToken)
  Server-->>Auth: AuthResult { metadata.accessToken' }
  Auth->>Auth: setAuth(...)  → emits 'token-refreshed'
  App->>Server: invoke with Authorization
  alt 401 from server
    Server--xMW: 401 Unauthorized
    MW->>Auth: refreshToken()
    Auth->>Server: POST refreshConfig.endpoint
    Server-->>Auth: AuthResult { accessToken' }
    MW->>Server: retry invoke
    Server-->>App: 200
  else 200
    Server-->>App: result
  end
```

A renovação proativa (`autoRefresh` + `refreshThreshold`) cobre desvios de relógio
e redes lentas; o middleware reativo `auth-error-handler`
cobre uma renovação que tenha ocorrido no meio de uma requisição.

### Deduplicação de requisições concorrentes e isolamento de sessão {#concurrent-request-deduplication}

`refreshToken()` agrupa chamadas concorrentes apenas quando elas compartilham o **mesmo
refresh token**. Se ocorrer logout, substituição de sessão (`setAuth` / `clearAuth`) ou
mudança de token enquanto uma renovação estiver em andamento, o `AuthenticationClient` aborta
o `fetch` substituído e resolve os chamadores da renovação antiga com
`{ success: false, error: 'Token refresh superseded' }`.

Cada transição de sessão incrementa `auth.getSessionRevision()` (renovações comuns
do mesmo usuário mantêm a revisão estável). `HttpClient`, `WebSocketClient`
e `createAuthErrorMiddleware` capturam `auth:revision` antes de despachar uma
requisição: se a sessão mudar antes do envio, a chamada é abortada com um
`AbortError` (`'Session changed'`), e um `401` obsoleto de uma sessão anterior
nunca limpa nem tenta novamente em uma sessão mais recente.

### Observação de mudanças no escopo de autenticação (`watchAuthScope`) {#watching-auth-scope-changes}

Use `watchAuthScope(auth, onChange)` (exportado de
`@omnitron-dev/netron-browser`) para limpar o estado do aplicativo ou do cache quando a
identidade efetiva ou o escopo de permissões mudar, sem redefinir em renovações rotineiras
de token no mesmo escopo:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` se inscreve em `'authenticated'`, `'unauthenticated'` e
`'cross-tab-sync'`, compara `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` e dispara de forma conservadora em
tokens opacos (sem `sessionId` ou `userId`) ou quando `context.metadata` não está vazio.
`NetronReactClient` e `MultiBackendClient` conectam `watchAuthScope` automaticamente.

## Sincronização entre abas {#cross-tab-sync}

Com `crossTabSync: { enabled: true }`, o login / logout em uma
aba é propagado para as outras por meio do evento `storage` (o
cliente grava um registro em `crossTabSync.syncKey`):

```mermaid
sequenceDiagram
  participant Tab1
  participant LS as localStorage (storage event)
  participant Tab2

  Tab1->>Tab1: setAuth(...)
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: re-read state → emit 'cross-tab-sync'

  Note over Tab1: user signs out
  Tab1->>Tab1: clearAuth()
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: clear local state
```

(`enableCrossTabSync()` / `disableCrossTabSync()` alternam esse comportamento em
tempo de execução.) Em um evento de sincronização entre abas, a aba receptora redefine seu estado local para
não autenticado antes de restaurar do armazenamento e reinicia o temporizador de inatividade.
A sincronização de autenticação entre abas usa eventos `storage`; o recurso separado de eleição de líder WebSocket
entre múltiplas abas não tem relação com isso.

## Tempo limite de inatividade {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Quando o tempo limite expira, o cliente emite `'inactivity'`, chama
`onInactivity` (se fornecido) e depois `clearAuth()`. Inscreva-se para reagir
no seu aplicativo:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Assinatura de eventos {#event-subscriptions}

Inscreva-se com `on(event, handler)` / cancele a inscrição com
`off(event, handler)`. Os seis tipos de evento:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integração com React {#react-integration}

O `AuthProvider` do netron-react encapsula o ciclo de vida de autenticação e
expõe `useAuth()`. O login é executado pelo manipulador `onLogin` do
provedor; os componentes chamam `login` / `logout` (veja a
[seção de autenticação do netron-react](./react.md#authentication) para a
API completa do provedor):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

// Share one AuthenticationClient between NetronReactClient and AuthProvider
// so outgoing RPC calls attach tokens and cache scope clears on auth changes.
const auth = new AuthenticationClient({
  refreshConfig: { endpoint: '/auth/refresh' },
  storage: new LocalTokenStorage(),
  autoRefresh: true,
});
const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  auth: { client: auth },
});

<NetronProvider client={client}>
  <AuthProvider
    client={auth}
    onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
  >
    <Outlet />
  </AuthProvider>
</NetronProvider>

function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();

  if (!isAuthenticated) {
    return <Button onClick={() => login(credentials)}>Sign in</Button>;
  }
  return (
    <Menu>
      <MenuItem disabled>{user?.id}</MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` retorna `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Passe um `AuthenticationClient` existente pela prop `client` do `AuthProvider` quando
compartilhar a autenticação com `NetronReactClient` ou ao configurar
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
ou `crossTabSync` (`AuthConfig` encaminha apenas `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` e `logoutEndpoint`).
`AuthProvider` também aceita os callbacks `onAuthenticated`, `onLogout` e `onError`.
As exportações complementares de `@omnitron-dev/netron-react/auth` incluem
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` e `<Hide>`.

### Guardas de rota {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthCenteredLayout><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` renderiza os filhos quando autenticado; caso contrário, renderiza seu estado `fallback` ou
`loading`, e também aceita props integradas de RBAC/personalizadas (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` é
o inverso. `<RoleGuard role="…">` e `<PermissionGuard permission="…">`
fornecem barreiras dedicadas de RBAC. Observe que `redirectTo` em `AuthGuard` e
`GuestGuard` navega via `window.location.href = redirectTo` (um recarregamento completo
da página em vez de navegação pelo roteador de SPA).

### Conteúdo restrito por função {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` verifica o campo `roles` do contexto; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` cobrem os casos com arrays.

## Fluxo de login com 2FA {#sign-in-flow-with-2fa}

```tsx
async function handleSignIn(values: { email: string; password: string; totpCode?: string }) {
  try {
    const result = await client.invoke('auth', 'signIn', [values]);   // returns AuthResult

    if (result.metadata?.requires2fa) {
      setPendingMfa(true);                  // show 2FA input, call signIn again with totpCode
      return;
    }

    auth.setAuth(result);                   // stores token + context, emits 'authenticated'
    navigate('/');
  } catch (e) {
    form.setError('root', { message: (e as Error).message });
  }
}
```

O fluxo em duas etapas mantém o campo de 2FA fora do formulário de senha
até que seja necessário. (Pelo React, prefira `useAuth().login(values)` —
ele executa o `onLogin` do provedor e chama `setAuth` para você.)

## Fluxo de login com WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

O cliente não se importa com a origem — `setAuth` armazena o
resultado da mesma maneira, independentemente do método.

## Acesso programático ao token (avançado) {#programmatic-token-access-advanced}

```typescript
const state    = auth.getState();              // full AuthState snapshot
const token    = auth.getToken();              // string | undefined (synchronous)
const refresh  = auth.getRefreshToken();       // string | undefined
const isAuth   = auth.isAuthenticated();
const expired  = auth.isTokenExpired();        // plus isRefreshTokenExpired(), needsRefresh()
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
const creds    = auth.getRequestCredentials(); // fetch RequestCredentials from transport
const transport = auth.getTransport();         // configured IClientTokenTransport
```

Use `auth.setRefreshToken(token, expiresAt?)` para atualizar um refresh token
diretamente e chame `auth.destroy()` ao descartar uma instância do cliente para desanexar
seus ouvintes de armazenamento/atividade em `window` e temporizadores. Útil para chamadas `fetch` diretas
fora do cliente RPC (uploads de arquivos, SDKs de terceiros) — mescle
`getAuthHeaders()` e `getRequestCredentials()` na sua requisição.

## Renovação personalizada {#custom-refresh}

`refreshConfig` molda a requisição de renovação — use `buildBody` /
`headers` / `method` quando a renovação não for um simples
`POST { refreshToken }`:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => ({ refreshToken }), // plain object; AuthenticationClient serializes to JSON
  },
});
```

## Considerações de segurança {#security-considerations}

- **O armazenamento padrão é em memória** — seguro por padrão. Opte por
  `LocalTokenStorage` apenas quando precisar de persistência entre
  recarregamentos e entenda que tokens no localStorage ficam acessíveis
  a qualquer script na origem (XSS = comprometimento do token).
- **Cookies HttpOnly** são imunes a XSS, mas exigem proteção contra
  CSRF — use `CookieClientTokenTransport` + `NoopTokenStorage`
  e o middleware `csrf` (`createCsrfMiddleware`). Escolha um
  modelo e siga-o de forma consistente.
- **Não registre tokens em logs.** Nem mesmo no nível `debug`.
- **O tempo limite de inatividade** é importante para computadores compartilhados ou públicos —
  o padrão é 30 min; mantenha-o curto em interfaces administrativas.
- **Hooks de rotação de token** (`auth.on('token-refreshed', …)`) podem
  expor a rotação de sessão em um painel de segurança.

## Boas práticas {#best-practices}

- **Um `AuthenticationClient` por aplicação**, conectado antes de qualquer
  chamada RPC ser disparada.
- **Anexe-o ao transporte** (`new HttpClient({ url, auth })`)
  para que os tokens fluam automaticamente; adicione `createAuthErrorMiddleware`
  para renovação em respostas 401.
- **Use um `expiresAt` real** (por meio de `context.token.expiresAt` do
  resultado) para que `autoRefresh` seja acionado proativamente em vez de
  ocorrer uma requisição com falha por ciclo.
- **`crossTabSync: { enabled: true }`** a menos que você tenha um
  motivo específico para não usá-lo.

## Antipadrões {#anti-patterns}

- **Armazenar tokens tanto em cookies quanto em localStorage.** Escolha apenas um
  modelo de transporte; abordagens mistas causam bugs de renovação e limpeza.
- **Tentar usar `AuthManager` / `setTokens`.** Eles não existem —
  o correto é `AuthenticationClient` + `setAuth` / `clearAuth`.

## Veja também {#see-also}

- [Autenticação com netron-react](./react.md#authentication) — o provider React e os guards
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autenticação em modo cookie](../../auth/index.md) — o modelo de cookies de plataforma fechada
