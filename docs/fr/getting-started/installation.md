---
sidebar_position: 1
id: "fr/getting-started/installation"
slug: "/fr/docs/getting-started/installation"
title: "Guide d’installation"
description: "N’installez que ce dont vous avez besoin. Netron côté serveur est inclus dans Titan ; le client navigateur fait l’objet d’un paquet distinct."
locale: "fr"
canonicalId: "getting-started/installation"
canonicalSha256: "5f273109719e1ae2"
---

# Guide d’installation {#installation}

[Configurez le registre du projet](./package-registry.md#project) sur `https://registry.omnitron.dev/`. Il distribue les paquets Omnitron et sert de proxy pour les dépendances tierces. Vous pouvez les installer sans vous connecter.

Choisissez un paquet ci-dessous ou suivez le [guide de démarrage rapide](./quickstart.md).

| Tâche | Paquet | Ce que vous obtenez |
| --- | --- | --- |
| Exécuter un service | `@omnitron-dev/titan` | Netron côté serveur via HTTP, WebSocket, TCP et sockets Unix |
| L’appeler depuis un navigateur | `@omnitron-dev/netron-browser` | Un client utilisable avec n’importe quel framework d’interface utilisateur |
| Ajouter des hooks React | `@omnitron-dev/netron-react` | Fournisseurs, hooks et intégration de cache pour le client navigateur |
| Gérer les processus et les stacks | `@omnitron-dev/omnitron` | La CLI et le démon |

## Prérequis {#prerequisites}

| Outil | Version | Raison |
| ---- | ------- | --- |
| **Node.js pour Titan** | 22+ | Exécute les services Titan principaux dans le guide de démarrage rapide. |
| **Node.js pour Lumen, `netron-react` et `testing`** | 22.12+ | `engines.node: ">=22.12.0"` déclaré sur les paquets Lumen, `titan-lumen`, `netron-react` et `@omnitron-dev/testing`. |
| **Node.js pour Omnitron** | 22.14+ sur 22.x, 23.6+ sur 23.x, ou 24+ | Le démon et la CLI utilisent SQLite via un binding natif Node-API 10. |
| **pnpm** | 12.31.0 | Utilisez la version épinglée dans `packageManager` du dépôt de la plateforme. Le site de documentation possède sa propre version épinglée. Le guide de démarrage rapide utilise npm. |
| **TypeScript** | Compilateur natif 7.x | Les builds depuis les sources utilisent `tsc` natif. Les bibliothèques qui consomment la Compiler API utilisent le paquet de compatibilité TypeScript 6 épinglé. |
| **Bun** (optionnel) | 1.2+ | Les applications Titan (`engines.bun: ">=1.2.0"`) peuvent s’exécuter sur Bun ; le démon Omnitron requiert Node. |
| **Deno** (optionnel) | 2.x | Les applications Titan peuvent s’exécuter sur Deno ; le démon Omnitron requiert Node. |
| **Docker** (optionnel) | dernière version | Requis pour le provisionnement avec `omnitron infra`. |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Le framework backend. **C’est le seul paquet requis pour développer un service Titan.** Netron côté serveur — y compris chaque transport — est déjà inclus.

```bash
pnpm add @omnitron-dev/titan
```

Imports par sous-chemin (utilisez n’importe lequel — ils font tous partie du seul paquet `@omnitron-dev/titan`) :

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Pour un descripteur partagé avec des clients navigateur ou React, ajoutez `@omnitron-dev/netron-protocol` au paquet de contrat et importez-en `ServiceDescriptor`. Le descripteur associe le nom réseau et la version à l’interface du service. [Contrats de service](../titan/netron/services.md)

Les points d’entrée publics de Titan incluent les suivants.

| Sous-chemin | Contenu |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, et exactement neuf décorateurs réexportés depuis `/decorators` : `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **Ce n’est pas** un import racine pour tout — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` et les autres se trouvent uniquement dans `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, et les interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | La *mécanique* du cycle de vie : `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Les interfaces que vous implémentez se trouvent dans `/application` |
| `@omnitron-dev/titan/decorators` | Tous les décorateurs principaux (`@Service`, `@Public`, `@Validate`, `@Memoize`, etc.) |
| `@omnitron-dev/titan/netron` | **API Netron serveur** — pairs, services, descripteurs |
| `@omnitron-dev/titan/netron/transport/http` | Transport serveur HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transport serveur WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transport serveur TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transport serveur par socket Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware du transport HTTP (auth, limitation de débit, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, vérification JWT, mappage de contexte RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Routage multi-backend côté serveur |
| `@omnitron-dev/titan/nexus` | Primitives du conteneur d’injection de dépendances (DI) |
| `@omnitron-dev/titan/validation` | Réexport de zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` se trouve dans `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (intégré) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (intégré) |
| `@omnitron-dev/titan/module/rls` | Décorateurs RLS |
| `@omnitron-dev/titan/errors` | Fabriques `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Instantanés de diagnostic à l’exécution et utilitaires d’inspection |
| `@omnitron-dev/titan/types` | Exports publics uniquement de types |
| `@omnitron-dev/titan/utils` | Utilitaires internes |
| `@omnitron-dev/titan/tracing` | Primitives de traçage de type OpenTelemetry |

Le tree-shaking fonctionne sur chaque sous-chemin. Les bundles de production n’importent que le périmètre minimal dont ils ont besoin.

## Modules backend optionnels {#backend-modules-optional-14-packages}

Installez les modules utilisés par votre application et maintenez-les sur la version sélectionnée pour Titan. Par exemple, une application qui expose des sondes de disponibilité et enregistre des séries temporelles peut installer ensemble les modules de santé et de métriques.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

Le [catalogue des modules Titan](../titan/modules) répertorie les paquets publiés, leurs points d’intégration et les pilotes supplémentaires qu’ils requièrent.

## Client navigateur — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Client RPC agnostique de tout framework pour le navigateur.** Fonctionne avec n’importe quel frontend — JS natif, React, Vue, Svelte, Solid, Angular, Lit, JS pur dans un Web Worker, processus de rendu Electron, etc.

```bash
pnpm add @omnitron-dev/netron-browser
```

Utilisez-le directement (sans framework) :

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Inclut :

- Transports HTTP + WebSocket avec reconnexion automatique.
- Pipeline de middleware (authentification, nouvelle tentative, cache, disjoncteur, traçage).
- `AuthenticationClient` avec rafraîchissement de jeton et synchronisation inter-onglets.
- `BackendPool` pour le routage multi-backend.
- Cache LRU avec stratégie stale-while-revalidate.
- Erreurs typées transmises intactes depuis le serveur.

Sous-chemins :

| Sous-chemin | Contenu |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Racine — `createClient`, `watchAuthScope`, `AuthenticationClient`, stockage de jetons et transports |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` avec chargement paresseux par transport |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` et `createMultiBackendClient` avec chargement paresseux par transport |
| `@omnitron-dev/netron-browser/client/http` | Client de transport HTTP autonome `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Client de transport WebSocket autonome `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tous les middlewares intégrés et `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Hiérarchie d’erreurs typées (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Encodeurs/décodeurs de paquets réseau et types |
| `@omnitron-dev/netron-browser/types` | Types TypeScript pour le client, l’authentification, le transport et le multi-backend |
| `@omnitron-dev/netron-browser/utils` | Utilitaires pour le client navigateur |

→ Référence complète : [netron-browser](../frontend/netron/browser.md).

### Quand s’en passer {#when-youd-skip-this}

- Votre client n’est pas un navigateur. À l’intérieur d’une autre application Titan (Node / Bun / Deno), utilisez `@omnitron-dev/titan/netron` directement — les API serveur et client Node partagent la même forme.

## Liaisons React — `@omnitron-dev/netron-react` (uniquement pour les applications React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooks React, fournisseurs et intégration de cache au-dessus de `netron-browser`.** Installez ce paquet **uniquement** si votre frontend utilise React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` déclare `@omnitron-dev/netron-browser` comme dépendance directe (et `react` / `react-dom` `>=18.0.0 || >=19.0.0` comme dépendances paires). Ajoutez également `@omnitron-dev/netron-browser` à votre propre `package.json` chaque fois que votre application en importe directement des éléments (par exemple `AuthenticationClient` ou des sous-chemins de transport).

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Fournit :

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (panneau de type React DevTools)
- `TestNetronProvider` pour les tests

→ Référence complète : [netron-react](../frontend/netron/react.md).

### Pour Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Utilisez `@omnitron-dev/netron-browser` directement. L’objet client expose des méthodes identiques quel que soit le framework — enveloppez-les dans les primitives de réactivité de votre framework (par exemple `reactive` de Vue, les stores Svelte, les signaux Solid).

Des paquets communautaires `netron-vue` / `netron-svelte` pourraient reproduire exactement l’API de `netron-react`. En attendant leur publication, l’API directe de `netron-browser` fonctionne dans n’importe quel framework.

## Système de design — `@omnitron-dev/prism` (optionnel, React) {#design-system--omnitron-devprism-optional-react}

Plus de 50 composants MUI v9, formulaires basés sur des schémas, thèmes. **React uniquement**, car MUI v9 repose sur React.

```bash
pnpm add @omnitron-dev/prism
```

→ Référence complète : [Prism](../frontend/prism).

## Publication de documentation — Lumen (optionnel) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Référence complète : [Présentation de Lumen](../lumen/overview.md).

## Utilitaires (optionnels) {#utilities-optional}

Six paquets agnostiques de tout framework utilisés en interne et réutilisables :

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Référence complète : [Utilitaires](../utilities).

## Utilitaires de test (développement uniquement) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Primitives de test multi-environnements d’exécution — Node + Bun + Deno à partir d’une seule source. → [Tests](../testing).

## Superviseur (optionnel) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Le superviseur d’applications + CLI + console web + serveur MCP. **Optionnel.** Installez-le uniquement lorsque vous dépassez le cadre d’une seule application Titan — voir [Titan vs Omnitron](../foundations/titan-vs-omnitron.md).

Pour une CLI locale au projet, installez le paquet dans l’espace de travail configuré. Vérifiez la version avant de démarrer un service.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Pour une commande globale, spécifiez explicitement le registre.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Référence complète : [Omnitron](../omnitron/overview.md).

## Matrices d’installation — configurations courantes {#install-matrices--common-setups}

### Service uniquement backend (serveur RPC, sans frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron côté serveur avec les transports HTTP + WS + TCP + Unix est déjà inclus dans `titan` — aucune installation supplémentaire requise.

### Backend + client navigateur (tout framework frontend) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plateforme complète supervisée par l’opérateur {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Service à service (une application Titan appelant une autre) {#service-to-service-one-titan-app-calling-another}

Aucun paquet client n’est nécessaire. Utilisez `@omnitron-dev/titan/netron` directement côté appelant — même API :

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Vérification {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Pour Omnitron :

```bash
omnitron --version
omnitron ping
```
