---
sidebar_position: 2
id: "fr/reference/glossary"
slug: "/fr/docs/reference/glossary"
title: "Glossaire"
description: "Tous les termes utilisés à travers la stack, avec leurs renvois."
locale: "fr"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Glossaire {#glossary}

Termes utilisés à travers la stack. Avec renvois : cliquez pour accéder à
la page détaillée.

## A {#a}

**Application** — L'objet racine Titan créé par
`Application.create(module, options)`. Il possède le conteneur d'injection de dépendances (DI),
les transports Netron et les hooks de cycle de vie.
→ [Application](../titan/application)

**`@Auth(opts)`** — Décorateur de méthode issu de `@omnitron-dev/titan/decorators`
qui protège un appel RPC Netron par rôle, permission ou politique.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fournit des décorateurs distincts
`@RequireAuth` / `@RequireRole`.)
→ [Authentification Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestionnaire d'état d'authentification côté navigateur
(issu de `@omnitron-dev/netron-browser`) : stocke les jetons,
les rafraîchit automatiquement et les synchronise entre onglets.
→ [Authentification netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Le module de mise à l'échelle du pool de workers intégré à `titan-pm`.
Ajuste `instances` en fonction du CPU, de la profondeur de file d'attente ou de la mémoire.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Délai exponentiel entre les tentatives de nouvelle exécution.
`computeBackoff()` est la primitive partagée.

**`BackendPool`** — Client RPC multi-backend ; achemine les appels vers
différents serveurs Netron selon un motif de nom de service.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Composant composite Prism de haut niveau — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocs Prism](../frontend/prism/blocks.md)

**Bootstrap** — Le point d'entrée propre à chaque application qui exporte
`defineSystem({...})`. L'orchestrateur l'importe pour connaître
la topologie des processus d'une application.
→ [Configuration](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` pour `useQuery`.
Les arguments sont comparés par égalité profonde.

**`@Cacheable`** — Mémoïse la valeur de retour d'une méthode dans `titan-cache`.

**`cuid`** — Générateur d'identifiants sûrs pour les URL et résistants aux collisions.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Se déclenche après N échecs consécutifs ;
échoue immédiatement pendant la période de refroidissement. Passe en semi-ouvert avec une requête sonde.
→ [Client navigateur / Interface HTTP fluide](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Mode de lancement par application où un unique fork exécute
l'intégralité du bootstrap de bout en bout. À comparer avec le **module-worker mode**.

**Cluster** — Ensemble de démons Omnitron avec élection de leader et
réplication d'état. Différent de **fleet** (sans élection).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Revendication JWT liant un jeton d'accès à courte durée de vie à
un identifiant de jeton de rafraîchissement à longue durée de vie via HMAC. Invalide
immédiatement le jeton d'accès lors de la rotation de la chaîne de rafraîchissement.

**Codegen** — Étape de traduction entre le serveur et le client (par ex.,
OpenAPI → TS, protobuf → TS). Cette stack utilise **zéro** génération de code.

**Container** — Le registre d'injection de dépendances (DI) ; résout et met en cache les fournisseurs.
Construit sur la primitive Nexus.

**Container identity check** — Garde au démarrage garantissant que la
classe `Container` importée par les modules d'une application est physiquement
la même classe que celle du démon. Des versions différentes provoquent
une erreur explicite plutôt qu'une défaillance obscure.

**Contextual injection** — Même jeton DI, différents fournisseurs
sélectionnés selon le contexte de la requête (multi-locataire, multi-environnement).

**Contract** — L'interface de service TypeScript. Le contrat
entre le serveur et le client.

## D {#d}

**Daemon** — Le processus superviseur Omnitron de longue durée.
Toujours actif ; tout le reste (CLI, application web) est transitoire.
→ [Démon](../omnitron/daemon.md)

**Decorator** — Syntaxe de métadonnées TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Pilote la grammaire DI + Netron.
→ [Catalogue des décorateurs](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fonction dans `omnitron.config.ts`
qui déclare l'écosystème (applications, stacks, infrastructure,
supervision).

**`defineSystem(definition)`** — Fonction dans le fichier `bootstrap.ts` de chaque application
qui déclare la topologie des processus (`IProcessEntry[]`).

**DI** — Injection de dépendances (*Dependency Injection*). Le conteneur résout les dépendances
déclarées via le constructeur ou `@Inject(token)`.

**Discovery** — Primitive de découverte de services (`titan-discovery`).
Registre adossé à Redis avec battements de cœur ; compatible multi-pod.

**DLQ** — File de lettres mortes (*Dead-Letter Queue*). Les notifications en échec y atterrissent pour
inspection manuelle.

**DTO** — Objet de transfert de données (*Data Transfer Object*). Structure typée renvoyée par une
méthode RPC.

## E {#e}

**Ecosystem** — Configuration de projet de plus haut niveau (`omnitron.config.ts`).
Liste les applications, les stacks, la supervision et l'infrastructure.

**Edge** — Environnements d'exécution conçus pour des requêtes de courte durée au plus près des utilisateurs
(Cloudflare Workers, Deno Deploy). Non pris en charge par le démon Omnitron
(Node uniquement).

**Event-bus** — Distribution d'événements entre services. `titan-events`
fournit un bus intra-processus ; `titan-notifications` ajoute une livraison
durable inter-processus.

## F {#f}

**Fan-out architecture** — Topologie de production : une application d'identité
+ N applications spécialisées partageant des JWT et un registre de sessions Redis.

**`<Field>`** — Espace de noms de champs de formulaire Prism liés à RHF (`Field.Text`,
`Field.Select`, …), associé à `zodResolver` et optionnellement aux constructeurs de validation localisée
de `<SchemaProvider>`.

**Fleet** — Inventaire de démons distants adressés par alias.
Distinct de **cluster** (qui ajoute l'élection de leader).

**`forFeature(...)`** — Fabrique de module ajoutant une configuration supplémentaire
par fonctionnalité (dépôts, indicateurs, clients nommés) après
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabrique de module de premier niveau. Configuration synchrone vs asynchrone.

**`forWorker(...)`** — Fabrique spécifique à `titan-notifications` pour
le pod worker (par opposition au pod producteur).

## G {#g}

**Gateway** — Proxy inverse OpenResty/Lua fourni avec Omnitron.
Provisionné par stack ; prend en charge le mode maintenance Lua.

**Glossary** — Cette page.

## H {#h}

**Health probe** — Contrôle Live/Ready renvoyant l'état du service.
Propulsé par les indicateurs `titan-health`.

**Hook** — Rappel de cycle de vie (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) déclaré sur `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisionneur déclaratif d'Omnitron
pour Postgres / Redis / S3 / conteneurs personnalisés.
→ [Infrastructure](../omnitron/infrastructure.md)

**`@Inject(token)`** — Décorateur DI marquant un paramètre ou
une propriété pour une résolution basée sur un jeton.

**`@Injectable()`** — Décorateur de classe marquant une classe comme
instanciable par le conteneur DI.

**`IProcessEntry`** — Spécification par processus dans `defineSystem`.
Devient exactement un fork (ou N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Clés publiques utilisées pour vérifier les JWT RS256 ;
renouvelées par URL.

**JWT** — JSON Web Token. Le justificatif d'authentification par défaut.

## K {#k}

**Kb** — Framework de base de connaissances propulsant `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins inclus dans `titan-database` —
RLS, suppression douce (*soft-delete*), horodatages, audit.

## L {#l}

**L1 / L2 cache** — Cache à deux niveaux : L1 intra-processus (LRU/LFU),
L2 dans Redis (durable).

**Leader election** — Coordination basée sur un bail PostgreSQL pour le mode cluster
(`discovery: 'postgres'`, `leaseTtlMs` à 15 s par défaut, `heartbeatInterval`
à 2 s par défaut).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` sur les fournisseurs ; `onStart`/`onStop` sur les classes `@Module` et les hooks `Application`).

**Logger** — Journaliseur structuré basé sur pino ; module intégré.

**Lua maintenance flag** — Bascule au niveau de la gateway dans Redis ; activez-la
pour renvoyer une erreur 503 avec la page de maintenance sans redémarrage.

**Lumen** — Compilateur de documents et système de publication (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Aperçu de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard permettant aux agents IA de
découvrir et d'appeler des outils. Le serveur MCP d'Omnitron expose 62 outils typés
(51 outils de démon + 11 outils KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format de sérialisation binaire. Format de transport par défaut de Netron ;
préserve Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook enfichable par appel. Trois étapes :
pré-requête / post-réponse / erreur.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Une unité de composition. Classe dotée de `@Module({...})`.
Déclare des fournisseurs + des importations + des exportations.

**Module-worker mode** — Mode de lancement par application où chaque
`IProcessEntry` est un fork distinct n'important que le fichier module
de ce processus. À comparer avec le **classic mode**.

## N {#n}

**Nexus** — Le conteneur DI personnalisé utilisé par Titan. Basé sur des jetons de classe ;
prend en charge l'injection contextuelle.

**Netron** — Le plan RPC de Titan. Le même `@Service` sur quatre
transports. → [Netron](../titan/netron)

**Node** — Soit un processus Node.js, SOIT un nœud de flotte (machine).
Désambiguïsé par le contexte.

**`NodeInfo`** — Métadonnées par nœud de Discovery : ID, adresse,
services, horodatage.

## O {#o}

**`OmnitronDaemon`** — Le service RPC principal du démon.
32 méthodes : start/stop/restart/scale/inspect/watch/etc.
→ [Référence des services](../omnitron/services-reference.md)

**Operator** — Humain ou agent pilotant la plateforme via CLI /
console / MCP. Également : rôle RBAC intermédiaire
(`viewer < operator < admin`).

**Orchestrator** — Sous-système à l'intérieur du démon qui gère
le lancement par application (chargeur de bootstrap, compilateur ts, observateur de fichiers,
résolveur de dépendances, …).
→ [Orchestrateur](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Équilibrage de charge par choix entre deux puissances (*Power-of-two-choices*). Choisit 2 workers aléatoires ;
distribue vers le moins chargé. Équilibre quasi optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Décorateurs de cycle de vie
sur les méthodes.

**`@Process()`** — Marque une classe comme un processus worker
`titan-pm`.

**`@Public()`** — Expose une méthode sur Netron (core) ;
marqueur de contournement d'authentification (titan-auth) ; marqueur IPC de worker (titan-pm).
Trois décorateurs, des effets différents — distingués par leur importation.

**Pillar** — Couche de plus haut niveau de la stack : Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Fournisseur racine pour les composants Prism ;
configure le thème MUI, le snackbar, etc.

## Q {#q}

**Query cache** — Cache adapté à React de netron-react basé sur
QueryCache. Propulse `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Contrôle d'accès basé sur les rôles (*Role-Based Access Control*). Trois rôles intégrés :
viewer, operator, admin.

**Reconciler** — Boucle du sous-système d'infrastructure : services déclarés
vs conteneurs réels ; créer / recréer / redémarrer /
supprimer.

**RLS** — Sécurité au niveau des lignes (*Row-Level Security*). Fonctionnalité Postgres ; le plugin Kysera
de `titan-database` applique l'isolation des locataires au niveau SQL.

**Route** — En RPC : rien (les services possèdent des méthodes, pas des URL).
Dans l'application web : chemin react-router-dom.

## S {#s}

**Sandbox** — Portée DI isolée par contexte. Utilisée pour
le traitement des requêtes multi-locataires.

**Schema-aware form** — Modèle `<SchemaProvider>` + `<Field>`
de Prism. Le schéma détermine le type de saisie, les champs requis et les contraintes.

**Service** — Classe dotée de `@Service('name@version')`. Expose
des méthodes `@Public()` via Netron.

**Service descriptor** — Métadonnées d'exécution d'un service :
nom, version, méthodes, schémas. Renvoyé par
`getServiceDescriptor`.

**Session** — Session d'authentification utilisateur. ID stocké dans Redis sous
`omni:session:{sid}` ; révocation instantanée par suppression.

**Stack** — Environnement nommé dans un projet (dev / staging /
prod). Chacun peut avoir ses propres surcharges d'infrastructure.

**Stale-while-revalidate** — Stratégie de cache : servir des données périmées et rafraîchir
en arrière-plan. Les options `titan-cache` de ce nom sont déclarées mais non
consommées par son implémentation actuelle.

## T {#t}

**TTL** — Durée de vie (*Time-to-live*). Utilisé pour les entrées de cache, les enregistrements de session,
les battements de cœur de découverte.

**`titan-X`** — Paquet officiel de l'espace de travail installable séparément (par ex.,
`titan-auth`, `titan-cache`).

**Topology** — Déclaration par processus de `expose` /
`access` contrôlant le maillage de services inter-processus.

**Transport** — Format de communication réseau. Netron en parle quatre : HTTP, WS, TCP,
Unix.

**Tutorial** — Le parcours guidé en 6 étapes.
→ [Tutoriel](../tutorial)

## U {#u}

**Unix socket** — Mécanisme IPC local. Plan de gestion par défaut du démon Omnitron
(`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualisation de disponibilité sur 90 jours vert/jaune/rouge par nœud
dans l'application web.

## V {#v}

**`@Validate({ input: schema })`** — Décorateur exécutant un schéma zod avant
le corps de la méthode. Une entrée invalide lève `Errors.validation`.

**Viewer** — Rôle RBAC le plus bas. Lecture seule : list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Journal d'écriture anticipée (*Write-Ahead Log*). Utilisé par
`titan-telemetry-relay` pour la mise en mémoire tampon durable.

**Worker pool** — Groupe de processus multi-instances avec équilibrage de
charge P2C ; géré par `titan-pm`.

## Z {#z}

**Zod** — Bibliothèque de schémas. Utilisée partout pour la validation,
la configuration et les types de contrat. Réexportée depuis
`@omnitron-dev/titan/validation`.

**Zero codegen** — La caractéristique emblématique de la pile : aucun
code généré entre le serveur et le client ; le compilateur TypeScript
est la seule source de vérité.

## Voir aussi {#see-also}

- [Référence des paquets](./packages.md) — chaque paquet npm
- [Architecture](../foundations/architecture.md) — où chaque élément prend place
- [Comparaison](../comparison.md) — les termes dans le contexte des alternatives
