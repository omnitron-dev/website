---
sidebar_position: 7
id: "pt-br/frontend/netron/auth"
slug: "/pt-br/docs/frontend/netron/auth"
title: "Cliente de autenticação"
description: "AuthenticationClient — armazenamento de tokens, renovação automática, sincronização entre abas e tempo limite de inatividade."
locale: "pt-br"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Cliente de autenticação {#auth-client}

:::info
Para o modelo de autorização de todo o framework (strings de permissão,
ABAC, ponte de RLS), comece em [Autenticação e Autorização](../../auth/index.md).
Esta página é a referência de **ciclo de vida do token** no navegador.
:::

`AuthenticationClient` (de `@omnitron-dev/netron-browser`)
gerencia o estado de autenticação no navegador: onde o token fica armazenado,
quando renová-lo, como propagar login/logout entre abas e
quando encerrar uma sessão ociosa por tempo limite.

Você o conecta a um cliente de transporte (HTTP ou WebSocket) para que toda
chamada RPC transporte o token e uma renovação seja disparada automaticamente em
respostas 401. Em apps React, ele geralmente é envolvido pelo
[`AuthProvider`](./react.md#authentication) do netron-react — mas o cliente
também funciona de forma independente.

Verificado em `packages/netron-browser/src/auth/`.

## Conexão {#wiring}

Passe um `AuthenticationClient` para o cliente de transporte. O
cliente anexa o token a cada requisição e o middleware integrado
`auth-error-handler` renova o token e repete a chamada em respostas 401:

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` é a classe real — não existe
> `AuthManager`, nem `setTokens`, nem `clear()`. Use `setAuth()` /
> `clearAuth()` / `logout()` e `getToken()`.

## Opções do construtor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — todos os campos são opcionais:

| Opção | Padrão | Notas |
| ----- | ------ | ----- |
| `storage` | `new MemoryTokenStorage()` | Uma instância de `TokenStorage` (veja abaixo). **Seguro por padrão** — em memória, não em localStorage. |
| `storageKey` | `'netron_auth_token'` | Conveniência: se `storage` for omitido mas `storageKey` for definido, um `LocalTokenStorage(storageKey)` é criado |
| `autoRefresh` | `true` | Agenda uma renovação antes da expiração |
| `refreshThreshold` | `5 * 60_000` | Renova essa quantidade de ms antes de `expiresAt` |
| `autoAttach` | `true` | Anexa o token às requisições de saída |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Logout automático por inatividade |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sincroniza login/logout entre abas |
| `transport` | — | Uma estratégia de transporte de token (Bearer / Cookie / Híbrido — veja abaixo) |

## Backends de armazenamento {#storage-backends}

`storage` recebe uma **instância** de `TokenStorage` (não uma string).
Quatro implementações vêm incluídas em `@omnitron-dev/netron-browser`:

| Classe | Sobrevive a | Caso de uso |
| ------ | ----------- | ----------- |
| `MemoryTokenStorage` | nada (recarregar limpa) | **Padrão.** Maior segurança; o usuário se autentica novamente ao recarregar |
| `LocalTokenStorage(key?)` | fechar aba + recarregar | Sessões de longa duração; maioria dos apps |
| `SessionTokenStorage(key?)` | fechar aba (por aba) | "Lembrar de mim desativado" |
| `NoopTokenStorage` | — | Modo cookie — o navegador mantém um cookie HttpOnly, nada é armazenado no cliente |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

A interface `TokenStorage` é `getToken() / setToken() /
removeToken() / hasToken()` mais os métodos genéricos `getValue() / setValue()
/ removeValue()` (o cliente persiste um contexto serializado
junto com o token).

### Transportes de token (Bearer / Cookie / Híbrido) {#token-transports-bearer--cookie--hybrid}

A forma como o token chega ao servidor é um
`IClientTokenTransport` (T#176) conectável. Passe um como `transport`:

| Transporte | Envia | Uso |
| ---------- | ----- | --- |
| `BearerClientTokenTransport` | Cabeçalho `Authorization: Bearer <token>` (+ `?token=` no WS) | Modelo padrão de bearer token |
| `CookieClientTokenTransport` | nada — define `credentials: 'include'` para que o navegador envie o cookie HttpOnly | Autenticação em modo cookie (combine com `NoopTokenStorage`) |
| `HybridClientTokenTransport` | ambos — credenciais de cookie + cabeçalho bearer | Migração / modo duplo |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Formatos de token e resultado {#token--result-shapes}

Após a autenticação, você entrega ao cliente um `AuthResult` (o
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

`setAuth(result)` lê o token de acesso em
`metadata.accessToken` e o token de renovação em
`metadata.refreshToken`, e usa `context.token.expiresAt` para
a renovação proativa. Para um token simples (sem resultado completo), use
`setToken(token, context?)`; chamar `setToken` descarta qualquer token de renovação anterior
e rotaciona `sessionId` quando o usuário ou o token opaco muda.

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

### Deduplicação de requisições simultâneas e isolamento de sessão {#concurrent-request-deduplication}

`refreshToken()` agrupa chamadas simultâneas apenas quando elas compartilham o **mesmo
token de renovação**. Se ocorrer logout, substituição de sessão (`setAuth` / `clearAuth`) ou
mudança de token enquanto uma renovação estiver em andamento, o `AuthenticationClient` aborta
o `fetch` substituído e resolve os chamadores da renovação antiga com
`{ success: false, error: 'Token refresh superseded' }`.

Cada transição de sessão incrementa `auth.getSessionRevision()` (renovações comuns
do mesmo usuário mantêm a revisão estável). `HttpClient`, `WebSocketClient`
e `createAuthErrorMiddleware` capturam `auth:revision` antes de despachar uma
requisição: se a sessão mudar antes do envio, a chamada é abortada com um
`AbortError` (`'Session changed'`), e um `401` obsoleto de uma sessão anterior
nunca limpa nem repete em uma sessão mais nova.

### Observando alterações de escopo de autenticação (`watchAuthScope`) {#watching-auth-scope-changes}

Use `watchAuthScope(auth, onChange)` (exportado de
`@omnitron-dev/netron-browser`) para limpar o estado da aplicação ou do cache quando a
identidade efetiva ou o escopo de concessão mudar, sem reiniciar em renovações de token rotineiras
do mesmo escopo:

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
tokens opacos (`sessionId` ou `userId` ausentes) ou `context.metadata` não vazio.
`NetronReactClient` e `MultiBackendClient` conectam `watchAuthScope` automaticamente.

## Sincronização entre abas {#cross-tab-sync}

Com `crossTabSync: { enabled: true }`, o login / logout em uma
aba se propaga para as outras via evento `storage` de armazenamento (o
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

(`enableCrossTabSync()` / `disableCrossTabSync()` alternam isso em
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
no seu app:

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

O `AuthProvider` do netron-react envolve o ciclo de vida de autenticação e
expõe `useAuth()`. O login é executado pelo manipulador `onLogin` do
provedor; os componentes chamam `login` / `logout` (veja a
[seção de autenticação do netron-react](./react.md#authentication) para a
API completa do provedor):

```tsx
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

<AuthProvider
  config={{ refreshEndpoint: '/auth/refresh', storage: 'local', autoRefresh: true }}
  onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
>
  <Outlet />
</AuthProvider>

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

`useAuth()` retorna `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Guardas de rota {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthLayout /></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` renderiza os filhos quando autenticado; caso contrário, renderiza seu
`fallback` (e pode usar `redirectTo`); `<GuestGuard>` é o inverso.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` controlam o acesso
com base em RBAC.

### Conteúdo restrito por papel {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` verifica os `roles` do contexto; `hasAnyRole(roles)`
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
resultado da mesma forma, independentemente do método.

## Acesso programático ao token (avançado) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Útil para chamadas `fetch` diretas fora do cliente RPC (uploads de
arquivos, SDKs de terceiros) — mescle `getAuthHeaders()` na sua
requisição.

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

- **O armazenamento padrão é em memória** — seguro por padrão. Escolha
  `LocalTokenStorage` apenas quando precisar de persistência entre
  recarregamentos, e entenda que tokens no localStorage ficam acessíveis
  a qualquer script na origem (XSS = comprometimento do token).
- **Cookies HttpOnly** são imunes a XSS, mas precisam de proteção contra
  CSRF — use `CookieClientTokenTransport` + `NoopTokenStorage`
  e o middleware `csrf` (`createCsrfMiddleware`). Escolha um
  modelo e siga-o.
- **Não registre tokens em log.** Nem mesmo no nível `debug`.
- **O tempo limite de inatividade** importa para computadores compartilhados ou públicos —
  o padrão é 30 min; mantenha-o curto para superfícies administrativas.
- **Ganchos de rotação de token** (`auth.on('token-refreshed', …)`) podem
  exibir a rotação de sessão em um painel de segurança.

## Boas práticas {#best-practices}

- **Um `AuthenticationClient` por app**, conectado antes que qualquer chamada
  RPC seja disparada.
- **Anexe-o ao transporte** (`new HttpClient({ url, auth })`)
  para que os tokens fluam automaticamente; adicione `createAuthErrorMiddleware`
  para renovação em respostas 401.
- **Use um `expiresAt` real** (via
  `context.token.expiresAt` do resultado) para que `autoRefresh` dispare proativamente
  em vez de falhar uma requisição por ciclo.
- **`crossTabSync: { enabled: true }`** a menos que você tenha um
  motivo específico para não usar.

## Antipadrões {#anti-patterns}

- **Armazenar tokens em cookies e no localStorage ao mesmo tempo.** Escolha um
  modelo de transporte; abordagens mistas causam bugs de renovação e limpeza.
- **Procurar por `AuthManager` / `setTokens`.** Eles não
  existem — use `AuthenticationClient` + `setAuth` / `clearAuth`.

## Veja também {#see-also}

- [Autenticação do netron-react](./react.md#authentication) — o provedor React + guardas
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autenticação em modo cookie](../../auth/index.md) — o modelo de cookie da plataforma fechada
