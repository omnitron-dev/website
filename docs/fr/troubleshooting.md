---
sidebar_position: 4
id: "fr/troubleshooting"
slug: "/fr/docs/troubleshooting"
title: "FAQ + Dépannage"
description: "Questions courantes et écueils fréquents sur l'ensemble de la pile."
locale: "fr"
canonicalId: "troubleshooting"
canonicalSha256: "98c6f2d1c2c82be0"
---

# FAQ + Dépannage {#faq-troubleshooting}

En cas d'erreur `E401`, de versions de paquets manquantes, de problème d'intégrité du fichier de verrouillage ou d'erreur liée à l'âge minimal de publication, commencez par les [diagnostics du registre](./getting-started/package-registry.md#troubleshooting).

Les questions et les erreurs qui reviennent le plus souvent. Les pages
dédiées à chaque module comportent chacune une section « Anti-modèles » — cette page rassemble
les problèmes transversaux.

## FAQ {#faq}

### Pourquoi les décorateurs ? {#why-decorators}

Titan lit les déclarations de services, de modules et d'injections à partir des décorateurs TypeScript. Pour la configuration publiée, activez `experimentalDecorators` et `emitDecoratorMetadata` et importez `reflect-metadata` avant l'amorçage. Des jetons explicites identifient les interfaces lors de l'exécution. [Démarrage rapide](./getting-started/quickstart.md) · [Injection de dépendances](./titan/di/overview.md)

### Pourquoi un conteneur d'injection de dépendances personnalisé (Nexus) ? {#why-a-custom-di-container-nexus}

Nexus gère les fournisseurs au sein de Titan. Un jeton identifie ce qu'il faut résoudre, un fournisseur décrit comment le construire et la portée contrôle la durée de vie de l'instance. Un pool de bases de données peut vivre pendant toute la durée de vie de l'application, tandis qu'un contexte de requête n'appartient qu'à un seul appel. [Déclarations de fournisseurs](./titan/di/providers.md) · [Portées](./titan/di/scopes.md)

### Pourquoi MessagePack plutôt que JSON sur le réseau ? {#why-messagepack-over-json-for-the-wire}

Le protocole binaire de Netron utilise MessagePack. Les deux extrémités doivent s'accorder sur les types d'extension lorsqu'une valeur nécessite plus qu'un simple nombre, une chaîne, un objet ou un tableau. Titan enregistre des codecs pour des valeurs telles que `Date`, `Map` et `BigInt`. La taille encodée dépend des messages réels. [Types de transport et codes d'extension](./titan/netron/serialization.md)

### Pourquoi un seul démon et non des sidecars par application ? {#why-one-daemon-not-per-app-sidecars}

Chaque nœud expose un plan de contrôle unique pour les applications enregistrées. La CLI et la Console utilisent Netron pour lire l'état et demander des opérations sur le cycle de vie. Avec l'exécution résidente, le propriétaire détient les processus applicatifs et le gardien supervise le backend. Cela permet de remplacer le backend tout en préservant les applications en cours d'exécution. [Architecture illustrée des nœuds](./omnitron/architecture.md) · [Remplacement du backend](./omnitron/backend-handoff.md)

### Pourquoi un monorepo ? {#why-monorepo}

L'espace de travail permet aux mainteneurs de modifier ensemble un contrat de service, son client et leurs tests. Les applications situées dans des dépôts séparés peuvent publier leurs types partagés sous forme de paquet. Dans les deux cas, un plan de compatibilité reste nécessaire lorsque le client et le serveur sont déployés indépendamment. [Organisation de l'espace de travail](./foundations/monorepo.md)

### Titan est-il prêt pour la production ? {#is-titan-production-ready}

Évaluez les chemins dont dépend votre application. Testez le démarrage, l'arrêt gracieux, les pannes de dépendances, les migrations et la reprise sous une charge représentative. Le guide de préparation liste les vérifications, et la page de compatibilité identifie les environnements d'exécution pris en charge. [Préparation à la production](./deployment/production-readiness.md) · [Compatibilité](./reference/compatibility.md)

### Pourquoi n'y a-t-il pas tel ou tel module ? {#why-isnt-there-x-module}

La [carte des modules](./titan/modules/module-map.mdx) recense les intégrations publiées et leurs responsabilités. Pour une fonctionnalité spécifique à votre application, déclarez ses fournisseurs, ses dépendances et son cycle de vie sous forme de module Titan. [Écrire un module](./titan/modules-system/authoring-modules.md)

### Puis-je utiliser Bun ou Deno ? {#can-i-use-bun-or-deno}

Le démon Omnitron s'exécute sur Node.js. Certains paquets de bibliothèque testent également des API sélectionnées sur Bun et Deno. Vérifiez la paire paquet et environnement d'exécution que votre application importe. [Couverture multi-environnements](./testing/cross-runtime.md) · [Compatibilité](./reference/compatibility.md)

### Comment fonctionnent la tarification et les licences ? {#how-does-pricing--licensing-work}

Le dépôt public d'Omnitron est sous licence MIT. Sa licence définit les conditions d'utilisation et de distribution du code. L'hébergement, les noms de domaine et les éventuels services externes que vous activez font l'objet de coûts distincts. [Licence](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### Quand NE PAS utiliser cette pile ? {#when-should-i-not-use-this-stack}

Choisissez les paquets dont votre projet a besoin. Lumen peut publier un site statique sur un hébergeur web ordinaire. Xec peut exécuter une automatisation unique de manière indépendante. Un navigateur peut appeler Netron via `netron-browser` sans React. Le superviseur est pertinent lorsque vous souhaitez un plan de contrôle persistant pour les processus et l'infrastructure. [Cas d'usage de Lumen](./lumen/use-cases.md) · [Modèles de démarrage de projet](./omnitron/projects.md#choose-a-project) · [Compatibilité](./reference/compatibility.md)

## Dépannage {#troubleshooting}

### « Cannot resolve token X » {#cannot-resolve-token-x}

Le conteneur n'a pas trouvé de fournisseur pour le jeton `X`. Causes possibles :

| Cause | Solution |
| ----- | -------- |
| Module non importé | Ajoutez-le dans `imports: [...]` du module parent |
| Fournisseur manquant | Ajoutez `{provide: TOKEN, useClass: ...}` dans `providers: [...]` |
| Dépendance circulaire | Inspectez le chemin de dépendance et extrayez le fournisseur partagé ou introduisez une frontière explicite |
| Deux versions de `@omnitron-dev/titan` installées | `pnpm why @omnitron-dev/titan` — ne doit signaler qu'une seule version résolue |
| Mauvaise référence de module (par ex., importer l'application `Foo` alors que le service se trouve dans `Bar`) | Utilisez `app.resolve(TOKEN)` pour inspecter, puis remontez les déclarations |

### « Container class identity mismatch » {#container-class-identity-mismatch}

Vous rencontrez cette erreur lors du lancement d'une application en
mode module-worker d'Omnitron :

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Cause : l'application a épinglé une version différente de `@omnitron-dev/titan`
par rapport au daemon, **ou** le workspace possède des
`node_modules` parallèles qui se résolvent différemment.

Solution : exécutez `pnpm dedupe`, puis `pnpm why @omnitron-dev/titan` —
une seule version résolue doit être retournée. Sinon, alignez les plages
de dépendances paires (peer dependencies) entre les paquets.

### L'application démarre, mais la première requête reste bloquée {#app-boots-but-first-request-hangs}

Un service lourd n'est probablement pas encore initialisé. Préchargez-le dans
`afterCreate` :

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consultez [Bonnes pratiques / Préchargement des services lourds](./omnitron/best-practices.md#eager-loading-heavy-services).

### Le watcher se déclenche constamment en développement {#watcher-fires-constantly-in-dev}

Identifiez d'abord le watcher concerné. Les applications bootstrap utilisent le graphe d'imports d'esbuild ;
les applications basées sur des commandes utilisent le watcher du système de fichiers. Les fichiers de test, les dépendances
et les répertoires de sortie générés sont ignorés par défaut par le watcher du système de fichiers,
notamment `node_modules`, `dist`, `.turbo`, `coverage` et `.next`.

Les exclusions supplémentaires sont des **segments de chemin**, pas des expressions glob :

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

N'utilisez pas `**/dist/**` : ce n'est pas un segment correspondant. Inspectez le chemin modifié dans
les journaux et supprimez le watcher redondant plutôt que de surveiller les sorties générées
par les paquets externes d'une application bootstrap. Consultez
[développement avec un workspace partagé](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un paquet source du workspace échoue lors de la lecture d'une définition bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un paquet exportant des sources importe un module frère `.js` qui n'existe qu'en
TypeScript, le chargement standard par Node est insuffisant. Le lecteur de définitions doit
compiler ce graphe de workspace selon la même politique que le bundler de l'application.
Les décorateurs et les propriétés de paramètres nécessitent également une compilation ; le simple fait de modifier
l'extension d'un import ne résout pas ce contrat.

Vérifiez le propriétaire actif ainsi que le backend avec `omnitron backend status`.
Un transfert de backend (handoff) conserve le code chargé par le propriétaire. Vérifiez le chemin
des sources de développement par rapport au runtime exact du propriétaire avant de démarrer des charges de travail ;
encadrez tout remplacement nécessaire du propriétaire par un plan concret de mise en pause et de retour arrière. Ne copiez
pas de fichiers JavaScript dans les répertoires sources et ne substituez pas une release figée tout en
déclarant que la surveillance des sources du backend est activée.

### « Daemon already running » {#daemon-already-running}

Exécutez `omnitron backend status` et `omnitron status` pour identifier le backend actif, son propriétaire et les applications en cours d'exécution. Un identifiant de processus seul ne suffit pas à établir la propriété après un redémarrage. Pour une mise à jour de runtime interrompue, inspectez le plan enregistré avec `omnitron runtime update status` ; son reçu indique l'action de récupération prise en charge. [Cycle de vie du daemon](./omnitron/daemon.md) · [Mises à jour du runtime](./omnitron/cli.md#local-runtime-updates)

### Instabilité du heartbeat ou de la découverte (flapping) {#heartbeat--discovery-flapping}

Identifiez la couche qui a signalé la perte. `omnitron node check` teste la connexion au nœud enregistré. Une application utilisant Titan Discovery maintient son propre heartbeat et son propre TTL dans son registre. Comparez les intervalles réels entre heartbeats, la latence du registre et le TTL configuré avant de modifier ses seuils. [Ajustement du TTL de découverte](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Le build échoue avec « broken anchor » {#build-fails-with-broken-anchor}

Les liens Markdown de Lumen utilisent des identifiants d'ancre dérivés
des titres. Si vous pointez vers `#someAnchor` alors que le titre est
`## Some long heading`, l'ancre est `#some-long-heading`.

Solution : utilisez exactement le slug généré automatiquement. Lancez le build ; l'avertissement
affiche le chemin résolu.

### Un composant React se re-rend trop souvent {#react-component-re-renders-too-often}

Distinguez d'abord un rendu React d'une requête réseau à l'aide de l'onglet Réseau du navigateur. Netron React dérive la clé de cache à partir du service, de la méthode et des arguments sérialisés. Un tableau nouvellement alloué contenant les mêmes valeurs peut tout de même identifier la même requête.

Si une requête se répète, vérifiez la clé, les remontages de composants, `staleTime`, l'invalidation et les paramètres de rechargement. Si la clé et le nombre de requêtes sont stables, utilisez le profileur React pour trouver l'état ou le rendu parent qui a changé. [Cache de requêtes et options de rechargement](./frontend/netron/caching.md#cache-key)

### Erreur TypeScript « Type X is not assignable to type Y » après une modification serveur {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Comparez les arguments et le type de retour de l'appelant avec la nouvelle déclaration du service. Mettez à jour le consommateur et ses tests selon le contrat attendu. Si les clients et les serveurs sont déployés séparément, introduisez une transition compatible avant d'exiger la nouvelle structure. [Contrats de service](./titan/netron/services.md)

### « Maximum call stack exceeded » dans un middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware récursif — généralement un middleware qui appelle `next()`
et réentre dans ce même middleware (garde oubliée, boucle de nouvelle tentative
infinie).

Solution : plafonnez le nombre de tentatives et assurez-vous que `next()` est appelé exactement une fois par
invocation.

### L'application web affiche ChunkLoadError après un déploiement {#webapp-shows-chunkloaderror-after-deploy}

Un ancien fichier HTML mis en cache dans le navigateur d'un utilisateur tente de récupérer des chunks JS supprimés issus du
build précédent.

Solutions (combinez les deux) :
1. **Maintenez en ligne les anciens chunks hachés entre les releases :** reportez les ressources des builds
   précédents dans le pool d'actifs statiques immuables de l'hôte via
   `omnitron --json fleet publish-assets` (ou `carryPreviousBuildForward` /
   `publishLocalAssets` — consultez [Pools d'actifs statiques immuables](./omnitron/releases.md#immutable-static-asset-pools)),
   et servez un véritable code `404` avec `Cache-Control: no-store` pour les ressources manquantes plutôt
   qu'un repli HTML de type SPA.
2. **Récupérez proprement dans le navigateur :** utilisez `useUpdateMonitor` /
   `isChunkLoadError` de Prism (ou un écouteur global `error`/`unhandledrejection`) pour
   recharger la page une fois par session lorsqu'un bundle actif est remplacé.

### L'ingress de l'hôte reste bloqué sur `recoveryPending` ou en conflit de génération {#host-ingress-recovery-pending}

Une commande interrompue `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` ou `remove` laisse un journal de publication persistant, ou
un autre opérateur a incrémenté la génération de l'ingress de l'hôte avant l'exécution de votre `apply`.

- Inspectez d'abord l'état : `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Si `recoveryPending` vaut true après un plantage ou un échec de rechargement, réconciliez
  explicitement le journal avec `omnitron --json infra ingress recover` avant
  de retenter tout déploiement.
- En cas de conflit de génération, relisez l'état, relancez `infra ingress validate` avec
  le nouveau `expectedGeneration`, et appliquez uniquement votre manifeste propriétaire `(project, stack, app)`.
  Consultez [Ingress public géré par l'hôte](./omnitron/infrastructure.md#host-owned-public-ingress).

### Mise à niveau du backend ou rechargement de la passerelle locale bloqué après une interruption {#backend-upgrade-recovery}

- Si un backend candidat a échoué après avoir publié son certificat ou s'est arrêté
  sous un maintien `unconfirmed`, inspectez le plan de récupération avec
  `omnitron backend installation --recovery` et
  `omnitron backend recover <checkpoint> --certified-candidate --check` (ou
  `omnitron backend recover --current-state --check`), puis appliquez uniquement le
  condensat de révision correspondant (`--review <digest>`). Consultez
  [Transfert de backend](./omnitron/backend-handoff.md).
- Si un redémarrage Docker local a cassé le câblage upstream de la passerelle sur un checkout
  inchangé, prévisualisez la récupération avec `omnitron stack revalidate <project> <stack> --checkout-restart`
  et appliquez le condensat de révision correspondant (`--review <sha256>`). Lorsque vous
  appliquez également une modification `lua/*.lua` entre deux SHA Git complets distincts, prévisualisez
  avec `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  et appliquez avec `--review <sha256>`.

### Erreur Redis « ECONNREFUSED » au démarrage en développement {#redis-econnrefused-on-dev-boot}

Le conteneur d'infrastructure n'est pas démarré. Utilisez l'une des options suivantes :

- `omnitron up` (provisionne automatiquement l'infrastructure).
- `omnitron infra up` (uniquement l'infrastructure).
- Vérifiez avec `omnitron infra status` (alias `ps`).

### Migration de base de données verrouillée {#database-migration-locked}

L'exécuteur n'a pas pu acquérir son verrou de migration. Vérifiez le déploiement déjà in progress et inspectez l'état des migrations pour la même base de données. Dans PostgreSQL, `pg_locks` identifie les détenteurs de verrous consultatifs et `pg_stat_activity` identifie leurs sessions. Les verrous consultatifs au niveau de la session sont libérés lorsque la connexion détentrice se termine. `pg_advisory_unlock_all()` n'affecte que la session qui l'appelle.

Laissez la migration active se terminer ou utilisez la procédure de récupération du déploiement propriétaire. Une fois le détenteur terminé, vérifiez l'historique des migrations et les sommes de contrôle avant de réessayer. [Migrations Omnitron](./omnitron/migrations.md) · [Verrous consultatifs PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### « Health probe times out » {#health-probe-times-out}

Le point de terminaison de santé met plus de temps que `health.timeout`
(5 s par défaut).

Causes :
- La sonde effectue une véritable requête en base de données — elle devrait utiliser le résumé
  de santé mis en cache.
- Un indicateur reste bloqué — exécutez `omnitron health-check <app>` pour obtenir le
  rapport détaillé par sonde et identifier l'indicateur lent.

Solution : mettez en cache au préalable le résultat de santé ; définissez des délais d'expiration par indicateur.

### « JWT expired » alors que vous venez de vous connecter {#jwt-expired-but-i-just-signed-in}

Vérifiez l'horloge du vérificateur par rapport au service émetteur et comparez les revendications d'expiration et de début de validité du jeton avec la tolérance de décalage configurée. Conservez le jeton dans les outils de confiance de l'application. Corrigez d'abord la dérive d'horloge, puis vérifiez la durée de vie du jeton d'accès et la gestion du rafraîchissement. [Émission et rotation de jetons](./auth/token-issuance.md)

### La commande CLI ne renvoie rien {#cli-command-returns-nothing}

Utilisez `--json` pour voir la sortie brute. La plupart des commandes suppriment
la sortie lorsqu'il n'y a rien à afficher.

```bash
omnitron --json status
```

### La pull request échoue en CI sur un test sans rapport {#pull-request-fails-ci-on-unrelated-test}

Recherchez un état partagé entre les tests. Coupables fréquents :
- `vi.useFakeTimers()` non restauré — fuit dans le test suivant.
- État de mock singleton — appelez `vi.clearAllMocks()` dans `beforeEach`.
- Ligne en base de données laissée par un test sans rollback.
- Écritures sur le système de fichiers en dehors de `tmp/`.

Exécutez le test en échec de manière isolée : `vitest run path/to/file.test.ts -t 'test name'`.

## Où chercher ensuite {#where-to-look-next}

Si les éléments ci-dessus ne vous ont pas aidé :

| Symptôme | Page |
| -------- | ---- |
| Problème spécifique à un module | La page du module → section « Anti-patterns » |
| Problème RPC / protocole filaire | [Transports Netron](./frontend/netron/transports.md) + [erreurs](./frontend/netron/errors.md) |
| Problème d'authentification | [Authentification et RBAC](./omnitron/auth-rbac.md) |
| Le daemon ne démarre pas | [Daemon](./omnitron/daemon.md) |
| Problème de test | [Tests](./testing/index.md) |
| Lenteur / utilisation élevée du CPU | [Observabilité](./omnitron/observability.md) |
| Infrastructure (Postgres/Redis) | [Infrastructure](./omnitron/infrastructure.md) |
| Rendu incorrect d'un composant | [Composants Prism](./frontend/prism/components.md) |
| Vous souhaitez proposer un correctif | [Contribuer](./community/contributing.md) |

## Voir aussi {#see-also}

- [Comparatif](./comparison.md) — le contexte expliquant le choix de cette stack
- [Bonnes pratiques](./omnitron/best-practices.md) — modèles qui
  préviennent la plupart des problèmes ci-dessus
- [Architecture](./foundations/architecture.md) — comment les couches s'assemblent
