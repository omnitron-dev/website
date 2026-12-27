---
sidebar_position: 4
id: "fr/troubleshooting"
slug: "/fr/docs/troubleshooting"
title: "FAQ + Dépannage"
description: "Questions fréquentes et points de blocage courants sur l'ensemble de la stack."
locale: "fr"
canonicalId: "troubleshooting"
canonicalSha256: "1d66cc2830507be4"
---

# FAQ + Dépannage {#faq-troubleshooting}

En cas d'erreur `E401`, de versions de paquets manquantes, de problème d'intégrité du fichier de verrouillage ou d'erreur d'âge minimal de publication, commencez par les [diagnostics du registre](./getting-started/package-registry.md#troubleshooting).

Les questions et erreurs qui reviennent le plus souvent. Les pages propres à chaque
module comportent chacune une section « Anti-patterns » — cette page rassemble
les cas transversaux.

## FAQ {#faq}

### Pourquoi utiliser des décorateurs ? {#why-decorators}

Titan lit les déclarations de services, de modules et d'injections à partir des décorateurs TypeScript. Pour la configuration publiée, activez `experimentalDecorators` et `emitDecoratorMetadata` et importez `reflect-metadata` avant le démarrage. Des jetons explicites identifient les interfaces à l'exécution. [Démarrage rapide](./getting-started/quickstart.md) · [Injection de dépendances](./titan/di/overview.md)

### Pourquoi un conteneur d'injection de dépendances personnalisé (Nexus) ? {#why-a-custom-di-container-nexus}

Nexus gère les fournisseurs au sein de Titan. Un jeton identifie ce qu'il faut résoudre, un fournisseur décrit comment le construire et la portée contrôle la durée de vie de l'instance. Un pool de base de données peut vivre pendant toute la durée de vie de l'application, tandis qu'un contexte de requête appartient à un seul appel. [Déclarations de fournisseurs](./titan/di/providers.md) · [Portées](./titan/di/scopes.md)

### Pourquoi MessagePack plutôt que JSON sur le réseau ? {#why-messagepack-over-json-for-the-wire}

Le protocole binaire de Netron utilise MessagePack. Les deux extrémités doivent s'accorder sur les types d'extension lorsqu'une valeur nécessite plus qu'un simple nombre, une chaîne, un objet ou un tableau. Titan enregistre des codecs pour des valeurs telles que `Date`, `Map` et `BigInt`. La taille encodée dépend des messages réels. [Types réseau et codes d'extension](./titan/netron/serialization.md)

### Pourquoi un seul démon plutôt que des sidecars par application ? {#why-one-daemon-not-per-app-sidecars}

Chaque nœud expose un unique plan de contrôle pour les applications enregistrées. La CLI et la Console utilisent Netron pour lire l'état et demander des opérations sur le cycle de vie. Avec l'exécution résidente, le propriétaire détient les processus applicatifs et le gardien supervise le backend. Cela permet au remplacement du backend de préserver les applications en cours d'exécution. [Architecture illustrée des nœuds](./omnitron/architecture.md) · [Remplacement du backend](./omnitron/backend-handoff.md)

### Pourquoi un monorepo ? {#why-monorepo}

L'espace de travail permet aux mainteneurs de modifier ensemble un contrat de service, son client et leurs tests. Les applications situées dans des dépôts distincts peuvent publier leurs types partagés sous forme de paquet. Dans les deux organisations, un plan de compatibilité reste nécessaire lorsque le client et le serveur sont déployés indépendamment. [Organisation de l'espace de travail](./foundations/monorepo.md)

### Titan est-il prêt pour la production ? {#is-titan-production-ready}

Évaluez les chemins critiques dont dépend votre application. Testez le démarrage, l'arrêt gracieux, les dépendances en échec, les migrations et la reprise sous une charge représentative. Le guide de préparation énumère les vérifications à effectuer et la page de compatibilité indique les environnements d'exécution pris en charge. [Préparation à la production](./deployment/production-readiness.md) · [Compatibilité](./reference/compatibility.md)

### Pourquoi le module X n'existe-t-il pas ? {#why-isnt-there-x-module}

La [carte des modules](./titan/modules/module-map.mdx) répertorie les intégrations publiées et leurs responsabilités. Pour une fonctionnalité propre à votre application, déclarez ses fournisseurs, ses dépendances et son cycle de vie sous la forme d'un module Titan. [Créer un module](./titan/modules-system/authoring-modules.md)

### Puis-je utiliser Bun ou Deno ? {#can-i-use-bun-or-deno}

Le démon Omnitron s'exécute sur Node.js. Certains paquets de bibliothèques testent également une sélection d'API sur Bun et Deno. Vérifiez la paire paquet et environnement d'exécution importée par votre application. [Couverture multi-runtime](./testing/cross-runtime.md) · [Compatibilité](./reference/compatibility.md)

### Comment fonctionnent la tarification et la licence ? {#how-does-pricing--licensing-work}

Le dépôt public d'Omnitron est sous licence MIT. Cette licence définit les conditions d'utilisation et de distribution du code. L'hébergement, les noms de domaine et tous les services externes que vous activez font l'objet de coûts distincts. [Licence](https://github.com/omnitron-dev/omni/blob/v0.4.41/LICENSE)

### Quand ne faut-il PAS utiliser cette stack ? {#when-should-i-not-use-this-stack}

Choisissez uniquement les paquets dont votre projet a besoin. Lumen peut publier un site statique sur un hébergeur web ordinaire. Xec peut exécuter une automatisation isolée de manière indépendante. Un navigateur peut appeler Netron via `netron-browser` sans React. Le superviseur est pertinent lorsque vous souhaitez disposer d'un plan de contrôle persistant pour les processus et l'infrastructure. [Cas d'usage de Lumen](./lumen/use-cases.md) · [Modèles de démarrage de projet](./omnitron/projects.md#choose-a-project) · [Compatibilité](./reference/compatibility.md)

## Dépannage {#troubleshooting}

### « Cannot resolve token X » {#cannot-resolve-token-x}

Le conteneur n'a pas trouvé de fournisseur pour le jeton `X`. Causes possibles :

| Cause | Solution |
| ----- | -------- |
| Module non importé | Ajoutez-le dans `imports: [...]` du module parent |
| Fournisseur manquant | Ajoutez `{provide: TOKEN, useClass: ...}` dans `providers: [...]` |
| Dépendance circulaire | Inspectez le graphe de dépendances et extrayez le fournisseur partagé ou introduisez une frontière explicite |
| Deux versions de `@omnitron-dev/titan` installées | Exécutez `pnpm why @omnitron-dev/titan` — une seule version résolue doit apparaître |
| Mauvaise référence de module (par exemple, import de l'application `Foo` alors que le service est dans `Bar`) | Utilisez `app.resolve(TOKEN)` pour inspecter la résolution, puis remontez les déclarations |

### « Container class identity mismatch » {#container-class-identity-mismatch}

Cette erreur apparaît lors du lancement d'une application avec le mode module-worker d'Omnitron :

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Cause : l'application a épinglé une version de `@omnitron-dev/titan` différente de celle du daemon, **ou** le workspace contient des répertoires `node_modules` parallèles résolus différemment.

Solution : exécutez `pnpm dedupe`, puis `pnpm why @omnitron-dev/titan` — une seule version résolue doit être renvoyée. Si ce n'est pas le cas, alignez les plages de `peerDependencies` entre les packages.

### L'application démarre, mais la première requête reste bloquée {#app-boots-but-first-request-hangs}

Il est probable qu'un service lourd n'ait pas encore été initialisé. Effectuez un chargement anticipé dans `afterCreate` :

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Voir [Bonnes pratiques / Chargement anticipé des services lourds](./omnitron/best-practices.md#eager-loading-heavy-services).

### Le watcher se déclenche constamment en développement {#watcher-fires-constantly-in-dev}

Identifiez d'abord le watcher concerné. Les applications bootstrap utilisent le graphe d'imports d'esbuild ; les applications basées sur des commandes utilisent le watcher du système de fichiers. Les fichiers de test, les dépendances et les répertoires de sortie générés sont ignorés par défaut par le watcher du système de fichiers, notamment `node_modules`, `dist`, `.turbo`, `coverage` et `.next`.

Les exclusions supplémentaires sont des **segments de chemin**, et non des expressions glob :

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

N'utilisez pas `**/dist/**` : ce n'est pas un segment valide. Inspectez le chemin modifié dans les journaux et supprimez un watcher redondant plutôt que de surveiller la sortie générée des packages externes d'une application bootstrap. Voir [développement avec workspace partagé](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un package source du workspace échoue lors de la lecture d'une définition de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un package exportant ses sources importe un module frère `.js` qui n'existe qu'en TypeScript, le chargement standard par Node est insuffisant. Le lecteur de définition doit compiler ce graphe du workspace avec la même politique que le bundler de l'application. Les décorateurs et les propriétés de paramètres nécessitent également une compilation ; le simple fait de modifier l'extension d'un import ne résout pas ce contrat.

Vérifiez le propriétaire actif ainsi que le backend avec `omnitron backend status`. Une passation de backend conserve le code chargé par le propriétaire. Vérifiez le chemin source de développement par rapport au runtime exact du propriétaire avant de démarrer des charges de travail ; encadrez tout remplacement nécessaire du propriétaire par un plan concret de mise en pause et de retour arrière. Ne copiez pas de fichiers JavaScript dans les répertoires sources et ne substituez pas une release figée tout en affirmant que la surveillance des sources du backend est activée.

### « Daemon already running » {#daemon-already-running}

Exécutez `omnitron backend status` et `omnitron status` pour identifier le backend actif, son propriétaire et les applications en cours d'exécution. Un identifiant de processus seul ne permet pas d'établir la propriété après un redémarrage. Pour une mise à jour de runtime interrompue, inspectez le plan enregistré avec `omnitron runtime update status` ; son reçu indique l'action de reprise prise en charge. [Cycle de vie du daemon](./omnitron/daemon.md) · [Mises à jour du runtime](./omnitron/cli.md#local-runtime-updates)

### Instabilité (flapping) du heartbeat ou de la découverte {#heartbeat--discovery-flapping}

Identifiez la couche qui a signalé la perte. `omnitron node check` teste la connexion au nœud enregistré. Une application utilisant Titan Discovery maintient son propre heartbeat et son propre TTL dans son registre. Comparez les écarts réels de heartbeat, la latence du registre et le TTL configuré avant de modifier ses seuils. [Réglage du TTL de Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Le build échoue avec « broken anchor » {#build-fails-with-broken-anchor}

Les liens Markdown de Lumen utilisent des identifiants d'ancre dérivés des titres. Si vous pointez vers `#someAnchor` alors que le titre est `## Some long heading`, l'ancre réelle est `#some-long-heading`.

Solution : faites correspondre le slug généré automatiquement. Lancez le build ; l'avertissement affiche le chemin résolu.

### Un composant React se re-rend trop souvent {#react-component-re-renders-too-often}

Distinguez d'abord un rendu React d'une requête réseau à l'aide de l'onglet Réseau du navigateur. Netron React dérive la clé de cache à partir du service, de la méthode et des arguments sérialisés. Un nouveau tableau alloué contenant les mêmes valeurs peut toujours identifier la même requête.

Si une requête se répète, vérifiez la clé, les remontages du composant, `staleTime`, l'invalidation et les options de rafraîchissement (`refetch`). Si la clé et le nombre de requêtes sont stables, utilisez le profileur React pour trouver l'état ou le rendu parent qui a changé. [Cache de requêtes et options de rafraîchissement](./frontend/netron/caching.md#cache-key)

### Erreur TypeScript « Type X is not assignable to type Y » après une modification côté serveur {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Comparez les arguments et le type de retour de l'appelant avec la nouvelle déclaration de service. Mettez à jour le consommateur et ses tests selon le contrat attendu. Si les clients et les serveurs sont déployés séparément, introduisez une transition compatible avant d'exiger la nouvelle structure. [Contrats de service](./titan/netron/services.md)

### « Maximum call stack exceeded » dans un middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware récursif — généralement un middleware appelant `next()` qui ré-entre dans le même middleware (garde oubliée, réessai infini).

Solution : plafonnez les tentatives et assurez-vous que `next()` est appelé exactement une fois par invocation.

### L'application web affiche ChunkLoadError après un déploiement {#webapp-shows-chunkloaderror-after-deploy}

Un ancien fichier HTML mis en cache dans le navigateur de l'utilisateur tente de récupérer des chunks JS supprimés.

Solution : interceptez `ChunkLoadError` dans l'enveloppe applicative (par exemple via un écouteur global `error`/`unhandledrejection` ou une React error boundary) et rechargez la page une fois par session afin que le navigateur récupère le nouveau HTML et le manifeste de chunks.

### Erreur Redis « ECONNREFUSED » au démarrage en développement {#redis-econnrefused-on-dev-boot}

Le conteneur d'infrastructure n'est pas démarré. Exécutez au choix :

- `omnitron up` (provisionne automatiquement l'infrastructure).
- `omnitron infra up` (uniquement l'infrastructure).
- Vérifiez avec `omnitron infra status` (alias `ps`).

### Migration de base de données verrouillée {#database-migration-locked}

L'exécuteur n'a pas pu acquérir son verrou de migration. Vérifiez le déploiement déjà en cours et inspectez l'état des migrations pour la même base de données. Dans PostgreSQL, `pg_locks` identifie les détenteurs de verrous consultatifs (`advisory locks`) et `pg_stat_activity` identifie leurs sessions. Les verrous consultatifs au niveau de la session sont libérés lorsque la connexion qui les détient se termine. `pg_advisory_unlock_all()` n'affecte que la session qui l'appelle.

Laissez la migration active se terminer ou suivez la procédure de reprise du déploiement propriétaire. Une fois le détenteur terminé, vérifiez l'historique des migrations et les sommes de contrôle avant de réessayer. [Migrations Omnitron](./omnitron/migrations.md) · [Verrous consultatifs PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### « Health probe times out » {#health-probe-times-out}

Le point de terminaison de santé dépasse `health.timeout` (5 s par défaut).

Causes possibles :
- La sonde exécute une véritable requête en base de données — elle devrait utiliser le résumé de santé mis en cache.
- Un indicateur reste bloqué — exécutez `omnitron health-check <app>` pour obtenir le rapport détaillé par sonde et identifier l'indicateur lent.

Solution : mettez en cache le résultat de santé au préalable ; définissez des délais d'expiration (`timeouts`) par indicateur.

### « JWT expired » alors que vous venez de vous connecter {#jwt-expired-but-i-just-signed-in}

Comparez l'horloge du vérificateur à celle du service émetteur et vérifiez les revendications (`claims`) d'expiration et de début de validité du jeton par rapport à la tolérance de décalage configurée. Conservez le jeton dans les outils de confiance de l'application. Corrigez d'abord la dérive d'horloge, puis passez en revue la durée de vie du jeton d'accès et la gestion du rafraîchissement. [Émission et rotation des jetons](./auth/token-issuance.md)

### Une commande CLI ne renvoie rien {#cli-command-returns-nothing}

Utilisez `--json` pour voir la sortie brute. La plupart des commandes n'affichent rien s'il n'y a aucune donnée à montrer.

```bash
omnitron --json status
```

### Une pull request échoue en CI sur un test sans rapport {#pull-request-fails-ci-on-unrelated-test}

Recherchez un état partagé entre les tests. Coupables fréquents :
- `vi.useFakeTimers()` non restauré — fuit dans le test suivant.
- État de mock en singleton — utilisez `vi.clearAllMocks()` dans `beforeEach`.
- Ligne en base de données laissée par un test sans rollback.
- Écritures sur le système de fichiers en dehors de `tmp/`.

Exécutez le test en échec de manière isolée : `vitest run path/to/file.test.ts -t 'test name'`.

## Où chercher ensuite {#where-to-look-next}

Si les questions ci-dessus ne vous ont pas aidé :

| Symptôme | Page |
| -------- | ---- |
| Problème spécifique à un module | La page du module → section « Anti-patterns » |
| Problème RPC / réseau | [Transports Netron](./frontend/netron/transports.md) + [erreurs](./frontend/netron/errors.md) |
| Problème d'authentification | [Authentification et RBAC](./omnitron/auth-rbac.md) |
| Le daemon ne démarre pas | [Daemon](./omnitron/daemon.md) |
| Problème de tests | [Tests](./testing/index.md) |
| Lenteur / CPU élevé | [Observabilité](./omnitron/observability.md) |
| Infrastructure (Postgres/Redis) | [Infrastructure](./omnitron/infrastructure.md) |
| Rendu incorrect d'un composant | [Composants Prism](./frontend/prism/components.md) |
| Envie de contribuer un correctif | [Contribuer](./community/contributing.md) |

## Voir aussi {#see-also}

- [Comparaison](./comparison.md) — contexte sur le choix de cette pile technologique
- [Bonnes pratiques](./omnitron/best-practices.md) — modèles qui préviennent la plupart des problèmes ci-dessus
- [Architecture](./foundations/architecture.md) — comment les couches s'assemblent
