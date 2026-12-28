---
sidebar_position: 7
id: "fr/frontend/netron/auth"
slug: "/fr/docs/frontend/netron/auth"
title: "Client d'authentification"
description: "AuthenticationClient — stockage de jetons, actualisation automatique, synchronisation inter-onglets, délai d'inactivité."
locale: "fr"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Client d'authentification {#auth-client}

:::info
Pour le modèle d'autorisation à l'échelle du framework (chaînes de permission,
ABAC, passerelle RLS), commencez par [Authentification et autorisation](../../auth/index.md).
Cette page constitue la référence du **cycle de vie des jetons** côté navigateur.
:::

`AuthenticationClient` (issu de `@omnitron-dev/netron-browser`)
gère l'état d'authentification côté navigateur : l'emplacement de stockage du jeton,
le moment où l'actualiser, la propagation de la connexion/déconnexion entre les onglets et
le délai d'expiration d'une session inactive.

Vous l'attachez à un client de transport (HTTP ou WebSocket) afin que chaque
appel RPC transporte le jeton et qu'une actualisation se déclenche automatiquement en cas de
réponse 401. Dans les applications React, il est généralement encapsulé par
[`AuthProvider`](./react.md#authentication) de netron-react — mais le client
fonctionne également de manière autonome.

Vérifié par rapport à `packages/netron-browser/src/auth/`.

## Câblage {#wiring}

Passez un `AuthenticationClient` au client de transport. Le
client joint le jeton à chaque requête et le middleware intégré
`auth-error-handler` actualise et relance la requête en cas de 401 :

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

> `AuthenticationClient` est la véritable classe — il n'y a ni
> `AuthManager`, ni `setTokens`, ni `clear()`. Utilisez `setAuth()` /
> `clearAuth()` / `logout()` et `getToken()`.

## Options du constructeur {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tous les champs sont optionnels :

| Option | Par défaut | Notes |
| ------ | ---------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Une instance de `TokenStorage` (voir ci-dessous). **Sécurisé par défaut** — en mémoire, pas dans localStorage. |
| `storageKey` | `'netron_auth_token'` | Raccourci pratique : si `storage` est omis mais que `storageKey` est défini, un `LocalTokenStorage(storageKey)` est créé |
| `autoRefresh` | `true` | Planifier une actualisation avant l'expiration |
| `refreshThreshold` | `5 * 60_000` | Actualiser autant de ms avant `expiresAt` |
| `autoAttach` | `true` | Joindre le jeton aux requêtes sortantes |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Déconnexion automatique en cas d'inactivité |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchroniser la connexion/déconnexion entre les onglets |
| `transport` | — | Une stratégie de transport de jeton (Bearer / Cookie / Hybrid — voir ci-dessous) |

## Backends de stockage {#storage-backends}

`storage` attend une **instance** de `TokenStorage` (et non une chaîne de caractères).
Quatre implémentations sont fournies par `@omnitron-dev/netron-browser` :

| Classe | Persiste après | Cas d'usage |
| ------ | -------------- | ----------- |
| `MemoryTokenStorage` | rien (effacé au rechargement) | **Par défaut.** Sécurité maximale ; l'utilisateur doit se réauthentifier au rechargement |
| `LocalTokenStorage(key?)` | fermeture d'onglet + rechargement | Sessions longue durée ; la plupart des applications |
| `SessionTokenStorage(key?)` | fermeture d'onglet (par onglet) | Option « Ne pas se souvenir de moi » |
| `NoopTokenStorage` | — | Mode cookie — le navigateur conserve un cookie HttpOnly, rien n'est stocké côté client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

L'interface `TokenStorage` comprend `getToken() / setToken() /
removeToken() / hasToken()` ainsi que les méthodes génériques `getValue() / setValue()
/ removeValue()` (le client persiste un contexte sérialisé
aux côtés du jeton).

### Transports de jetons (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

La manière dont le jeton atteint le serveur repose sur une interface extensible
`IClientTokenTransport` (T#176). Passez-en une via `transport` :

| Transport | Envoie | Usage |
| --------- | ------ | ----- |
| `BearerClientTokenTransport` | en-tête `Authorization: Bearer <token>` (+ `?token=` sur WS) | Modèle par défaut par jeton Bearer |
| `CookieClientTokenTransport` | rien — définit `credentials: 'include'` afin que le navigateur envoie le cookie HttpOnly | Authentification par cookie (à associer avec `NoopTokenStorage`) |
| `HybridClientTokenTransport` | les deux — identifiants de cookie + en-tête Bearer | Migration / mode mixte |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Formats de jeton et de résultat {#token--result-shapes}

Après l'authentification, vous transmettez au client un `AuthResult` (le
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
`metadata.accessToken` et le jeton d'actualisation depuis
`metadata.refreshToken`, et utilise `context.token.expiresAt` pour
l'actualisation proactive. Pour un jeton brut (sans résultat complet), utilisez
`setToken(token, context?)` ; l'appel à `setToken` supprime tout jeton d'actualisation précédent
et renouvelle `sessionId` lorsque l'utilisateur ou le jeton opaque change.

## Flux d'actualisation automatique {#auto-refresh-flow}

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

L'actualisation proactive (`autoRefresh` + `refreshThreshold`) couvre la dérive d'horloge
et les réseaux lents ; le middleware réactif `auth-error-handler`
prend en charge les actualisations déclenchées en cours de requête.

### Déduplication des requêtes concurrentes et isolation de session {#concurrent-request-deduplication}

`refreshToken()` ne fusionne les appels concurrents que s'ils partagent le **même
jeton d'actualisation**. Si une déconnexion, un remplacement de session (`setAuth` / `clearAuth`) ou un
changement de jeton survient pendant qu'une actualisation est en cours, `AuthenticationClient` interrompt
le `fetch` obsolète et résout les appelants de l'ancienne actualisation avec
`{ success: false, error: 'Token refresh superseded' }`.

Chaque transition de session incrémente `auth.getSessionRevision()` (les actualisations ordinaires
pour un même utilisateur conservent une révision stable). `HttpClient`, `WebSocketClient`
et `createAuthErrorMiddleware` capturent `auth:revision` avant d'expédier une
requête : si la session change avant l'envoi, l'appel est interrompu avec une erreur
`AbortError` (`'Session changed'`), et un `401` obsolète provenant d'une session précédente
n'efface jamais une session plus récente et ne relance pas de requête dans celle-ci.

### Surveiller les changements de portée d'authentification (`watchAuthScope`) {#watching-auth-scope-changes}

Utilisez `watchAuthScope(auth, onChange)` (exporté depuis
`@omnitron-dev/netron-browser`) pour vider l'état de l'application ou du cache lorsque
l'identité effective ou la portée des droits change, sans tout réinitialiser lors des actualisations
de jeton habituelles à portée identique :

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
token.type, token.issuer, token.audience]`, et se déclenche par prudence sur les
jetons opaques (absence de `sessionId` ou `userId`) ou sur un champ `context.metadata` non vide.
`NetronReactClient` et `MultiBackendClient` connectent automatiquement `watchAuthScope`.

## Synchronisation inter-onglets {#cross-tab-sync}

Avec `crossTabSync: { enabled: true }`, la connexion ou la déconnexion dans un
onglet se propage aux autres via l'événement `storage` (le
client écrit une entrée dans `crossTabSync.syncKey`) :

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
La synchronisation inter-onglets de l'authentification repose sur les événements `storage` ; la fonctionnalité distincte
d'élection de leader WebSocket multi-onglets est indépendante.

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

À l'expiration du délai, le client émet `'inactivity'`, appelle
`onInactivity` (si fourni), puis exécute `clearAuth()`. Abonnez-vous pour réagir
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

`AuthProvider` de netron-react encapsule le cycle de vie de l'authentification et
expose `useAuth()`. La connexion s'effectue via le gestionnaire `onLogin` du
fournisseur ; les composants appellent `login` / `logout` (consultez la
[section d'authentification de netron-react](./react.md#authentication) pour l'API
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
`fallback` (et peut utiliser `redirectTo`) ; `<GuestGuard>` fait l'inverse.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` contrôlent l'accès
via RBAC.

### Contenu restreint par rôle {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` vérifie les `roles` du contexte ; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` couvrent les cas sous forme de tableaux.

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

Ce flux en deux étapes évite d'afficher le champ 2FA dans le formulaire de mot de passe
tant qu'il n'est pas nécessaire. (Avec React, privilégiez `useAuth().login(values)` —
il exécute le `onLogin` du fournisseur et appelle `setAuth` pour vous.)

## Flux de connexion avec WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Le client ne se soucie pas de la source — `setAuth` stocke le
résultat de la même manière quelle que soit la méthode.

## Accès programmatique au jeton (avancé) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Utile pour les appels `fetch` directs en dehors du client RPC (téléversements de
fichiers, SDK tiers) — fusionnez `getAuthHeaders()` dans votre
requête.

## Actualisation personnalisée {#custom-refresh}

`refreshConfig` façonne la requête d'actualisation — utilisez `buildBody` /
`headers` / `method` lorsque l'actualisation n'est pas un simple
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

- **Le stockage par défaut est en mémoire** — sécurisé par défaut. N'activez
  `LocalTokenStorage` que lorsque vous avez besoin de persistance entre
  rechargements, en gardant à l'esprit que les jetons dans localStorage sont accessibles
  à tout script exécuté sur la même origine (XSS = compromission du jeton).
- **Les cookies HttpOnly** sont immunisés contre les failles XSS mais nécessitent une protection
  CSRF — utilisez `CookieClientTokenTransport` + `NoopTokenStorage`
  ainsi que le middleware `csrf` (`createCsrfMiddleware`). Choisissez un seul
  modèle et tenez-vous-y.
- **Ne journalisez jamais les jetons.** Pas même au niveau `debug`.
- **Le délai d'inactivité** est crucial pour les ordinateurs partagés ou publics —
  30 min par défaut ; gardez-le court pour les interfaces d'administration.
- **Les hooks de rotation de jetons** (`auth.on('token-refreshed', …)`) peuvent
  remonter les rotations de session dans un tableau de bord de sécurité.

## Bonnes pratiques {#best-practices}

- **Un seul `AuthenticationClient` par application**, configuré avant qu'aucun appel RPC
  ne soit déclenché.
- **Attachez-le au transport** (`new HttpClient({ url, auth })`)
  afin que les jetons circulent automatiquement ; ajoutez `createAuthErrorMiddleware`
  pour l'actualisation sur 401.
- **Utilisez un véritable `expiresAt`** (via `context.token.expiresAt`
  du résultat) afin que `autoRefresh` se déclenche de manière proactive
  plutôt que de subir une requête en échec par cycle.
- **`crossTabSync: { enabled: true }`** sauf si vous avez une
  raison spécifique de le désactiver.

## Anti-patrons {#anti-patterns}

- **Stocker des jetons à la fois dans les cookies et dans localStorage.** Choisissez un modèle
  de transport unique ; les approches mixtes provoquent des bogues d'actualisation et de nettoyage.
- **Chercher `AuthManager` / `setTokens`.** Ils n'existent pas —
  utilisez `AuthenticationClient` + `setAuth` / `clearAuth`.

## Voir aussi {#see-also}

- [Authentification netron-react](./react.md#authentication) — le fournisseur React + les gardes
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentification en mode cookie](../../auth/index.md) — le modèle par cookie en plateforme fermée
