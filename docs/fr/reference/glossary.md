---
sidebar_position: 2
id: "fr/reference/glossary"
slug: "/fr/docs/reference/glossary"
title: "Glossaire"
description: "Tous les termes utilisés dans l'ensemble de la pile, avec renvois."
locale: "fr"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Glossaire {#glossary}

Termes utilisés dans l'ensemble de la pile. Avec renvois ; cliquez sur
les liens pour accéder aux pages détaillées.

## A {#a}

**Application** — L'objet racine Titan créé par
`Application.create(module, options)`. Il possède le conteneur d'injection de dépendances (DI),
les transports Netron et les hooks de cycle de vie.
→ [Application](../titan/application)

**`@Auth(opts)`** — Décorateur de méthode issu de `@omnitron-dev/titan/decorators`
qui restreint l'accès à un appel RPC Netron selon un rôle, une permission ou une politique.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fournit des décorateurs distincts
`@RequireAuth` / `@RequireRole`.)
→ [Authentification Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestionnaire d'état d'authentification côté navigateur
(issu de `@omnitron-dev/netron-browser`) : stocke les jetons,
les rafraîchit automatiquement et se synchronise entre les onglets.
→ [Authentification netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Le système de mise à l'échelle automatique du pool de workers intégré à `titan-pm`.
Ajuste `instances` selon le CPU, la profondeur de file ou la mémoire.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Délai exponentiel entre les tentatives de réessai.
`computeBackoff()` est la primitive partagée.

**`BackendPool`** — Gestionnaire de pool de connexions sous-jacent utilisé par
`MultiBackendClient` (`createMultiBackendClient`) pour l'initialisation paresseuse des backends,
l'état de santé/drainage et le cycle de vie (`MultiBackendClient`
route les appels vers les serveurs Netron par motif de nom de service via `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Composant composite Prism de haut niveau — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, etc.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocs Prism](../frontend/prism/blocks.md)

**Bootstrap** — Le point d'entrée par application qui exporte
`defineSystem({...})`. L'orchestrateur l'importe pour connaître
la topologie des processus d'une application.
→ [Configuration](../omnitron/configuration.md)

## C {#c}

**Clé de cache** — `[service, method, args]` pour `useQuery`.
Les arguments sont comparés par égalité profonde.

**`@Cacheable`** — Mémoïse la valeur de retour d'une méthode dans `titan-cache`.

**`cuid`** — Générateur d'identifiants sûrs pour les URL et résistants aux collisions.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Se déclenche après N échecs consécutifs ;
échoue immédiatement pendant la période de refroidissement. Passe en état semi-ouvert avec une sonde.
→ [Client navigateur / Interface HTTP fluide](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Mode classique** — Ancien mode de lancement par application (`mode: 'classic'`, `entry.script`)
qui lance un script autonome unique via fork sans `bootstrap` / `defineSystem()`.
À comparer au **mode bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), qui
charge `defineSystem()` et supervise les processus individuels ainsi que les workers en pool.

**Cluster** — Ensemble de démons Omnitron avec élection de leader et
réplication d'état. Différent de **fleet** (sans élection).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Revendication JWT liant un jeton d'accès à durée de vie courte à
un identifiant de jeton de rafraîchissement à durée de vie longue via HMAC. Invalide le jeton
d'accès immédiatement lorsque la chaîne de rafraîchissement effectue une rotation.

**Codegen** — Étape de traduction entre le serveur et le client (par ex.,
OpenAPI → TS, protobuf → TS). Cette pile n'utilise **aucun** codegen.

**Conteneur** — Le registre d'injection de dépendances (DI) ; résout et met en cache les fournisseurs.
Construit sur la primitive Nexus.

**Vérification d'identité du conteneur** — Garde-fou au démarrage garantissant que la
classe `Container` importée par les modules d'une application est physiquement
la même classe que celle du démon. Des versions différentes provoquent
une erreur explicite plutôt qu'une défaillance mystérieuse.

**Injection contextuelle** — Même jeton DI, fournisseurs différents
sélectionnés selon le contexte de la requête (multi-locataire, multi-environnement).

**Contrat** — L'interface de service TypeScript. Le contrat
entre le serveur et le client.

## D {#d}

**Démon** — Le processus superviseur Omnitron de longue durée.
Toujours actif ; tout le reste (CLI, application web) est éphémère.
→ [Démon](../omnitron/daemon.md)

**Décorateur** — Syntaxe de métadonnées TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Pilote la grammaire DI + Netron.
→ [Catalogue des décorateurs](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fonction dans `omnitron.config.ts`
qui déclare l'écosystème (applications, piles, infrastructure,
supervision).

**`defineSystem(definition)`** — Fonction dans le fichier `bootstrap.ts` de chaque application
qui déclare la topologie des processus (`IProcessEntry[]`).

**DI** — Injection de dépendances (Dependency Injection). Le conteneur résout les dépendances
déclarées via le constructeur ou `@Inject(token)`.

**Discovery** — Primitive de découverte de services (`titan-discovery`).
Registre adossé à Redis avec battements de cœur ; compatible multi-pod.

**DLQ** — File de lettres mortes (Dead-letter queue). Les notifications en échec y atterrissent pour
une inspection manuelle.

**DTO** — Data Transfer Object (objet de transfert de données). Une structure typée renvoyée par une
méthode RPC.

## E {#e}

**Écosystème** — Configuration de haut niveau du projet (`omnitron.config.ts`).
Liste les applications, les piles, la supervision et l'infrastructure.

**Edge** — Environnements d'exécution conçus pour des requêtes de courte durée au plus près des utilisateurs
(Cloudflare Workers, Deno Deploy). Non pris en charge par le démon Omnitron
(Node uniquement).

**Bus d'événements** — Distribution d'événements inter-services. `titan-events`
fournit un bus en processus ; `titan-notifications` ajoute la livraison durable
inter-processus.

## F {#f}

**Architecture en éventail (Fan-out)** — Topologie de production : une application d'identité
+ N applications spécialisées partageant les jetons JWT et le registre de sessions Redis.

**`<Field>`** — Espace de noms de champs de formulaire Prism liés à RHF (`Field.Text`,
`Field.Select`, …), associé à `zodResolver` et éventuellement à des constructeurs de validation
localisés `<SchemaProvider>`.

**Fleet** — Inventaire de démons distants adressés par alias.
Distinct de **cluster** (qui ajoute l'élection de leader).

**`forFeature(...)`** — Fabrique de module ajoutant une configuration supplémentaire
par fonctionnalité (dépôts, indicateurs, clients nommés) après
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabrique de module de plus haut niveau. Configuration synchrone vs asynchrone.

**`forWorker(...)`** — Fabrique spécifique à `titan-notifications` pour
le pod worker (par opposition au pod producteur).

## G {#g}

**Gateway** — Proxy inverse OpenResty/Lua fourni avec Omnitron.
Provisionné par pile ; prend en charge le mode maintenance Lua.

**Glossaire** — Cette page.

## H {#h}

**Sonde de santé (Health probe)** — Contrôle Live/Ready renvoyant l'état
du service. Propulsé par les indicateurs `titan-health`.

**Hook** — Fonction de rappel de cycle de vie (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) déclarée sur `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Sous-système d'infrastructure** — Le provisionneur déclaratif d'Omnitron
pour Postgres / Redis / S3 / conteneurs personnalisés.
→ [Infrastructure](../omnitron/infrastructure.md)

**`@Inject(token)`** — Décorateur DI marquant un paramètre ou une
propriété pour une résolution basée sur un jeton.

**`@Injectable()`** — Décorateur de classe marquant une classe comme
instanciable par le conteneur DI.

**`IProcessEntry`** — Spécification par processus dans `defineSystem`.
Devient exactement un fork (ou N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Clés publiques utilisées pour vérifier les JWT
RS256 ; soumises à rotation via URL.

**JWT** — JSON Web Token. Le justificatif d'authentification par défaut.

## K {#k}

**Kb** — Framework de base de connaissances alimentant `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins fournis dans `titan-database` —
RLS, suppression logique (soft-delete), horodatages, audit.

## L {#l}

**Cache L1 / L2** — Cache à deux niveaux : L1 en processus (LRU/LFU),
L2 dans Redis (durable).

**Élection de leader** — Coordination basée sur des baux PostgreSQL pour le mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` 15 s par défaut, `heartbeatInterval`
2 s par défaut).

**Cycle de vie** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` sur les fournisseurs ; `onStart`/`onStop` sur les classes `@Module` et les hooks `Application`).

**Logger** — Journaliseur structuré basé sur pino ; module intégré.

**Indicateur de maintenance Lua** — Bascule au niveau du Gateway dans Redis ; activez-la
pour renvoyer une erreur 503 avec une page de maintenance sans redémarrage.

**Lumen** — Compilateur de documents et système de publication (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Présentation de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard permettant aux agents d'IA de
découvrir et d'appeler des outils. Le serveur MCP d'Omnitron expose 62 outils typés
(51 outils de démon + 11 outils KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format de sérialisation binaire. Format réseau par défaut
de Netron ; préserve Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook enfichable par appel. Trois étapes :
pré-requête / post-réponse / erreur.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Une unité de composition. Classe dotée de `@Module({...})`.
Déclare les fournisseurs, les imports et les exports.

**Mode module-worker** — Mode de lancement par application où chaque
`IProcessEntry` est un fork distinct n'important que le fichier module
de ce processus. À comparer au **mode classique**.

## N {#n}

**Nexus** — Le conteneur DI personnalisé utilisé par Titan. Basé sur des
jetons de classe ; prend en charge l'injection contextuelle.

**Netron** — Le plan RPC de Titan. Le même `@Service` sur quatre
transports. → [Netron](../titan/netron)

**Node** — Soit un processus Node.js, SOIT un nœud de fleet (machine).
Désambiguïsé par le contexte.

**`NodeInfo`** — Métadonnées par nœud de Discovery : ID, adresse,
services, horodatage.

## O {#o}

**`OmnitronDaemon`** — Le service RPC principal du démon.
32 méthodes : start/stop/restart/scale/inspect/watch/etc.
→ [Référence des services](../omnitron/services-reference.md)

**Opérateur** — Humain / agent pilotant la plateforme via la CLI,
la console ou MCP. Également : rôle RBAC intermédiaire
(`viewer < operator < admin`).

**Orchestrateur** — Sous-système à l'intérieur du démon qui gère
le lancement par application (chargeur bootstrap, compilateur ts, observateur de fichiers,
résolveur de dépendances, …).
→ [Orchestrateur](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Équilibrage de charge par choix de deux puissances (Power-of-two-choices). Choisit 2 workers
aléatoires ; distribue vers le moins chargé. Équilibrage quasi optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Décorateurs de cycle de vie
sur les méthodes.

**`@Process()`** — Marque une classe comme processus worker
`titan-pm`.

**`@Public()`** — Expose une méthode sur Netron (core) ;
marqueur de contournement d'authentification (titan-auth) ; marqueur IPC de worker (titan-pm).
Trois décorateurs, effets différents — distingués par leur import.

**Pilier** — Couche supérieure de la pile : Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Fournisseur racine pour les composants Prism ;
configure le thème MUI, les snackbars, etc.

## Q {#q}

**Cache de requêtes (Query cache)** — Cache sensible à React de netron-react construit sur
QueryCache. Alimente `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Contrôle d'accès basé sur les rôles (Role-Based Access Control). Trois rôles intégrés :
viewer, operator, admin.

**Réconciliateur** — Boucle du sous-système d'infrastructure : services
déclarés vs conteneurs réels ; créer / recréer / redémarrer /
supprimer.

**RLS** — Sécurité au niveau des lignes (Row-Level Security). Fonctionnalité Postgres ; le plugin
Kysera de `titan-database` applique l'isolation par locataire au niveau SQL.

**Route** — En RPC : rien (les services possèdent des méthodes, pas des URL).
Dans une application web : chemin react-router-dom.

## S {#s}

**Sandbox** — Portée DI isolée par contexte. Utilisée pour
le traitement des requêtes multi-locataires.

**Formulaire guidé par schéma** — Modèle `<SchemaProvider>` + `<Field>`
de Prism. Le schéma détermine le type de saisie, les champs requis et les contraintes.

**Service** — Classe dotée de `@Service('name@version')`. Expose
les méthodes `@Public()` via Netron.

**Descripteur de service** — Métadonnées d'exécution d'un service :
nom, version, méthodes, schémas. Renvoyé par
`getServiceDescriptor`.

**Session** — Session d'authentification utilisateur. Dans les applications Titan utilisant `@omnitron-dev/titan-auth/preset/shared-session`,
les identifiants de session sont stockés dans Redis sous `omni:session:{sid}` avec une
révocation instantanée par suppression ; les sessions humaines d'Omnitron Console/démon sont stockées dans
PostgreSQL (`omnitron_sessions`).

**Pile (Stack)** — Environnement nommé dans un projet (dev / staging /
prod). Chacun peut disposer de ses propres surcharges d'infrastructure.

**Stale-while-revalidate** — Stratégie de cache : servir des données périmées et rafraîchir
en arrière-plan. Les options `titan-cache` portant ce nom sont déclarées mais ne sont pas
consommées par son implémentation actuelle.

## T {#t}

**TTL** — Durée de vie (Time-to-live). Utilisé pour les entrées de cache, les enregistrements
de session et les battements de cœur de découverte.

**`titan-X`** — Paquet officiel du workspace installable séparément (par ex.,
`titan-auth`, `titan-cache`).

**Topologie** — Déclaration par processus de `expose` /
`access` contrôlant le maillage de services inter-processus.

**Transport** — Format de transport réseau. Netron en prend en charge quatre : HTTP, WS, TCP,
Unix.

**Tutoriel** — Le parcours guidé en 6 étapes.
→ [Tutoriel](../tutorial)

## U {#u}

**Socket Unix** — Mécanisme IPC local. Plan de gestion par défaut
du démon Omnitron (`~/.omnitron/daemon.sock`).

**Barre de disponibilité** — Visualisation vert/jaune/rouge sur 90 jours par nœud
dans l'application web.

## V {#v}

**`@Validate({ input: schema })`** — Décorateur exécutant un schéma Zod avant
le corps de la méthode. Une entrée invalide lève `Errors.validation`.

**Viewer** — Rôle RBAC le moins privilégié. Lecture seule : liste / inspection /
état / métriques / santé / journaux.

## W {#w}

**WAL** — Journal à écriture anticipée (*Write-Ahead Log*). Utilisé par `titan-telemetry-relay` pour
la mise en tampon durable.

**Pool de workers** — Groupe de processus multi-instances avec équilibrage
de charge P2C ; géré par `titan-pm`.

## Z {#z}

**Zod** — Bibliothèque de schémas. Utilisée partout pour la validation,
la configuration et les types de contrats. Réexportée depuis
`@omnitron-dev/titan/validation`.

**Zéro codegen** — La caractéristique emblématique de la pile : aucun
code généré entre le serveur et le client ; le compilateur TypeScript
est la seule source de vérité.

## Voir aussi {#see-also}

- [Référence des paquets](./packages.md) — chaque paquet npm
- [Architecture](../foundations/architecture.md) — quel composant va où
- [Comparaison](../comparison.md) — les termes dans le contexte des alternatives
