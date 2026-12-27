---
sidebar_position: 2
id: "fr/reference/glossary"
slug: "/fr/docs/reference/glossary"
title: "Glossaire"
description: "Tous les termes utilisés à travers la pile, avec renvois croisés."
locale: "fr"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Glossaire {#glossary}

Termes utilisés à travers la pile. Avec renvois croisés ; cliquez pour accéder à la page détaillée.

## A {#a}

**Application** — L'objet racine Titan créé par
`Application.create(module, options)`. Il détient le conteneur DI,
les transports Netron et les hooks de cycle de vie.
→ [Application](../titan/application)

**`@Auth(opts)`** — Décorateur de méthode issu de `titan-auth` qui
contrôle l'accès à un appel RPC par rôle. `@Auth({roles: ['admin']})`.
→ [Décorateurs d'authentification](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Gestionnaire d'état d'authentification côté navigateur
(issu de `@omnitron-dev/netron-browser/auth`) : stocke les jetons,
les rafraîchit automatiquement et les synchronise entre les onglets.
→ [Authentification netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Gestionnaire intégré de mise à l'échelle du pool de workers de `titan-pm`.
Ajuste `instances` en fonction du CPU, de la profondeur de la file d'attente et de la mémoire.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Délai exponentiel entre les tentatives de réessai.
`computeBackoff()` en est la primitive partagée.

**`BackendPool`** — Client RPC multi-backend ; achemine les appels vers
différents serveurs Netron selon un motif de nom de service.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Bloc** — Composant composite de haut niveau de Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocs Prism](../frontend/prism/blocks.md)

**Bootstrap** — Point d'entrée par application qui exporte
`defineSystem({...})`. L'orchestrateur l'importe pour connaître
la topologie des processus d'une application.
→ [Configuration](../omnitron/configuration.md)

## C {#c}

**Clé de cache** — `[service, method, args]` pour `useQuery`.
Les arguments sont comparés par égalité profonde.

**`@Cacheable`** — Mémoïse la valeur de retour d'une méthode dans `titan-cache`.

**`cuid`** — Générateur d'identifiants sûrs pour les URL et résistants aux collisions.
→ [cuid](../utilities/cuid.md)

**Circuit breaker (coupe-circuit)** — Se déclenche après N échecs consécutifs ;
échoue rapidement pendant la période de refroidissement. Passe en semi-ouvert avec une sonde.
→ [Client navigateur / Interface HTTP fluide](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode (mode classique)** — Mode de lancement par application où un seul fork exécute
l'intégralité du bootstrap de bout en bout. À comparer avec le **mode module-worker**.

**Cluster** — Ensemble de daemons Omnitron avec élection du leader et
réplication d'état. Différent de la **fleet** (pas d'élection).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Revendication JWT liant un jeton d'accès à durée de vie courte à
un identifiant de jeton de rafraîchissement à durée de vie longue via HMAC. Invalide immédiatement le jeton d'accès
lors de la rotation de la chaîne de rafraîchissement.

**Codegen (génération de code)** — Étape de traduction entre le serveur et le client (par exemple
OpenAPI → TS, protobuf → TS). Cette pile utilise **zéro** génération de code.

**Conteneur** — Le registre DI ; résout et met en cache les fournisseurs.
Construit sur la primitive Nexus.

**Container identity check (vérification d'identité du conteneur)** — Garde au démarrage garantissant que la
classe `Container` importée par les modules d'une application est physiquement
la même classe que celle du daemon. Des versions différentes provoquent
une erreur explicite plutôt qu'une défaillance mystérieuse.

**Contextual injection (injection contextuelle)** — Même jeton DI, différents fournisseurs
sélectionnés selon le contexte de la requête (multi-tenant, multi-environnement).

**Contrat** — L'interface de service TypeScript. Le contrat
entre le serveur et le client.

## D {#d}

**Daemon** — Le processus superviseur Omnitron à exécution longue.
Toujours actif ; tout le reste (CLI, application web) est éphémère.
→ [Daemon](../omnitron/daemon.md)

**Décorateur** — Syntaxe de métadonnées TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Pilote la grammaire DI + Netron.
→ [Catalogue des décorateurs](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fonction dans `omnitron.config.ts`
qui déclare l'écosystème (applications, stacks, infrastructure,
supervision).

**`defineSystem(definition)`** — Fonction dans le fichier `bootstrap.ts` de chaque application
qui déclare la topologie des processus (`IProcessEntry[]`).

**DI** — Injection de dépendances (Dependency Injection). Le conteneur résout les dépendances
déclarées via le constructeur ou `@Inject(token)`.

**Discovery (découverte)** — Primitive de découverte de services (`titan-discovery`).
Registre adossé à Redis avec signaux de battement de cœur ; compatible multi-pod.

**DLQ** — File d'attente de lettres mortes (Dead-letter queue). Les notifications en échec y aboutissent pour
une inspection manuelle.

**DTO** — Objet de transfert de données (Data Transfer Object). Une structure typée renvoyée par une
méthode RPC.

## E {#e}

**Écosystème** — Configuration de projet de niveau supérieur (`omnitron.config.ts`).
Liste les applications, stacks, supervision et infrastructure.

**Edge** — Environnements d'exécution conçus pour des requêtes de courte durée à proximité des utilisateurs
(Cloudflare Workers, Deno Deploy). Non pris en charge par le daemon Omnitron
(Node uniquement).

**Event-bus (bus d'événements)** — Distribution d'événements inter-services. `titan-events`
fournit un bus en processus ; `titan-notifications` ajoute une livraison durable
inter-processus.

## F {#f}

**Fan-out architecture (architecture en éventail)** — Architecture de production : une application d'identité
+ N applications spécialisées partageant le JWT et le registre de sessions Redis.

**`@Field`** — Champ de formulaire sensible au schéma de Prism. Lit le schéma zod
depuis `<SchemaProvider>` pour le type, le caractère obligatoire et les contraintes.

**Fleet** — Inventaire de daemons distants adressés par alias.
Distinct du **cluster** (qui ajoute l'élection du leader).

**`forFeature(...)`** — Fabrique de module ajoutant une configuration supplémentaire
par fonctionnalité (dépôts, indicateurs, clients nommés) après
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabrique de module de niveau supérieur. Configuration synchrone vs asynchrone.

**`forWorker(...)`** — Fabrique spécifique à `titan-notifications` pour
le pod worker (par opposition au pod producteur).

## G {#g}

**Gateway** — Proxy inverse OpenResty/Lua fourni avec Omnitron.
Provisionné par stack ; prend en charge le mode maintenance Lua.

**Glossaire** — Cette page.

## H {#h}

**Health probe (sonde de santé)** — Contrôle Live/Ready renvoyant l'état du service.
Propulsé par les indicateurs de `titan-health`.

**Hook** — Rappel de cycle de vie (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) déclaré sur `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure (sous-système d')** — Provisionneur déclaratif d'Omnitron
pour Postgres / Redis / S3 / conteneurs personnalisés.
→ [Infrastructure](../omnitron/infrastructure.md)

**`@Inject(token)`** — Décorateur DI marquant un paramètre ou une
propriété pour une résolution basée sur un jeton.

**`@Injectable()`** — Décorateur de classe marquant une classe comme
instanciable par le système DI.

**`IProcessEntry`** — Spécification par processus dans `defineSystem`.
Devient exactement un fork (ou N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Clés publiques utilisées pour vérifier les JWT RS256 ;
soumises à rotation par URL.

**JWT** — JSON Web Token. L'identifiant d'authentification par défaut.

## K {#k}

**Kb** — Framework de base de connaissances alimentant `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + greffons fournis dans `titan-database` —
RLS, suppression logique, horodatages, audit.

## L {#l}

**L1 / L2 cache (cache L1 / L2)** — Cache à deux niveaux : L1 en processus (LRU/LFU),
L2 dans Redis (durable).

**Leader election (élection du leader)** — Variante simplifiée de Raft pour le mode cluster.
Délai d'élection de 5 à 15 s, battement de cœur de 2 s.

**Lifecycle (cycle de vie)** — `onInit` → `onStart` → `onStop` → `onDestroy`,
déclenché dans l'ordre des dépendances.

**Logger** — Journaliseur structuré basé sur pino ; module intégré.

**Lua maintenance flag (indicateur de maintenance Lua)** — Bascule au niveau de la gateway dans Redis ; activez-la
pour renvoyer un code 503 avec page de maintenance sans redémarrage.

## M {#m}

**MCP** — Model Context Protocol. Standard permettant aux agents d'IA de
découvrir et d'appeler des outils. Le serveur MCP d'Omnitron expose environ 40 outils.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format de sérialisation binaire. Format filaire par défaut de Netron ;
préserve Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook enfichable par appel. Trois étapes :
pré-requête / post-réponse / erreur.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Une unité de composition. Classe dotée de `@Module({...})`.
Déclare les fournisseurs + importations + exportations.

**Module-worker mode (mode module-worker)** — Mode de lancement par application où chaque
`IProcessEntry` est un fork distinct n'important que le fichier module de ce
processus. À comparer avec le **mode classique**.

## N {#n}

**Nexus** — Le conteneur DI personnalisé utilisé par Titan. Basé sur des jetons de classe ;
prend en charge l'injection contextuelle.

**Netron** — Le plan RPC de Titan. Le même `@Service` sur quatre
transports. → [Netron](../titan/netron)

**Node (nœud)** — Soit un processus Node.js, soit un nœud de fleet (machine).
Désambiguïsé par le contexte.

**`NodeInfo`** — Métadonnées par nœud de Discovery : identifiant, adresse,
services, horodatage.

## O {#o}

**`OmnitronDaemon`** — Le service RPC principal du daemon.
26 méthodes : start/stop/restart/scale/inspect/etc.

**Opérateur** — Humain ou agent pilotant la plateforme via CLI /
console / MCP. Également : rôle RBAC intermédiaire
(`viewer < operator < admin`).

**Orchestrateur** — Sous-système à l'intérieur du daemon qui gère
le lancement par application (chargeur bootstrap, compilateur ts, observateur de fichiers,
résolveur de dépendances, …).
→ [Orchestrateur](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Équilibrage de charge par puissance de deux choix (Power-of-two-choices). Sélectionne 2
workers aléatoires ; distribue vers le moins chargé. Équilibre quasi optimal.

**PaaS** — Plateforme en tant que service (Platform-as-a-Service). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Décorateurs de cycle de vie
sur les méthodes.

**`@Process()`** — Marque une classe comme processus worker
`titan-pm`.

**`@Public()`** — Expose une méthode sur Netron (noyau) ;
marqueur de contournement d'authentification (titan-auth) ; marqueur IPC de worker (titan-pm).
Trois décorateurs, effets différents — distingués par l'import.

**Pilier** — Couche supérieure de la pile : Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Fournisseur racine pour les composants Prism ;
configure le thème MUI, la snackbar, etc.

## Q {#q}

**Query cache (cache de requêtes)** — Cache sensible à React de netron-react construit sur
QueryCache. Alimente `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Contrôle d'accès basé sur les rôles (Role-Based Access Control). Trois rôles intégrés :
viewer, operator, admin.

**Reconciler (réconciliateur)** — Boucle du sous-système d'infrastructure : services
déclarés vs conteneurs réels ; créer / recréer / redémarrer /
supprimer.

**RLS** — Sécurité au niveau des lignes (Row-Level Security). Fonctionnalité Postgres ; le greffon Kysera de `titan-database`
applique l'isolation des locataires au niveau de la couche SQL.

**Route** — En RPC : rien (les services possèdent des méthodes, pas des URL).
Dans l'application web : chemin react-router-dom.

## S {#s}

**Sandbox** — Portée DI isolée par contexte. Utilisée pour
le traitement des requêtes multi-locataires.

**Schema-aware form (formulaire sensible au schéma)** — Modèle `<SchemaProvider>` + `<Field>`
de Prism. Le schéma détermine le type d'entrée, le caractère obligatoire et les contraintes.

**Service** — Classe dotée de `@Service('name@version')`. Expose
des méthodes `@Public()` sur Netron.

**Service descriptor (descripteur de service)** — Métadonnées d'exécution sur un service :
nom, version, méthodes, schémas. Renvoyé par
`getServiceDescriptor`.

**Session** — Session d'authentification utilisateur. Identifiant stocké dans Redis sous
`omni:session:{sid}` ; révocation instantanée par suppression.

**Stack** — Environnement nommé dans un projet (dev / staging /
prod). Chacune peut disposer de ses propres surcharges d'infrastructure.

**Stale-while-revalidate** — Stratégie de cache : servir des données obsolètes et rafraîchir
en arrière-plan. Les options de `titan-cache` portant ce nom sont déclarées mais ne sont pas
consommées par son implémentation actuelle.

## T {#t}

**TTL** — Durée de vie (Time-to-live). Utilisée pour les entrées de cache, les enregistrements de session
et les battements de cœur de découverte.

**`titan-X`** — Paquet officiel de l'espace de travail installable séparément (par exemple
`titan-auth`, `titan-cache`).

**Topologie** — Déclaration par processus de `expose` /
`access` contrôlant le maillage de services inter-processus.

**Transport** — Format filaire. Netron en parle quatre : HTTP, WS, TCP,
Unix.

**Tutoriel** — Le parcours guidé en 6 étapes.
→ [Tutoriel](../tutorial)

## U {#u}

**Unix socket (socket Unix)** — Mécanisme IPC local. Plan de gestion par défaut du daemon Omnitron
(`~/.omnitron/daemon.sock`).

**Uptime bar (barre de disponibilité)** — Visualisation sur 90 jours en vert/jaune/rouge par nœud
dans l'application web.

## V {#v}

**`@Validate({ input: schema })`** — Décorateur exécutant un schéma zod avant
le corps de la méthode. Une entrée invalide lève `Errors.validation`.

**Viewer** — Rôle RBAC le plus bas. Lecture seule : list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Journal d'écriture anticipée (Write-Ahead Log). Utilisé par `titan-telemetry-relay` pour
la mise en tampon durable.

**Worker pool (pool de workers)** — Groupe de processus multi-instances avec équilibrage de charge P2C ;
géré par `titan-pm`.

## Z {#z}

**Zod** — Bibliothèque de schémas. Utilisée partout pour la validation, la
configuration et les types de contrat. Réexportée depuis
`@omnitron-dev/titan/validation`.

**Zero codegen (zéro génération de code)** — La propriété emblématique de la pile : aucun
code généré entre le serveur et le client ; le compilateur TypeScript
est la seule source de vérité.

## Voir aussi {#see-also}

- [Référence des paquets](./packages.md) — chaque paquet npm
- [Architecture](../foundations/architecture.md) — ce qui va où
- [Comparaison](../comparison.md) — les termes dans le contexte des alternatives
