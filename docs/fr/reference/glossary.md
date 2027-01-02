---
sidebar_position: 2
id: "fr/reference/glossary"
slug: "/fr/docs/reference/glossary"
title: "Glossaire"
description: "Chaque terme utilisé dans toute la pile technique, avec des renvois croisés."
locale: "fr"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Glossaire {#glossary}

Termes utilisés dans toute la pile technique. Avec renvois croisés ; cliquez pour accéder à
la page détaillée.

## A {#a}

**Application** — L'objet Titan racine créé par
`Application.create(module, options)`. Il détient le conteneur d'injection de dépendances (DI),
les transports Netron et les hooks de cycle de vie.
→ [Application](../titan/application)

**`@Auth(opts)`** — Décorateur de méthode issu de `@omnitron-dev/titan/decorators`
qui contrôle l'accès à un appel RPC Netron par rôle, permission ou politique.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fournit des décorateurs distincts
`@RequireAuth` / `@RequireRole`.)
→ [Authentification Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestionnaire d'état d'authentification côté navigateur
(issu de `@omnitron-dev/netron-browser`) : stocke les jetons,
les rafraîchit automatiquement et les synchronise entre onglets.
→ [Authentification netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Le module de mise à l'échelle du pool de workers intégré à `titan-pm`.
Ajuste `instances` en fonction du CPU, de la profondeur de file d'attente et de la mémoire.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Délai exponentiel entre les tentatives de réessai.
`computeBackoff()` est la primitive partagée.

**`BackendPool`** — Gestionnaire sous-jacent de pool de connexions utilisé par
`MultiBackendClient` (`createMultiBackendClient`) pour l'initialisation paresseuse des backends,
l'état de santé/drainage et le cycle de vie (`MultiBackendClient`
route les appels vers les serveurs Netron selon un motif de nom de service via `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** (Bloc) — Composant composite Prism de haut niveau — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, etc.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocs Prism](../frontend/prism/blocks.md)

**Bootstrap** — Le point d'entrée par application qui exporte
`defineSystem({...})`. L'orchestrateur l'importe pour connaître
la topologie des processus d'une application.
→ [Configuration](../omnitron/configuration.md)

## C {#c}

**Clé de cache** (Cache key) — `[service, method, args]` pour `useQuery`.
Les arguments sont comparés par égalité profonde.

**`@Cacheable`** — Mémoïse la valeur de retour d'une méthode dans `titan-cache`.

**`cuid`** — Générateur d'identifiants sûrs pour les URL et résistants aux collisions.
→ [cuid](../utilities/cuid.md)

**Coupe-circuit** (Circuit breaker) — Se déclenche après N échecs consécutifs ;
échoue immédiatement (fail-fast) pendant la période de refroidissement. Passe en semi-ouvert avec une sonde.
→ [Client navigateur / Interface HTTP fluide](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** (Mode classique) — Ancien mode de lancement par application (`mode: 'classic'`, `entry.script`)
qui lance un script autonome unique via fork sans `bootstrap` / `defineSystem()`.
À comparer avec le **mode bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), qui
charge `defineSystem()` et supervise les workers par processus et en pool.

**Cluster** — Ensemble de daemons Omnitron doté d'une élection de leader et d'une
réplication d'état. Différent d'une **flotte** (sans élection).
→ [Cluster + Flotte](../omnitron/cluster.md)

**`cnf.fp`** — Revendication JWT liant un jeton d'accès à durée de vie courte à
un identifiant de jeton de rafraîchissement à durée de vie longue via HMAC. Invalide le jeton
d'accès immédiatement lors de la rotation de la chaîne de rafraîchissement.

**Codegen** — Étape de traduction entre le serveur et le client (par exemple,
OpenAPI → TS, protobuf → TS). Cette pile technique n'utilise **aucune** génération de code.

**Conteneur** (Container) — Le registre DI ; résout et met en cache les fournisseurs.
Construit sur la primitive Nexus.

**Contrôle d'identité du conteneur** (Container identity check) — Garde au démarrage garantissant que la classe
`Container` importée par les modules d'une application est physiquement
la même classe que celle du daemon. Des versions différentes provoquent
une erreur explicite plutôt qu'une défaillance mystérieuse.

**Contextual injection** (Injection contextuelle) — Même jeton DI, différents fournisseurs
sélectionnés selon le contexte de la requête (multi-tenant, multi-environnement).

**Contrat** (Contract) — L'interface de service TypeScript. Le contrat
entre le serveur et le client.

## D {#d}

**Daemon** — Le processus superviseur Omnitron de longue durée.
Toujours actif ; tout le reste (CLI, application web) est transitoire.
→ [Daemon](../omnitron/daemon.md)

**Décorateur** (Decorator) — Syntaxe de métadonnées TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Pilote la grammaire DI + Netron.
→ [Catalogue des décorateurs](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fonction dans `omnitron.config.ts`
qui déclare l'écosystème (applications, stacks, infrastructure,
supervision).

**`defineSystem(definition)`** — Fonction dans le fichier `bootstrap.ts` de chaque application
qui déclare la topologie des processus (`IProcessEntry[]`).

**DI** — Injection de dépendances. Le conteneur résout les dépendances
déclarées via le constructeur ou `@Inject(token)`.

**Discovery** — Primitive de découverte de services (`titan-discovery`).
Registre adossé à Redis avec signaux de vie (heartbeats) ; compatible multi-pod.

**DLQ** — File de lettres mortes (Dead-letter queue). Les notifications échouées y atterrissent pour
une inspection manuelle.

**DTO** — Data Transfer Object. Une structure typée renvoyée par une
méthode RPC.

## E {#e}

**Écosystème** (Ecosystem) — Configuration de niveau supérieur du projet (`omnitron.config.ts`).
Liste les applications, les stacks, la supervision et l'infrastructure.

**Edge** — Environnements d'exécution conçus pour des requêtes éphémères au plus près des utilisateurs
(Cloudflare Workers, Deno Deploy). Non pris en charge par le daemon Omnitron
(Node uniquement).

**Event-bus** (Bus d'événements) — Distribution d'événements inter-services. `titan-events`
fournit un bus intra-processus ; `titan-notifications` ajoute une livraison durable
inter-processus.

## F {#f}

**Fan-out architecture** (Architecture en éventail) — Topologie de production : une application d'identité
+ N applications spécialisées partageant des JWT + un registre de sessions Redis.

**`<Field>`** — Espace de noms de champs de formulaire liés à RHF dans Prism (`Field.Text`,
`Field.Select`, …), associé à `zodResolver` et à des constructeurs optionnels de validation localisée
`<SchemaProvider>`.

**Flotte** (Fleet) — Inventaire de daemons distants adressés par alias.
Distinct d'un **cluster** (qui ajoute l'élection de leader).

**`forFeature(...)`** — Fabrique de module ajoutant une configuration supplémentaire
par fonctionnalité (dépôts, indicateurs, clients nommés) après
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabrique de module de niveau supérieur. Configuration synchrone vs asynchrone.

**`forWorker(...)`** — Fabrique spécifique à `titan-notifications` pour
le pod worker (par opposition au pod producteur).

## G {#g}

**Gateway** (Passerelle) — Proxy inverse OpenResty/Lua fourni avec Omnitron.
Provisionné par stack ; prend en charge le mode maintenance Lua.

**Glossaire** (Glossary) — Cette page.

## H {#h}

**Health probe** (Sonde de santé) — Vérification Live/Ready renvoyant l'état
du service. Propulsée par les indicateurs `titan-health`.

**Hook** — Rappel de cycle de vie (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) déclaré sur `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure** (sous-système d') — Le provisionneur déclaratif d'Omnitron
pour Postgres / Redis / S3 / conteneurs personnalisés.
→ [Infrastructure](../omnitron/infrastructure.md)

**`@Inject(token)`** — Décorateur DI marquant un paramètre ou une
propriété pour une résolution basée sur un jeton.

**`@Injectable()`** — Décorateur de classe marquant une classe comme
instanciable par le DI.

**`IProcessEntry`** — Spécification par processus dans `defineSystem`.
Devient exactement un fork (ou N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Clés publiques utilisées pour vérifier les JWT
RS256 ; soumises à rotation par URL.

**JWT** — JSON Web Token. L'identifiant d'authentification par défaut.

## K {#k}

**Kb** — Framework de base de connaissances propulsant `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins inclus dans `titan-database` —
RLS, suppression logique (soft-delete), horodatages, audit.

## L {#l}

**L1 / L2** (cache) — Cache à deux niveaux : L1 intra-processus (LRU/LFU),
L2 dans Redis (durable).

**Leader election** (Élection de leader) — Coordination basée sur des baux PostgreSQL pour le mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` par défaut à 15 s, `heartbeatInterval`
par défaut à 2 s).

**Lifecycle** (Cycle de vie) — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` sur les fournisseurs ; `onStart`/`onStop` sur les classes `@Module` et les hooks `Application`).

**Logger** — Journaliseur structuré basé sur pino ; module intégré.

**Lua maintenance flag** (Drapeau de maintenance Lua) — Bascule au niveau de la passerelle dans Redis ; activez-la
pour renvoyer un code 503 avec une page de maintenance sans redémarrage.

**Lumen** — Compilateur de documents et système de publication (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Aperçu de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard permettant aux agents d'IA de
découvrir et d'appeler des outils. Le serveur MCP d'Omnitron expose 62 outils typés
(51 outils daemon + 11 outils KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format de sérialisation binaire. Format de transfert par défaut
de Netron ; préserve Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook enfichable par appel. Trois étapes :
pré-requête / post-réponse / erreur.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Une unité de composition. Classe dotée de `@Module({...})`.
Déclare les fournisseurs + importations + exportations.

**Mode module-worker** (Module-worker mode) — Mode de lancement par application où chaque
`IProcessEntry` est un fork distinct n'important que le fichier module de ce
processus. À comparer avec le **mode classique**.

## N {#n}

**Nexus** — Le conteneur DI personnalisé utilisé par Titan. Basé sur des
jetons de classe ; prend en charge l'injection contextuelle.

**Netron** — Le plan RPC de Titan. Même `@Service` sur quatre
transports. → [Netron](../titan/netron)

**Node** (Nœud) — Soit un processus Node.js, SOIT un nœud de flotte (machine).
Désambiguïsé par le contexte.

**`NodeInfo`** — Métadonnées par nœud de Discovery : ID, adresse,
services, horodatage.

## O {#o}

**`OmnitronDaemon`** — Le service RPC principal du daemon.
32 méthodes : start/stop/restart/scale/inspect/watch/etc.
→ [Référence des services](../omnitron/services-reference.md)

**Opérateur** (Operator) — Humain ou agent pilotant la plateforme via CLI /
console / MCP. Également : rôle RBAC intermédiaire
(`viewer < operator < admin`).

**Orchestrateur** (Orchestrator) — Sous-système à l'intérieur du daemon qui gère
le lancement par application (chargeur bootstrap, compilateur ts, observateur de fichiers,
résolveur de dépendances, …).
→ [Orchestrateur](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Équilibrage de charge par choix de deux puissances (Power-of-two-choices). Choisit 2 workers aléatoires ;
répartit vers le moins chargé. Équilibrage quasi optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Décorateurs de cycle de vie
sur les méthodes.

**`@Process()`** — Marque une classe comme processus worker
`titan-pm`.

**`@Public()`** — Expose une méthode sur Netron (core) ;
marqueur de contournement d'authentification (titan-auth) ; marqueur IPC worker (titan-pm).
Trois décorateurs, effets différents — distingués par l'importation.

**Pilier** (Pillar) — Couche de niveau supérieur de la pile technique : Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Fournisseur racine pour les composants Prism ;
configure le thème MUI, la snackbar, etc.

## Q {#q}

**Query cache** (Cache de requêtes) — Cache sensible à React de netron-react construit sur
QueryCache. Propulse `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Contrôle d'accès basé sur les rôles (Role-Based Access Control). Trois rôles intégrés :
viewer, operator, admin.

**Reconciler** (Réconciliateur) — Boucle du sous-système d'infrastructure : services déclarés
vs conteneurs réels ; créer / recréer / redémarrer /
supprimer.

**RLS** — Sécurité au niveau des lignes (Row-Level Security). Fonctionnalité Postgres ; le plugin Kysera
de `titan-database` applique l'isolation des locataires (tenants) au niveau de la couche SQL.

**Route** — En RPC : rien (les services détiennent des méthodes, pas des URL).
Dans l'application web : chemin react-router-dom.

## S {#s}

**Sandbox** — Portée DI isolée par contexte. Utilisée pour
le traitement de requêtes multi-tenant.

**Schema-aware form** (Formulaire guidé par schéma) — Modèle `<SchemaProvider>` + `<Field>`
de Prism. Le schéma détermine le type de saisie, les champs obligatoires et les contraintes.

**Service** — Classe dotée de `@Service('name@version')`. Expose
les méthodes `@Public()` via Netron.

**Service descriptor** (Descripteur de service) — Métadonnées d'exécution d'un service :
nom, version, méthodes, schémas. Renvoyé par
`getServiceDescriptor`.

**Session** — Session d'authentification utilisateur. Dans les applications Titan utilisant `@omnitron-dev/titan-auth/preset/shared-session`,
les ID de session sont stockés dans Redis sous `omni:session:{sid}` avec révocation instantanée
par suppression ; les sessions humaines d'Omnitron Console/daemon sont stockées dans
PostgreSQL (`omnitron_sessions`).

**Stack** — Environnement nommé dans un projet (dev / staging /
prod). Chacun peut disposer de ses propres surcharges d'infrastructure.

**Stale-while-revalidate** — Stratégie de cache : servir des données obsolètes et rafraîchir
en arrière-plan. Les options de `titan-cache` portant ce nom sont déclarées mais ne sont pas
consommées par son implémentation actuelle.

## T {#t}

**TTL** — Durée de vie (Time-to-live). Utilisée pour les entrées de cache, les enregistrements
de session, les signaux de vie (heartbeats) de discovery.

**`titan-X`** — Paquet officiel de l'espace de travail installable séparément (par exemple,
`titan-auth`, `titan-cache`).

**Topologie** (Topology) — Déclaration par processus de `expose` /
`access` contrôlant le maillage de services inter-processus.

**Transport** — Format de transfert. Netron en parle quatre : HTTP, WS, TCP,
Unix.

**Tutoriel** (Tutorial) — Le parcours guidé en 6 étapes.
→ [Tutoriel](../tutorial)

## U {#u}

**Socket Unix** — Mécanisme d'IPC local. Plan de gestion par défaut du démon Omnitron (`~/.omnitron/daemon.sock`).

**Barre de disponibilité** — Visualisation sur 90 jours en vert/jaune/rouge par nœud dans l'application web.

## V {#v}

**`@Validate({ input: schema })`** — Décorateur de méthode attachant des métadonnées de validation Zod consommées par `ValidationMiddleware` (qui lève une erreur `ValidationError` issue de `@omnitron-dev/titan/validation`). La validation automatique des échanges Netron utilise `@Contract(...)` au niveau de la classe et lève une erreur `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Rôle RBAC le plus bas. Lecture seule : lister / inspecter / statut / métriques / état de santé / journaux.

## W {#w}

**WAL** — *Write-Ahead Log* (journal à écriture anticipée). Utilisé par `titan-telemetry-relay` pour la mise en tampon durable.

**Pool de workers** — Groupe de processus multi-instances avec équilibrage de charge P2C ; géré par `titan-pm`.

## Z {#z}

**Zod** — Bibliothèque de schémas. Utilisée partout pour la validation, la configuration et les types de contrat. Réexportée depuis `@omnitron-dev/titan/validation`.

**Zéro codegen** — La propriété emblématique de la pile : aucun code généré entre le serveur et le client ; le compilateur TypeScript est l'unique source de vérité.

## Voir aussi {#see-also}

- [Référence des paquets](./packages.md) — chaque paquet npm
- [Architecture](../foundations/architecture.md) — où chaque élément s'intègre
- [Comparaison](../comparison.md) — les termes dans le contexte des alternatives
