---
sidebar_position: 7
id: "fr/frontend/netron/auth"
slug: "/fr/docs/frontend/netron/auth"
title: "Client d'authentification"
description: "AuthenticationClient — stockage de jetons, renouvellement automatique, synchronisation inter-onglets, délai d'inactivité."
locale: "fr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "ac2e09d3fc88d51f"
---

# Client d'authentification {#auth-client}

:::info
Pour le modèle d'autorisation à l'échelle du framework (chaînes de permissions,
ABAC, passerelle RLS), commencez par [Authentification et autorisation](../../auth/index.md).
Cette page constitue la référence côté navigateur pour le **cycle de vie des jetons**.
:::

`AuthenticationClient` (issu de `@omnitron-dev/netron-browser`)
gère l'état d'authentification côté navigateur : l'emplacement du jeton,
le moment de son renouvellement, la propagation des connexions/déconnexions entre onglets et
l'expiration d'une session inactive.

Vous l'attachez à un client de transport (HTTP ou WebSocket) afin que chaque
appel RPC transporte le jeton et qu'un renouvellement se déclenche automatiquement en cas d'erreur
401. Dans les applications React, il est généralement encapsulé par le composant
[`AuthProvider`](./react.md#authentication) de netron-react — mais le client
fonctionne également de manière autonome.

Vérifié par rapport à `packages/netron-browser/src/auth/`.

## Câblage {#wiring}

Passez une instance de `AuthenticationClient` au client de transport. Le
client joint le jeton à chaque requête et le middleware intégré
`auth-error-handler` renouvelle le jeton et réessaie en cas d'erreur 401 :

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

> `AuthenticationClient` est la véritable classe — il n'existe ni
> `AuthManager`, ni `setTokens`, ni `clear()`. Utilisez `setAuth()` /
> `clearAuth()` / `logout()` et `getToken()`.

## Options du constructeur {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tous les champs sont optionnels :

| Option | Par défaut | Notes |
| ------ | ---------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Une instance de `TokenStorage` (voir ci-dessous). **Sécurisé par défaut** — en mémoire, pas dans localStorage. |
| `storageKey` | `'netron_auth_token'` | Option de commodité : si `storage` est omis mais que `storageKey` est défini, un `LocalTokenStorage(storageKey)` est créé |
| `autoRefresh` | `true` | Planifie un renouvellement avant l'expiration |
| `refreshThreshold` | `5 * 60_000` | Renouvelle autant de millisecondes avant `expiresAt` |
| `autoAttach` | `true` | Joint le jeton aux requêtes sortantes |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Déconnexion automatique pour cause d'inactivité |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronise la connexion/déconnexion entre les onglets |
| `transport` | — | Une stratégie de transport de jeton (Bearer / Cookie / Hybrid — voir ci-dessous) |

## Backends de stockage {#storage-backends}

`storage` attend une **instance** de `TokenStorage` (et non une chaîne de caractères).
Quatre implémentations sont fournies par `@omnitron-dev/netron-browser` :

| Classe | Persistance | Cas d'usage |
| ------ | ----------- | ----------- |
| `MemoryTokenStorage` | aucune (effacé au rechargement) | **Par défaut.** Sécurité maximale ; l'utilisateur doit se réauthentifier au rechargement |
| `LocalTokenStorage(key?)` | fermeture d'onglet + rechargement | Sessions longue durée ; la plupart des applications |
| `SessionTokenStorage(key?)` | fermeture d'onglet (par onglet) | « Ne pas se souvenir de moi » |
| `NoopTokenStorage` | — | Mode cookie — le navigateur conserve un cookie HttpOnly, rien n'est stocké côté client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

L'interface `TokenStorage` expose `getToken() / setToken() /
removeToken() / hasToken()` ainsi que les méthodes génériques `getValue() / setValue()
/ removeValue()` (le client persiste un contexte sérialisé
aux côtés du jeton). `LocalTokenStorage` et `SessionTokenStorage` fonctionnent
au mieux : les échecs d'écriture en stockage (tels que les restrictions de navigation privée ou
un quota dépassé) sont ignorés silencieusement au lieu de lever une exception.

### Transports de jeton (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

La manière dont le jeton atteint le serveur repose sur un composant interchangeable
`IClientTokenTransport` (T#176). Passez-en un via l'option `transport` :

| Transport | Envoie | Options / Utilisation |
| --------- | ------ | --------------------- |
| `BearerClientTokenTransport` | En-tête `Authorization: Bearer <token>` (+ `?token=` sur WS) | Modèle par défaut par jeton Bearer ; accepte `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | rien — définit `credentials: 'include'` afin que le navigateur envoie le cookie HttpOnly | Authentification en mode cookie (à associer avec `NoopTokenStorage`) ; accepte `{ credentials? }` |
| `HybridClientTokenTransport` | les deux — identifiants de cookie + en-tête Bearer | Migration / double mode ; accepte `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Mise en garde sur le renouvellement et la déconnexion en mode cookie"}
Dans la version `v0.4.51`, les appels `fetch()` intégrés à `refreshConfig` et `logoutConfig`
de `AuthenticationClient` ne transmettent **pas** l'option `credentials: 'include'` de `transport`, et
`refreshToken()` renvoie immédiatement `{ success: false, error: 'No refresh token available' }`
lorsqu'aucun `refreshToken` détenu côté client n'est présent (ce qui est toujours le cas avec
`NoopTokenStorage`). En mode cookie HttpOnly, effectuez le renouvellement et la déconnexion via
un appel explicite à `fetch(..., { credentials: 'include' })` ou un appel RPC, puis invoquez
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Structures des jetons et des résultats {#token--result-shapes}

Après l'authentification, vous transmettez au client un `AuthResult` (la
structure renvoyée par la tâche d'authentification de votre serveur) :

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

`setAuth(result)` reste sans effet silencieusement si `!result.success || !result.context` ;
sinon, il résout le jeton d'accès depuis `metadata.accessToken`, avec repli sur
`metadata.token` puis `context.metadata.token`, lit `metadata.refreshToken`,
et utilise `context.token.expiresAt` pour le renouvellement proactif. Pour un jeton seul (sans
résultat complet), utilisez `setToken(token, context?)` : passer une chaîne vide appelle
`clearAuth()`, les mises à jour pour un même utilisateur conservent les `refreshToken` et
`sessionId` existants, tandis qu'un changement d'utilisateur ou un jeton opaque supprime le
`refreshToken` précédent et effectue une rotation de `sessionId`.

## Flux de renouvellement automatique {#auto-refresh-flow}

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

Le renouvellement proactif (`autoRefresh` + `refreshThreshold`) couvre les décalages d'horloge
et les réseaux lents ; le middleware réactif `auth-error-handler`
prend en charge un renouvellement déclenché en cours de requête.

### Déduplication des requêtes concurrentes et isolation de session {#concurrent-request-deduplication}

`refreshToken()` fusionne les appels concurrents uniquement lorsqu'ils partagent le **même
jeton de renouvellement**. Si une déconnexion, un remplacement de session (`setAuth` / `clearAuth`) ou un
changement de jeton survient pendant qu'un renouvellement est en cours, `AuthenticationClient` interrompt le
`fetch` obsolète et résout les appelants de l'ancien renouvellement avec
`{ success: false, error: 'Token refresh superseded' }`.

Chaque transition de session incrémente `auth.getSessionRevision()` (les renouvellements ordinaires
d'un même utilisateur maintiennent la révision stable). `HttpClient`, `WebSocketClient`
et `createAuthErrorMiddleware` capturent `auth:revision` avant d'expédier une
requête : si la session change avant l'envoi, l'appel est interrompu avec une
`AbortError` (`'Session changed'`), et une réponse `401` périmée provenant d'une session précédente
n'efface jamais et ne relance jamais une requête dans une session plus récente.

### Surveillance des changements de portée d'authentification (`watchAuthScope`) {#watching-auth-scope-changes}

Utilisez `watchAuthScope(auth, onChange)` (exporté depuis
`@omnitron-dev/netron-browser`) pour vider l'état de l'application ou du cache lorsque
l'identité effective ou la portée des autorisations change, sans réinitialisation lors des renouvellements
de jetons courants à portée identique :

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` s'abonne à `'authenticated'`, `'unauthenticated'` et
`'cross-tab-sync'`, compare `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]`, et se déclenche par prudence sur
les jetons opaques (`sessionId` ou `userId` manquant) ou lorsque `context.metadata` n'est pas vide.
`NetronReactClient` et `MultiBackendClient` raccordent `watchAuthScope` automatiquement.

## Synchronisation inter-onglets {#cross-tab-sync}

Avec `crossTabSync: { enabled: true }`, la connexion ou la déconnexion dans un
onglet se propage aux autres via l'événement `storage` du stockage (le
client écrit un enregistrement dans `crossTabSync.syncKey`) :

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

(`enableCrossTabSync()` / `disableCrossTabSync()` permettent de l'activer/désactiver à
l'exécution.) Lors d'un événement de synchronisation inter-onglets, l'onglet récepteur réinitialise son état local à
non authentifié avant de le restaurer depuis le stockage, et réinitialise le minuteur d'inactivité.
La synchronisation d'authentification inter-onglets utilise les événements `storage` ; la fonctionnalité distincte d'élection du leader WebSocket multi-onglets est sans rapport.

## Délai d'inactivité {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Lorsque le délai expire, le client émet `'inactivity'`, appelle
`onInactivity` (s'il est fourni), puis `clearAuth()`. Abonnez-vous pour réagir
dans votre application :

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Abonnements aux événements {#event-subscriptions}

Abonnez-vous avec `on(event, handler)` / désabonnez-vous avec
`off(event, handler)`. Les six types d'événements :

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Intégration React {#react-integration}

Le composant `AuthProvider` de netron-react encapsule le cycle de vie d'authentification et
expose `useAuth()`. La connexion passe par le gestionnaire `onLogin` du fournisseur ;
les composants appellent `login` / `logout` (voir la
[section d'authentification de netron-react](./react.md#authentication) pour l'API
complète du fournisseur) :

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

`useAuth()` renvoie `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Passez une instance existante de `AuthenticationClient` via la prop `client` de `AuthProvider` lorsque
vous partagez l'authentification avec `NetronReactClient` ou lors de la configuration de
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`,
ou `crossTabSync` (`AuthConfig` ne transmet que `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` et `logoutEndpoint`).
`AuthProvider` accepte également les callbacks `onAuthenticated`, `onLogout` et `onError`.
Les exports compagnons de `@omnitron-dev/netron-react/auth` incluent
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` et `<Hide>`.

### Gardes de route {#route-guards}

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

`<AuthGuard>` affiche ses enfants lorsque l'utilisateur est authentifié, sinon son `fallback` ou
son état `loading`, et accepte également des props RBAC intégrées ou personnalisées (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`) ; `<GuestGuard>` fait
l'inverse. `<RoleGuard role="…">` et `<PermissionGuard permission="…">`
fournissent des gardes RBAC dédiés. Notez que `redirectTo` sur `AuthGuard` et
`GuestGuard` navigue via `window.location.href = redirectTo` (un rechargement complet de la page
plutôt qu'une navigation via le routeur SPA).

### Contenu conditionné par rôle {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` vérifie les `roles` du contexte ; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` couvrent les cas avec plusieurs rôles sous forme de tableau.

## Flux de connexion avec 2FA {#sign-in-flow-with-2fa}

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

Le flux en deux étapes garde le champ 2FA hors du formulaire de mot de passe
jusqu'à ce qu'il soit nécessaire. (Avec React, privilégiez `useAuth().login(values)` —
il exécute le `onLogin` du fournisseur et appelle `setAuth` pour vous.)

## Flux de connexion avec WebAuthn / clé d'accès {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Le client ne se soucie pas de la source — `setAuth` enregistre le
résultat de la même manière, quelle que soit la méthode utilisée.

## Accès programmatique au jeton (avancé) {#programmatic-token-access-advanced}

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

Utilisez `auth.setRefreshToken(token, expiresAt?)` pour mettre à jour un jeton de renouvellement
directement, et appelez `auth.destroy()` lors de la libération d'une instance de client pour détacher
ses écouteurs de stockage/d'activité sur `window` et ses minuteurs. Utile pour les appels `fetch` directs
en dehors du client RPC (téléversements de fichiers, SDK tiers) — fusionnez
`getAuthHeaders()` et `getRequestCredentials()` dans votre requête.

## Renouvellement personnalisé {#custom-refresh}

`refreshConfig` façonne la requête de renouvellement — utilisez `buildBody` /
`headers` / `method` lorsque le renouvellement n'est pas un simple
`POST { refreshToken }` :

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

## Considérations de sécurité {#security-considerations}

- **Le stockage par défaut est en mémoire** — sécurisé par défaut. N'optez pour
  `LocalTokenStorage` que lorsque vous avez besoin de persistance entre les
  rechargements, et gardez à l'esprit que les jetons dans localStorage sont accessibles
  par tout script sur la même origine (XSS = compromission du jeton).
- **Les cookies HttpOnly** sont immunisés contre les failles XSS mais nécessitent une protection
  CSRF — utilisez `CookieClientTokenTransport` + `NoopTokenStorage`
  et le middleware `csrf` (`createCsrfMiddleware`). Choisissez un seul
  modèle et tenez-vous-y.
- **Ne journalisez pas les jetons.** Même au niveau `debug`.
- **Le délai d'inactivité** est important pour les ordinateurs partagés ou publics —
  30 min par défaut ; gardez-le court pour les interfaces d'administration.
- **Les hooks de rotation de jetons** (`auth.on('token-refreshed', …)`) peuvent
  remonter la rotation de session dans un tableau de bord de sécurité.

## Bonnes pratiques {#best-practices}

- **Un seul `AuthenticationClient` par application**, configuré avant le
  déclenchement de tout appel RPC.
- **Associez-le au transport** (`new HttpClient({ url, auth })`)
  afin que les jetons soient transmis automatiquement ; ajoutez `createAuthErrorMiddleware`
  pour le rafraîchissement sur erreur 401.
- **Utilisez un véritable `expiresAt`** (via le champ
  `context.token.expiresAt` du résultat) afin qu'`autoRefresh` se déclenche de manière proactive
  au lieu de provoquer une requête en échec par cycle.
- **`crossTabSync: { enabled: true }`** sauf si vous avez une
  raison particulière de ne pas l'activer.

## Anti-modèles {#anti-patterns}

- **Stocker les jetons à la fois dans les cookies et dans localStorage.** Choisissez un seul
  modèle de transport ; les approches mixtes provoquent des bugs de rafraîchissement / d'effacement.
- **Tenter d'utiliser `AuthManager` / `setTokens`.** Ceux-ci n'existent
  pas — il s'agit d'`AuthenticationClient` + `setAuth` / `clearAuth`.

## Voir aussi {#see-also}

- [Authentification netron-react](./react.md#authentication) — le fournisseur React + les gardes
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentification en mode cookie](../../auth/index.md) — le modèle de cookie de plateforme fermée
