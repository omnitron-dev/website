---
sidebar_position: 4
id: "fr/troubleshooting"
slug: "/fr/docs/troubleshooting"
title: "FAQ + Dépannage"
description: "Questions fréquentes et points de blocage courants sur l'ensemble de la pile."
locale: "fr"
canonicalId: "troubleshooting"
canonicalSha256: "676ecabaddcc258d"
---

# FAQ + Dépannage {#faq-troubleshooting}

Pour les erreurs `E401`, les versions de paquets manquantes, l'intégrité du fichier de verrouillage ou une erreur d'âge minimal de publication, commencez par les [diagnostics du registre](./getting-started/package-registry.md#troubleshooting).

Les questions et erreurs qui reviennent le plus souvent. Les pages propres à chaque module comportent chacune une section « Anti-modèles » — cette page rassemble celles qui sont transversales.

## FAQ {#faq}

### Pourquoi les décorateurs ? {#why-decorators}

Titan lit les déclarations de services, de modules et d'injections à partir des décorateurs TypeScript. Pour la configuration publiée, activez `experimentalDecorators` et `emitDecoratorMetadata` et importez `reflect-metadata` avant le démarrage. Des jetons explicites identifient les interfaces à l'exécution. [Démarrage rapide](./getting-started/quickstart.md) · [Injection de dépendances](./titan/di/overview.md)

### Pourquoi un conteneur d'injection de dépendances personnalisé (Nexus) ? {#why-a-custom-di-container-nexus}

Nexus gère les fournisseurs au sein de Titan. Un jeton identifie ce qu'il faut résoudre, un fournisseur décrit comment le construire et la portée contrôle la durée de vie de l'instance. Un pool de bases de données peut vivre pendant toute la durée de vie de l'application tandis qu'un contexte de requête appartient à un seul appel. [Déclarations de fournisseurs](./titan/di/providers.md) · [Portées](./titan/di/scopes.md)

### Pourquoi MessagePack plutôt que JSON sur le réseau ? {#why-messagepack-over-json-for-the-wire}

Le protocole binaire de Netron utilise MessagePack. Les deux extrémités doivent s'accorder sur les types d'extension lorsqu'une valeur nécessite plus qu'un simple nombre, une chaîne, un objet ou un tableau. Titan enregistre des codecs pour des valeurs telles que `Date`, `Map` et `BigInt`. La taille encodée dépend des messages réels. [Types sur le réseau et codes d'extension](./titan/netron/serialization.md)

### Pourquoi un seul démon et non des sidecars par application ? {#why-one-daemon-not-per-app-sidecars}

Chaque nœud expose un plan de contrôle unique pour les applications enregistrées. La CLI et la Console utilisent Netron pour lire l'état et demander des opérations de cycle de vie. Avec l'exécution résidente, le propriétaire détient les processus applicatifs et le gardien supervise le backend. Cela permet au remplacement du backend de préserver les applications en cours d'exécution. [Architecture illustrée d'un nœud](./omnitron/architecture.md) · [Remplacement du backend](./omnitron/backend-handoff.md)

### Pourquoi un monorepo ? {#why-monorepo}

L'espace de travail permet aux mainteneurs de modifier ensemble un contrat de service, son client et leurs tests. Les applications dans des dépôts distincts peuvent publier leurs types partagés sous forme de paquet. Dans les deux cas, un plan de compatibilité reste nécessaire lorsque le client et le serveur sont déployés indépendamment. [Organisation de l'espace de travail](./foundations/monorepo.md)

### Titan est-il prêt pour la production ? {#is-titan-production-ready}

Évaluez les chemins dont dépend votre application. Testez le démarrage, l'arrêt gracieux, les défaillances de dépendances, les migrations et la reprise sous une charge représentative. Le guide de préparation énumère les vérifications et la page de compatibilité identifie les environnements d'exécution pris en charge. [Préparation à la production](./deployment/production-readiness.md) · [Compatibilité](./reference/compatibility.md)

### Pourquoi le module X n'existe-t-il pas ? {#why-isnt-there-x-module}

La [carte des modules](./titan/modules/module-map.mdx) répertorie les intégrations publiées et leurs responsabilités. Pour une fonctionnalité propre à votre application, déclarez ses fournisseurs, ses dépendances et son cycle de vie sous forme de module Titan. [Créer un module](./titan/modules-system/authoring-modules.md)

### Puis-je utiliser Bun ou Deno ? {#can-i-use-bun-or-deno}

Le démon Omnitron s'exécute sur Node.js. Certains paquets de bibliothèques testent également une sélection d'API sur Bun et Deno. Vérifiez la paire paquet / environnement d'exécution importée par votre application. [Couverture multi-environnements](./testing/cross-runtime.md) · [Compatibilité](./reference/compatibility.md)

### Comment fonctionnent les tarifs et les licences ? {#how-does-pricing--licensing-work}

Le dépôt public Omnitron est sous licence MIT. Sa licence définit les conditions d'utilisation et de distribution du code. L'hébergement, les noms de domaine et tous les services externes que vous activez constituent des coûts distincts. [Licence](https://github.com/omnitron-dev/omni/blob/v0.4.46/LICENSE)

### Quand NE faut-il PAS utiliser cette pile ? {#when-should-i-not-use-this-stack}

Choisissez les paquets dont votre projet a besoin. Lumen peut publier un site statique sur un hébergeur web ordinaire. Xec peut exécuter une automatisation unique de manière indépendante. Un navigateur peut appeler Netron via `netron-browser` sans React. Le superviseur est pertinent lorsque vous souhaitez disposer d'un plan de contrôle persistant pour les processus et l'infrastructure. [Cas d'usage de Lumen](./lumen/use-cases.md) · [Modèles de projet](./omnitron/projects.md#choose-a-project) · [Compatibilité](./reference/compatibility.md)

## Dépannage {#troubleshooting}

### « Cannot resolve token X » {#cannot-resolve-token-x}

Le conteneur n'a pas trouvé de fournisseur pour le jeton `X`. Causes :

| Cause | Solution |
| ----- | --- |
| Module non importé | Ajoutez-le à `imports: [...]` du module parent |
| Fournisseur manquant | Ajoutez `{provide: TOKEN, useClass: ...}` à `providers: [...]` |
| Dépendance circulaire | Inspectez le chemin de dépendance et extrayez le fournisseur partagé ou introduisez une frontière explicite |
| Deux versions de `@omnitron-dev/titan` installées | `pnpm why @omnitron-dev/titan` — doit signaler une seule version résolue |
| Mauvaise référence de module (par ex., importation de l'application `Foo` alors que le service se trouve dans `Bar`) | Utilisez `app.resolve(TOKEN)` pour inspecter, puis remontez les déclarations |

### « Container class identity mismatch » {#container-class-identity-mismatch}

Cette erreur apparaît lorsque vous lancez une application dans le mode
module-worker d'Omnitron :

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Cause : l'application a épinglé une version de `@omnitron-dev/titan` différente
de celle du démon, **ou** l'espace de travail possède des répertoires
`node_modules` parallèles résolus différemment.

Solution : exécutez `pnpm dedupe`, puis `pnpm why @omnitron-dev/titan` — la commande
doit renvoyer une seule version résolue. Dans le cas contraire, alignez les plages
de `peerDependencies` entre les paquets.

### L'application démarre, mais la première requête reste bloquée {#app-boots-but-first-request-hangs}

Un service lourd n'a probablement pas encore été initialisé. Chargez-le de manière
anticipée dans `afterCreate` :

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consultez [Bonnes pratiques / Chargement anticipé des services lourds](./omnitron/best-practices.md#eager-loading-heavy-services).

### L'observateur de fichiers se déclenche constamment en développement {#watcher-fires-constantly-in-dev}

Identifiez d'abord l'observateur concerné. Les applications bootstrap utilisent le graphe
d'importation d'esbuild ; les applications basées sur des commandes utilisent
l'observateur du système de fichiers. Les fichiers de test, les dépendances et les
répertoires de sortie générés sont ignorés par défaut par l'observateur du système de
fichiers, notamment `node_modules`, `dist`, `.turbo`, `coverage` et `.next`.

Les exclusions supplémentaires sont des **segments de chemin**, et non des expressions glob :

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

N'utilisez pas `**/dist/**` : ce n'est pas un segment correspondant. Inspectez le chemin
modifié dans les journaux et supprimez tout observateur redondant plutôt que de
surveiller la sortie générée des paquets externes d'une application bootstrap. Consultez
[développement en espace de travail partagé](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un paquet source de l'espace de travail échoue lors de la lecture d'une définition de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un paquet exportant ses sources importe un module `.js` voisin qui n'existe qu'en
TypeScript, le chargement Node standard ne suffit pas. Le lecteur de définitions doit
compiler ce graphe d'espace de travail avec la même politique que le bundler de
l'application. Les décorateurs et les propriétés de paramètres exigent également une
compilation ; modifier simplement une extension d'importation ne résout pas ce contrat.

Vérifiez le propriétaire actif ainsi que le backend avec `omnitron backend status`.
Un passage de relais du backend conserve le code chargé par le propriétaire. Vérifiez le
chemin source de développement par rapport au runtime exact du propriétaire avant de
démarrer des charges de travail ; encadrez tout remplacement nécessaire du propriétaire
par un plan concret de pause et de retour arrière. Ne copiez pas de fichiers JavaScript
dans les répertoires source et ne substituez pas une version figée tout en affirmant que
la surveillance des sources du backend est activée.

### « Daemon already running » {#daemon-already-running}

Exécutez `omnitron backend status` et `omnitron status` pour identifier le backend qui
dessert les requêtes, son propriétaire et les applications en cours d'exécution. Un
identifiant de processus seul ne permet pas d'établir la propriété après un redémarrage.
Pour une mise à jour du runtime interrompue, inspectez le plan enregistré avec
`omnitron runtime update status` ; son reçu indique l'action de récupération prise en
charge. [Cycle de vie du démon](./omnitron/daemon.md) · [Mises à jour du runtime](./omnitron/cli.md#local-runtime-updates)

### Battements de cœur / découverte instables {#heartbeat--discovery-flapping}

Identifiez la couche qui a signalé la perte. `omnitron node check` teste la connexion du
nœud enregistré. Une application utilisant Titan Discovery maintient son propre battement
de cœur et son propre TTL dans son registre. Comparez les intervalles réels entre
battements de cœur, la latence du registre et le TTL configuré avant d'en modifier les
seuils. [Réglage du TTL de découverte](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Le build échoue avec « broken anchor » {#build-fails-with-broken-anchor}

Les liens Markdown Lumen utilisent des identifiants d'ancre générés à partir des titres.
Si vous pointez vers `#someAnchor` alors que le titre est `## Some long heading`,
l'ancre est `#some-long-heading`.

Solution : faites correspondre le slug généré automatiquement. Lancez le build ;
l'avertissement affiche le chemin résolu.

### Un composant React se re-rend trop souvent {#react-component-re-renders-too-often}

Distinguez d'abord un rendu React d'une requête réseau à l'aide du panneau Réseau du
navigateur. Netron React dérive la clé de cache à partir du service, de la méthode et
des arguments sérialisés. Un tableau nouvellement alloué contenant les mêmes valeurs
peut toujours identifier la même requête.

Si une requête se répète, vérifiez la clé, les remontages de composants, `staleTime`,
l'invalidation et les paramètres de rafraîchissement. Si la clé et le nombre de requêtes
sont stables, utilisez le profileur React pour identifier l'état ou le rendu parent qui
a changé. [Options de cache de requête et de rafraîchissement](./frontend/netron/caching.md#cache-key)

### Erreur TypeScript « Type X is not assignable to type Y » après une modification serveur {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Comparez les arguments et le type de retour de l'appelant avec la nouvelle déclaration
du service. Mettez à jour le consommateur et ses tests par rapport au contrat attendu.
Si les clients et les serveurs sont déployés séparément, introduisez une transition
compatible avant d'exiger la nouvelle forme. [Contrats de service](./titan/netron/services.md)

### « Maximum call stack exceeded » dans un middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware récursif — généralement un middleware qui appelle `next()` et rentre dans
le même middleware (garde oubliée, nouvelle tentative infinie).

Solution : plafonnez le nombre de tentatives et assurez-vous que `next()` est appelé
exactement une fois par invocation.

### L'application web affiche ChunkLoadError après un déploiement {#webapp-shows-chunkloaderror-after-deploy}

Du HTML ancien mis en cache dans le navigateur d'un utilisateur tente de récupérer des
chunks JS supprimés issus du build précédent.

Solutions (combinez les deux) :
1. **Conservez les chunks hachés précédents en ligne d'une version à l'autre :**
   reportez les actifs du build précédent dans le pool d'actifs statiques immuables de
   l'hôte via `omnitron --json fleet publish-assets` (ou `carryPreviousBuildForward` /
   `publishLocalAssets` — voir [Pools d'actifs statiques immuables](./omnitron/releases.md#immutable-static-asset-pools)),
   et servez un véritable code `404` avec `Cache-Control: no-store` pour les actifs
   manquants plutôt qu'un repli HTML SPA.
2. **Récupérez proprement côté navigateur :** utilisez `useUpdateMonitor` /
   `isChunkLoadError` de Prism (ou un écouteur global `error`/`unhandledrejection`) pour
   recharger la page une fois par session lorsqu'un bundle actif est remplacé.

### L'ingress de l'hôte est bloqué en `recoveryPending` ou en conflit de génération {#host-ingress-recovery-pending}

Une commande `omnitron infra ingress apply`, `remove` ou `takeover` interrompue laisse
un journal de publication durable, ou un autre opérateur a fait avancer la génération
d'ingress de l'hôte avant l'exécution de votre `apply`.

- Inspectez d'abord l'état : `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Si `recoveryPending` vaut `true` après un plantage ou un échec de rechargement,
  réconciliez explicitement le journal avec `omnitron --json infra ingress recover`
  avant de retenter un déploiement.
- En cas de conflit de génération, relisez l'état, réexécutez `infra ingress validate`
  avec la nouvelle valeur `expectedGeneration`, puis n'appliquez que votre manifeste
  propriétaire `(project, stack, app)`. Consultez
  [Ingress public géré par l'hôte](./omnitron/infrastructure.md#host-owned-public-ingress).

### Mise à niveau du backend ou rechargement de la passerelle locale bloqué après une interruption {#backend-upgrade-recovery}

- Si un backend candidat a échoué après avoir publié son certificat ou s'est arrêté
  sous un maintien `unconfirmed`, inspectez le plan de récupération avec
  `omnitron backend installation --recovery` et
  `omnitron backend recover <checkpoint> --certified-candidate --check` (ou
  `omnitron backend recover --current-state --check`), puis n'appliquez que le
  condensat de revue correspondant (`--review <digest>`). Consultez
  [Passage de relais du backend](./omnitron/backend-handoff.md).
- Si un redémarrage Docker local a cassé le câblage amont de la passerelle, vérifiez et
  rechargez avec
  `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Erreur Redis « ECONNREFUSED » au démarrage en développement {#redis-econnrefused-on-dev-boot}

Le conteneur d'infrastructure n'est pas démarré. Selon votre besoin :

- `omnitron up` (provisionne automatiquement l'infrastructure).
- `omnitron infra up` (uniquement l'infrastructure).
- Vérifiez avec `omnitron infra status` (alias `ps`).

### Migration de base de données verrouillée {#database-migration-locked}

L'exécuteur n'a pas pu acquérir son verrou de migration. Vérifiez le déploiement déjà en
cours et inspectez l'état des migrations pour la même base de données. Dans PostgreSQL,
`pg_locks` identifie les détenteurs de verrous consultatifs et `pg_stat_activity`
identifie leurs sessions. Les verrous consultatifs de niveau session sont libérés lorsque
la connexion détentrice se termine. `pg_advisory_unlock_all()` n'affecte que la session
qui l'appelle.

Laissez la migration active se terminer ou utilisez la procédure de récupération du
déploiement propriétaire. Une fois que le détenteur a terminé, vérifiez l'historique et
les sommes de contrôle des migrations avant de réessayer.
[Migrations Omnitron](./omnitron/migrations.md) · [Verrous consultatifs PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### « Health probe times out » {#health-probe-times-out}

Le point de terminaison de santé met plus de temps que `health.timeout`
(5 s par défaut).

Causes :
- La sonde exécute une véritable requête en base de données — elle devrait utiliser le
  résumé de santé mis en cache.
- Un indicateur reste bloqué — exécutez `omnitron health-check <app>` pour obtenir le
  rapport détaillé par sonde et repérer l'indicateur lent.

Solution : pré-mettez en cache le résultat de santé ; définissez des délais
d'expiration par indicateur.

### « JWT expired » alors que je viens de me connecter {#jwt-expired-but-i-just-signed-in}

Vérifiez l'horloge du vérificateur par rapport au service émetteur et comparez les
revendications d'expiration et de début de validité du jeton avec la tolérance de décalage
configurée. Conservez le jeton dans les outils de confiance de l'application. Corrigez
d'abord la dérive d'horloge, puis passez en revue la durée de vie du jeton d'accès et la
gestion du rafraîchissement. [Émission et rotation des jetons](./auth/token-issuance.md)

### Une commande CLI ne renvoie rien {#cli-command-returns-nothing}

Utilisez `--json` pour voir la sortie brute. La plupart des commandes suppriment
leur sortie lorsqu'il n'y a rien à afficher.

```bash
omnitron --json status
```

### Une pull-request échoue en CI sur un test sans rapport {#pull-request-fails-ci-on-unrelated-test}

Recherchez un état partagé entre les tests. Coupables fréquents :
- `vi.useFakeTimers()` non restauré — fuit dans le test suivant.
- État de mock singleton — utilisez `vi.clearAllMocks()` dans `beforeEach`.
- Ligne de base de données laissée par un test sans rollback.
- Écritures sur le système de fichiers en dehors de `tmp/`.

Exécutez le test en échec de manière isolée : `vitest run path/to/file.test.ts -t 'test name'`.

## Où chercher ensuite {#where-to-look-next}

Si la question ci-dessus ne vous a pas aidé :

| Symptôme | Page |
| ------- | ---- |
| Problème spécifique à un module | Page du module → section « Anti-patterns » |
| Problème RPC / réseau | [Transports Netron](./frontend/netron/transports.md) + [erreurs](./frontend/netron/errors.md) |
| Problème d'authentification | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Le démon ne démarre pas | [Démon](./omnitron/daemon.md) |
| Problème de tests | [Tests](./testing/index.md) |
| Lenteur / CPU élevé | [Observabilité](./omnitron/observability.md) |
| Infrastructure (Postgres/Redis) | [Infrastructure](./omnitron/infrastructure.md) |
| Rendu incorrect d'un composant | [Composants Prism](./frontend/prism/components.md) |
| Envie de contribuer à un correctif | [Contribuer](./community/contributing.md) |

## Voir aussi {#see-also}

- [Comparaison](./comparison.md) — contexte expliquant « pourquoi cette pile »
- [Bonnes pratiques](./omnitron/best-practices.md) — modèles qui
  évitent la plupart des problèmes ci-dessus
- [Architecture](./foundations/architecture.md) — comment les couches s'assemblent
