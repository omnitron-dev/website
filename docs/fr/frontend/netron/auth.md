---
sidebar_position: 7
id: "fr/frontend/netron/auth"
slug: "/fr/docs/frontend/netron/auth"
title: "Client d'authentification"
description: "AuthenticationClient — stockage des jetons, rafraîchissement automatique, synchronisation inter-onglets et expiration pour inactivité."
locale: "fr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Client d'authentification {#auth-client}

:::info
Pour le modèle d'autorisation à l'échelle du framework (chaînes de permissions,
ABAC, passerelle RLS), commencez par [Authentification et autorisation](../../auth/index.md).
Cette page constitue la référence du **cycle de vie des jetons** côté navigateur.
:::

`AuthenticationClient` (issu de `@omnitron-dev/netron-browser`)
gère l'état d'authentification côté navigateur : l'emplacement du jeton,
le moment de son rafraîchissement, la propagation de la connexion et de la déconnexion entre onglets,
ainsi que l'expiration d'une session inactive.

Vous l'attachez à un client de transport (HTTP ou WebSocket) afin que chaque
appel RPC transporte le jeton et qu'un rafraîchissement se déclenche automatiquement en cas
d'erreur 401. Dans les applications React, il est généralement encapsulé par
[`AuthProvider`](./react.md#authentication) de netron-react — mais le client
fonctionne également de manière autonome.

Vérifié par rapport à `packages/netron-browser/src/auth/`.

## Câblage {#wiring}

Passez un `AuthenticationClient` au client de transport. Le
client joint le jeton à chaque requête et le middleware intégré
`auth-error-handler` rafraîchit puis relance la requête en cas de 401 :

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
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

// Refresh-then-retry on 401 (and surface 403 / 429):
client.use(createAuthErrorMiddleware({
  authClient:        auth,
  onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
}));

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` est la véritable classe — il n'existe pas de
> `AuthManager`, ni de `setTokens`, ni de `clear()`. Utilisez `setAuth()` /
> `clearAuth()` / `logout()` et `getToken()`.

## Options du constructeur {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tous les champs sont optionnels :

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `storage` | `new MemoryTokenStorage()` | Une instance de `TokenStorage` (voir ci-dessous). **Sécurisé par défaut** — en mémoire, pas dans localStorage. |
| `storageKey` | `'netron_auth_token'` | Option de commodité : si `storage` est omis mais que `storageKey` est défini, un `LocalTokenStorage(storageKey)` est créé |
| `autoRefresh` | `true` | Planifie un rafraîchissement avant l'expiration |
| `refreshThreshold` | `5 * 60_000` | Rafraîchit autant de millisecondes avant `expiresAt` |
| `autoAttach` | `true` | Joint le jeton aux requêtes sortantes |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Déconnexion automatique en cas d'inactivité |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronise la connexion et la déconnexion entre les onglets |
| `transport` | — | Une stratégie de transport de jeton (Bearer / Cookie / Hybride — voir ci-dessous) |

## Backends de stockage {#storage-backends}

`storage` attend une **instance** de `TokenStorage` (pas une chaîne de caractères).
Quatre implémentations sont fournies par `@omnitron-dev/netron-browser` :

| Classe | Persistance | Cas d'usage |
| ------ | ----------- | ----------- |
| `MemoryTokenStorage` | aucune (effacé au rechargement) | **Par défaut.** Sécurité maximale ; l'utilisateur se réauthentifie au rechargement |
| `LocalTokenStorage(key?)` | fermeture d'onglet + rechargement | Sessions longue durée ; la plupart des applications |
| `SessionTokenStorage(key?)` | fermeture d'onglet (par onglet) | Option « Rester connecté » désactivée |
| `NoopTokenStorage` | — | Mode cookie — le navigateur détient un cookie HttpOnly, rien n'est stocké côté client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

L'interface `TokenStorage` comprend `getToken() / setToken() /
removeToken() / hasToken()` ainsi que les méthodes génériques `getValue() / setValue()
/ removeValue()` (le client persiste un contexte sérialisé
aux côtés du jeton).

### Transports de jeton (Bearer / Cookie / Hybride) {#token-transports-bearer--cookie--hybrid}

La manière dont le jeton atteint le serveur repose sur une interface extensible
`IClientTokenTransport` (T#176). Passez-en une instance via `transport` :

| Transport | Envoie | Usage |
| --------- | ------ | ----- |
| `BearerClientTokenTransport` | En-tête `Authorization: Bearer <token>` (+ `?token=` sur WS) | Modèle par défaut par jeton Bearer |
| `CookieClientTokenTransport` | rien — définit `credentials: 'include'` afin que le navigateur envoie le cookie HttpOnly | Authentification en mode cookie (à associer à `NoopTokenStorage`) |
| `HybridClientTokenTransport` | les deux — identifiants par cookie + en-tête Bearer | Migration / mode double |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Formats des jetons et résultats {#token--result-shapes}

Après l'authentification, vous fournissez au client un `AuthResult` (le
format renvoyé par la tâche d'authentification de votre serveur) :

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

`setAuth(result)` lit le jeton d'accès depuis
`metadata.accessToken` et le jeton de rafraîchissement depuis
`metadata.refreshToken`, puis utilise `context.token.expiresAt` pour
le rafraîchissement proactif. Pour un jeton brut (sans résultat complet), utilisez
`setToken(token, context?)`.

## Flux de rafraîchissement automatique {#auto-refresh-flow}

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

Le mode proactif (`autoRefresh` + `refreshThreshold`) couvre le décalage d'horloge
et les réseaux lents ; le middleware réactif `auth-error-handler`
couvre un rafraîchissement survenu en cours de requête.

### Déduplication des requêtes concurrentes {#concurrent-request-deduplication}

`refreshToken()` fusionne les appels concurrents via une seule promesse partagée
`refreshPromise` — plusieurs requêtes recevant simultanément un 401
partagent un unique appel de rafraîchissement au lieu de toutes solliciter le point de terminaison.

## Synchronisation inter-onglets {#cross-tab-sync}

Avec `crossTabSync: { enabled: true }`, une connexion ou une déconnexion dans un
onglet se propage aux autres via l'événement `storage` (le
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

(`enableCrossTabSync()` / `disableCrossTabSync()` permettent de l'activer ou de la désactiver à
l'exécution.) La synchronisation d'authentification inter-onglets utilise les événements `storage` ; la fonctionnalité distincte
d'élection de leader WebSocket multi-onglets est sans rapport.

## Expiration pour inactivité {#inactivity-timeout}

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
`onInactivity` (s'il est fourni), puis exécute `clearAuth()`. Abonnez-vous pour réagir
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

`AuthProvider` de netron-react encapsule le cycle de vie d'authentification et
expose `useAuth()`. La connexion passe par le gestionnaire `onLogin` du
fournisseur ; les composants appellent `login` / `logout` (voir la
[section auth de netron-react](./react.md#authentication) pour l'API
complète du fournisseur) :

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

`useAuth()` renvoie `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Gardes de route {#route-guards}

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

`<AuthGuard>` affiche ses enfants lorsque l'utilisateur est authentifié, sinon son
`fallback` (et peut effectuer une redirection via `redirectTo`) ; `<GuestGuard>` fait l'inverse.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` contrôlent l'accès
selon le RBAC.

### Contenu filtré par rôle {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` vérifie les `roles` du contexte ; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` couvrent les cas avec tableaux de rôles.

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

Le flux en deux étapes évite d'afficher le champ 2FA dans le formulaire de mot de passe
tant qu'il n'est pas nécessaire. (Avec React, préférez `useAuth().login(values)` —
il exécute le `onLogin` du fournisseur et appelle `setAuth` pour vous.)

## Flux de connexion avec WebAuthn / clé d'accès {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Le client ne se soucie pas de la source — `setAuth` stocke le
résultat de la même manière quelle que soit la méthode utilisée.

## Accès programmatique au jeton (avancé) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Utile pour des appels `fetch` directs en dehors du client RPC (téléversement de
fichiers, SDK tiers) — fusionnez `getAuthHeaders()` dans votre
requête.

## Rafraîchissement personnalisé {#custom-refresh}

`refreshConfig` façonne la requête de rafraîchissement — utilisez `buildBody` /
`headers` / `method` lorsque le rafraîchissement n'est pas un simple
`POST { refreshToken }` :

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => JSON.stringify({ refreshToken }),
  },
});
```

## Considérations de sécurité {#security-considerations}

- **Le stockage par défaut est en mémoire** — sécurisé par défaut. N'activez
  `LocalTokenStorage` que lorsque vous avez besoin de persistance entre
  rechargements, et gardez à l'esprit que les jetons dans localStorage sont accessibles
  par tout script sur l'origine (XSS = compromission du jeton).
- **Les cookies HttpOnly** sont immunisés contre les failles XSS mais nécessitent une protection
  CSRF — utilisez `CookieClientTokenTransport` + `NoopTokenStorage`
  ainsi que le middleware `csrf` (`createCsrfMiddleware`). Choisissez un seul
  modèle et tenez-vous-y.
- **Ne journalisez jamais les jetons.** Pas même au niveau `debug`.
- **Le délai d'inactivité** est essentiel sur les ordinateurs partagés ou publics —
  30 min par défaut ; gardez-le court pour les interfaces d'administration.
- **Les hooks de rotation de jeton** (`auth.on('token-refreshed', …)`) permettent de
  remonter la rotation des sessions dans un tableau de bord de sécurité.

## Bonnes pratiques {#best-practices}

- **Un seul `AuthenticationClient` par application**, câblé avant que le moindre appel
  RPC ne soit émis.
- **Attachez-le au transport** (`new HttpClient({ url, auth })`)
  pour que les jetons circulent automatiquement ; ajoutez `createAuthErrorMiddleware`
  pour le rafraîchissement sur 401.
- **Utilisez un véritable `expiresAt`** (via le champ
  `context.token.expiresAt` du résultat) afin qu'`autoRefresh` se déclenche de manière proactive
  au lieu de provoquer une requête en échec par cycle.
- **`crossTabSync: { enabled: true }`** sauf si vous avez une
  raison précise de ne pas l'utiliser.

## Anti-patrons {#anti-patterns}

- **Stocker les jetons à la fois dans les cookies et dans localStorage.** Choisissez un seul
  modèle de transport ; les approches mixtes provoquent des bogues de rafraîchissement et d'effacement.
- **Chercher `AuthManager` / `setTokens`.** Ces symboles n'existent
  pas — il s'agit de `AuthenticationClient` + `setAuth` / `clearAuth`.

## Voir aussi {#see-also}

- [Authentification netron-react](./react.md#authentication) — le fournisseur React + les gardes
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentification en mode cookie](../../auth/index.md) — le modèle par cookie de la plateforme fermée
