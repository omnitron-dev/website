---
sidebar_position: 2
id: "fr/reference/glossary"
slug: "/fr/docs/reference/glossary"
title: "Glossaire"
description: "Tous les termes utilisés à travers la stack, avec références croisées."
locale: "fr"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Glossaire {#glossary}

Termes utilisés à travers la stack. Avec références croisées ; cliquez pour accéder à la page détaillée.

## A {#a}

**Application** — L'objet racine de Titan créé par
`Application.create(module, options)`. Il détient le conteneur d'injection de dépendances (DI),
les transports Netron et les hooks de cycle de vie.
→ [Application](../titan/application)

**`@Auth(opts)`** — Décorateur de méthode issu de `@omnitron-dev/titan/decorators`
qui restreint un appel RPC Netron par rôle/permission/politique.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fournit des décorateurs distincts
`@RequireAuth` / `@RequireRole`.)
→ [Authentification Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestionnaire d'état d'authentification côté navigateur
(issu de `@omnitron-dev/netron-browser`) : stocke les jetons,
les rafraîchit automatiquement et synchronise entre les onglets.
→ [Authentification netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Le scaler de pool de workers intégré à `titan-pm`.
Ajuste `instances` en fonction du CPU, de la profondeur de file d'attente et de la mémoire.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Délai exponentiel entre les tentatives de réessai.
`computeBackoff()` est la primitive partagée.

**`BackendPool`** — Client RPC multi-backend ; route les appels vers
différents serveurs Netron selon un motif de nom de service.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Composant composite de haut niveau de Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocs Prism](../frontend/prism/blocks.md)

**Bootstrap** — Le point d'entrée par application qui exporte
`defineSystem({...})`. L'orchestrateur l'importe pour connaître
la topologie des processus d'une application.
→ [Configuration](../omnitron/configuration.md)

## C {#c}

**Clé de cache** — `[service, method, args]` pour `useQuery`.
Les arguments sont comparés par égalité profonde (deep-equal).

**`@Cacheable`** — Mémoïse la valeur de retour d'une méthode dans `titan-cache`.

**`cuid`** — Générateur d'identifiants sûrs pour les URL et résistants aux collisions.
→ [cuid](../utilities/cuid.md)

**Coupe-circuit** — Se déclenche après N échecs consécutifs ;
échoue rapidement pendant la période de refroidissement. Passe en état semi-ouvert avec une sonde.
→ [Client navigateur / Interface HTTP fluide](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Mode classique** — Mode de lancement par application où un seul fork exécute
l'intégralité du bootstrap de bout en bout. À comparer avec le **mode module-worker**.

**Cluster** — Ensemble de daemons Omnitron avec élection de leader +
réplication d'état. Différent de la **flotte** (pas d'élection).
→ [Cluster + Flotte](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT liant un jeton d'accès à durée de vie courte à
l'identifiant d'un jeton de rafraîchissement à durée de vie longue via HMAC. Invalide immédiatement
le jeton d'accès lorsque la chaîne de rafraîchissement effectue une rotation.

**Codegen** — Étape de traduction entre le serveur et le client (par ex.,
OpenAPI → TS, protobuf → TS). Cette stack n'utilise **aucun** codegen.

**Conteneur** — Le registre DI ; résout et met en cache les fournisseurs (providers).
Construit sur la primitive Nexus.

**Vérification d'identité du conteneur** — Garde-fou au démarrage garantissant que la
classe `Container` importée par les modules d'une application est physiquement
la même classe que celle du daemon. Des versions différentes provoquent
une erreur explicite plutôt qu'une défaillance mystérieuse.

**Injection contextuelle** — Même jeton DI, différents fournisseurs
sélectionnés selon le contexte de requête (multi-tenant, multi-environnement).

**Contrat** — L'interface de service TypeScript. Le contrat
entre le serveur et le client.

## D {#d}

**Daemon** — Le processus superviseur longue durée d'Omnitron.
Toujours actif ; tout le reste (CLI, application web) est éphémère.
→ [Daemon](../omnitron/daemon.md)

**Décorateur** — Syntaxe de métadonnées TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Pilote la grammaire DI + Netron.
→ [Catalogue des décorateurs](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Fonction dans `omnitron.config.ts`
qui déclare l'écosystème (applications, stacks, infrastructure,
supervision).

**`defineSystem(definition)`** — Fonction dans le `bootstrap.ts` de chaque application
qui déclare la topologie des processus (`IProcessEntry[]`).

**DI** — Injection de dépendances. Le conteneur résout les dépendances
déclarées via le constructeur ou `@Inject(token)`.

**Découverte** — Primitive de découverte de services (`titan-discovery`).
Registre adossé à Redis avec signaux de vie (heartbeats) ; compatible multi-pod.

**DLQ** — File de lettres mortes (Dead-letter queue). Les notifications en échec y aboutissent pour
inspection manuelle.

**DTO** — Data Transfer Object. Une structure typée retournée par une
méthode RPC.

## E {#e}

**Écosystème** — Configuration de projet de niveau supérieur (`omnitron.config.ts`).
Liste les applications, les stacks, la supervision et l'infrastructure.

**Edge** — Environnements d'exécution conçus pour des requêtes courtes à proximité des utilisateurs
(Cloudflare Workers, Deno Deploy). Non pris en charge par le daemon
Omnitron (Node uniquement).

**Bus d'événements** — Distribution d'événements inter-services. `titan-events`
fournit un bus en processus ; `titan-notifications` ajoute une livraison durable
inter-processus.

## F {#f}

**Architecture fan-out** — Forme de production : une application d'identité
+ N applications spécialisées partageant des JWT + un registre de sessions Redis.

**`<Field>`** — Espace de noms de champs de formulaire liés à RHF dans Prism (`Field.Text`,
`Field.Select`, …), associé à `zodResolver` et à des générateurs de validation
localisés optionnels `<SchemaProvider>`.

**Flotte** — Inventaire de daemons distants adressés par alias.
Distinct du **cluster** (qui ajoute l'élection de leader).

**`forFeature(...)`** — Fabrique de module ajoutant une configuration supplémentaire
par fonctionnalité (dépôts, indicateurs, clients nommés) après
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabrique de module de niveau supérieur. Configuration synchrone vs asynchrone.

**`forWorker(...)`** — Fabrique spécifique à `titan-notifications` pour
le pod worker (par opposition au pod producteur).

## G {#g}

**Passerelle (Gateway)** — Proxy inverse OpenResty/Lua fourni avec Omnitron.
Provisionné par stack ; prend en charge le mode maintenance Lua.

**Glossaire** — Cette page.

## H {#h}

**Sonde de santé** — Vérification Live/Ready retournant l'état
du service. Propulsée par les indicateurs `titan-health`.

**Hook** — Callback de cycle de vie (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) déclaré sur `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Sous-système d'infrastructure** — Provisionneur déclaratif d'Omnitron
pour Postgres / Redis / S3 / conteneurs personnalisés.
→ [Infrastructure](../omnitron/infrastructure.md)

**`@Inject(token)`** — Décorateur DI marquant un paramètre ou une
propriété pour une résolution basée sur un jeton.

**`@Injectable()`** — Décorateur de classe marquant une classe comme
instanciable par DI.

**`IProcessEntry`** — Spécification par processus dans `defineSystem`.
Devient exactement un fork (ou N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Clés publiques utilisées pour vérifier les
JWT RS256 ; renouvelées par rotation via URL.

**JWT** — JSON Web Token. Le justificatif d'authentification par défaut.

## K {#k}

**Kb** — Framework de base de connaissances propulsant `omnitron kb mcp`.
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

**Indicateur de maintenance Lua** — Bascule au niveau de la passerelle dans Redis ; activez-le
pour renvoyer un code 503 avec une page de maintenance sans redémarrage.

**Lumen** — Compilateur de documents et système de publication (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Aperçu de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard permettant aux agents d'IA de
découvrir et d'appeler des outils. Le serveur MCP d'Omnitron expose 60 outils typés
(49 outils daemon + 11 outils KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Format de sérialisation binaire. Format réseau par défaut de Netron ;
préserve Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook enfichable par appel. Trois étapes :
pré-requête / post-réponse / erreur.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Une unité de composition. Classe dotée de `@Module({...})`.
Déclare les fournisseurs + importations + exportations.

**Mode module-worker** — Mode de lancement par application où chaque
`IProcessEntry` est un fork distinct n'important que le fichier module de ce
processus. À comparer avec le **mode classique**.

## N {#n}

**Nexus** — Le conteneur DI personnalisé utilisé par Titan. Basé sur les
jetons de classe ; prend en charge l'injection contextuelle.

**Netron** — Le plan RPC de Titan. Même `@Service` sur quatre
transports. → [Netron](../titan/netron)

**Node** — Soit un processus Node.js, SOIT un nœud de flotte (machine).
Le contexte permet de lever l'ambiguïté.

**`NodeInfo`** — Métadonnées par nœud de Discovery : ID, adresse,
services, horodatage.

## O {#o}

**`OmnitronDaemon`** — Le service RPC principal du daemon.
32 méthodes : start/stop/restart/scale/inspect/watch/etc.
→ [Référence des services](../omnitron/services-reference.md)

**Opérateur** — Humain / agent pilotant la plateforme via CLI /
console / MCP. Également : rôle RBAC intermédiaire
(`viewer < operator < admin`).

**Orchestrateur** — Sous-système à l'intérieur du daemon qui gère
le lancement par application (chargeur de bootstrap, compilateur ts, observateur de fichiers,
résolveur de dépendances, …).
→ [Orchestrateur](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Équilibrage de charge « Power-of-two-choices ». Choisit 2 workers au hasard ;
répartit vers le moins chargé. Équilibrage quasi optimal.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Décorateurs de cycle de vie
sur les méthodes.

**`@Process()`** — Marque une classe comme processus worker `titan-pm`.

**`@Public()`** — Expose une méthode sur Netron (noyau) ;
marqueur de contournement d'authentification (titan-auth) ; marqueur IPC worker (titan-pm).
Trois décorateurs, des effets différents — distingués par leur importation.

**Pilier** — Couche de niveau supérieur de la stack : Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Fournisseur racine pour les composants Prism ;
configure le thème MUI, la snackbar, etc.

## Q {#q}

**Cache de requêtes** — Cache compatible React de netron-react basé sur
QueryCache. Propulse `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Contrôle d'accès basé sur les rôles (Role-Based Access Control). Trois rôles intégrés :
viewer, operator, admin.

**Réconciliateur** — Boucle du sous-système d'infrastructure : services déclarés
vs conteneurs réels ; créer / recréer / redémarrer /
supprimer.

**RLS** — Sécurité au niveau des lignes (Row-Level Security). Fonctionnalité Postgres ; le plugin
Kysera de `titan-database` applique l'isolation des locataires au niveau SQL.

**Route** — En RPC : rien (les services possèdent des méthodes, pas des URL).
Dans l'application web : chemin react-router-dom.

## S {#s}

**Sandbox** — Portée DI isolée par contexte. Utilisée pour
le traitement des requêtes multi-tenant.

**Formulaire guidé par schéma** — Modèle `<SchemaProvider>` + `<Field>`
de Prism. Le schéma détermine le type de champ, le caractère requis et les contraintes.

**Service** — Classe dotée de `@Service('name@version')`. Expose
des méthodes `@Public()` sur Netron.

**Descripteur de service** — Métadonnées d'exécution concernant un service :
nom, version, méthodes, schémas. Retourné par
`getServiceDescriptor`.

**Session** — Session d'authentification utilisateur. ID stocké dans Redis sous
`omni:session:{sid}` ; révocation instantanée par suppression.

**Stack** — Environnement nommé dans un projet (dev / staging /
prod). Chacune peut avoir ses propres surcharges d'infrastructure.

**Stale-while-revalidate** — Stratégie de cache : servir les données périmées et rafraîchir
en arrière-plan. Les options `titan-cache` portant ce nom sont déclarées mais ne sont pas
consommées par son implémentation actuelle.

## T {#t}

**TTL** — Durée de vie (Time-to-live). Utilisé pour les entrées de cache, les enregistrements
de session et les signaux de vie (heartbeats) de découverte.

**`titan-X`** — Paquet workspace officiel installable séparément (par ex.,
`titan-auth`, `titan-cache`).

**Topologie** — Déclaration par processus de `expose` /
`access` contrôlant le maillage de services inter-processus.

**Transport** — Format de transport réseau. Netron en gère quatre : HTTP, WS, TCP,
Unix.

**Tutoriel** — Le parcours guidé en 6 étapes.
→ [Tutoriel](../tutorial)

## U {#u}

**Socket Unix** — Mécanisme IPC local. Plan de gestion par défaut
du daemon Omnitron (`~/.omnitron/daemon.sock`).

**Barre de disponibilité (Uptime bar)** — Visualisation sur 90 jours vert/jaune/rouge par nœud
dans l'application web.

## V {#v}

**`@Validate({ input: schema })`** — Décorateur exécutant un schéma zod avant
le corps de la méthode. Une entrée invalide lève `Errors.validation`.

**Viewer** — Rôle RBAC le plus bas. Lecture seule : list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log (journal à écriture préalable). Utilisé par `titan-telemetry-relay` pour la mise en tampon durable.

**Worker pool** — Groupe de processus multi-instances avec équilibrage de charge P2C ; géré par `titan-pm`.

## Z {#z}

**Zod** — Bibliothèque de schémas. Utilisée partout pour la validation, la configuration et les types de contrat. Réexportée depuis `@omnitron-dev/titan/validation`.

**Zero codegen** — La propriété distinctive de la pile : aucun code généré entre le serveur et le client ; le compilateur TypeScript est la seule source de vérité.

## Voir aussi {#see-also}

- [Référence des paquets](./packages.md) — chaque paquet npm
- [Architecture](../foundations/architecture.md) — la place et le rôle de chaque élément
- [Comparaison](../comparison.md) — les termes dans le contexte des alternatives
